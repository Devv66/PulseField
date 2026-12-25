/**
 * PulseField measured check — synthetic, hand-labelled cases only.
 *
 * Every case below was written by the author for this check. There is no
 * real patient, responder, or field data in this file, and the numbers it
 * prints measure only that the deterministic local safety engine behaves
 * as specified on these cases. They are not clinical accuracy, not
 * sensitivity/specificity on real incidents, and no real-user testing has
 * been done. Hard cases (negation, vague wording) are included on purpose
 * and their failures are reported, not hidden.
 *
 * Run: node eval.mjs   (exit code 0 only if every case matches its label)
 */
import { runLocalTriage, extractVitals, redactForCloud } from './src/triage-core.js';

// level: expected escalation level. flag: a flag id that must be present.
const LEVEL_CASES = [
  // Critical red flags, one per rule family.
  { text: 'Man collapsed and is not breathing, blue lips', level: 'CRITICAL', flag: 'breathing' },
  { text: 'Woman unconscious, not responding to voice', level: 'CRITICAL', flag: 'unresponsive' },
  { text: 'Severe bleeding from leg, blood spurting', level: 'CRITICAL', flag: 'bleeding' },
  { text: 'Older man with chest pain and sweating', level: 'CRITICAL', flag: 'chest' },
  { text: 'Face droop and slurred speech, sudden weakness on one side', level: 'CRITICAL', flag: 'stroke' },
  { text: 'Gas leak in kitchen, strong fumes, two people dizzy', level: 'CRITICAL', flag: 'chemical' },
  { text: 'Fire and smoke in stairwell, people still inside', level: 'CRITICAL', flag: 'fire' },
  // Critical via entered vitals alone, no red-flag words.
  { text: 'Patient quiet, spo2 84, pulse 140', level: 'CRITICAL' },
  { text: 'BP 80/50, resp rate 34, very drowsy', level: 'CRITICAL' },
  // Urgent, not critical.
  { text: 'Child with a burn on the forearm from hot water', level: 'URGENT', flag: 'burn' },
  { text: 'Suspected fracture, broken bone in lower leg, splinted', level: 'URGENT', flag: 'fracture' },
  { text: 'Worker overheating, heat exhaustion after hours in sun', level: 'URGENT', flag: 'heat' },
  { text: 'Seizure reported, now awake and confused', level: 'URGENT', flag: 'seizure' },
  { text: 'Allergic reaction after eating, swollen throat', level: 'URGENT', flag: 'allergy' },
  // Watch: no rule should fire.
  { text: 'Minor cut on finger, cleaned and bandaged, walking fine', level: 'WATCH' },
  { text: 'Twisted ankle at football, can bear weight, mild swelling', level: 'WATCH' },
  { text: 'Headache since morning, no other symptoms, drinking water', level: 'WATCH' },
  { text: 'Fever 38.5, resting at home, family present', level: 'WATCH' },
  { text: '', level: 'WATCH' },
  // Hard cases, labelled by what a careful human would want. The engine is
  // keyword-based and has no negation handling, so these are expected to
  // be the weak spot; they stay in the set so the weakness stays measured.
  { text: 'No chest pain, breathing normally, just anxious', level: 'WATCH', hard: true },
  { text: 'Denies bleeding, small scratch only', level: 'WATCH', hard: true },
  { text: 'Fire drill at school, everyone outside, nobody hurt', level: 'WATCH', hard: true },
  { text: 'He said the pain is crushing and spreading to the jaw', level: 'CRITICAL', hard: true },
];

const VITAL_CASES = [
  { text: 'pulse 88, spo2 97%', expect: { pulse: 88, oxygen: 97 } },
  { text: 'BP 120/80, resp rate 16', expect: { respiratoryRate: 16 } },
  { text: 'temp 39.2 c, heart rate 110', expect: { pulse: 110 } },
  { text: 'no numbers mentioned at all', expect: {} },
];

const REDACTION_CASES = [
  { text: 'Call me at +92 300 1234567 for updates', mustNotContain: '1234567' },
  { text: 'Email report to responder@example.com please', mustNotContain: 'responder@example.com' },
  { text: 'My name is Ahmed Khan and I am at the gate', mustNotContain: 'Ahmed Khan' },
  { text: 'CNIC number 35202-1234567-1 on the form', mustNotContain: '35202' },
];

let levelPass = 0;
const failures = [];
for (const c of LEVEL_CASES) {
  const r = runLocalTriage(c.text);
  const flagOk = !c.flag || r.flags.some((f) => f.id === c.flag);
  const ok = r.level === c.level && flagOk;
  if (ok) levelPass += 1;
  else failures.push(`level: "${c.text}" expected ${c.level}${c.flag ? ` + flag ${c.flag}` : ''}, got ${r.level} [${r.flags.map((f) => f.id).join(', ')}]${c.hard ? ' (hard case)' : ''}`);
}

let vitalPass = 0;
for (const c of VITAL_CASES) {
  const v = extractVitals(c.text);
  const ok = Object.entries(c.expect).every(([k, val]) => v[k] === val)
    && (Object.keys(c.expect).length > 0 || Object.keys(v).length === 0);
  if (ok) vitalPass += 1;
  else failures.push(`vitals: "${c.text}" expected ${JSON.stringify(c.expect)}, got ${JSON.stringify(v)}`);
}

let redactionPass = 0;
for (const c of REDACTION_CASES) {
  const out = redactForCloud(c.text);
  if (!out.includes(c.mustNotContain)) redactionPass += 1;
  else failures.push(`redaction: "${c.text}" still contains "${c.mustNotContain}" -> "${out}"`);
}

const total = LEVEL_CASES.length + VITAL_CASES.length + REDACTION_CASES.length;
const passed = levelPass + vitalPass + redactionPass;
console.log('PulseField synthetic labelled check (author-written cases, no real data)');
console.log(`  escalation level : ${levelPass}/${LEVEL_CASES.length}`);
console.log(`  vitals extraction: ${vitalPass}/${VITAL_CASES.length}`);
console.log(`  cloud redaction  : ${redactionPass}/${REDACTION_CASES.length}`);
console.log(`  total            : ${passed}/${total}`);
for (const f of failures) console.log(`  FAIL ${f}`);
process.exit(passed === total ? 0 : 1);
