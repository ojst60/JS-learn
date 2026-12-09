// Jest configuration. Real-project configs use the same fields and the same ideas.
module.exports = {
  testEnvironment: "jsdom",                              // a DOM for component tests (jest-environment-jsdom)
  roots: ["<rootDir>/jest", "<rootDir>/src"],            // where to look
  testMatch: ["**/jest/**/*.test.{js,jsx}"],             // which files are tests
  setupFilesAfterEnv: ["<rootDir>/jest/setup.js"],       // runs before each test file: jest-dom matchers, globals
  moduleNameMapper: {
    "\\.(css|scss)$": "<rootDir>/jest/styleMock.js",     // CSS imports become an empty object (identity-obj-proxy in many projects)
    "^@src/(.*)$": "<rootDir>/src/$1",                   // path alias, must match babel/webpack/tsconfig
  },
  collectCoverageFrom: ["src/**/*.{js,jsx}", "!src/exercises/**"],
  coverageThreshold: { global: { statements: 90, branches: 75, functions: 90, lines: 90 } },   // some teams demand 100; exercise 18 raises this
  clearMocks: true,                                      // reset mock.calls between tests automatically
  restoreMocks: true,                                    // restore spied originals between tests
  snapshotFormat: { printBasicPrototype: false },
  verbose: true,
};
