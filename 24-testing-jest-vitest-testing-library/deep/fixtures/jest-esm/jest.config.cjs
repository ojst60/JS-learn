// Jest 29's native ESM mode: no Babel transform; run with NODE_OPTIONS=--experimental-vm-modules.
module.exports = { rootDir: "../../..", testEnvironment: "node", transform: {}, testMatch: ["<rootDir>/deep/fixtures/jest-esm/**/*.test.mjs"] };
