import { redactForCloud } from './triage-core.js';

// Firebase product modules are loaded only for a configured deployment. This
// keeps the app's no-network local safety path small, quick, and independent.
async function loadFirebaseProducts() {
  const [app, appCheck, auth, ai, firestore, remoteConfig] = await Promise.all([
    import('firebase/app'),
    import('firebase/app-check'),
    import('firebase/auth'),
    import('firebase/ai'),
    import('firebase/firestore'),
    import('firebase/remote-config'),
  ]);
  return { app, appCheck, auth, ai, firestore, remoteConfig };
}

const REQUIRED_CONFIG = ['apiKey', 'authDomain', 'projectId', 'appId', 'appCheckSiteKey'];
const SYSTEM_INSTRUCTION = `You are PulseField's incident handoff assistant. You are not a clinician and you never diagnose, prescribe, or tell someone not to call emergency services. Convert the de-identified responder narrative into concise observational handoff notes. Return valid JSON only with keys summary, hazards, observations, questionsForResponder, and handoff. Use arrays of short strings for hazards, observations, and questionsForResponder. If a life threat may exist, say to contact emergency services immediately.`;
export const HANDOFF_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    hazards: { type: 'array', items: { type: 'string' } },
    observations: { type: 'array', items: { type: 'string' } },
    questionsForResponder: { type: 'array', items: { type: 'string' } },
    handoff: { type: 'string' },
  },
  required: ['summary', 'hazards', 'observations', 'questionsForResponder', 'handoff'],
};

export function assertAppCheckAttestation(attestation) {
  if (!attestation || typeof attestation.token !== 'string' || !attestation.token.trim()) {
    throw new Error('Firebase App Check did not return an attestation token.');
  }
  return attestation;
}

function configFromEnv() {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
    appCheckSiteKey: import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY,
  };
}

export function hasFirebaseConfig(config = configFromEnv()) {
  return REQUIRED_CONFIG.every((key) => Boolean(config[key]));
}

export function normalizeInferenceSource(source) {
  const normalized = String(source ?? '').toUpperCase();
  if (normalized === 'ON_DEVICE') return 'on_device';
  if (normalized === 'IN_CLOUD') return 'in_cloud';
  throw new Error(`Firebase AI Logic returned an unknown inference source: ${String(source)}`);
}

function parseJsonReply(text) {
  const clean = String(text || '').replace(/^```json\s*|\s*```$/gim, '').trim();
  const value = JSON.parse(clean);
  if (!value || typeof value !== 'object') throw new Error('AI response was not an object.');
  return {
    summary: String(value.summary || '').slice(0, 900),
    hazards: Array.isArray(value.hazards) ? value.hazards.map(String).slice(0, 6) : [],
    observations: Array.isArray(value.observations) ? value.observations.map(String).slice(0, 8) : [],
    questionsForResponder: Array.isArray(value.questionsForResponder) ? value.questionsForResponder.map(String).slice(0, 5) : [],
    handoff: String(value.handoff || '').slice(0, 1200),
  };
}

export class PulseFieldFirebase {
  constructor() {
    this.ready = false;
    this.firebaseMode = 'demo';
    this.remotePolicy = { cloudModel: import.meta.env.VITE_CLOUD_MODEL || 'gemini-3.5-flash-lite', aiEnabled: true };
    this.uid = null;
    this.sdk = null;
  }

