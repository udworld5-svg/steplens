# StepLens: find the first wrong step

**ConstructEd 2026 · Theme: Understand and Diagnose · Track: App / software**
**Built solo by Udipta Patgiri (13+), with AI coding assistant help (disclosed below).**

- Live app: https://udworld5-svg.github.io/steplens/
- Code: https://github.com/udworld5-svg/steplens
- Demo video: `submission/steplens-demo.mp4` (2:02, 1280x720, silent with large captions)

---

## Inspiration

Every student who has done maths homework knows this feeling. You get the answer wrong, you look at the last line, and you still do not know where it went wrong. You did not decide to make a mistake. You followed a rule that was slightly wrong: you moved a term across the equals sign without changing its sign, you added the tops and the bottoms of two fractions, or you worked left to right and ignored BODMAS.

Teachers see this every day too. A teacher with thirty answer books sees thirty wrong answers. They do not have time to find the first wrong step in each one and count which misconception is behind it.

Most maths apps mark the final answer. Some show full solutions. Very few tell a student, or a teacher, **which line went wrong first and why**. That gap is the idea behind StepLens: a small app that reads a student's working, stops at the first wrong line, and names the misconception like a teacher would.

For ConstructEd 2026 the theme was "Understand and Diagnose", so I picked a problem where diagnosis is the whole point.

## What it does

1. **Student input.** The student types or pastes their working, one step per line. They pick a topic, or StepLens detects it. Seven topics are supported: linear equations in one variable, simplifying algebraic expressions, fractions, percentages, ratio and proportion, order of operations (BODMAS), and area/perimeter of simple shapes.
2. **First wrong line.** Each line is parsed safely and compared with the line before it. StepLens stops at the first line that does not follow and says, for example, **"Line 2 is the first wrong step"**. The wrong line is marked in the list, earlier lines get a tick, and later lines are left unjudged.
3. **Diagnosis.** StepLens names the specific misconception, explains it in plain English, gives a hint on request, and shows a short worked correction (2–3 steps). It also states what the two lines mean, for example: *"Line 1 means x = 5; line 2 means x = 2.2."*
4. **Follow-up check.** One short practice question on the same misconception. The answer is parsed and checked live. A right answer marks the misconception as reviewed.
5. **Student dashboard.** Sessions checked, all-correct sessions, daily streak, mistakes per topic, most common misconceptions, and a "review these" list that keeps a misconception until the student proves the fix. Everything is saved in the browser (localStorage) and works offline. A "Share with your teacher" card copies a small JSON summary.
6. **Teacher class view.** A teacher creates a class code on their own device (no server), imports students' session summaries as JSON (paste, file, or a sample class), and sees the class's most common misconceptions with counts, how many students each affects, and up to three suggested next lessons.
7. **Offline PWA.** After the first load the app opens with no internet. No account, no server, no API keys, no analytics, no external calls at runtime.

## How it was built

**Stack:** plain HTML, CSS and JavaScript modules with Vite for building; no UI framework, no backend. Tests use Vitest (unit) and Playwright (end to end). The production build is deployed to GitHub Pages with a relative base path, so it works at a domain root or under `/steplens/`.

**The checker** is the heart of the project (`src/core/checker.js`, `parser.js`, `algebra.js`, `rational.js`):

- **A real parser, no `eval`.** A tokenizer and recursive-descent parser handle numbers, one-letter variables, `+ - * / ^`, brackets, unary minus, implicit multiplication (`2x`, `3(x+1)`, `(x+1)(x-1)`), percentages and the word `of` ("20% of 800"). Numbers are exact fractions on BigInt, so there is no floating-point drift.
- **Line cleaning.** Each line is tidied: `× ÷ −` become `* / -`, `²` becomes `^2`, trailing units like `cm^2` are removed, two-part ratios with `:` are read as fractions, and labels like `Area =` or `Final price =` are set aside. A label starts a new independent calculation, so the line before a label is not compared with it. A whole side written as `20%` is read as the answer 20 percent, not 0.2.
- **Comparing lines.** Expressions are compared as functions: exact linear forms first, with numeric sampling for nonlinear expressions like those using powers. Equations are compared by solution set (exact for linear equations in one variable). Lines without variables must simply be true. A line with three or more `=` parts is checked link by link, so the first bad link inside a line is reported.
- **Finding the first wrong line.** StepLens walks the lines in order and stops at the first transition that is not valid. Nothing after it is judged.
- **Diagnosis by reproducing the mistake.** For the first wrong line, StepLens tries to rebuild the student's line from the previous line using a list of known buggy rewrites: move a term without flipping its sign, divide only one side, use the wrong inverse operation, distribute a negative wrongly, multiply before the bracket, evaluate left to right, add denominators, forget to scale a numerator, use the wrong percentage base, treat a percent as a plain amount, shift ratio parts, combine unlike terms, cancel an added term, drop the ½ in a triangle area formula, or treat a square as times two. If one of these rewrites produces exactly the student's line, that is the named misconception. If none does, StepLens says "arithmetic slip" or a general "does not follow from the line before". It never names a misconception it could not reproduce.

