# 29. Professional Workflow: Git, Packages, Monorepos, Linting, Formatting, Hooks, CI, Docker, Releases

**What you will learn:** everything around the code that makes a team productive and a deploy safe: Git beyond add/commit (the object model, branching strategies, rebase, bisect, reflog, hooks), npm/Yarn/pnpm and lockfiles, semver, publishing, workspaces and Turborepo, ESLint 9 flat config with the common plugins, Prettier and EditorConfig, Husky + lint-staged + Conventional Commits, CI on GitHub Actions and Azure Pipelines, multi-stage Docker images, release automation, environment configuration, supply-chain hygiene, and the human side (pull requests, reviews, ownership). This folder is itself a small monorepo; `node index.js` runs the tools for real, including a throwaway Git repository to show hooks rejecting bad commits.

**Why it is here:** a typical set of production front-end repos contains dozens of Babel configs, legacy `.eslintrc` files plus a few ESLint 9 flat configs, `lint-staged` + `husky` in ten `package.json`s, `.prettierrc` everywhere, `.nvmrc` pinned to Node, Yarn lockfiles, `Dockerfile.ci` multi-stage builds with per-workspace stages, and `pipelines/azure-pipelines-*.yml` for translations, Playwright visual snapshots and a monthly Snyk run. Every one of those is explained below.

**Prerequisites:** topics 01–28. Git must be installed (it is: 2.39). Docker is optional (not installed on this machine; the Dockerfile is still checked).

**Files:**

