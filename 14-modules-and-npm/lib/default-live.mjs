// §3.3 `export { binding as default }` exports the BINDING: live, like any named export.
export let count = 0;
export { count as default };
export function inc() { count++; }
