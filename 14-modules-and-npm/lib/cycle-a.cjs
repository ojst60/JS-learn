// §2.6 A circular dependency, CommonJS style. a requires b, b requires a.
console.log("  cycle-a.cjs: start");
exports.fromA = "A value";                           // exported BEFORE requiring b: b will see it
const b = require("./cycle-b.cjs");                  // b runs now, while a is only half done
console.log("  cycle-a.cjs: b.fromB =", b.fromB, "| b.readA() =", b.readA());
exports.readB = () => b.fromB;                       // exported AFTER: b could not see this at its load time
console.log("  cycle-a.cjs: done");
