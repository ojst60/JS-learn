# JsLearn

A complete JavaScript course in folders. Each folder is one topic and contains:

| File | Purpose |
|------|---------|
| `README.md` | In-depth notes on the topic. This is your reading material. Read it top to bottom. |
| `index.js` | Every example from the notes, runnable. Run it, read the output, change things, run again. |
| `exercises.js` | Exercises in three tiers: beginner, intermediate, advanced. Write your answers in the file. |

Run any index or exercises file with:

```
node 01-getting-started/index.js
node 01-getting-started/exercises.js
```

Part 1 (01–20) needs no installation. Part 2 (21–30, below) needs `npm install` inside each folder.

Three Part 1 folders work a little differently:

- **18 (browser):** `node 18-dom-and-browser/index.js` starts a local server and prints a URL. Open it; the demo is `app.js`, the exercises are `exercises.html` + `exercises.js`.
- **19 (testing):** the real tests run with `node --test "19-testing-debugging-and-tooling/*.test.js"` (quote the glob).
- **20 (projects):** `node 20-projects/index.js` lists the projects; `node 20-projects/exercises.js <slug>` scaffolds one.

Ask Claude to review your exercises, explain anything in the notes, or go deeper on any point.

## Curriculum

Work through these in order. Each builds on the ones before it.

| # | Folder | What you will be able to do afterwards |
|---|--------|----------------------------------------|
| 01 | [getting-started](01-getting-started/) | Run JS, read errors, use the console, understand statements vs expressions |
| 02 | [values-types-and-variables](02-values-types-and-variables/) | Know every type, declare variables correctly, understand primitives vs references |
| 03 | [numbers-and-math](03-numbers-and-math/) | Do arithmetic safely, round, random, parse, format, use BigInt |
| 04 | [strings](04-strings/) | Build, search, slice, transform and compare text; handle unicode |
| 05 | [operators-and-coercion](05-operators-and-coercion/) | Predict what any expression evaluates to, including the weird ones |
| 06 | [control-flow](06-control-flow/) | Branch and loop with if, switch, for, while, for...of, for...in |
| 07 | [functions](07-functions/) | Write every kind of function, use parameters, recursion, higher-order functions |
| 08 | [scope-and-closures](08-scope-and-closures/) | Understand where variables live, hoisting, TDZ, closures |
| 09 | [arrays](09-arrays/) | Use every array method, sort correctly, reduce, copy, destructure |
| 10 | [objects](10-objects/) | Model data with objects, copy, iterate, JSON, descriptors, freeze |
| 11 | [this-prototypes-and-classes](11-this-prototypes-and-classes/) | Know what `this` is in any context, prototype chain, classes, inheritance |
| 12 | [error-handling](12-error-handling/) | Throw, catch, create custom errors, write robust code |
| 13 | [asynchronous-javascript](13-asynchronous-javascript/) | Event loop, callbacks, promises, async/await, fetch |
| 14 | [modules-and-npm](14-modules-and-npm/) | Split code across files, use ESM and CommonJS, manage packages with npm, Yarn and pnpm |
| 15 | [iterators-generators-and-symbols](15-iterators-generators-and-symbols/) | Build iterable objects, generators, lazy sequences, symbols |
| 16 | [maps-sets-dates-and-json](16-maps-sets-dates-and-json/) | Map, Set, WeakMap, Date handling, deep JSON |
| 17 | [regular-expressions](17-regular-expressions/) | Match, validate, extract and replace text with regex |
| 18 | [dom-and-browser](18-dom-and-browser/) | Select and change page elements, handle events, fetch and store in the browser |
| 19 | [testing-debugging-and-tooling](19-testing-debugging-and-tooling/) | Write tests, use the debugger, lint and format |
| 20 | [projects](20-projects/) | Build complete programs that combine everything |

## Part 2: the professional stack

Part 1 is the language. Part 2 is the libraries, frameworks and tools real-world production front-ends are built with. Same format: `README.md` notes, runnable `index.js`, tiered `exercises.js`. Two differences: each folder has its own `package.json`, so run `npm install` inside it once before `node index.js`; and `index.js` is a **runner** that builds, tests or serves the folder's real project and prints evidence, so read its output next to the notes.

