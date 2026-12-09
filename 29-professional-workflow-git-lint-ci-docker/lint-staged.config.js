// §6 lint-staged: run tools only on the files staged for this commit (fast), re-stage what they fix.
// Real projects: one runs `eslint --fix` + stylelint; a TypeScript client runs `tsc --noEmit`.
export default {
  "*.{js,jsx,mjs,cjs,ts,tsx}": ["eslint --fix --max-warnings=0", "prettier --write"],
  "*.{json,md,yml,yaml}": "prettier --write",
};
