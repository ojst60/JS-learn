// §4 ESLint 9 "flat config": one JS array, evaluated top to bottom; later objects override earlier ones
// for the files they match. Compare with the legacy `.eslintrc` (JSON, `extends`, `env`, `overrides`) still
// present in many codebases, and with configs that bridge both with FlatCompat.
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default [
  // 1. Global ignores (an object with ONLY `ignores` applies everywhere). Build output is never linted.
  { ignores: ["**/dist/**", "**/coverage/**", "**/node_modules/**", "**/.turbo/**"] },

  // 2. Baseline: ESLint's recommended rules for every file it looks at
  js.configs.recommended,

  // 3. Language settings + project rules for JavaScript
  {
    files: ["**/*.{js,mjs,cjs,jsx}"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: { ...globals.node, ...globals.browser }, // which identifiers exist without import
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      eqeqeq: ["error", "always"], // `==` is a bug magnet (topic 02)
      "no-var": "error",
      "prefer-const": "error",
      curly: ["error", "multi-line"],
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", ignoreRestSiblings: true }],
      "no-console": "off", // this is a CLI/demo repo; most front-ends set "warn"
    },
  },

  // 4. React: plugin recommended rules, the automatic JSX runtime (no `import React`), hooks rules, a11y
  {
    files: ["**/*.jsx"],
    ...react.configs.flat.recommended,
    settings: { react: { version: "18.3" } },
  },
  { files: ["**/*.jsx"], ...react.configs.flat["jsx-runtime"] },
  {
    files: ["**/*.jsx"],
    plugins: { "react-hooks": reactHooks },
    rules: { "react-hooks/rules-of-hooks": "error", "react-hooks/exhaustive-deps": "warn" },
  },
  { files: ["**/*.jsx"], ...jsxA11y.flatConfigs.recommended },

  // 5. TypeScript: typescript-eslint's parser + recommended rules, only for .ts/.tsx
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: ["**/*.{ts,tsx}"] })),

  // 6. Test files may use expressions as assertions etc.
  { files: ["**/*.test.{js,jsx,ts,tsx}"], rules: { "no-unused-expressions": "off" } },

  // 7. LAST: turn off every formatting rule that would fight Prettier
  prettier,
];