| Path                                           | Purpose                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`                                 | monorepo root: `workspaces`, scripts, `packageManager`, `engines`                                 |
| `packages/format/`                             | a publishable library (`@demo/format`) with `exports`, `files`, tests                             |
| `apps/web/`                                    | an app that depends on the library; esbuild bundles it for Docker                                 |
| `turbo.json`                                   | task graph: `build` depends on dependencies' builds; `test` on `build`                            |
| `eslint.config.js`                             | ESLint 9 flat config: recommended, React, hooks, a11y, TypeScript, Prettier                       |
| `.prettierrc`, `.prettierignore`               | formatting rules, modeled on real projects                                                        |
| `.editorconfig`, `.nvmrc`                      | editor whitespace rules; Node version for `nvm use`                                               |
| `lint-staged.config.js`                        | what runs on staged files at commit                                                               |
| `.husky/pre-commit`, `.husky/commit-msg`       | the Git hooks (Husky layout)                                                                      |
| `hooks/commit-msg.js`                          | a small (38-line) Conventional Commits check (commitlint in production)                           |
| `.github/workflows/ci.yml`                     | GitHub Actions: matrix, cache, artifacts, Docker build                                            |
| `azure-pipelines.yml`                          | the same pipeline in Azure DevOps YAML with stages and a deployment                               |
| `Dockerfile`, `.dockerignore`                  | multi-stage image: deps → build → non-root runtime                                                |
| `fixtures/`                                    | a deliberately bad JSX file and an unformatted file for the demos                                 |
| `index.js`                                     | runs everything and checks the results                                                            |
| `exercises.js`                                 | the exercise list (most are done in the terminal)                                                 |
| `deep/git-objects.mjs`, `deep/git-history.mjs` | expert labs: Git's object database by hand; history surgery (§15–§16)                             |
| `deep/npm-internals.mjs`                       | lockfile anatomy, semver, `npm ci` drift, peer conflicts, npm 11's install-script policy (§17)    |
| `deep/eslint-deep.mjs`                         | a custom rule with RuleTester, flat-config matching, timing, typed linting, ESLint 10 (§18)       |
| `deep/turbo-ci-docker.mjs`                     | Turborepo task hashes, a CI audit, commit rules vs commitlint, the Docker build context (§19–§21) |
| `deep/lib/sh.mjs`                              | lab helpers: throwaway directories, a deterministic `git`, commands that never throw              |

**Setup, once:**

```
cd 29-professional-workflow-git-lint-ci-docker
npm install
node index.js            # sections 1–7, then 8: the expert labs (about a minute)
```

`package.json` also installs, for the labs only: ESLint 10 under the alias `eslint10`, `@commitlint/cli` with `@commitlint/config-conventional`, and `@balena/dockerignore`.

**How this topic is organised:** §1–§14 are the foundations, with the exercise list in `exercises.js`. §15–§23 are the expert layer: Git's object database and history surgery, npm's lockfile, ranges and install-script policy, ESLint internals, what Turborepo hashes, auditing CI and commit rules, and the Docker build context. Measured with Git 2.39, npm 11.19, ESLint 9.39 and 10.15, Turborepo 2.11, Node 24.

---

## 1. Git

### 1.1 The model

Git stores **snapshots**, not diffs. Four object types live in `.git/objects`: **blobs** (file contents), **trees** (directories: names → blobs/trees), **commits** (a tree + parent commit(s) + author/committer + message) and annotated **tags**. Every object is addressed by the SHA-1 of its content, so identical files are stored once and history cannot be altered without changing every later hash.

Three places your changes can be: the **working tree** (files on disk), the **index** / staging area (what the next commit will contain), and **HEAD** (the commit you are on). `git add` copies working-tree content into the index; `git commit` turns the index into a commit. `git status` shows the differences between the three; `git diff` compares working tree to index, `git diff --staged` index to HEAD.

A **branch** is a 41-byte file containing a commit hash. Creating one is free; committing moves the pointer. **HEAD** points at a branch (normally) or directly at a commit ("detached"). **Remotes** are other copies of the repository; `origin/main` is a remote-tracking branch, your last known position of `main` on `origin`. `git fetch` updates those pointers without touching your branches; `git pull` is fetch + merge (or rebase with `--rebase`).

### 1.2 Daily commands, properly

```
git switch -c feature/cart-total           # new branch from HEAD (older: checkout -b)
git add -p                                 # stage hunks interactively: review your own diff first
git commit -m "feat(cart): show total with delivery"
git fetch origin && git rebase origin/main # replay your commits on the latest main
git push -u origin feature/cart-total       # -u sets upstream so later `git push` just works
git log --oneline --graph --decorate -20   # read history as a graph
git show HEAD~2                            # a commit: message + diff
git blame -w -C src/total.js               # who changed each line (ignore whitespace, follow copies)
git stash push -m "wip"  /  git stash pop  # park uncommitted work
git restore src/file.js                    # discard working-tree changes to a file
git restore --staged src/file.js           # unstage
git reset --soft HEAD~1                    # undo last commit, keep changes staged
git reset --hard origin/main               # make branch identical to remote (destroys local changes)
git reflog                                 # every position HEAD had: the undo log for "I lost my commits"
git cherry-pick <sha>                      # copy one commit onto the current branch
git worktree add ../hotfix main            # a second working tree for a parallel task
```

### 1.3 Merge vs rebase

**Merge** creates a commit with two parents and preserves exactly what happened; history gets non-linear. **Rebase** rewrites your commits on top of another base: new hashes, linear history, easier to read and bisect. Rule: **rebase your own unpushed/unshared branches; never rebase a branch others have based work on** (their history diverges from yours). Teams typically rebase feature branches onto `main` and then **squash-merge** or **merge --no-ff** through a pull request. `git rebase -i` lets you reorder, squash, reword and drop commits before review; `git commit --fixup <sha>` + `git rebase -i --autosquash` streamlines that.

**Conflicts** happen when both sides changed the same lines. Git marks them in the file:

```
<<<<<<< HEAD
const total = subtotal + delivery;
=======
const total = subtotal + shipping;
>>>>>>> feature/rename
```

Edit to the correct content, remove the markers, `git add`, then `git rebase --continue` or `git commit`. `git mergetool`/your editor's 3-way view shows base/ours/theirs. `git rerere` records resolutions so repeated conflicts resolve automatically.

### 1.4 Finding things

- `git log -S "formatPrice" --oneline` finds commits that added/removed a string; `-G regex` for regex matches; `-- path` limits to a path; `--author`, `--since`.
- `git bisect start; git bisect bad; git bisect good v1.2.0; git bisect run npm test` binary-searches for the commit that broke a test, automatically. Needs small commits with meaningful messages to be useful.
- `git blame` then `git show <sha>` to read the why. If blame points at a formatting commit, use `--ignore-rev` or a `.git-blame-ignore-revs` file (teams add their "ran Prettier on everything" commit there).

### 1.5 Hooks

Scripts in `.git/hooks` (or wherever `core.hooksPath` points) that Git runs at events: `pre-commit` (abort with non-zero exit), `prepare-commit-msg`, `commit-msg` (receives the message file path), `pre-push`, `post-merge`, `post-checkout`. `.git` is not versioned, so hooks are not shared by default; **Husky** solves that by setting `core.hooksPath` to a committed `.husky/` folder on `npm install` (via the `prepare` script). `index.js` does the same by hand (§6). Hooks can be bypassed with `--no-verify`, so CI must run the same checks.

### 1.6 Branching strategies and pull requests

- **Trunk-based** development: short-lived branches (hours to a couple of days), merged to `main` behind feature flags; `main` is always releasable. In Azure Pipelines that is `trigger: main`, `pr: main`.
- **GitFlow** (develop/release/hotfix branches) suits versioned, infrequent releases; it is heavier than most web teams need.
- **Pull requests**: small (ideally under ~400 changed lines), one purpose, a description that says _why_ and how to test, CI green before review, review within a day. Branch protection requires reviews and passing checks; **CODEOWNERS** auto-requests the owning team (`/analytics/ @acme/web-analytics`). Review for correctness, tests, accessibility, analytics events, bundle size, i18n, security; let the linter and formatter handle style.
- Commit messages follow **Conventional Commits** (§5) so tooling can generate changelogs and versions.

### 1.7 `.gitignore` and large files

Ignore generated and machine-specific files (`node_modules`, `dist`, `coverage`, `.env`, `.turbo`, editor folders). Patterns: `dir/` (directory), `*.log`, `!keep.log` (negate), `**/tmp`. A committed file is not affected until `git rm --cached`. Never commit secrets; if one slips in, rotate it (history keeps it forever even after a force-push). Large binaries belong in Git LFS or an artifact store.

---

## 2. Packages and package managers

### 2.1 `package.json` fields that matter

- `name` (scoped: `@demo/format`), `version` (semver), `private: true` (refuse to publish), `description`, `license`.
- `type: "module"` makes `.js` files ESM (topic 09).
- `main`/`module`/`exports`: entry points. `exports` is authoritative and can map subpaths and conditions (`import`/`require`/`types`/`browser`); anything not exported cannot be imported by consumers.
- `files`: what `npm publish` includes (plus `package.json`, `README`, `LICENSE`). `npm pack --dry-run` shows the exact list; `index.js` prints it: `src/` without tests.
- `scripts`: `npm run x`; `pre`/`post` scripts run automatically (`pretest`), and lifecycle scripts run on install (`prepare` after a local install and before publish, `postinstall` after any install: a supply-chain risk, hence `npm ci --ignore-scripts` in the Dockerfile).
- `dependencies` (needed at runtime by consumers), `devDependencies` (build/test only), `peerDependencies` (the consumer provides them: React for a component library), `optionalDependencies`, `overrides` (force a transitive version to patch a vulnerability).
- `engines` (`node >=22`), `packageManager` (`npm@11.19.0`; Corepack enforces it when enabled; Turborepo reads it), `browserslist` (topic 27), `workspaces` (§3).

### 2.2 Semver

`MAJOR.MINOR.PATCH[-prerelease][+build]`. Patch: bug fixes; minor: backwards-compatible features; major: breaking changes. Ranges: `^1.2.3` = `>=1.2.3 <2.0.0`; `~1.2.3` = `>=1.2.3 <1.3.0`; for `0.x`, `^0.2.3` allows only `0.2.x` (0.x minors are treated as breaking); prereleases (`1.1.0-beta.1`) never satisfy a range that does not mention a prerelease; `1.0.0-alpha < 1.0.0-alpha.1 < 1.0.0-beta < 1.0.0-rc.1 < 1.0.0`. `index.js` §7 prints these with the `semver` package. Libraries should follow semver strictly; applications pin exact versions via the lockfile anyway.

### 2.3 Lockfiles and reproducible installs

`package-lock.json` (npm), `yarn.lock` (Yarn), `pnpm-lock.yaml` (pnpm) record the exact resolved version and integrity hash of every package in the tree. Commit the lockfile. `npm install` updates it when ranges allow; **`npm ci`** installs exactly the lockfile and fails if it disagrees with `package.json`: use `ci` in CI and Docker (`yarn install --frozen-lockfile` is the Yarn equivalent). Integrity hashes mean a tampered tarball fails to install.

### 2.4 npm vs Yarn vs pnpm

- **npm** ships with Node; workspaces, `overrides`, `npm ci`, `npx`.
- **Yarn 1 (classic)** is still common in existing codebases (`yarn.lock`, `--frozen-lockfile`, `yarn --cwd folder script`); fast and stable but unmaintained except for fixes. **Yarn Berry** (2+) adds Plug'n'Play and `workspace:` protocol.
- **pnpm** uses a content-addressable store and symlinked, strict `node_modules` (no phantom dependencies: you can only import what you declared). Fastest installs, great for monorepos.
  All three read `package.json`; switching is mostly lockfile conversion. Do not mix lockfiles in one repo.

### 2.5 Private registries and auth

A common pattern: the Dockerfile copies an `.npmrc` produced by an npm-config image using an Azure Artifacts personal access token. That is how scoped packages (`@acme/*`) resolve to Azure Artifacts: `.npmrc` maps `@acme:registry=https://pkgs.dev.azure.com/...` and holds the token (never commit it; CI injects it; `--mount=type=secret` is the modern Docker way).

### 2.6 Dependency hygiene

`npm outdated`, `npm audit` (advisories against the lockfile), Snyk (your monthly pipeline opens fix PRs labelled "security"), Renovate/Dependabot for automated update PRs grouped by type. Review changelogs for majors; prefer upgrading often in small steps. Pin exact versions in applications if you need determinism beyond the lockfile; keep ranges in libraries so consumers can dedupe.

---

## 3. Monorepos: workspaces and Turborepo

**Workspaces** let one repository hold several packages that depend on each other by name. `"workspaces": ["packages/*", "apps/*"]` makes `npm install` at the root install everything once and **symlink** `node_modules/@demo/format` to `packages/format` (`index.js` proves it). Edits are visible immediately, no publishing. Scripts: `npm run test --workspaces --if-present`, `npm run build -w apps/web`, `npm i lodash -w apps/web`.

Workspaces only solve installation. **Task orchestration** across packages is the job of Turborepo (or Nx, Lerna, Moon):

```json
{
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "test": { "dependsOn": ["build"], "outputs": [] }
  }
}
```

`^build` = "my dependencies' build first". Turbo hashes each task's inputs (source files, dependencies, env vars you declare, the lockfile) and caches outputs + logs; a rerun with nothing changed replays from cache in milliseconds (`FULL TURBO` in `index.js`). Remote caching shares that across CI and laptops. `--filter=@demo/web...` runs a package and its dependencies; `--filter=...[origin/main]` runs only what changed since main (needs full git history: `fetchDepth: 0` / `fetch-depth: 0` in CI). Turbo 2 requires a `packageManager` field.

Some apps are monorepos by folder (`react-app`, `ko-client`, `server`, `shared`) with per-folder lockfiles and `yarn --cwd` scripts, orchestrated by the root `package.json` and the Dockerfile's parallel stages rather than by workspaces. Both approaches work; workspaces + Turbo give you one install, one lockfile and caching.

When **not** to monorepo: unrelated release cadences, different languages/toolchains, or when the repository would be too large for fast clones (Git is per-repo; a huge history slows everyone).

---

## 4. ESLint

ESLint finds **bugs and bad patterns** (unused variables, `==`, hooks called conditionally, missing `alt`); it is not a formatter. ESLint 9's **flat config** (`eslint.config.js`) replaced `.eslintrc.*`:

```js
export default [
  { ignores: ["**/dist/**"] }, // global ignores
  js.configs.recommended, // a shareable config is just an object
  {
    files: ["**/*.{js,jsx}"], // which files this object applies to
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: globals.browser },
    plugins: { "react-hooks": reactHooks }, // plugins are imported, not resolved by name
    rules: { eqeqeq: "error", "react-hooks/rules-of-hooks": "error" },
  },
  prettier, // last: disables rules that conflict with Prettier
];
```

The array is evaluated top to bottom; later objects override earlier ones for files they match. Rule levels: `"off"`, `"warn"`, `"error"` (or 0/1/2), optionally with options `["error", { argsIgnorePattern: "^_" }]`.

**Legacy `.eslintrc`** (still common): JSON/JS with `extends: ["eslint:recommended", "plugin:react/recommended", "prettier"]`, `env: { browser: true }`, `parserOptions`, `overrides: [{ files, rules }]`, plugins resolved by package name. `@eslint/eslintrc`'s `FlatCompat` converts legacy shareable configs for use in flat config, which is how a folder-based monorepo can bridge its three sub-packages, scoping each legacy config's patterns to its folder.

**Common plugins:** `eslint-plugin-react` (JSX rules, `prop-types`), `eslint-plugin-react-hooks` (`rules-of-hooks`, `exhaustive-deps`), `eslint-plugin-jsx-a11y` (accessibility in JSX), `eslint-plugin-import` / `import-helpers` (ordering, no unresolved), `eslint-plugin-prettier` (runs Prettier as a rule; slower than running Prettier separately, which is why this folder uses `eslint-config-prettier` instead), `eslint-plugin-testing-library`, `eslint-plugin-jest`, `eslint-plugin-cypress`, `typescript-eslint` (parser + rules for TS; `recommended-type-checked` needs `parserOptions.project` and is slower but catches more).

Practice: `--max-warnings=0` in CI so warnings do not accumulate; `--fix` for auto-fixable rules; `// eslint-disable-next-line rule -- reason` sparingly and with the reason; `--cache` for speed; the editor extension for instant feedback. `index.js` §1 lints `fixtures/bad.jsx` and shows 13 errors from six different rule sources, then proves the repo itself is clean.

