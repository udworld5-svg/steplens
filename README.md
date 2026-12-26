# StepLens

**Finds the first wrong line in a student's maths working and names the mistake.**

StepLens is a free, offline-first Progressive Web App for school students (classes 6 to 10) and their teachers. A student types their step-by-step working, one step per line. StepLens parses every line, compares each line with the line before it, stops at the **first line that is mathematically wrong**, names the likely **misconception**, explains it in plain words, gives a hint, shows a short worked correction, and asks one practice question to prove the fix. A dashboard tracks mistakes per topic and misconceptions. A teacher view turns students' session summaries into class-level misconceptions and a suggested next lesson.

- Live app: https://udworld5-svg.github.io/steplens/
- Repo: https://github.com/udworld5-svg/steplens
- Demo video: `submission/steplens-demo.mp4` (2:02, 1280x720, H.264, silent with big on-screen captions)
- Hackathon: ConstructEd 2026, theme "Understand and Diagnose", track App / software

No account. No server. No API keys. No paid services. No analytics. No external network calls at runtime.

## Try it

1. Open the live URL (or run it locally, below).
2. Type or paste this into the box, one step per line:

   ```
   5x - 7 = 18
   5x = 18 - 7
   5x = 11
   x = 2.2
   ```

3. Press **Check my working**. StepLens says **"Line 2 is the first wrong step"** and names *Sign error when moving a term across the equals sign*.
4. Answer the quick check (`3x + 5 = 20`). Type `x = 5`. The misconception moves to "reviewed" on the dashboard.
5. Open **Dashboard** and **Teacher**. In Teacher, create a class and press **Load sample students**.

You can also click the example chips under the input box: Sign error, All correct, Brackets, Fractions, Percentage, BODMAS, Triangle area.

## Run it locally

Needs Node 18 or newer.

```bash
npm install
npm run dev            # dev server on http://localhost:5173
npm run build          # production build into dist/
npm run preview        # serve the production build on http://localhost:4173
npm test               # unit tests (Vitest)
npm run test:e2e       # production build + Playwright e2e tests
npm run bench          # benchmark evaluation in Node, writes submission/benchmark-results.json
npm run shots          # 5 submission screenshots (needs the browsers below)
npm run video          # records and encodes submission/steplens-demo.mp4
```

First time only, for the browser tests, screenshots and video:

```bash
npx playwright install chromium
```

## What it supports

| Topic | Example working |
| --- | --- |
| Linear equations in one variable | `2x + 3 = 11` / `2x = 11 - 3` / `2x = 8` / `x = 4` |
| Simplifying algebraic expressions | `3(x + 2) - 4x` / `3x + 6 - 4x` / `-x + 6` |
| Fractions | `1/2 + 1/3` / `3/6 + 2/6` / `5/6` |
| Percentages | `Discount = 20% of 800` / `= 20/100 × 800` / `= 160` |
| Ratio and proportion | `4 : 6` / `= 2 : 3` (two-part ratios) |
| Order of operations (BODMAS) | `2 + 3 × 4` / `2 + 12` / `14` |
| Area and perimeter of simple shapes | `Area = 8 × 5 = 40 cm^2` / `Perimeter = 2 × (8 + 5) = 2 × 13 = 26 cm` |

The input accepts `× ÷ − * / ^ ( )`, decimals, fractions, `%`, the word `of` ("20% of 800"), powers like `5^2`, unicode `²`, implicit multiplication (`2x`, `3(x+1)`, `(x+1)(x-1)`), trailing units (`cm`, `cm^2`, `units`), ratio colons, and labels like `Area =`, `Final price =`, `Step 2:`.

## How it works

### 1. Safe parser (no `eval`)

`src/core/parser.js` is a small tokenizer plus recursive-descent parser. It never calls `eval` or `Function`. Numbers are exact fractions on BigInt (`src/core/rational.js`), so `1/3 + 1/6` is exactly `1/2`.

### 2. Line preparation (`parseLine` in `src/core/checker.js`)

