"use strict";
// =====================================================================
// 14. MODULES AND NPM — exercises
// Run:  node 14-modules-and-npm/exercises.js
// Full descriptions in README.md §10. Most exercises need NEW files in
// this folder (lib/strings.cjs, lib/strings.mjs, ex2.mjs, ...). Create
// them, then use this file (CJS) or new .mjs files to drive them.
// =====================================================================

const path = require("node:path");


// ===================== BEGINNER =====================

// 1. Create lib/strings.cjs exporting capitalize, reverse, isPalindrome. Require and use here.
// TODO


// 2. Create lib/strings.mjs (named exports + default slugify) and ex2.mjs that imports them.
//    Run: node 14-modules-and-npm/ex2.mjs
// (nothing to write in this file)


// 3. exports vs module.exports: create two scratch .cjs files and require them here.
// TODO


// 4. Caching: require lib/counter.cjs twice; then clear require.cache and require again.
// TODO


// 5. require.resolve for ./lib/math.cjs, node:fs, and a not-installed package.
// TODO


// 6. node:path + node:fs/promises: absolute path to data/notes.txt; write, read, append, read.
//    Do the ESM version in a new .mjs file with import.meta.dirname.
// TODO


// ===================== INTERMEDIATE =====================

// 7. Live bindings: ESM (lib/state.mjs) vs CJS (lib/state.cjs). Explain in a comment.
// TODO


// 8. Dynamic import by CLI arg: create ex8.mjs. Run: node ex8.mjs math
// (nothing to write here)


// 9. Interop both directions. Try plain require() of an .mjs here.
// TODO


// 10. Barrel lib/index.mjs re-exporting math + strings with renames. Test from a new .mjs.
// (nothing to write here)


// 11. Scratch npm project: npm init -y, type module, scripts, chalk + prettier. Document findings:
// TODO (notes in a comment)


// 12. Semver table. Verify with: npx semver -r "^1.4.2" 1.4.2 1.4.9 1.5.0 2.0.0
//    range            1.4.2  1.4.9  1.5.0  2.0.0  0.4.9  0.5.0
//    ^1.4.2
//    ~1.4.2
//    1.4.2
//    ^0.4.2
//    >=1.0.0 <2.0.0


// 13. .env + config.mjs with validation; run with node --env-file=.env
// (nothing to write here)


// ===================== ADVANCED =====================

// 14. Circular dependency a.cjs <-> b.cjs; show the partial export; restructure; repeat in ESM.
// TODO


// 15. Dual package with "exports" { import, require }. Install locally and import both ways.
// (nothing to write here)


// 16. myRequire(path): read file, wrap with new Function, execute, cache. Load lib/math.cjs.
// TODO


// 17. CLI tool with bin + parseArgs + npm link.
// (nothing to write here)


// 18. loadPlugins(dir): readdir, dynamic import, validate, sort. Three plugin files.
// TODO


// 19. Dependency audit script over a project's package.json / package-lock.json / src.
// TODO