---

## 5. Prettier, EditorConfig, Conventional Commits

**Prettier** is an opinionated formatter: it reprints code from the AST, so style debates end. Few options (`printWidth`, `singleQuote`, `trailingComma`, `arrowParens`, `endOfLine`), set in `.prettierrc` (yours: double quotes, trailing commas everywhere, `endOfLine: auto`). `.prettierignore` excludes generated files and lockfiles. Run `prettier --check .` in CI and `--write` locally (or on save, or in lint-staged). `eslint-config-prettier` turns off ESLint's formatting rules so the two tools never disagree. Prettier also formats JSON, YAML, Markdown and CSS, which is why `*.{json,md,yml}` are in `lint-staged.config.js`.

**EditorConfig** (`.editorconfig`) tells editors about indentation, line endings and final newlines before any Node tool runs; it prevents the classic "whole file changed because of CRLF" diff.

**Conventional Commits:** `type(scope)!: subject`, body, footers (`BREAKING CHANGE:`, `Refs: #123`). Types `feat` (minor), `fix` (patch), `!`/`BREAKING CHANGE` (major), plus `docs`, `refactor`, `test`, `build`, `ci`, `chore`, `perf`, `style`, `revert`. Enforced by `@commitlint/cli` with `@commitlint/config-conventional` in a `commit-msg` hook; `hooks/commit-msg.js` is a minimal equivalent so you can read the whole rule. The payoff is automated changelogs and versions (§10).

---

## 6. Husky and lint-staged

**Husky** (v9) is tiny: `npx husky init` adds `"prepare": "husky"` to `package.json` and creates `.husky/pre-commit`; running `husky` sets `git config core.hooksPath .husky/_` and installs shims so each file in `.husky/` runs as that hook. Since `prepare` runs after `npm install`, every clone gets the hooks. Older versions (v4–7, still found in older apps: `"husky": { "hooks": { "pre-commit": "lint-staged" } }`) configured hooks inside `package.json`.

**lint-staged** runs commands only on **staged** files matching globs, so a commit touching two files does not lint 2,000. Algorithm: back up the working state in a stash, run the tasks per glob (in parallel across globs, sequentially within one), re-add files the tasks modified (`--fix`, `--write`), restore unstaged changes, or revert everything if a task failed. Configure in `lint-staged.config.js` or the `"lint-staged"` key:

```js
export default {
  "*.{js,jsx,ts,tsx}": ["eslint --fix --max-warnings=0", "prettier --write"],
  "*.{json,md,yml}": "prettier --write",
};
```

A function form (`() => "tsc --noEmit -p tsconfig.json"`) runs a command once regardless of files, which is how a TypeScript client can type-check on commit (tsc cannot check a subset of files meaningfully).

`index.js` §4 initialises a throwaway repository, points `core.hooksPath` at `.husky`, and shows: the initial commit formatting 28 files; a commit containing `bad.jsx` rejected by ESLint via the pre-commit hook; a clean file with the message "Added greeting" rejected by the commit-msg hook; the same change accepted as `feat(web): add greeting helper`. The `.git` folder is deleted afterwards so this course folder stays plain.

Keep hooks under a few seconds. Tests, type-checks over the whole project and E2E belong in CI; developers bypass slow hooks with `--no-verify` and then the hook is worth nothing.

---

## 7. Continuous integration

### 7.1 Principles

