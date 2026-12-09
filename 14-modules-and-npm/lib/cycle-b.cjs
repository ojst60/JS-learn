console.log("  cycle-b.cjs: start");
const a = require("./cycle-a.cjs");                  // a is still loading: Node hands back its PARTIAL exports
console.log("  cycle-b.cjs: a.fromA =", a.fromA, "| typeof a.readB =", typeof a.readB, "| a.loaded =", require.cache[require.resolve("./cycle-a.cjs")].loaded);
exports.fromB = "B value";
exports.readA = () => (a.readB ? "a.readB is ready" : "a.readB NOT ready yet"); // read lazily: fine once loading finished
console.log("  cycle-b.cjs: done");