Each non-empty line is cleaned and split on top-level `=`. Rules:

- A leading text label (`Area`, `Final price`, `Price after 20% discount`) before the first `=` is dropped and remembered as a **label**.
- A line whose first `=`-side has no maths symbols but has a multi-letter word is treated as labelled.
- A side that is only a number followed by `%` (`20%`) is read as the answer 20 in percent, not as 0.2.
- A two-part ratio `a : b` is read as `a/b`.
- Units at the end of a side (`cm^2`, `units`, `rupees`) are removed.

### 3. Comparing lines (`analyzeWorking`)

Each line becomes either an **expression** or an **equation**:

- One side: expression.
- Two sides without variables, or with a variable where both sides are identical as functions: an expression chain that must be numerically/algebraically true.
- Two sides with a variable: an equation.
- Three or more sides: every adjacent pair must be equal as functions (checked inside the line, so the first bad link in a chain is reported).

Transition from line *i-1* to line *i*:

- expression → expression: equal as functions (exact linear forms first; numeric sampling for nonlinear expressions such as `x^2`).
- equation → equation: equal solution sets (exact for linear equations in one variable; proportional sampling otherwise).
- A label starts a **new independent calculation**, so labelled lines next to each other are not compared with each other.
- A line that cannot be parsed stops the check with a clear "Line N could not be read as maths" message and is not saved as a session.

Answers rounded to 2 decimal places are accepted (absolute tolerance 0.005). Exact fractions are preferred.

### 4. Diagnosis (`src/core/checker.js`, `src/core/misconceptions.js`)

For the first wrong line, StepLens tries to **reproduce the student's line** from the previous line using a known buggy rewrite. If a rewrite matches, that is the named misconception. Order of checks:

- Expressions: ratio parts shifted → unlike terms combined → BODMAS left-to-right → triangle `1/2` dropped → cancelled added terms → percentage of the wrong base → fraction denominators (added denominators, or numerator not scaled) → subterm rewrites (percent as amount, wrong base, bracket errors, negative distribution, square as double) → arithmetic slip → general "does not follow" step.
- Equations: buggy subterm rewrite on one side → term moved across `=` without changing sign → divide/multiply only one side → wrong inverse operation on the two sides → arithmetic slip → general step.

The note under the verdict always states what the two lines mean, for example: *"Line 2 is not equivalent to line 1. Line 1 means x = 5; line 2 means x = 2.2."*

### 5. Misconception library

18 entries. Each has a name, a plain-language explanation, a hint, a 2–3 step worked correction, and one practice follow-up with an accepted answer and a hint.

| id | Name |
| --- | --- |
| `sign_error_move` | Sign error when moving a term across the equals sign |
| `inverse_operation` | Used the wrong inverse operation on both sides |
| `divide_one_side` | Divided only one side of the equation |
| `multiply_one_side` | Multiplied only one side of the equation |
| `distribute_negative` | Distributed the negative sign wrongly |
| `bodmas_before_brackets` | BODMAS: multiplied before opening the bracket |
| `bodmas_left_to_right` | BODMAS: worked left to right and ignored order |
| `fraction_add_denominators` | Added fractions without a common denominator |
| `fraction_forgot_scale` | Changed the denominator but not the numerator |
| `percent_wrong_base` | Percentage of the wrong base |
| `percent_as_amount` | Treated a percentage as a plain amount |
| `ratio_added_parts` | Added or subtracted the same number from both ratio parts |
| `combine_unlike_terms` | Combined unlike terms |
| `cancel_added_terms` | Cancelled terms that are added, not multiplied |
| `area_forgot_half` | Forgot the 1/2 in the triangle area formula |
| `square_as_double` | Treated a square as multiplying by 2 |
| `arithmetic_slip` | Arithmetic slip |
| `other_error` | Incorrect step that does not follow from the line before |

Follow-up answers are parsed and compared the same way as working (`checkAnswer`), so `x = 5`, `5`, `5.0` are all accepted for "x = 5", and `4 - x` is accepted for `-x + 4`.

