// Run by index.js with: node --allow-natives-syntax representation.js
// %DebugPrint is a V8 internal (enabled only by that flag). index.js keeps just the "type:" line of each print.
const label = (name) => console.log("LABEL " + name);
const a = "hello ".repeat(3);
const b = "world wide web!";
const big = "x".repeat(100) + "y".repeat(100);

label("string literal 'literal'");             %DebugPrint("literal");
label("a + b (concatenation)");                %DebugPrint(a + b);
label("big.slice(5, 150)");                    %DebugPrint(big.slice(5, 150));
label("string with non-Latin-1 characters");   %DebugPrint("snow ☃ man");
label("42");                                   %DebugPrint(42);
label("1.5");                                  %DebugPrint(1.5);
label("-0");                                   %DebugPrint(-0);
label("undefined");                            %DebugPrint(undefined);
label("null");                                 %DebugPrint(null);
label("true");                                 %DebugPrint(true);
label("10n");                                  %DebugPrint(10n);
label("Symbol('id')");                         %DebugPrint(Symbol("id"));
const slice = big.slice(5, 150);
label("`${slice}` (template)");                %DebugPrint(`${slice}`);
label("slice + ''");                           %DebugPrint(slice + "");
label("JSON.parse(JSON.stringify(slice))");    %DebugPrint(JSON.parse(JSON.stringify(slice)));
label("Buffer.from(slice).toString()");        %DebugPrint(Buffer.from(slice).toString());
label("[...slice].join('')");                  %DebugPrint([...slice].join(""));
label("{ x: 1 }");                             %DebugPrint({ x: 1 });
label("[1, 2, 3]");                            %DebugPrint([1, 2, 3]);
