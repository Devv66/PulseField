# Field triage board preview

`dashboard.html` is a self-contained, animated preview of the PulseField offline-first triage board.

- Demonstration data only: cases, counts, vitals and sync activity are simulated locally and labelled on the page. No live patient data is shown; the pulse strip visualises board activity and is not a medical monitor.
- Honest result: PulseField was submitted to Build Hybrid AI and did not win. The page states this plainly and makes no winner claim.
- Privacy and security: one file, no external requests, no cookies or storage, and a Content Security Policy that blocks network calls, forms and framing sources.
- Accessibility: respects `prefers-reduced-motion`, heavy pointer effects are disabled on small screens, and the page works fully offline.

Redesign (2026-12-24, reel-level animation pass): Field Medic identity with a canvas activity strip whose rate and amplitude respond to cursor proximity and speed (click for a surge, with echo wave and trail particles), word-rise headline, scroll-driven scene shifts with parallax ghost type and progress bar, magnetic tilt-and-glare triage cards with stagger reveal, expanding offline-sync rings with a working simulated sync queue, ticking simulated vitals with sparklines, a marquee ticker and a lerped cursor follower. Transform/opacity-only animation, one self-contained file, fully offline.
