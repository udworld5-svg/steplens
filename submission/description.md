# StepLens: short description for Devpost

**Tagline:** Finds the first wrong line in a student's maths working and names the mistake.

**One-line pitch:** StepLens reads a student's step-by-step maths working, stops at the first wrong line, names the misconception behind it, and asks one quick question to check the fix. Free, offline, no account.

**Tags:** education, mathematics, diagnosis, misconceptions, offline-first, progressive web app, vanilla JavaScript, no backend, students, teachers

## The problem

Students make the same mistakes silently. A wrong answer shows the last line, not the first wrong step. A teacher with thirty answer books sees thirty answers, not thirty misconceptions.

## The solution

- **Check:** type or paste working, one step per line. StepLens supports 7 topics: linear equations, simplifying expressions, fractions, percentages, ratio and proportion, order of operations (BODMAS), and area and perimeter. The topic is detected or can be picked.
- **First wrong step:** "Line 2 is the first wrong step" is shown with the wrong line marked, corrected stars for earlier lines, and later lines left unjudged.
- **Diagnosis:** 18 named misconceptions, each with a plain explanation, a hint, a short worked correction and one practice follow-up. Examples: sign error when moving a term across the equals sign, added fractions without a common denominator, distributed the negative wrongly, divided only one side, BODMAS: multiplied before opening the bracket, percentage of the wrong base, cancelled terms that are added, not multiplied.
- **Follow-up check:** the answer is checked live, and a correct answer marks the misconception as reviewed.
- **Student dashboard:** sessions, all-correct sessions, daily streak, mistakes per topic, most common misconceptions, a "review these" list, and a JSON summary to share with a teacher. Saved in localStorage, works offline.
- **Teacher class view:** a local class code, JSON import of students' session summaries (paste, file, or sample students), class misconceptions with counts and students affected, and suggested next lessons. No server.
- **Benchmark:** 40 labelled samples with an honest accuracy report (see limits).
- **Offline PWA:** installable, service worker, no network calls at runtime.

## Tech

- Plain HTML, CSS and JavaScript modules, built with Vite. No framework, no backend, no paid services, no API keys.
- Own parser (no `eval`) and exact fractions on BigInt.
- Equivalence checker: linear forms and numeric sampling; equations compared by solution set.
- Diagnosis by reproducing the student's line from a library of buggy rewrites.
- Tests: Vitest (72 unit tests) and Playwright (5 end-to-end tests, including an offline reload).
- Deployed on GitHub Pages (relative base path). Repo on GitHub.

## How to run

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # 72 unit tests
npm run test:e2e     # build + 5 Playwright e2e tests
npm run bench        # benchmark accuracy
npm run build        # production build in dist/
```

First time for browser tests: `npx playwright install chromium`.

## Links

- Live app: https://udworld5-svg.github.io/steplens/
- GitHub repo: https://github.com/udworld5-svg/steplens
- Demo video: `submission/steplens-demo.mp4`
- Screenshots: `submission/shots/01-student-input.png` … `05-teacher-class-view.png`
- Benchmark results: `submission/benchmark-results.json`

## Honest limits

- The 40-sample benchmark was written by the author while building the rules, so 40/40 shows coverage of those patterns, not real-world accuracy. Real student work will score lower.
- StepLens checks whether each line follows from the line before. It does not read word problems and cannot catch a wrong formula that is applied consistently from the first line.
- Out of scope: two or more variables, quadratics and factorising, inequalities, trigonometry, proofs, mixed numbers, three-part ratios, units conversion.
- One step per line. Valid steps that change the solution set (for example squaring both sides) are reported as wrong or as a general step.
- Answers within 0.005 are accepted, so tiny rounding errors are not flagged.
- All data stays in the browser's localStorage; there is no sync between devices.

## AI assistant disclosure

Built solo by Udipta Patgiri (13+) for ConstructEd 2026, with heavy help from an AI coding assistant (Freebuff, based on a large language model). The assistant helped design the misconception library and wrote large parts of the parser, checker, UI, tests, benchmark and demo script. The idea, scope, honesty of the claims and the final submission are the participant's. Full disclosure is in the app ("How it works"), the README and `submission/writeup.md`.