  async init() {
    const config = configFromEnv();
    if (!hasFirebaseConfig(config)) return this.status();

    this.sdk = await loadFirebaseProducts();
    const { initializeApp } = this.sdk.app;
    const { initializeAppCheck, getToken: getAppCheckToken, ReCaptchaEnterpriseProvider } = this.sdk.appCheck;
    const { getAuth, signInAnonymously } = this.sdk.auth;
    const { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } = this.sdk.firestore;
    const { getRemoteConfig, fetchAndActivate, getValue } = this.sdk.remoteConfig;
    const { getAI, GoogleAIBackend } = this.sdk.ai;

    this.app = initializeApp(config);
    this.appCheck = initializeAppCheck(this.app, {
      provider: new ReCaptchaEnterpriseProvider(config.appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });

    // Do not report Firebase as connected until real App Check attestation works.
    // initializeAppCheck() only wires the provider; it does not prove that the
    // configured Enterprise site key can mint a token for this hostname.
    try {
      assertAppCheckAttestation(await getAppCheckToken(this.appCheck, true));
    } catch (error) {
      // Preserve the SDK's actionable error code/message in the UI. The outer
      // bootstrap intentionally reports only error.message; hiding the cause
      // made App Check failures impossible to diagnose from production.
      const causeCode = typeof error?.code === 'string' ? error.code : 'unknown';
      const causeMessage = typeof error?.message === 'string'
        ? error.message.replace(/[\\r\\n]+/g, ' ').slice(0, 240)
        : 'No SDK error message was provided';
      throw new Error(
        `Firebase App Check attestation failed [${causeCode}]: ${causeMessage}`,
        { cause: error },
      );
    }

    this.auth = getAuth(this.app);
    const authResult = await signInAnonymously(this.auth);
    this.uid = authResult.user.uid;
    this.db = initializeFirestore(this.app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    this.remoteConfig = getRemoteConfig(this.app);
    this.remoteConfig.settings.minimumFetchIntervalMillis = 3600000;
    this.remoteConfig.defaultConfig = { cloud_model: this.remotePolicy.cloudModel, ai_enabled: 'true' };
    try {
      await fetchAndActivate(this.remoteConfig);
      this.remotePolicy = {
        cloudModel: getValue(this.remoteConfig, 'cloud_model').asString() || this.remotePolicy.cloudModel,
        aiEnabled: getValue(this.remoteConfig, 'ai_enabled').asString() !== 'false',
      };
    } catch (error) {
      console.warn('Remote Config unavailable; using safe defaults.', error);
    }
    this.ai = getAI(this.app, { backend: new GoogleAIBackend() });
    this.ready = true;
    this.firebaseMode = 'connected';
    return this.status();
  }

  status() {
    return { connected: this.ready, mode: this.firebaseMode, uid: this.uid, policy: this.remotePolicy };
  }

  createHybridModel() {
    if (!this.ready || !this.remotePolicy.aiEnabled) throw new Error('Firebase AI Logic is not configured or has been disabled by Remote Config.');
    const { getGenerativeModel, InferenceMode } = this.sdk.ai;
    return getGenerativeModel(this.ai, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      inCloudParams: {
        model: this.remotePolicy.cloudModel,
        systemInstruction: SYSTEM_INSTRUCTION,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: HANDOFF_SCHEMA,
          maxOutputTokens: 700,
        },
      },
      onDeviceParams: {
        createOptions: {
          expectedInputs: [{ type: 'text', languages: ['en'] }],
          initialPrompts: [{ role: 'system', content: [{ type: 'text', value: SYSTEM_INSTRUCTION }] }],
        },
        promptOptions: { responseConstraint: HANDOFF_SCHEMA },
      },
    });
  }

  /** Must only be called from a deliberate user gesture. */
  async prepareOnDevice(onProgress = () => {}) {
    const model = this.createHybridModel();
    await model.initializeDeviceModel((progress) => onProgress(Math.round(Number(progress) * 100)));
    return { prepared: true };
  }

  async generateHandoff(narrative) {
    const model = this.createHybridModel();
    const deidentified = redactForCloud(narrative);
    const prompt = `${SYSTEM_INSTRUCTION}\n\nDe-identified field narrative:\n${deidentified}\n\nReturn the JSON object now.`;
    const started = performance.now();
    const result = await model.generateContent(prompt);
    const response = result.response;
    return {
      ...parseJsonReply(response.text()),
      source: normalizeInferenceSource(response.inferenceSource),
      latencyMs: Math.round(performance.now() - started),
      cloudInputWasRedacted: deidentified !== narrative,
    };
  }

  async saveIncident(incident) {
    if (!this.ready) return { stored: 'local-demo' };
    const { addDoc, collection, serverTimestamp } = this.sdk.firestore;
    const doc = await addDoc(collection(this.db, 'users', this.uid, 'incidents'), {
      ...incident,
      ownerUid: this.uid,
      savedAt: serverTimestamp(),
    });
    return { stored: 'firestore', id: doc.id };
  }
}
