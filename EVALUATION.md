# PulseField measured check (synthetic, not a clinical claim)

PulseField was submitted to Google #BuildHybridAI 2026 and did not win
(results 2026-12-22). One gap against the winning entries was that it had
no measured numbers at all. This file adds the smallest honest version:
a labelled synthetic check of the deterministic local safety engine.

## What was run

`node eval.mjs` runs 31 author-written, hand-labelled cases against
`src/triage-core.js`:

- 23 escalation-level cases (critical red flags, vitals-only critical,
  urgent, watch, empty input, and 4 deliberately hard cases)
- 4 vitals-extraction cases
- 4 cloud-redaction cases (phone, email, self-declared name, CNIC)

There is no real patient, responder, or field data in the set. Every
case was written by the author, so the numbers measure only that the
engine behaves as specified on these cases. They are not clinical
accuracy, not sensitivity or specificity on real incidents, and no
real-user or responder testing has been done yet. That remains the
biggest missing piece of evidence.

## Result (2026-12-25, commit adding this file)

```text
PulseField synthetic labelled check (author-written cases, no real data)
  escalation level : 20/23
  vitals extraction: 4/4
  cloud redaction  : 4/4
  total            : 28/31
  FAIL level: "No chest pain, breathing normally, just anxious" expected WATCH, got CRITICAL [chest] (hard case)
  FAIL level: "Fire drill at school, everyone outside, nobody hurt" expected WATCH, got CRITICAL [fire] (hard case)
  FAIL level: "He said the pain is crushing and spreading to the jaw" expected CRITICAL, got WATCH [] (hard case)
```

`node eval.mjs` exits 1 while these failures stand, on purpose: the
check is a measurement, not a badge.

## What the failures mean

- **No negation handling.** "No chest pain" and "fire drill" still
  escalate to CRITICAL. That errs in the safe direction (over-escalation
  costs attention, under-escalation can cost a life), but it is a real
  false-alarm weakness and is stated here rather than tuned away by
  deleting the cases.
- **Keyword coverage limits.** A crushing pain spreading to the jaw,
  described without the words "chest pain", is missed entirely. The
  deterministic layer only sees the phrasings in its rule set; the
  Firebase hybrid handoff is not evaluated by this check at all.
- Vitals extraction and identifier redaction matched all of their
  (small) labelled cases.

## Not measured here

- Gemini Nano / cloud handoff quality or routing (needs a capable
  Chrome device and a configured Firebase project; not run for this
  check, so no number is claimed).
- Real responder usability, time-to-handoff, or field conditions.
- Any language other than English.
