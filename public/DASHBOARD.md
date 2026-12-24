# Field triage board preview

`dashboard.html` is a self-contained, animated preview of the PulseField offline-first triage board.

- Demonstration data only: cases, counts and sync activity are simulated locally and labelled on the page. No live patient data is shown; the pulse strip visualises board activity and is not a medical monitor.
- Privacy and security: one file, no external requests, no cookies or storage, and a Content Security Policy that blocks network calls, forms and framing sources.
- Accessibility: respects `prefers-reduced-motion` and works fully offline.
