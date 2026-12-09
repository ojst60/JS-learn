// Barrel file: re-exports from several modules so importers can use one path.

export * from "./math.mjs";                        // all named exports (not default)
export { default as subtract } from "./math.mjs";  // give the default a name
export { count, increment } from "./state.mjs";
