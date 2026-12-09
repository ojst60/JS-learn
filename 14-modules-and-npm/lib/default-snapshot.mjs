// §3.3 `export default <expression>` exports the VALUE of the expression at that moment: not live.
export let count = 0;
export default count;
export function inc() { count++; }