Every push runs the same checks in a clean environment: install from lockfile, lint, format check, type-check, unit tests, build, E2E, publish artifacts. It must be **fast** (parallel jobs, caching, affected-only in monorepos), **deterministic** (pinned Node, lockfile, no network flakiness: mock or retry), **informative** (JUnit reports and screenshots as artifacts) and **required** (branch protection). Secrets come from the platform's secret store with least privilege.

### 7.2 GitHub Actions

`.github/workflows/*.yml`. A **workflow** has triggers (`on: push/pull_request/schedule/workflow_dispatch`), **jobs** (run in parallel unless `needs`), each on a **runner** (`ubuntu-latest` or self-hosted) with **steps**: `uses:` an action from the marketplace (pin to a major, or to a commit SHA for supply-chain safety) or `run:` a shell command. Features used in `ci.yml`: a **matrix** over Node versions with `fail-fast: false`; `actions/setup-node` with `cache: npm` (restores `~/.npm` keyed by the lockfile); `npm ci`; `upload-artifact` for the build; a `docker` job gated by `needs` and `if: github.event_name == 'push'`; **`permissions`** restricting the `GITHUB_TOKEN`; **`concurrency`** with `cancel-in-progress` so a new push cancels the stale run; Docker layer caching with `type=gha`. Also useful: `timeout-minutes`, `continue-on-error`, environment protection rules, reusable workflows (`workflow_call`), composite actions, `actions/github-script` for PR comments (bundle-size bots), and `act` for running workflows locally.

### 7.3 Azure Pipelines

`azure-pipelines.yml` (or files under `pipelines/`, registered in the Azure DevOps UI) has `trigger` (CI branches), `pr` (validation), `schedules` (cron, for example a monthly Snyk run), `pool` (`vmImage` or a self-hosted pool), `variables` (inline or **variable groups** from Library holding secrets; `$(name)` macro syntax, `$[ ... ]` runtime expressions, `${{ }}` compile-time templates), **stages** → **jobs** → **steps**. Steps are `script`/`bash`/`pwsh` or **tasks**: `NodeTool@0` (install Node), `Cache@2` (keyed cache), `Npm@1`, `PublishTestResults@2` (JUnit from `jest-junit`), `PublishCodeCoverageResults@2`, `PublishPipelineArtifact@1`, `Docker@2` (login, buildAndPush to ACR), `AzureWebApp@1`. A **deployment job** targets an **environment** where approvals, checks and history live. `condition:` and `dependsOn:` control flow; `strategy: matrix` fans out; **templates** (`- template: steps/install.yml`) share steps across repos. The `name:` field at the top sets the build number format (for example `$(rev:r)`). `fetchDepth: 0` restores full history (the default became shallow in 2022).

`index.js` §5 parses both YAML files and lists what runs, so you can see the structures side by side.

### 7.4 Testing in CI

Unit tests with coverage thresholds (topic 24), component tests, Playwright E2E with sharding and the HTML report as an artifact (topic 25; a dedicated visual-snapshots pipeline regenerates snapshots in CI so they are rendered on the same OS as the comparisons), accessibility checks, Lighthouse/sitespeed budgets, bundle-size diffs, translation validation. Flaky tests get quarantined and fixed, not retried forever.

---

## 8. Docker

### 8.1 Concepts

An **image** is a stack of read-only **layers**, each produced by one Dockerfile instruction and cached by content; a **container** is a running instance with a writable layer. Order instructions from least to most frequently changing so the cache survives: base image → system deps → `COPY package*.json` → `npm ci` → `COPY . .` → build. A change to source invalidates only the layers after `COPY . .`, so dependencies are not reinstalled.

### 8.2 Multi-stage builds

```dockerfile
FROM node:24-alpine AS deps        # stage 1: install with lockfile, manifests only
FROM deps AS build                 # stage 2: copy source, build
FROM node:24-alpine AS runtime     # stage 3: copy only dist from build; no devDependencies, no source
```

`COPY --from=build` pulls files from an earlier stage; the final image contains only the last stage's layers. Results: small images, no compilers or dev tools in production, secrets used during build never land in the runtime image (as long as they are passed as build secrets, not `COPY`'d). A production `Dockerfile.ci` can have one deps stage per workspace (`shared-deps`, `react-app-deps`, `knockout-deps`, `server-deps`) so BuildKit builds them **in parallel**, uses `RUN --mount=type=cache,target=~/.cache/yarn` to persist the Yarn cache across builds, `COPY --chown=node` to avoid root-owned files, `COPY --link` for layers that do not depend on earlier ones, and a first stage that produces `.npmrc` from an Azure Artifacts token.

### 8.3 Good practice checklist (what `index.js` §6 verifies)

Multi-stage; manifests before source; `npm ci` (never a floating `npm install`), `--ignore-scripts` in deps; `USER node` (the official image ships a `node` user) so a compromised process is not root; copy only build output into runtime; `HEALTHCHECK` so orchestrators restart unhealthy containers; `.dockerignore` excluding `node_modules`, `.git`, `.env`, build output (smaller context, no secrets in layers); `ENV NODE_ENV=production`; `EXPOSE` as documentation; `CMD ["node", "dist/server.js"]` in exec form so signals reach Node (and handle `SIGTERM` for graceful shutdown, topic 26). Pin base images (`node:24-alpine` or a digest); alpine is small but uses musl (some native modules misbehave); `node:24-slim` is the Debian alternative. Scan images (Trivy, Snyk Container) in CI.

`docker build -t demo-web . && docker run -p 3000:3000 demo-web` builds and runs this folder's image when Docker is installed. `docker compose` describes multi-container local environments (app + database + mock APIs).

---

## 9. Environment configuration

Code is the same in every environment; **configuration** differs and comes from the environment (12-factor). Runtime config: `process.env.X` read once at startup into a validated config object (fail fast if missing). Build-time config for browsers: injected by the bundler (`DefinePlugin`, topic 27), public by definition. Local development uses `.env` files loaded by `dotenv` and ignored by Git; `.env.example` documents the keys. Secrets live in the platform (Azure Key Vault / variable groups, GitHub secrets) and are injected into CI and containers, never committed, never logged. An env-file builder that generates env files from a schema is this idea made into a tool. Feature flags are configuration that changes at runtime without deploys.

---

## 10. Releasing and versioning

- **Applications** deploy from `main` with the build number as the version (for example a `BUILD_NUMBER` environment variable). Tags mark releases; rollbacks redeploy a previous image.
- **Libraries** publish to a registry with semver. Automate the version bump and changelog from commits: **semantic-release** (reads Conventional Commits, bumps, tags, publishes, writes GitHub release notes) or **Changesets** (each PR adds a small markdown "changeset" describing the bump; `changeset version` applies them across a monorepo and updates dependents; `changeset publish` publishes). Prerelease channels (`next`, `beta`) via dist-tags: `npm publish --tag next`.
- `npm publish --provenance` (from CI) attaches a signed attestation linking the package to the source commit and workflow. `npm pack` first to inspect the tarball.
- A changelog answers "what changed for me" per version; keep it human-readable even when generated.

---

## 11. Security and supply chain

