// §3.6 Top-level await: importers wait for this module; require() cannot load it at all.
export const ready = await new Promise((resolve) => setTimeout(() => resolve("ready after top-level await"), 5));
