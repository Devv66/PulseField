# Field triage board preview

`dashboard.html` (with same-origin `dashboard.css` and `dashboard.js`) is an
animated preview of the PulseField offline-first triage board.

- Demonstration data only: cases, counts, vitals and sync activity are simulated locally and labelled on the page. No live patient data is shown; the pulse strip visualises board activity and is not a medical monitor.
- Honest result: PulseField was submitted to Build Hybrid AI and did not win. The page states this plainly and makes no winner claim.
- Measured evidence: the page discloses the synthetic labelled check (28/31, with the three failures named) from `EVALUATION.md`.
- Privacy and security: only same-origin files, no external requests, no cookies or storage, and a Content Security Policy that allows only same-origin styles/scripts and blocks network calls and forms.
- Accessibility: respects `prefers-reduced-motion`, content is readable without JavaScript, and the page works fully offline.

Redesign (2026-12-25, premium pass): one clinical-crimson accent on a warm
paper surface, hairline borders and soft layered shadows, tight typography
hierarchy, generous spacing. The earlier reel layer (cursor follower, trail,
ticker, parallax ghost type, magnetic tilt cards) was removed. What remains
is a single lightweight heartbeat canvas that pauses offscreen, a working
simulated sync queue, ticking simulated vitals, and transform/opacity-only
reveals with a butter easing curve.

Motion polish (2026-12-25): staggered page-load hero reveal, scroll
progress bar, staggered scroll reveals, count-up numbers (hero stats,
board totals, eval score), light lerped card tilt on fine pointers,
button sheen/press micro-interactions, nav active state, and a sync bar
that draws by transform. All animation is transform/opacity with the
cubic-bezier(.22,1,.36,1) easing, reduced-motion is respected, heavy
pointer effects stay off small screens, and content remains readable
without JavaScript. The heartbeat canvas was not made heavier.
