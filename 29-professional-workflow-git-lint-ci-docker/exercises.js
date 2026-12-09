// =====================================================================
// 29. EXERCISES. Most are done in the terminal, in this folder or a scratch repo. Full text in README.md §14.
// Run: node exercises.js  (prints the list)
// =====================================================================
const exercises = {
  Beginner: [
    "git: make a scratch repo (git init), commit 3 times, then use git log --oneline, git show, git diff HEAD~2, git blame on one file.",
    "git: create a branch, change a line, switch back, change the same line differently, merge → resolve the conflict markers by hand.",
    "git: git stash a half-done change, switch branch, come back, git stash pop. Then git restore and git reset --soft HEAD~1 and explain what each undid.",
    "npm: in packages/format run npm pack (no --dry-run), inspect the .tgz with tar -tzf, delete it. Add a file to `files` and repeat.",
    "ESLint: add a rule (no-nested-ternary: error) to eslint.config.js, write code that violates it, see the error, fix it. Then disable it for tests only.",
    "Prettier: change printWidth to 80 in .prettierrc, run npm run format:check, see what changes, revert.",
    "Conventional Commits: write five valid headers for real changes you would make to this repo; run them through node hooks/commit-msg.js with a temp file.",
  ],
  Intermediate: [
    "Workspaces: add packages/dates with a formatDate function and tests; use it from apps/web; prove turbo builds packages before apps (dependsOn ^build).",
    "Turborepo: break the cache deliberately (edit packages/format/src/index.js) and watch which tasks rerun; then set an `inputs` list so editing a README does not invalidate `test`.",
    "lint-staged: add a stylelint-like step for .css files (any command, e.g. prettier --write) and prove it only runs when a .css file is staged.",
    "git bisect: in a scratch repo make 10 commits where commit 6 introduces a failing test; run git bisect start/bad/good with `git bisect run npm test`.",
    "git rebase: make 3 messy commits, then git rebase -i to squash into one with a good message. Explain why you never rebase a shared branch.",
    "GitHub Actions: add a job that runs only on pull_request and comments the bundle size of apps/web/dist/server.js (use actions/github-script). Validate YAML with the runner's parser.",
    "Azure Pipelines: convert the `check` matrix into a `strategy: matrix` on the Check job with Node 22 and 24; keep the YAML parseable.",
    "Docker: if you can install Docker, build the image, run it with -p 3000:3000, curl /healthz, then `docker image ls` and explain the size vs node:24 (not alpine).",
    "Dependency hygiene: run npm audit, npm outdated, and npx npm-check-updates --target minor in this folder. Decide what you would upgrade and why.",
  ],
  Advanced: [
    "Release automation: add Changesets (npx changeset init), write a changeset for @demo/format, run changeset version and read the generated CHANGELOG. Or do the same with semantic-release reading Conventional Commits.",
    "Monorepo CI: make the GitHub workflow run turbo only for packages affected by the PR (turbo run test --filter=...[origin/main]) and explain the fetch-depth requirement.",
    "Secrets: list every place a secret could leak in this repo's workflow (logs, artifacts, Docker layers, .env in context). Fix each in the YAML/Dockerfile/.dockerignore.",
    "Reproducibility: explain, with experiments, the difference between npm install, npm ci, npm install --package-lock-only; break the lockfile and watch npm ci refuse.",
    "Husky for real: npm i -D husky && npx husky init in a scratch copy with git; compare what it wrote with what index.js did by hand (core.hooksPath, .husky/_).",
    "Code review: write a CODEOWNERS file and a pull_request_template.md for this repo; describe your review checklist for a front-end PR (tests, a11y, analytics events, bundle size, i18n).",
    "Yarn/pnpm: convert this repo to pnpm (pnpm import from package-lock, pnpm-workspace.yaml, workspace:* protocol) and note the differences in node_modules layout (hoisting vs isolated).",
    "Supply chain: enable npm provenance thinking — read about `npm publish --provenance`, lockfile integrity hashes, and pinning GitHub Actions to commit SHAs; pin the actions in ci.yml.",
  ],
};
for (const [level, items] of Object.entries(exercises)) {
  console.log(`\n${level}`);
  items.forEach((text, i) => console.log(`  ${i + 1}. ${text}`));
}