**The interface** is a single page with four tabs (Check, Dashboard, Teacher, How it works), built with plain DOM and mobile-first CSS. It uses large tap targets, visible focus outlines, ARIA live regions for results, and text labels next to colour. No external fonts or scripts are loaded.

**Offline:** a service worker precaches the app shell, the icons, the benchmark file and every hashed JS/CSS file referenced by `index.html`, then serves cache-first. I had to debug a real cache bug here: the preview server sends `Vary: Origin`, so module-script and stylesheet requests with `crossorigin` missed the cache. The fix is `ignoreVary` on cache matches, and the e2e test now reloads the page offline and runs a full check.

**Smaller things I chose:** answers rounded to 2 decimal places are accepted within 0.005; a "review" item is cleared by a correct follow-up after the last mistake; the teacher's sample class is clearly made-up data; the class view stores everything on the teacher's device and imports JSON rather than syncing.

## The misconception library

There are 18 entries in `src/core/misconceptions.js`. Each has a name, a plain-language explanation, a hint, a 2–3 step worked correction and one practice follow-up with an accepted answer and a hint.

| id | Name | Where it shows up |
| --- | --- | --- |
| `sign_error_move` | Sign error when moving a term across the equals sign | `5x - 7 = 18 → 5x = 18 - 7` |
| `inverse_operation` | Used the wrong inverse operation on both sides | `x/4 = 3 → x = 3 - 4`, `3x = 12 → x = 36` |
| `divide_one_side` | Divided only one side of the equation | `3x = 15 → x = 15` |
| `multiply_one_side` | Multiplied only one side of the equation | `x/3 = 4 → x = 4` |
| `distribute_negative` | Distributed the negative sign wrongly | `-(x - 5) + 2x → -x - 5 + 2x` |
| `bodmas_before_brackets` | BODMAS: multiplied before opening the bracket | `2 × (3 + 4) → 2 × 3 + 4` |
| `bodmas_left_to_right` | BODMAS: worked left to right and ignored order | `2 + 3 × 4 → 20` |
| `fraction_add_denominators` | Added fractions without a common denominator | `1/2 + 1/3 → 2/5` |
| `fraction_forgot_scale` | Changed the denominator but not the numerator | `1/2 + 1/4 → 2/4` |
| `percent_wrong_base` | Percentage of the wrong base | `10/50 × 100 → 10/60 × 100` |
| `percent_as_amount` | Treated a percentage as a plain amount | `800 - 20% of 800 → 800 - 20` |
| `ratio_added_parts` | Added or subtracted the same number from both ratio parts | `4 : 6 → 3 : 5` |
| `combine_unlike_terms` | Combined unlike terms | `7 + 2x → 9x`, `7x - 3 → 4x` |
| `cancel_added_terms` | Cancelled terms that are added, not multiplied | `(6x + 3)/3 → 2x` |
| `area_forgot_half` | Forgot the 1/2 in the triangle area formula | `1/2 × 8 × 5 → 8 × 5` |
| `square_as_double` | Treated a square as multiplying by 2 | `3.14 × 5^2 → 3.14 × 10` |
| `arithmetic_slip` | Arithmetic slip | `4x = 20 → x = 7`, `12 + 8 × 3 → 46` |
| `other_error` | Incorrect step that does not follow from the line before | fallback |

## Benchmark accuracy, and its limits

`public/benchmark/benchmark.json` has **40 labelled samples** across the 7 topics: 14 fully correct workings and 26 with one first wrong line. Each sample has the problem, the steps, the expected first wrong line (1-based, or `null`) and the expected misconception. The same check runs in Node (`npm run bench`) and in the browser ("How it works" → Run benchmark).

Current results:

| Measure | Result |
| --- | --- |
| First wrong line correct | 40 / 40 (100.0%) |
| Misconception named (line also right) | 40 / 40 (100.0%) |
| Fully correct samples accepted | 14 / 14 (100.0%) |
| Wrong samples: first wrong line right | 26 / 26 (100.0%) |

**What these numbers do not mean.** All 40 samples were written by me (with my AI assistant) while I was building the diagnosis rules. They use the same misconception patterns that the library targets. So 100% is a coverage and regression check on my own data. It is **not** an estimate of accuracy on real student work. On real homework I expect both numbers to be clearly lower, because real working has unstated steps, crossed-out lines, mixed notation, word-problem setup errors and mistakes that are not in the library. I have not tested StepLens with real students yet, and I say so in the app next to the numbers.