| #   | Folder                                                                                       | What you will be able to do afterwards                                                                                                    |
| --- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 21  | [typescript](21-typescript/)                                                                 | Type any JavaScript: strict mode, generics, utility types, narrowing, `unknown` vs `any`, declaration files, tsconfig, Node type stripping |
| 22  | [react](22-react/)                                                                           | Build components with hooks, context, routing, forms, lists, lazy loading, error boundaries, SSR + hydration, PropTypes/TS                 |
| 23  | [redux](23-redux/)                                                                           | Model app state with plain Redux, redux-actions, thunks, Redux Toolkit slices, selectors; test stores and connected components             |
| 24  | [testing-jest-vitest-testing-library](24-testing-jest-vitest-testing-library/)               | Write unit, hook and component tests with mocks, fake timers, snapshots, coverage thresholds; the same in Vitest                         |
| 25  | [e2e-playwright](25-e2e-playwright/)                                                         | Write end-to-end tests with fixtures, page objects, network mocking, API tests, accessibility and visual checks, parallel-safe data       |
| 26  | [node-servers-express-ssr](26-node-servers-express-ssr/)                                     | Build an Express server: middleware, routing, auth cookies, caching, EJS, React SSR, graceful shutdown, supertest-style tests             |
| 27  | [build-tooling-webpack-babel-rollup](27-build-tooling-webpack-babel-rollup/)                 | Configure Webpack 5, Babel + browserslist + core-js, Rollup for libraries, esbuild; prove hashing, splitting, tree-shaking, polyfills     |
| 28  | [analytics-datalayer-and-third-party-scripts](28-analytics-datalayer-and-third-party-scripts/) | Build a validating data layer with TypeBox schemas, consent gating, GTM, an event bridge, `sendBeacon` transport, hashed identity, vitals |
| 29  | [professional-workflow-git-lint-ci-docker](29-professional-workflow-git-lint-ci-docker/)     | Use Git well, workspaces + Turborepo, ESLint 9 flat config, Prettier, Husky + lint-staged, Conventional Commits, GitHub/Azure CI, Docker |
| 30  | [legacy-knockout-requirejs-amd](30-legacy-knockout-requirejs-amd/)                           | Read, test and migrate legacy Knockout + RequireJS/AMD code, including the Knockout ↔ React bridge used by the cart page                   |

Part 2 notes:

- **22, 23, 27, 28** also have a browser demo: `npm run serve` (or `node serve.js`) prints a URL after the runner has built it.
- **24** runs Jest and Vitest suites (`npm test`, `npm run test:vitest`); **25** runs Playwright (`npx playwright test`, browsers install on first `npm install`); **26** runs `node --test "tests/*.test.js"` (quote the glob: a bare folder resolves to `index.js`).
- **29** is a real monorepo; its runner creates and deletes a throwaway `.git` folder to demonstrate hooks, and it formats its own files with Prettier, so expect those files to be touched.
- Every runner was verified green before being handed over. If one fails for you, the first suspects are Node version (24 is what everything was built on) and a missing `npm install`.

## Interactive site (topics 01–04)

`site/` turns topics 01 to 04 into web pages. Each page carries the full notes, plus activities ordered by the ICAP framework (passive → active → constructive → interactive): runnable examples, H5P quizzes, flashcards and essays, predict-then-run tasks, browser-tested code challenges, and discussion prompts for Claude built from your own answers. Run `cd site && npm install && node build.mjs && node serve.mjs`, then open http://localhost:4180. See `site/README.md`.

## Two layers in every topic

Every README has two parts, and says where the second begins in a "How this topic is organised" paragraph near the top:

- **Foundations** (the numbered sections up to the first cheat sheet and exercises): everything you need to use the topic well in real projects.
- **Expert layer** (from the `# Expert layer` heading): how the tools really work inside, version differences that matter in real-world code, failure modes reproduced with their exact error messages, security, performance measured on this machine, migration paths, an expert cheat sheet and expert exercises (numbered after the foundation ones).

The expert material is backed by runnable labs, usually in a `deep/` folder, which the topic's runner executes after the foundation examples. Every quoted output in an expert section comes from those labs, so when a library changes behaviour, the lab output will show it. A few runners include a benchmark step that takes up to a minute; `SKIP_BENCH=1 node index.js` skips it. Timings are one run on one machine: compare rows with each other, not with production.

## How to study each topic

1. Read the README once without running anything.
2. Run `index.js`. Match each output line to the notes. If something surprises you, that is the thing to learn.
3. Read the README again. Now it will make more sense.
4. Do the beginner exercises. Then intermediate. Then advanced. Do not skip tiers.
5. Ask Claude to review. Be honest about what you did not understand.
6. Only then move to the next topic.
7. Come back for the expert layer once the foundations of a topic feel easy; a good moment is after finishing the foundations of every topic in that Part. Read it next to the lab output, then do the expert exercises.

## Conventions used in the notes

- `// -> value` in a code comment means "this expression evaluates to value".
- `// prints: text` means "this line prints text to the terminal".
- `// Error: ...` means "this line throws an error".
- **Gotcha** blocks mark things that surprise almost everyone.
