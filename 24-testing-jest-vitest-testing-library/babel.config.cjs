// Jest runs files through babel-jest, which reads this config. preset-env targets the running Node
// (so ESM `import` becomes `require`), preset-react compiles JSX with the automatic runtime.
// This mirrors a typical production Babel setup (@babel/preset-env + @babel/preset-react, often wrapped in a shared company preset).
module.exports = {
  presets: [
    ["@babel/preset-env", { targets: { node: "current" } }],
    ["@babel/preset-react", { runtime: "automatic" }],
  ],
};