Lockfile integrity hashes; `npm ci`; `--ignore-scripts` where you can; pin GitHub Actions to SHAs; least-privilege tokens (`permissions: contents: read`); no secrets in YAML, logs, Docker layers or build args; Dependabot/Renovate/Snyk for known vulnerabilities; review new dependencies (maintenance, size, install scripts, typosquatting: check the name twice); 2FA on registry accounts; `npm audit signatures`; branch protection and signed commits; secret scanning (`gitleaks`) in pre-commit or CI; SBOMs for compliance. Supply-chain attacks hit JavaScript repeatedly (event-stream, ua-parser-js, colors/faker, the 2025 npm worm); these habits are the defence.

---

## 12. Common mistakes

- Committing without a lockfile, or using `npm install` in CI so builds differ from local.
- Rebasing a shared branch; force-pushing over colleagues' work (`--force-with-lease` is the safer flag).
- Giant PRs; PR descriptions without a why; style comments in review instead of a formatter.
- Hooks that take minutes (everyone uses `--no-verify`), or relying on hooks instead of CI.
- ESLint and Prettier fighting (`eslint-config-prettier` missing), or Prettier run through ESLint on every save (slow).
- `.eslintignore` with ESLint 9 (ignored; use `ignores` in the config).
- Treating warnings as fine: enforce `--max-warnings=0`.
- Docker: single-stage images with devDependencies and source, running as root, `COPY . .` before `npm ci`, secrets via `ARG` (visible in `docker history`).
- CI that is not required by branch protection; flaky tests retried forever; secrets echoed in logs.
- Publishing `src/` tests and configs because `files` is missing; breaking consumers by changing `exports`.
- Pretending 0.x semver is stable, or bumping majors casually.
- Monorepo without task caching, rebuilding everything on every PR.

---

## 13. Cheat sheet

```
Git:        switch -c · add -p · commit · fetch · rebase origin/main · push -u · log --oneline --graph · show · blame -w
            stash push/pop · restore [--staged] · reset --soft/--hard · reflog · cherry-pick · bisect run <cmd> · worktree add
            rebase -i (squash/reword) · --force-with-lease · merge --no-ff · tag -a · .gitignore · core.hooksPath
Commits:    type(scope)!: subject   feat→minor  fix→patch  !/BREAKING CHANGE→major
npm:        install · ci · pack --dry-run · publish --provenance · outdated · audit · -w <pkg> · --workspaces --if-present · npx
            fields: exports · files · engines · packageManager · workspaces · overrides · peerDependencies · scripts (prepare/postinstall)
Semver:     ^1.2.3 → <2.0.0   ~1.2.3 → <1.3.0   ^0.2.3 → <0.3.0   prerelease excluded unless asked
Turbo:      turbo run build test · dependsOn ["^build"] · outputs · --filter=pkg... · --filter=...[origin/main] · FULL TURBO
ESLint 9:   eslint.config.js = [ {ignores}, js.configs.recommended, {files, languageOptions, plugins, rules}, ..., prettier ]
            --max-warnings=0 · --fix · --cache · FlatCompat for legacy configs
Prettier:   .prettierrc · .prettierignore · --check (CI) · --write (local/lint-staged) · eslint-config-prettier last
Hooks:      husky init → .husky/pre-commit (npx lint-staged), .husky/commit-msg (commitlint) · prepare script · --no-verify exists → CI re-checks
GitHub CI:  on · jobs · runs-on · needs · strategy.matrix · steps uses/run · setup-node cache · upload-artifact · permissions · concurrency
Azure CI:   trigger · pr · schedules · pool · variables (groups) · stages → jobs → steps · tasks NodeTool@0 Cache@2 PublishTestResults@2 Docker@2
            deployment job + environment (approvals) · condition · dependsOn · templates · $(var) $[ ] ${{ }}
Docker:     FROM node:24-alpine AS deps → build → runtime · COPY manifests → npm ci → COPY . . → build · COPY --from · USER node
            HEALTHCHECK · .dockerignore · --mount=type=cache · exec-form CMD · docker build -t x . · docker run -p 3000:3000 x
Release:    semantic-release (commits → version) · Changesets (PR files → version) · dist-tags · CHANGELOG
```

---

## 14. Exercises

`node exercises.js` prints the full list. Beginner: Git history, conflicts, stash/reset, `npm pack`, adding an ESLint rule, Prettier options, writing conventional headers. Intermediate: a second workspace package, Turbo cache invalidation and `inputs`, lint-staged for CSS, `git bisect run`, interactive rebase, a GitHub Actions PR comment job, an Azure matrix, building and running the image, dependency hygiene. Advanced: Changesets or semantic-release, affected-only CI with Turbo filters, a secrets leak audit, `npm ci` vs `install` experiments, real Husky in a scratch repo, CODEOWNERS and a PR template, converting to pnpm, pinning actions and provenance.

---

# Expert layer

Every output below is printed by the labs in `deep/` (section 8 of `node index.js`). They work in throwaway directories with a deterministic `git` (fixed names and dates), except the Turborepo lab, which edits this topic's own files and restores them in a `finally` block, so object ids match on every run.

## 15. Git's object database, by hand

```
git hash-object hello.txt            → ce013625030ba8dba906f756967f9e9ca394464a
sha1("blob 6\0hello\n") in Node      → ce013625030ba8dba906f756967f9e9ca394464a
file is 21 bytes of zlib; inflated: "blob 6\u0000hello\n"

git cat-file -p HEAD
  tree 60595ed1e5f5f1f2f414a66105b50067ef61f943
  author Ada <ada@example.com> 1767604020 +0000
  committer Ada <ada@example.com> 1767604020 +0000

  first
.git/HEAD             = "ref: refs/heads/main\n"
.git/refs/heads/main  = "e44205ca2cdb092fe077d0da81f44e904c1e61d6\n" (41 bytes)

hash-object -w --stdin → blob   a6adc7f…   write-tree → tree 6df8cfb…   commit-tree -p HEAD → commit a9ca28c…   (no `git commit` involved)
rewording a commit: tree before 6df8cfb… after 6df8cfb… same: true · commit before a9ca28c… after bd6ec91… same: false
```

- Git is a **content-addressed store**: an object's id is the SHA-1 of a header (`blob <size>\0`) plus the content, stored zlib-compressed under `.git/objects/xx/…`. Identical files are stored once (`copy.txt` and `hello.txt` shared one blob).
- A **commit** is a small text object naming a tree, parents, author, committer and message; a **tree** lists names, modes and object ids; a **branch** is a 41-byte file holding a commit id; **HEAD** usually names a branch. The lab builds a commit with plumbing only.
- Changing anything in a commit (even only its message) makes a **new commit id** with the same tree. That is why rebasing or amending rewrites history and why the old commit lingers until garbage collection.

```
before gc: 67 loose objects, 268 KiB on disk; packs: 0
after gc:  1 loose objects; 66 objects in 1 pack, 10 KiB
the 20 versions of big.txt: 1 stored whole (28792 → 2003 bytes), 19 stored as deltas (32–64 bytes each)
git fsck --unreachable → unreachable commit a9ca28c…   (the reworded-away commit, once its reflog entry expired)
.git/packed-refs after gc; after one more commit .git/refs/heads/main exists again (a loose ref wins over packed-refs)
object format: sha256 → git hash-object hello.txt → 2cf8d83d9ee29543… (64 hex digits)
```

`git gc` packs loose objects and stores similar versions as **deltas** against each other (20 versions of a 28 KB file became one 2 KB base plus 19 deltas of 32–64 bytes). Repositories can use **SHA-256** object ids (`git init --object-format=sha256`); hosting support is still limited.