**Limits I state plainly in the app and README:**

- StepLens checks whether each line follows from the line before. It does not read the word problem. A wrong formula that is applied consistently from the first line (for example perimeter instead of area) is not caught unless the numbers stop matching.
- Supported: arithmetic, fractions, percentages, two-part ratios, order of operations, linear expressions and equations in one variable, and simple powers such as `r^2` in area formulas.
- Out of scope: equations with two or more variables, factorising, quadratics, simultaneous equations, inequalities, trigonometry, proofs, units conversion, mixed numbers, three-part ratios and graphs.
- One step per line. A valid step that changes an equation in a way that does not preserve the solution set (squaring both sides, multiplying by a variable) is reported as wrong or as a general step.
- Answers within 0.005 of the right value are accepted, so tiny rounding errors are not flagged.
- When no known buggy rewrite reproduces the line, StepLens says "arithmetic slip" or a general step instead of guessing a misconception.
- A labelled line starts a new calculation, so the line before a label is not compared with it.
- Data lives in the browser's localStorage. Clearing browser data deletes it. There is no sync between devices.

## How AI assistants were used

The ConstructEd rules allow AI assistants if I disclose it. I used an AI coding assistant (**Freebuff**, based on a large language model) heavily throughout this project, and I want to be clear about what that means:

- **Idea and scope:** I chose the problem (finding the first wrong step and naming the misconception), the theme fit, the topics, the idea of the misconception library and the follow-up check, and the rule that StepLens must never name a misconception it cannot reproduce.
- **AI help:** the assistant helped me design the list of misconceptions, wrote large parts of the parser, equivalence checker, diagnosis rules, misconception text, UI, tests, benchmark set, build scripts, screenshots and demo video script, and helped me debug them (for example, a cache bug where offline reloads missed the JS and CSS files).
- **Checks and honesty:** I ran and reviewed the tests, checked the app in the browser, and decided what claims to make. I insisted on honest limits next to the benchmark numbers and in the README.
- **What I can explain:** how a line is parsed, why `2x + 3 = 11` and `2x = 8` are equivalent (same solution set), how the checker finds the first wrong line, and how a buggy rewrite is matched to name a misconception.

This disclosure also appears inside the app on the "How it works" tab and in the README. I did not copy code from other projects.

## What is tested

- **72 unit tests** (Vitest, 5 files): parser, exact rationals, equivalence checker, answer checking, 25 misconception diagnosis cases, line cleaning, topic detection, misconception library completeness, and benchmark shape and accuracy thresholds.
- **5 end-to-end tests** (Playwright, production build): student flow with follow-up and dashboard update; correct working plus fractions session, review list, practise modal and share summary; unreadable line; teacher view with class code, JSON import, counts, suggested lessons, sample class, bad JSON and reload; offline benchmark, service worker, offline reload, full offline check and offline benchmark.
- I ran `npm test`, `npm run test:e2e` and `npm run bench` before submitting: all passed.

## What is next

1. **Test with real students.** Run a small trial in a class 8–10 classroom, collect anonymised working samples, see where StepLens is wrong, and publish a second benchmark with real data.
2. **Word-problem setup checks.** Add a small set of problem types (percentage change, discount, ratio sharing, area/perimeter) where StepLens reads the question too and can check the chosen method, not only the steps.
3. **More topics and better diagnosis.** Quadratic expansion and factorising, inequalities, three-part ratios, and "difference of two squares".
4. **Class sharing without a server.** Let a teacher import several students' summaries from a folder or QR code, and export a printable misconception report.
5. **Accessibility and languages.** Screen-reader walkthrough, larger text mode, and a Hindi interface option for Indian classrooms.
6. **A proper mobile install flow.** Add an "Install app" button and test on low-end Android phones.

## What I learned

- **Diagnosis is harder than checking.** Saying "this line is false" is easy once you have a parser. Saying *why* a student wrote it needs me to model the wrong rule the student used, and to be honest when I cannot.
- **A parser must be forgiving in the right places.** Students write `×`, `÷`, `20% of 800`, `Area = 8 × 5 = 40 cm^2`, and `4 : 6 = 2 : 3`. Handling those cleanly took more thought than the algebra.
- **A benchmark on your own data is not proof.** The 40/40 result only shows that my rules handle the cases I thought of. I now write the limits next to the numbers.
- **Offline is not automatic.** Service workers, cache matching and `Vary` headers have real edge cases. Testing an offline reload found a bug that a normal test would have missed.
- **Small, honest tools can still be useful.** A 100 KB app with no account and no server can tell a student something a full solution page cannot: where it went wrong first.

Thanks for reading. Try it at https://udworld5-svg.github.io/steplens/.
