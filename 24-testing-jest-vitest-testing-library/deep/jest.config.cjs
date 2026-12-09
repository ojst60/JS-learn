// Jest config for the expert labs (README §15–§23). Same options as ../jest.config.cjs so the labs
// observe the behaviour your real config produces (clearMocks + restoreMocks, jsdom, babel-jest).
module.exports = {
  rootDir: "..",
  testEnvironment: "jsdom",
  testMatch: ["<rootDir>/deep/jest/**/*.test.{js,jsx}"],
  setupFilesAfterEnv: ["<rootDir>/jest/setup.js"],
  clearMocks: true,
  restoreMocks: true,
};