## 16. History surgery

```
merge --no-ff:  *   f2584ce Merge branch 'feature/rename' (two parents, the branch's commits kept)
rebase + ff:    * 00b95a7 feat: shipping constant   (the same changes as NEW commits on top of main)
merge --squash: * 1d2d961 feat: rename delivery to shipping (#42)   (one commit; the branch is not an ancestor)
git branch -d feature/rename → exit 1: error: The branch 'feature/rename' is not fully merged.
```

The three ways to integrate a branch produce different graphs, and the squash case explains a daily annoyance: after a squash merge on GitHub, `git branch -d` refuses because none of the branch's commits are ancestors of `main`.

```
after git reset --hard HEAD~2 … git reflog: ba773a6 HEAD@{0}: reset: moving to HEAD~2 · 7878a00 HEAD@{1}: commit: step 3 …
git branch rescue HEAD@{1} → step 3, step 2, step 1 are back
git stash drop → the stash is an unreachable commit: git fsck --no-reflogs --unreachable finds it; git stash apply 1968ea2 restores it
git cherry -v main feature/rename: + not in main yet, - an equivalent change is there (patch-id) · rebase skipped the previously applied commit
```

- **Nothing committed is lost quickly**: `reset --hard` moves a branch, and the **reflog** remembers where it was. Entries for commits no longer on any branch (exactly what `reset --hard`, `commit --amend` and `rebase` leave behind) are kept for **30 days** by default (`gc.reflogExpireUnreachable`), entries still reachable for 90 days (`gc.reflogExpire`); they expire only when `gc` runs, which is why the lab's January-dated repository shows an empty reflog after `gc`. A dropped stash is a dangling commit that `git fsck` can find.
- **`cherry-pick`** copies a change as a new commit; Git recognises it later by **patch-id** (`git cherry`, and rebase skips it).
- **Conflict styles**: `merge.conflictStyle=zdiff3` shows the common ancestor's version (`|||||||`) between the two sides, which makes most conflicts obvious; set it globally.
- **`rerere`** records how you resolved a conflict and replays it ("Resolved 'cart.js' using previous resolution"); with `rerere.autoUpdate` it stages the result too. Useful for long-lived branches rebased repeatedly.
- **`fixup!` commits + `rebase -i --autosquash`** fold review fixes into the right commit: the editor opens with the todo list already arranged, so you only save and close it (`GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash …` skips even that, as the lab does; Git 2.44+ also accepts `--autosquash` without `-i`).
- **`git bisect run <test>`** found the first bad commit among 40 in 6 runs; a commit that cannot be tested exits 125 (`skip`), and if skipped commits surround the culprit, bisect reports a range instead.
- **`git log -S <text>`** (pickaxe) finds commits that added or removed a string; **`git blame --ignore-revs-file .git-blame-ignore-revs`** looks through formatting commits to the real author (GitHub honours the same file).

## 17. npm in depth

### 17.1 The lockfile

```
lockfileVersion: 3; 400 entries in "packages"
workspace link: "node_modules/@demo/format" → {"resolved":"packages/format","link":true}
"node_modules/semver": version 7.8.6, dev true
  resolved:  https://registry.npmjs.org/semver/-/semver-7.8.6.tgz
  integrity: sha512-9lpSSU4Mly3mrtruwLs1eLK6+gzbzqeBF…  (SRI hash of the tarball, checked on every install)
nested copies (a package needing a different version than the hoisted one): 42
```

The lockfile records the exact tree: every package's location in `node_modules`, version, tarball URL and **integrity** hash (a tampered tarball fails to install), workspaces as `link` entries, and 42 nested copies where two dependents needed incompatible versions. Review lockfile diffs in PRs: an unexpected `resolved` host is how dependency-confusion attacks show up.

### 17.2 Ranges

```
  range          1.2.3  1.2.9  1.3.0  1.3.0-beta.2  1.4.0-beta.1  2.0.0  0.2.9  0.3.0  0.0.4
  ^1.2.3         ✓      ✓      ✓      ·             ·             ·      ·      ·      ·
  ~1.2.3         ✓      ✓      ·      ·             ·             ·      ·      ·      ·
  1.2.3 - 1.4    ✓      ✓      ✓      ·             ·             ·      ·      ·      ·
  ^1.3.0-beta.1  ·      ·      ✓      ✓             ·             ·      ·      ·      ·
  ^0.2.3         ·      ·      ·      ·             ·             ·      ✓      ·      ·
  ^0.0.3         ·      ·      ·      ·             ·             ·      ·      ·      ·
includePrerelease: satisfies("1.4.0-beta.1", "^1.2.3", { includePrerelease: true }) → true
```

Below 1.0, `^` stops at the first non-zero digit (`^0.2.3` = `<0.3.0`; `^0.0.3` = exactly `0.0.3`). **Pre-releases match only ranges that name a pre-release of the same `major.minor.patch`** (`^1.3.0-beta.1` accepts `1.3.0-beta.2` but not `1.4.0-beta.1`), unless you opt in with `includePrerelease`.

### 17.3 `npm ci` refuses a drifted lockfile

```
npm ci after editing package.json → exit 1
  npm error code EUSAGE
  npm error `npm ci` can only install packages when your package.json and package-lock.json or npm-shrinkwrap.json are in sync. Please update your lock file with `npm install` before continuing.
```

That refusal is why CI uses `npm ci`: it installs exactly the lockfile or fails, while `npm install` would quietly resolve and rewrite.

### 17.4 Peer-dependency conflicts

```
npm install (host 2.0.0 + a plugin that wants host ^1.0.0) → exit 1
  npm error code ERESOLVE
  npm error ERESOLVE unable to resolve dependency tree
  npm error Found: host@2.0.0
  npm error Could not resolve dependency:
  npm error peer host@"^1.0.0" from plugin@1.0.0
npm install --legacy-peer-deps → exit 0: installs anyway and leaves the mismatch for you to find at run time
```

Since npm 7, peer dependencies are installed and checked. `--legacy-peer-deps` (or `legacy-peer-deps=true` in `.npmrc`, common in older repos) restores the npm 6 behaviour of ignoring them, which turns an install-time error into a run-time bug; prefer upgrading the plugin or an explicit `overrides` entry you document. (The lab installs packed tarballs: npm symlinks plain folder dependencies and does not resolve their peers the same way.)

### 17.5 Install scripts and npm 11's `allowScripts`

```
npm 11.19.0:
default (no allowScripts entry)                 exit 0, postinstall ran: true   install-scripts 1 package has install scripts not yet covered by allowScripts:
--strict-allow-scripts                          exit 1, postinstall ran: false  --strict-allow-scripts: 1 package(s) have install scripts not covered by allowScripts:
allowScripts: { "file:../../scripted": false }  exit 0, postinstall ran: false
allowScripts: { "file:../../scripted": true }   exit 0, postinstall ran: true
--ignore-scripts                                exit 0, postinstall ran: false
```