### 6. Student dashboard (localStorage)

Saved under `localStorage` key `steplens:v1`: sessions checked, all-correct sessions, daily streak, mistakes per topic, most common misconceptions, and a **review these** list. A misconception stays on the review list until the student answers a follow-up on it correctly after the last mistake. A "Share with your teacher" card produces a JSON summary (name + sessions with topic, ok, firstWrong, misconceptionId; no working text).

### 7. Teacher class view (offline, no server)

- Create a class: a local code like `SL-24FC` is generated and stored on the device.
- Import students by pasting JSON, choosing a file, or pressing **Load sample students** (6 made-up students with 20 sessions).
- The class view shows students, sessions, wrong first steps, the most common misconceptions with counts and number of students affected, per-student top misconceptions, and up to 3 **suggested next lessons** (one per top misconception, using the misconception's topic).
- Export the class as JSON.

Student summary format (array of students, or one object):

```json
[
  {
    "name": "Asha",
    "sessions": [
      { "topic": "linear-equations", "ok": false, "misconceptionId": "sign_error_move" },
      { "topic": "bodmas", "ok": true }
    ]
  }
]
```

### 8. Offline (PWA)

`public/manifest.webmanifest` + `public/sw.js`. The service worker precaches the app shell, the icons, the benchmark JSON, and every hashed JS/CSS file that `dist/index.html` points to. It serves cache-first, with runtime caching for anything else. After the first load the app opens and works with no internet (tested in e2e with `context.setOffline(true)` and a reload).

## Benchmark

`public/benchmark/benchmark.json` has **40 labelled samples** across the 7 topics: 14 fully correct samples and 26 samples with one first wrong line. Each sample has `topic`, `problem`, `steps`, `firstWrong` (1-based, `null` when correct) and `misconception`.

Run `npm run bench` (Node) or press **Run benchmark in this browser** on the "How it works" tab. Results on the current code:

| Measure | Result |
| --- | --- |
| First wrong line correct | 40 / 40 (100.0%) |
| Misconception named (and line right) | 40 / 40 (100.0%) |
| Fully correct samples accepted | 14 / 14 (100.0%) |
| Wrong samples: first wrong line right | 26 / 26 (100.0%) |

**Read this with care.** The 40 samples were **written by the project author** while the diagnosis rules were built. They cover the same patterns the misconception library targets, so 100% is an in-distribution regression check, not an estimate of accuracy on real student work. Real classroom working is messier: unstated steps, crossed-out lines, mixed notation, word-problem setup errors and mistakes that are not in the library will lower both numbers. There is no real-student data in this repo.

## Tests

- **Unit tests** (`tests/unit`, Vitest, 72 tests in 5 files):
  - `parser.test.js` – tokens, precedence, unary minus, implicit multiplication, percent/`of`, unicode, exact rationals, rejection of bad input, no code execution.
  - `algebra.test.js` – expression equality, rounding tolerance, equation equivalence, identities, solving, left-to-right evaluation, subterm replacement, formatting.
  - `checker.test.js` – all-correct working, first-wrong-line index, single-line chains, unreadable lines, labels, units, rounding, ratios, 25 misconception cases, follow-up answer checking, line cleaning, topic detection.
  - `misconceptions.test.js` – every library entry is complete and its expected follow-up answer passes the checker; benchmark only uses known misconception ids.
  - `benchmark.test.js` – benchmark shape (30–40 samples, unique ids, all 7 topics with correct and wrong samples, ≥10 correct samples), and thresholds (first-line accuracy ≥ 95%, misconception accuracy ≥ 90%, correct samples accepted ≥ 90%).
- **End-to-end tests** (`tests/e2e/app.spec.js`, Playwright against the production build, 5 tests):
  1. student flow: wrong line found, misconception named, hint, worked correction, follow-up wrong then right, dashboard updated.
  2. correct working → "All steps correct", a second wrong session, dashboard counts, practise modal, share-summary JSON.
  3. unreadable line message, session not saved.
  4. teacher view: class code, JSON import, counts, misconception table, suggested lesson, sample students, bad JSON error, data survives reload.
  5. offline: benchmark runs in the browser (40/40), service worker installed, offline reload, full student flow offline, benchmark runs offline too.

Last run: **72 unit tests passed, 5 e2e tests passed**.

## Limits and what is out of scope

StepLens checks whether each line follows from the line before it. It is a step checker, not a maths teacher.

- **It does not read the word problem.** A wrong formula that is applied consistently from the first line (for example using the perimeter formula for an area) is not caught unless the numbers stop matching. A wrong final answer to a one-line calculation is caught; a wrong choice of method is not.
- **One variable.** Linear equations and expressions in one variable. Two or more variables in an equation, inequalities, factorising, quadratics (beyond sampling checks), simultaneous equations, trigonometry, proofs, graphs, units conversion, mixed numbers, three-part ratios and geometry reasons are out of scope.
- **One step per line.** Valid steps that change an equation in a way that does not preserve the solution set (squaring both sides, multiplying by a variable, taking reciprocals) are reported as wrong or as a general step.
- **Labels reset the comparison.** A labelled line (`Area = ...`) starts a new independent calculation, so a wrong formula chosen at a label cannot be diagnosed from the line before.
- **Rounding tolerance.** Anything within 0.005 of the right value is accepted, so a small real error (for example `0.333` vs `0.3333`) is not flagged.
- **Diagnosis is a pattern match on the first wrong line.** If no known buggy rewrite reproduces the student's line, StepLens says "arithmetic slip" or a general "does not follow from the line before". It never claims a misconception it could not reproduce.
- **Storage is local.** Progress, follow-ups and classes live in this browser's localStorage. Clearing browser data deletes them. There is no sync between devices; students pass a JSON summary to their teacher.
- **Teacher view.** Import only; it does not connect to students' devices.
- **Not tested on real students.** The benchmark is authored. Usability with students in classes 6–10 has not been measured yet.

## AI assistant disclosure

StepLens was built by **Udipta Patgiri** (solo, 13+) for ConstructEd 2026 with heavy help from an **AI coding assistant** (Freebuff, based on a large language model). The assistant helped design the misconception library, wrote large parts of the parser, checker, tests, benchmark, UI, scripts and demo captions, and helped debug them. All choices about the idea, scope, honest claims and the final submission were made by the participant. The full disclosure is also in the app ("How it works") and in `submission/writeup.md`.

## Project layout

```
index.html                  single page (Check, Dashboard, Teacher, How it works)
src/main.js                 entry point + service worker registration
src/ui/app.js               all screens and flows (plain DOM, no framework)
src/ui/style.css            phone-first styles
src/core/rational.js        exact fractions on BigInt
src/core/parser.js          tokenizer + recursive-descent parser (no eval)
src/core/algebra.js         linear forms, sampling, equivalence, left-to-right eval
src/core/checker.js         line cleaning, transitions, diagnosis, answer check
src/core/misconceptions.js  18 misconceptions with explanation, hint, correction, follow-up
src/core/topics.js          7 topics, examples, topic detection
src/core/storage.js         localStorage profile, streak, summaries
public/sw.js                service worker (offline cache)
public/manifest.webmanifest PWA manifest
public/benchmark/benchmark.json   40 labelled samples
public/icon.svg, icon-192.png, icon-512.png
scripts/evaluate.mjs        benchmark evaluation
scripts/icons.mjs           renders the PNG icons
scripts/screenshots.mjs     the 5 submission screenshots
scripts/video.mjs           records and encodes the demo video
tests/unit/*.test.js        Vitest unit tests
tests/e2e/app.spec.js       Playwright e2e tests
submission/                 write-up, video, screenshots, desc.json, benchmark results
```

## Privacy

No cookies, no analytics, no external fonts or scripts, no server, no sign-up. The only storage is `localStorage` on the user's device. The app makes no network requests at runtime except loading its own files.
