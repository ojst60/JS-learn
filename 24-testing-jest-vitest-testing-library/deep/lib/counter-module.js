// Module-level state: shared by every importer in the same module registry.
let count = 0;
export const next = () => ++count;