Install scripts (`preinstall`, `install`, `postinstall`) are how most malicious packages execute on developer machines and CI. npm 11 adds an **`allowScripts`** field in `package.json` (maintained with `npm install-scripts approve|deny <pkg>`, which pins approvals to a version by default). In npm 11.19, an unreviewed script still **runs with a warning**; `strict-allow-scripts=true` makes it fail the install, an explicit `false` skips it silently, and `--ignore-scripts` skips everything. Note that `npm help install-scripts` describes unreviewed scripts as blocked by default, which is not what this version does; its config definitions (and the lab) are the reliable source. You saw the warning throughout this course (`esbuild@0.25.12 (postinstall: node install.js)`): approve such packages deliberately and turn on strict mode in CI.

## 18. ESLint in depth

### 18.1 A custom rule

```
RuleTester ran 4 cases (3 valid, 1 invalid): all passed
Linter on real code: 1:37 'hashedEmail' is null: omit unknown fields instead (null fails string-typed schemas)
```

`deep/eslint-deep.mjs` turns topic 28's production incident (null hashed fields pushed to the data layer) into a rule: `create(context)` returns AST visitors; `context.report` with a `messageId` reports, and a **suggestion** offers a fix the editor can apply. `RuleTester` checks valid and invalid snippets, including the exact suggestion output. A team rule like this encodes a postmortem so it cannot happen twice.

### 18.2 Which config object applies to which file

```
  file              no-console  eqeqeq  no-alert
  src/a.js          on          on      -
  src/legacy/c.js   on          -       -
  scripts/b.js      -           on      -
  root.js           -           on      on
  dist/x.js         (ignored: not linted at all)
```

The config was: `{ ignores: ["dist/**"] }`, `{ files: ["src/**/*.js"], rules: { "no-console" } }`, `{ ignores: ["src/legacy/**"], rules: { eqeqeq } }`, `{ files: ["*.js"], rules: { "no-alert" } }`. An object with **only** `ignores` is a global ignore; `ignores` next to other keys only excludes files from **that** object. Patterns are relative to the config file, so `*.js` matched `root.js` only. When a rule "doesn't work", ask ESLint: `npx eslint --print-config path/to/file.js`, or `calculateConfigForFile` in the Node API as the lab does.

### 18.3 Rule timing and typed linting

```
TIMING=5 eslint .:  no-unused-vars 4.027 ms (13.4%) · no-redeclare · no-misleading-character-class · no-control-regex · …
tseslint recommended (syntax only)                 72 ms, 0 problems
tseslint recommendedTypeChecked (projectService)  550 ms, 0 problems   (1,447 ms in a cold standalone run)
```

`TIMING=N` prints the slowest rules; in large repos a few rules (import resolution, typed rules) dominate. Type-aware rules (`no-floating-promises`, `no-misused-promises`) need a TypeScript program, which costs most of the time even for one file: worth it for those bugs, but run typed linting in CI and on save selectively.

### 18.4 ESLint 10

```
ESLint 9 (v9.39.5), ESLINT_USE_FLAT_CONFIG=false → exit 1: 1:7  error  Expected '===' and instead saw '=='  eqeqeq
ESLint 10 (v10.15.0), ESLINT_USE_FLAT_CONFIG=false → exit 2: ESLint couldn't find an eslint.config.* file.
ESLint 10 on this topic's eslint.config.js → exit 0 (the flat config loads and the repo lints clean)
fixtures/bad.jsx: ESLint 9 reports 9 distinct rules, ESLint 10 9; same rule ids: true (the React, hooks and a11y plugins run under both)
```

ESLint 9 still reads `.eslintrc*` files when `ESLINT_USE_FLAT_CONFIG=false`; **ESLint 10 no longer reads them at all**. Many codebases still have legacy `.eslintrc` files, so moving them to flat config (`FlatCompat` is a stepping stone) is the prerequisite for upgrading past ESLint 9.

## 19. What Turborepo hashes

```
@demo/format#build hash fc98493b5c795fa2; inputs: package.json, src/index.js, src/index.test.js
  edit packages/format/src/index.js                      format#build CHANGED  web#build CHANGED
  add packages/format/NOTES.md                           format#build CHANGED  web#build CHANGED
  turbo.json: change only the test task ("outputs")      format#build same     web#build same
  turbo.json: same JSON reformatted on one line          format#build same     web#build same
  add NOTES.md, "inputs": ["$TURBO_DEFAULT$", "!**/*.md"] format#build same     web#build same
  FEATURE_FLAG=1 in the environment (undeclared)         format#build same     web#build same
  FEATURE_FLAG 0 → 1 with "env": ["FEATURE_FLAG"] declared format#build CHANGED  web#build CHANGED
env mode reported by the dry run: strict
```

A task's hash covers the package's files (by default all of them, so a new Markdown file invalidates the build), the hashes of the tasks it depends on (`^build` makes `web#build` change whenever `format#build` does), **the task's own definition** in `turbo.json` (its `outputs`, `inputs`, `env`, `dependsOn`; editing another task or reformatting the file changes nothing), and **declared** environment variables. Two consequences: narrow `inputs` with `$TURBO_DEFAULT$` plus exclusions so documentation edits don't rebuild everything; and **declare every env var that changes the output**. Turborepo 2 runs in strict env mode by default (the dry run reports `strict`): an undeclared variable is neither hashed nor passed to the task, so the build silently runs without it. In loose mode (`--env-mode=loose`, or a variable listed in `passThroughEnv`) it reaches the task without being hashed, and a build made with one value is served from cache for another.

## 20. Auditing CI and commit rules

```
  top-level permissions declared                       {"contents":"read"}
  jobs that raise permissions                          docker {"contents":"read","packages":"write"}
  concurrency group                                    ci-${{ github.ref }} (cancel-in-progress true)
  timeout-minutes on every job                         check: 15, docker: MISSING (default 360 min)
  actions pinned to a commit SHA                       0 of 7 (actions/checkout@v4, actions/setup-node@v4, … docker/build-push-action@v6)
  run: steps interpolating untrusted github.event text none
```

- **Pin third-party actions to a full commit SHA** (`uses: actions/checkout@<40 hex>  # v4.2.2`): tags can be moved, and in March 2025 the widely used `tj-actions/changed-files` action was compromised and its tags pointed at malicious code; workflows pinned to SHAs were unaffected. Dependabot can keep SHA pins updated.
- **Least privilege**: read-only `contents` by default, extra permissions only on the job that needs them (here `packages: write` for pushing the image).
- **Timeouts**: the `docker` job has none, so a hung build burns runner minutes for up to six hours.
- **Script injection**: never interpolate `${{ github.event.* }}` text (PR titles, branch names, comments) directly into `run:`; pass it through an environment variable.

```
  message                                      hooks/commit-msg.js  commitlint
  feat(web): add greeting endpoint             pass                 pass
  feat: add greeting endpoint.                 REJECT               REJECT [subject-full-stop]
  Feat: add greeting endpoint                  REJECT               REJECT [type-case] [type-enum]
  feat!: drop node 20                          pass                 pass
  fix(Web): crash on empty cart              REJECT               pass
  chore: Update dependencies                   REJECT               REJECT [subject-case]
  wip: stuff                                   REJECT               REJECT [type-enum]
  feat(web): aaaaaaaaaaaaaaaaaaaaaaaaaaaa…     REJECT               pass
```

