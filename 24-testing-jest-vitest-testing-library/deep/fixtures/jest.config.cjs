// Fixtures are tests that are broken ON PURPOSE. deep/run-labs.mjs runs each one in its own Jest process
// and reports the exit code and the message. They are never part of the normal suites.
// rootDir is the topic folder so babel-jest finds babel.config.cjs (Babel looks for it in its cwd = rootDir).
module.exports = { rootDir: "../..", testEnvironment: "node", testMatch: ["<rootDir>/deep/fixtures/jest/**/*.test.js"] };