This topic's small hook and commitlint's conventional config agree on the common cases and disagree at the edges (upper-case scopes; length: the hook caps the **subject** at 72 characters, commitlint caps the whole **header** at 100). The comparison also exposed a bug in the hook: its error message promised "no trailing period", but the first version's regex accepted `feat: add greeting endpoint.`; it now rejects it. Whatever you choose, run **the same** checker in the hook and in CI, because hooks can be skipped (`--no-verify`).

## 21. The Docker build context and layer cache

```
docker on this machine: not installed (the analysis below is static)
without .dockerignore: 15,456 files, 155.9 MB sent to the builder
with .dockerignore:    34 files, 0.3 MB
  .env would be sent: false; README.md: false; packages/format/src/index.js: true

  COPY package.json package-lock.json ./
  COPY packages/format/package.json packages/format/
  COPY apps/web/package.json apps/web/
  RUN --mount=type=cache,target=/root/.npm  npm ci --ignore-scripts
  FROM deps AS build
  COPY . .
→ editing source code changes only layers from "COPY . ." (instruction 8) on; "npm ci" (instruction 6) stays cached
```

- `.dockerignore` decides what is uploaded to the builder: without it this monorepo would send 155.9 MB (mostly `node_modules`), slow every build, and risk baking `.env` files into image layers. With it, 34 files.
- Layer order is a cache strategy: copy only the manifests, install, then copy the source, so code edits reuse the expensive `npm ci` layer. `--mount=type=cache` keeps npm's download cache between builds; `--ignore-scripts` keeps install scripts (§17.5) out of the image build.
- The exec-form `CMD ["node", "dist/server.js"]` runs Node as PID 1, so `SIGTERM` from the orchestrator reaches it, but PID 1 gets no default signal handlers: the server must handle `SIGTERM` itself (topic 26 §24) or run under `docker run --init`/`tini`.

## 22. Expert cheat sheet

```
git objects  blob/tree/commit = sha1("type size\0" + content), zlib in .git/objects · branch = file with an id · HEAD → branch
             new message = new commit id, same tree · gc → packfile + deltas · packed-refs · --object-format=sha256
history      merge --no-ff / rebase+ff / squash graphs · squash → branch -d refuses · reflog undoes reset · fsck finds dropped stashes
             patch-id: cherry, rebase skips copies · zdiff3 · rerere (+autoUpdate) · fixup! + --autosquash · bisect run (125 = skip)
             log -S (pickaxe) · blame --ignore-revs-file .git-blame-ignore-revs
npm          lockfile v3: location → version, resolved, integrity, link · nested copies · npm ci fails on drift (EUSAGE)
             ^0.x stops at first non-zero digit · prereleases need same x.y.z unless includePrerelease
             ERESOLVE vs --legacy-peer-deps · npm 11 allowScripts: warn by default, strict-allow-scripts fails, false skips
eslint       rule = meta + create(context) → visitors · RuleTester · suggestions · only-ignores object = global ignore
             files patterns relative to config · --print-config · TIMING=N · typed rules cost a TS program · ESLint 10: no .eslintrc
turbo        hash = package files + deps' hashes + the task's own turbo.json definition + declared env · strict env mode hides undeclared vars · inputs: ["$TURBO_DEFAULT$", "!**/*.md"] · --dry=json
ci           pin actions to SHAs · least-privilege permissions · timeout-minutes · no ${{ github.event.* }} in run: · same checker in hook and CI
docker       .dockerignore (155.9 MB → 0.3 MB) · manifests → install → source · cache mounts · exec-form CMD, handle SIGTERM or --init
```

## 23. Expert exercises

1. **Write a commit by hand.** Using only plumbing (`hash-object -w`, `update-index`, `write-tree`, `commit-tree`, `update-ref`), create a two-file commit with a parent on a new branch, then explain every file that changed under `.git/`.
2. **Recover everything.** In a scratch repo, lose work four ways (`reset --hard`, a deleted branch, a dropped stash, an amended commit) and recover each with the reflog or `fsck`. Write down which method found which.
3. **Bisect for real.** Take a real bug fixed in an open-source repo (clone it), find a test that fails before the fix, and let `git bisect run` find the commit that introduced it.
4. **Lockfile review bot.** Write a script that diffs two `package-lock.json` files and reports added packages, version jumps across majors, new install scripts, and any `resolved` URL not on `registry.npmjs.org`.
5. **Install-script policy.** Add `allowScripts` to this monorepo with `npm install-scripts approve` for exactly the packages that need scripts, enable `strict-allow-scripts` in an `.npmrc`, and prove `npm ci` passes.
6. **An ESLint plugin.** Package `deep/eslint-deep.mjs`'s rule as a local plugin (`eslint-plugin-analytics`), add a second rule (no raw emails in `dataLayer.push` values, by regex), test both with RuleTester, and enable them in `eslint.config.js`.
7. **Flat-config migration.** Take one legacy `.eslintrc` from an open-source project, convert it to flat config with `FlatCompat` first and then natively, and prove with `--print-config` that the effective rules for three files are identical.
8. **Turbo env audit.** Find every environment variable that apps/web's build reads (grep `process.env`), declare them in `turbo.json`, and show with `--dry=json` that changing one invalidates the right tasks only.
9. **Harden ci.yml.** Pin every action to a commit SHA with a version comment, add `timeout-minutes` everywhere, add a Dependabot config for GitHub Actions, and keep the runner's YAML checks green.
10. **One commit standard.** Replace `hooks/commit-msg.js` with commitlint in the hook and add the same check to CI for every PR commit; document which of §20's disagreements you chose and why.

---

## Further reading

- Pro Git, "Git Internals": https://git-scm.com/book/en/v2/Git-Internals-Plumbing-and-Porcelain
- Git `rerere`, `bisect`, `blame --ignore-revs-file`: https://git-scm.com/docs/git-rerere , https://git-scm.com/docs/git-bisect , https://git-scm.com/docs/git-blame
- npm `package-lock.json`: https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json
- node-semver ranges: https://github.com/npm/node-semver#ranges
- ESLint custom rules and RuleTester: https://eslint.org/docs/latest/extend/custom-rules
- ESLint configuration files (flat config): https://eslint.org/docs/latest/use/configure/configuration-files
- Turborepo caching and `inputs`/`env`: https://turbo.build/repo/docs/crafting-your-repository/caching
- GitHub Actions security hardening: https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions
- Docker build cache: https://docs.docker.com/build/cache/

## Further reading (foundations)

- Pro Git (free book): https://git-scm.com/book/en/v2
- Conventional Commits: https://www.conventionalcommits.org/
- npm docs (package.json, workspaces, ci): https://docs.npmjs.com/
- Semver spec: https://semver.org/
- Turborepo docs: https://turbo.build/repo/docs
- ESLint flat config: https://eslint.org/docs/latest/use/configure/configuration-files
- Prettier options: https://prettier.io/docs/en/options
- Husky: https://typicode.github.io/husky/ · lint-staged: https://github.com/lint-staged/lint-staged
- GitHub Actions: https://docs.github.com/en/actions
- Azure Pipelines YAML schema: https://learn.microsoft.com/en-us/azure/devops/pipelines/yaml-schema/
- Dockerfile best practices: https://docs.docker.com/build/building/best-practices/
- Changesets: https://github.com/changesets/changesets · semantic-release: https://semantic-release.gitbook.io/
- OpenSSF npm best practices: https://github.com/ossf/package-manager-best-practices/blob/main/published/npm.md
