// The code runner: every run gets a fresh Web Worker, so an infinite loop can be stopped (the worker is terminated
// after a timeout) and nothing leaks between runs.
//
// Output follows Node 24, so what the page prints is what `node file.js` prints:
//   - console.* is replaced by a port of Node's util.format / util.inspect (lib/internal/util/inspect.js): the same
//     quotes, line breaking at 80 columns, grouping of long number arrays, depth 2, getters, extra array keys, ...
//     The rules below keep Node's structure and names so they can be compared with that file.
//   - like Node, a run ends when nothing is left to do: pending timers (setTimeout, setInterval, setImmediate) run
//     first; an uncaught error, in a timer or as an unhandled promise rejection, ends the run as Node would.
//   - lines are streamed to the page as they are printed, so a run that is stopped keeps what it printed.
// Exposed as window.JsRunner.run(code, { timeoutMs }) → Promise<{ lines, value, raw, hasValue, error, timedOut }>.
// makeFormatter() and workerMain() run inside the worker: they are turned into source with Function.prototype.toString,
// so they must not use anything from the surrounding scope.
(function () {
  function makeFormatter() {
    const kObjectType = 0;
    const kArrayType = 1;
    const kArrayExtrasType = 2;
    const keyStrRegExp = /^[a-zA-Z_][a-zA-Z_0-9]*$/;
    const numberRegExp = /^(0|[1-9][0-9]*)$/;
    const kMinLineLength = 16;
    const defaults = { depth: 2, breakLength: 80, compact: 3, maxArrayLength: 100, maxStringLength: 10000 };
    const hex = (n) => n.toString(16).toUpperCase().padStart(2, "0");
    const meta = [];
    for (let i = 0; i < 160; i++) meta[i] = i < 32 || i >= 127 ? "\\x" + hex(i) : "";
    Object.assign(meta, { 8: "\\b", 9: "\\t", 10: "\\n", 12: "\\f", 13: "\\r", 39: "\\'", 92: "\\\\" });
    const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const tagOf = (v) => Object.prototype.toString.call(v).slice(8, -1);
    // Captured before any user code runs, as Node does at startup.
    const builtInObjects = new Set(Object.getOwnPropertyNames(globalThis).filter((e) => /^[A-Z][a-zA-Z0-9]+$/.test(e)));

    function strEscape(str) {
      let singleQuote = 39;
      if (str.includes("'")) {
        if (!str.includes('"')) singleQuote = -1;
        else if (!str.includes("`") && !str.includes("${")) singleQuote = -2;
      }
      let result = "";
      let last = 0;
      for (let i = 0; i < str.length; i++) {
        const point = str.charCodeAt(i);
        if (point === singleQuote || point === 92 || point < 32 || (point > 126 && point < 160)) {
          result += str.slice(last, i) + meta[point];
          last = i + 1;
        } else if (point >= 0xd800 && point <= 0xdfff) {
          if (point <= 0xdbff && i + 1 < str.length) {
            const next = str.charCodeAt(i + 1);
            if (next >= 0xdc00 && next <= 0xdfff) { i++; continue; }
          }
          result += str.slice(last, i) + "\\u" + point.toString(16);
          last = i + 1;
        }
      }
      if (last !== str.length) result += str.slice(last);
      const q = singleQuote === -1 ? '"' : singleQuote === -2 ? "`" : "'";
      return q + result + q;
    }

    const isZeroWidth = (code) => code <= 0x1f || (code >= 0x7f && code <= 0x9f) || (code >= 0x300 && code <= 0x36f) ||
      (code >= 0x200b && code <= 0x200f) || (code >= 0x20d0 && code <= 0x20ff) || (code >= 0xfe00 && code <= 0xfe0f) ||
      (code >= 0xfe20 && code <= 0xfe2f) || (code >= 0xe0100 && code <= 0xe01ef);
    const isFullWidth = (code) => code >= 0x1100 && (code <= 0x115f || code === 0x2329 || code === 0x232a ||
      (code >= 0x2e80 && code <= 0x3247 && code !== 0x303f) || (code >= 0x3250 && code <= 0x4dbf) ||
      (code >= 0x4e00 && code <= 0xa4c6) || (code >= 0xa960 && code <= 0xa97c) || (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) || (code >= 0xfe10 && code <= 0xfe19) || (code >= 0xfe30 && code <= 0xfe6b) ||
      (code >= 0xff01 && code <= 0xff60) || (code >= 0xffe0 && code <= 0xffe6) || (code >= 0x1b000 && code <= 0x1b001) ||
      (code >= 0x1f200 && code <= 0x1f251) || (code >= 0x1f300 && code <= 0x1f64f) || (code >= 0x20000 && code <= 0x3fffd));
    function getStringWidth(str) {
      let width = 0;
      for (const ch of String(str)) {
        const code = ch.codePointAt(0);
        if (!isZeroWidth(code)) width += isFullWidth(code) ? 2 : 1;
      }
      return width;
    }

    const formatNumber = (n) => (Object.is(n, -0) ? "-0" : String(n));
    function formatPrimitive(value, ctx) {
      if (typeof value === "string") {
        let trailer = "";
        if (value.length > ctx.maxStringLength) {
          const remaining = value.length - ctx.maxStringLength;
          value = value.slice(0, ctx.maxStringLength);
          trailer = "... " + remaining + " more character" + (remaining > 1 ? "s" : "");
        }
        if (value.length > kMinLineLength && value.length > ctx.breakLength - ctx.indentationLvl - 4) {
          return value.split(/(?<=\n)/).map(strEscape).join(" +\n" + " ".repeat(ctx.indentationLvl + 2)) + trailer;
        }
        return strEscape(value) + trailer;
      }
      if (typeof value === "number") return formatNumber(value);
      if (typeof value === "bigint") return value + "n";
      if (typeof value === "boolean" || typeof value === "undefined") return String(value);
      return value.toString();   // symbol
    }

    function getPrefix(constructor, tag, fallback, size = "") {
      if (constructor === null) {
        if (tag !== "" && fallback !== tag) return "[" + fallback + size + ": null prototype] [" + tag + "] ";
        return "[" + fallback + size + ": null prototype] ";
      }
      let result = constructor + size + " ";
      if (tag !== "") {
        const position = constructor.indexOf(tag);
        if (position === -1) result += "[" + tag + "] ";
        else {
          const endPos = position + tag.length;
          if (endPos !== constructor.length && constructor[endPos] === constructor[endPos].toLowerCase()) result += "[" + tag + "] ";
        }
      }
      return result;
    }
    function getConstructorName(obj, ctx, recurseTimes) {
      let firstProto;
      const tmp = obj;
      while (obj) {
        const descriptor = Object.getOwnPropertyDescriptor(obj, "constructor");
        if (descriptor !== undefined && typeof descriptor.value === "function" && descriptor.value.name !== "") {
          let isInstance = false;
          try { isInstance = tmp instanceof descriptor.value; } catch { /* ignore */ }
          if (isInstance) return String(descriptor.value.name);
        }
        obj = Object.getPrototypeOf(obj);
        if (firstProto === undefined) firstProto = obj;
      }
      if (firstProto === null) return null;
      const res = tagOf(tmp);
      if (recurseTimes > ctx.depth) return res + " <Complex prototype>";
      const protoConstr = getConstructorName(firstProto, ctx, recurseTimes + 1);
      return protoConstr === null ? res + " <[Object: null prototype] {}>" : res + " <" + protoConstr + ">";
    }
    const getCtxStyle = (value, constructor, tag) => getPrefix(constructor, tag, constructor === null ? (tagOf(value) === tag ? "Object" : tagOf(value)) : "");
    function getKeys(value) {
      const keys = Object.keys(value);
      for (const s of Object.getOwnPropertySymbols(value)) if (Object.prototype.propertyIsEnumerable.call(value, s)) keys.push(s);
      return keys;
    }
    const isIndex = (k) => numberRegExp.test(k) && Number(k) < 2 ** 32 - 1;
    const getOwnNonIndexProperties = (value) => getKeys(value).filter((k) => typeof k === "symbol" || !isIndex(k));

    function getFunctionBase(value, constructor, tag) {
      const stringified = Function.prototype.toString.call(value);
      if (stringified.startsWith("class") && stringified.endsWith("}")) {
        const slice = stringified.slice(5, -1);
        const bracketIndex = slice.indexOf("{");
        if (bracketIndex !== -1 && (!slice.slice(0, bracketIndex).includes("(") ||
            /^(\s+[^(]*?)\s*{/.test(slice.replace(/(\/\/.*?\n)|(\/\*(.|\n)*?\*\/)/g, "")))) {
          const name = (hasOwn(value, "name") && value.name) || "(anonymous)";
          let base = "class " + name;
          if (constructor !== "Function" && constructor !== null) base += " [" + constructor + "]";
          if (tag !== "" && constructor !== tag) base += " [" + tag + "]";
          if (constructor !== null) {
            const superName = Object.getPrototypeOf(value).name;
            if (superName) base += " extends " + superName;
          } else base += " extends [null prototype]";
          return "[" + base + "]";
        }
      }
      const kind = tagOf(value);
      let type = "Function";
      if (kind === "GeneratorFunction" || kind === "AsyncGeneratorFunction") type = "Generator" + type;
      if (kind === "AsyncFunction" || kind === "AsyncGeneratorFunction") type = "Async" + type;
      let base = "[" + type;
      if (constructor === null) base += " (null prototype)";
      base += value.name === "" ? " (anonymous)" : ": " + (typeof value.name === "string" ? value.name : String(value.name));
      base += "]";
      if (constructor !== type && constructor !== null) base += " " + constructor;
      if (tag !== "" && constructor !== tag) base += " [" + tag + "]";
      return base;
    }

    function formatValue(ctx, value, recurseTimes) {
      if (typeof value !== "object" && typeof value !== "function") return formatPrimitive(value, ctx);
      if (value === null) return "null";
      if (ctx.seen.includes(value)) {
        let index = 1;
        if (ctx.circular === undefined) {
          ctx.circular = new Map();
          ctx.circular.set(value, index);
        } else {
          index = ctx.circular.get(value);
          if (index === undefined) {
            index = ctx.circular.size + 1;
            ctx.circular.set(value, index);
          }
        }
        return "[Circular *" + index + "]";
      }
      return formatRaw(ctx, value, recurseTimes);
    }

    function formatRaw(ctx, value, recurseTimes) {
      let keys;
      const constructor = getConstructorName(value, ctx, recurseTimes);
      let tag = "";
      try { tag = value[Symbol.toStringTag]; } catch { /* ignore */ }
      if (typeof tag !== "string" || (tag !== "" && Object.prototype.propertyIsEnumerable.call(value, Symbol.toStringTag))) tag = "";
      let base = "";
      let formatter = () => [];
      let braces;
      let noIterator = true;
      let extrasType = kObjectType;
      const kind = tagOf(value);

      if (Symbol.iterator in value || constructor === null) {
        noIterator = false;
        if (Array.isArray(value)) {
          const prefix = constructor !== "Array" || tag !== "" ? getPrefix(constructor, tag, "Array", "(" + value.length + ")") : "";
          keys = getOwnNonIndexProperties(value);
          braces = [prefix + "[", "]"];
          if (value.length === 0 && keys.length === 0) return braces[0] + "]";
          extrasType = kArrayExtrasType;
          formatter = formatArray;
        } else if (value instanceof Set || kind === "Set") {
          const prefix = getPrefix(constructor, tag, "Set", "(" + value.size + ")");
          keys = getKeys(value);
          formatter = formatSet;
          if (value.size === 0 && keys.length === 0) return prefix + "{}";
          braces = [prefix + "{", "}"];
        } else if (value instanceof Map || kind === "Map") {
          const prefix = getPrefix(constructor, tag, "Map", "(" + value.size + ")");
          keys = getKeys(value);
          formatter = formatMap;
          if (value.size === 0 && keys.length === 0) return prefix + "{}";
          braces = [prefix + "{", "}"];
        } else if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
          keys = getOwnNonIndexProperties(value);
          const prefix = getPrefix(constructor, tag, "", "(" + value.length + ")");
          braces = [prefix + "[", "]"];
          if (value.length === 0 && keys.length === 0) return braces[0] + "]";
          formatter = formatTypedArray;
          extrasType = kArrayExtrasType;
        } else {
          noIterator = true;
        }
      }
      if (noIterator) {
        keys = getKeys(value);
        braces = ["{", "}"];
        if (typeof value === "function") {
          base = getFunctionBase(value, constructor, tag);
          if (keys.length === 0) return base;
        } else if (constructor === "Object") {
          if (kind === "Arguments") braces[0] = "[Arguments] {";
          else if (tag !== "") braces[0] = getPrefix(constructor, tag, "Object") + "{";
          if (keys.length === 0) return braces[0] + "}";
        } else if (value instanceof RegExp) {
          base = RegExp.prototype.toString.call(value);
          const prefix = getPrefix(constructor, tag, "RegExp");
          if (prefix !== "RegExp ") base = prefix + base;
          if (keys.length === 0 || recurseTimes > ctx.depth) return base;
        } else if (value instanceof Date) {
          base = isNaN(value.getTime()) ? Date.prototype.toString.call(value) : value.toISOString();
          const prefix = getPrefix(constructor, tag, "Date");
          if (prefix !== "Date ") base = prefix + base;
          if (keys.length === 0) return base;
        } else if (value instanceof Error) {
          // As in Node: the stack (its "at" lines name browser locations here), then own extra properties
          // such as `code`, and a non-enumerable `cause` as [cause].
          keys = keys.filter((k) => k !== "stack" && k !== "message");
          if (hasOwn(value, "cause") && !keys.includes("cause")) keys.push("cause");
          base = typeof value.stack === "string" && value.stack ? value.stack : "[" + Error.prototype.toString.call(value) + "]";
          if (ctx.indentationLvl !== 0) base = base.replace(/\n/g, "\n" + " ".repeat(ctx.indentationLvl));
          if (keys.length === 0) return base;
        } else if (kind === "Promise") {
          braces[0] = getPrefix(constructor, tag, "Promise") + "{";
          // A page cannot read a promise's state synchronously; Node prints it (<pending>, the value or <rejected>).
          formatter = () => ["<state: run in Node to see it>"];
        } else if (kind === "WeakSet" || kind === "WeakMap") {
          braces[0] = getPrefix(constructor, tag, kind) + "{";
          formatter = () => ["<items unknown>"];
        } else if (value instanceof Number || value instanceof String || value instanceof Boolean || kind === "BigInt" || kind === "Symbol") {
          const type = value instanceof Number ? "Number" : value instanceof String ? "String" : value instanceof Boolean ? "Boolean" : kind;
          if (type === "String") keys.splice(0, value.length);
          base = "[" + type;
          if (type !== constructor) base += constructor === null ? " (null prototype)" : " (" + constructor + ")";
          base += ": " + formatPrimitive(value.valueOf(), { ...defaults, indentationLvl: 0 }) + "]";
          if (tag !== "" && tag !== constructor) base += " [" + tag + "]";
          if (keys.length === 0) return base;
        } else {
          if (keys.length === 0) return getCtxStyle(value, constructor, tag) + "{}";
          braces[0] = getCtxStyle(value, constructor, tag) + "{";
        }
      }

      if (recurseTimes > ctx.depth) {
        let constructorName = getCtxStyle(value, constructor, tag).slice(0, -1);
        if (constructor !== null) constructorName = "[" + constructorName + "]";
        return constructorName;
      }
      recurseTimes += 1;
      ctx.seen.push(value);
      ctx.currentDepth = recurseTimes;
      const output = formatter(ctx, value, recurseTimes);
      for (let i = 0; i < keys.length; i++) output.push(formatProperty(ctx, value, recurseTimes, keys[i], extrasType));
      if (ctx.circular !== undefined) {
        const index = ctx.circular.get(value);
        if (index !== undefined) base = base === "" ? "<ref *" + index + ">" : "<ref *" + index + "> " + base;
      }
      ctx.seen.pop();
      return reduceToSingleString(ctx, output, base, braces, extrasType, recurseTimes, value);
    }

    const remainingText = (n) => "... " + n + " more item" + (n > 1 ? "s" : "");
    function formatArray(ctx, value, recurseTimes) {
      const len = Math.min(Math.max(0, ctx.maxArrayLength), value.length);
      const remaining = value.length - len;
      const output = [];
      for (let i = 0; i < len; i++) {
        const desc = Object.getOwnPropertyDescriptor(value, i);
        if (desc === undefined) return formatSpecialArray(ctx, value, recurseTimes, len, output, i);
        output.push(formatProperty(ctx, value, recurseTimes, i, kArrayType, desc));
      }
      if (remaining > 0) output.push(remainingText(remaining));
      return output;
    }
    function formatSpecialArray(ctx, value, recurseTimes, maxLength, output, i) {
      const keys = Object.keys(value);
      let index = i;
      for (; i < keys.length && output.length < maxLength; i++) {
        const key = keys[i];
        const tmp = +key;
        if (tmp > 2 ** 32 - 2) break;
        if (String(index) !== key) {
          if (!numberRegExp.test(key)) break;
          const emptyItems = tmp - index;
          output.push("<" + emptyItems + " empty item" + (emptyItems > 1 ? "s" : "") + ">");
          index = tmp;
          if (output.length === maxLength) break;
        }
        output.push(formatProperty(ctx, value, recurseTimes, key, kArrayType));
        index++;
      }
      const remaining = value.length - index;
      if (output.length !== maxLength) {
        if (remaining > 0) output.push("<" + remaining + " empty item" + (remaining > 1 ? "s" : "") + ">");
      } else if (remaining > 0) output.push(remainingText(remaining));
      return output;
    }
    function formatTypedArray(ctx, value) {
      const max = Math.min(Math.max(0, ctx.maxArrayLength), value.length);
      const output = [];
      for (let i = 0; i < max; i++) output.push(formatPrimitive(value[i], ctx));
      if (value.length > max) output.push(remainingText(value.length - max));
      return output;
    }
    function formatSet(ctx, value, recurseTimes) {
      const max = Math.min(Math.max(0, ctx.maxArrayLength), value.size);
      const output = [];
      ctx.indentationLvl += 2;
      let i = 0;
      for (const v of value) {
        if (i >= max) break;
        output.push(formatValue(ctx, v, recurseTimes));
        i++;
      }
      if (value.size > max) output.push(remainingText(value.size - max));
      ctx.indentationLvl -= 2;
      return output;
    }
    function formatMap(ctx, value, recurseTimes) {
      const max = Math.min(Math.max(0, ctx.maxArrayLength), value.size);
      const output = [];
      ctx.indentationLvl += 2;
      let i = 0;
      for (const [k, v] of value) {
        if (i >= max) break;
        output.push(formatValue(ctx, k, recurseTimes) + " => " + formatValue(ctx, v, recurseTimes));
        i++;
      }
      if (value.size > max) output.push(remainingText(value.size - max));
      ctx.indentationLvl -= 2;
      return output;
    }

    function formatProperty(ctx, value, recurseTimes, key, type, desc) {
      let name;
      let str;
      desc = desc || Object.getOwnPropertyDescriptor(value, key) || { value: value[key], enumerable: true };
      if (desc.value !== undefined) {
        ctx.indentationLvl += 2;
        str = formatValue(ctx, desc.value, recurseTimes);
        ctx.indentationLvl -= 2;
      } else if (desc.get !== undefined) {
        str = desc.set !== undefined ? "[Getter/Setter]" : "[Getter]";
      } else if (desc.set !== undefined) {
        str = "[Setter]";
      } else {
        str = "undefined";
      }
      if (type === kArrayType) return str;
      if (typeof key === "symbol") name = key.toString().replace(/[\x00-\x1f\x27\x5c\x7f-\x9f]/g, (c) => meta[c.charCodeAt(0)]);
      else if (keyStrRegExp.test(key)) name = key === "__proto__" ? "['__proto__']" : key;
      else name = strEscape(key);
      if (desc.enumerable === false) name = "[" + name + "]";
      return name + ": " + str;
    }

    function groupArrayElements(ctx, output, value) {
      let totalLength = 0;
      let maxLength = 0;
      let outputLength = output.length;
      if (ctx.maxArrayLength < output.length) outputLength--;
      const separatorSpace = 2;
      const dataLen = new Array(outputLength);
      for (let i = 0; i < outputLength; i++) {
        const len = getStringWidth(output[i]);
        dataLen[i] = len;
        totalLength += len + separatorSpace;
        if (maxLength < len) maxLength = len;
      }
      const actualMax = maxLength + separatorSpace;
      if (actualMax * 3 + ctx.indentationLvl < ctx.breakLength && (totalLength / actualMax > 5 || maxLength <= 6)) {
        const approxCharHeights = 2.5;
        const averageBias = Math.sqrt(actualMax - totalLength / output.length);
        const biasedMax = Math.max(actualMax - 3 - averageBias, 1);
        const columns = Math.min(
          Math.round(Math.sqrt(approxCharHeights * biasedMax * outputLength) / biasedMax),
          Math.floor((ctx.breakLength - ctx.indentationLvl) / actualMax),
          ctx.compact * 4,
          15,
        );
        if (columns <= 1) return output;
        const tmp = [];
        const maxLineLength = [];
        for (let i = 0; i < columns; i++) {
          let lineMaxLength = 0;
          for (let j = i; j < output.length; j += columns) if (dataLen[j] > lineMaxLength) lineMaxLength = dataLen[j];
          maxLineLength[i] = lineMaxLength + separatorSpace;
        }
        let padStart = true;
        if (value !== undefined) {
          for (let i = 0; i < output.length; i++) {
            if (typeof value[i] !== "number" && typeof value[i] !== "bigint") { padStart = false; break; }
          }
        }
        for (let i = 0; i < outputLength; i += columns) {
          const max = Math.min(i + columns, outputLength);
          let str = "";
          let j = i;
          for (; j < max - 1; j++) {
            const padding = maxLineLength[j - i] + output[j].length - dataLen[j];
            str += padStart ? (output[j] + ", ").padStart(padding, " ") : (output[j] + ", ").padEnd(padding, " ");
          }
          if (padStart) {
            const padding = maxLineLength[j - i] + output[j].length - dataLen[j] - separatorSpace;
            str += output[j].padStart(padding, " ");
          } else {
            str += output[j];
          }
          tmp.push(str);
        }
        if (ctx.maxArrayLength < output.length) tmp.push(output[outputLength]);
        output = tmp;
      }
      return output;
    }

    function isBelowBreakLength(ctx, output, start, base) {
      if (ctx.breakLength === Infinity) {
        if (base !== "" && base.includes("\n")) return false;
        return !output.some((o) => o.includes("\n"));
      }
      let totalLength = output.length + start;
      if (totalLength + output.length > ctx.breakLength) return false;
      for (let i = 0; i < output.length; i++) {
        totalLength += output[i].length;
        if (totalLength > ctx.breakLength) return false;
      }
      return base === "" || !base.includes("\n");
    }

    function reduceToSingleString(ctx, output, base, braces, extrasType, recurseTimes, value) {
      const entries = output.length;
      if (extrasType === kArrayExtrasType && entries > 6) output = groupArrayElements(ctx, output, value);
      if (ctx.currentDepth - recurseTimes < ctx.compact && entries === output.length) {
        const start = output.length + ctx.indentationLvl + braces[0].length + base.length + 10;
        if (isBelowBreakLength(ctx, output, start, base)) {
          const joined = output.join(", ");
          if (!joined.includes("\n")) return (base ? base + " " : "") + braces[0] + " " + joined + " " + braces[1];
        }
      }
      const indentation = "\n" + " ".repeat(ctx.indentationLvl);
      return (base ? base + " " : "") + braces[0] + indentation + "  " + output.join("," + indentation + "  ") + indentation + braces[1];
    }

    function inspect(value, options) {
      const ctx = { ...defaults, ...options, seen: [], indentationLvl: 0, currentDepth: 0 };
      if (ctx.depth === null) ctx.depth = Infinity;
      return formatValue(ctx, value, 0);
    }

    function hasBuiltInToString(value) {
      let hasOwnToString = hasOwn;
      let hasOwnToPrimitive = hasOwn;
      if (typeof value.toString !== "function") {
        if (typeof value[Symbol.toPrimitive] !== "function") return true;
        if (hasOwn(value, Symbol.toPrimitive)) return false;
        hasOwnToString = () => false;
      } else if (hasOwn(value, "toString")) {
        return false;
      } else if (typeof value[Symbol.toPrimitive] !== "function") {
        hasOwnToPrimitive = () => false;
      } else if (hasOwn(value, Symbol.toPrimitive)) {
        return false;
      }
      let pointer = value;
      do { pointer = Object.getPrototypeOf(pointer); } while (!hasOwnToString(pointer, "toString") && !hasOwnToPrimitive(pointer, Symbol.toPrimitive));
      const descriptor = Object.getOwnPropertyDescriptor(pointer, "constructor");
      return descriptor !== undefined && typeof descriptor.value === "function" && builtInObjects.has(descriptor.value.name);
    }
    function tryStringify(arg) {
      try { return JSON.stringify(arg); } catch (err) {
        if (err.name === "TypeError" && /circular/i.test(err.message)) return "[Circular]";
        throw err;
      }
    }

    // util.format, as console.log uses it.
    function format(args) {
      const first = args[0];
      let a = 0;
      let str = "";
      let join = "";
      if (typeof first === "string") {
        if (args.length === 1) return first;
        let tempStr;
        let lastPos = 0;
        for (let i = 0; i < first.length - 1; i++) {
          if (first.charCodeAt(i) === 37) {   // '%'
            const nextChar = first.charCodeAt(++i);
            if (a + 1 !== args.length) {
              switch (nextChar) {
                case 115: {   // 's'
                  const t = args[++a];
                  if (typeof t === "number") tempStr = formatNumber(t);
                  else if (typeof t === "bigint") tempStr = t + "n";
                  else if (typeof t !== "object" || t === null || !hasBuiltInToString(t)) tempStr = String(t);
                  else tempStr = inspect(t, { depth: 0 });
                  break;
                }
                case 106: tempStr = tryStringify(args[++a]); break;   // 'j'
                case 100: {   // 'd'
                  const n = args[++a];
                  tempStr = typeof n === "bigint" ? n + "n" : typeof n === "symbol" ? "NaN" : formatNumber(Number(n));
                  break;
                }
                case 79: tempStr = inspect(args[++a]); break;   // 'O'
                case 111: tempStr = inspect(args[++a], { depth: 4 }); break;   // 'o' (Node also shows hidden properties)
                case 105: {   // 'i'
                  const n = args[++a];
                  tempStr = typeof n === "bigint" ? n + "n" : typeof n === "symbol" ? "NaN" : formatNumber(parseInt(n));
                  break;
                }
                case 102: {   // 'f'
                  const n = args[++a];
                  tempStr = typeof n === "symbol" ? "NaN" : formatNumber(parseFloat(n));
                  break;
                }
                case 99: a += 1; tempStr = ""; break;   // 'c'
                case 37: str += first.slice(lastPos, i); lastPos = i + 1; continue;   // '%%'
                default: continue;
              }
              if (lastPos !== i - 1) str += first.slice(lastPos, i - 1);
              str += tempStr;
              lastPos = i + 1;
            } else if (nextChar === 37) {
              str += first.slice(lastPos, i);
              lastPos = i + 1;
            }
          }
        }
        if (lastPos !== 0) {
          a++;
          join = " ";
          if (lastPos < first.length) str += first.slice(lastPos);
        }
      }
      while (a < args.length) {
        const v = args[a];
        str += join + (typeof v !== "string" ? inspect(v) : v);
        join = " ";
        a++;
      }
      return str;
    }

    // console.table, ported from Node's lib/internal/cli_table.js and Console.prototype.table.
    function renderTable(head, columns) {
      const renderRow = (row, widths) => "│ " + row.map((cell, i) => cell + " ".repeat(Math.ceil(widths[i] - getStringWidth(cell)))).join(" │ ") + " │";
      const rows = [];
      const widths = head.map((h) => getStringWidth(h));
      const longest = Math.max(...columns.map((c) => c.length));
      for (let i = 0; i < head.length; i++) {
        for (let j = 0; j < longest; j++) {
          rows[j] ??= [];
          const value = (rows[j][i] = hasOwn(columns[i], j) ? columns[i][j] : "");
          widths[i] = Math.max(widths[i] || 0, getStringWidth(value));
        }
      }
      const divider = widths.map((w) => "─".repeat(w + 2));
      return "┌" + divider.join("┬") + "┐\n" + renderRow(head, widths) + "\n├" + divider.join("┼") + "┤\n" +
        rows.map((r) => renderRow(r, widths) + "\n").join("") + "└" + divider.join("┴") + "┘";
    }
    function table(data, properties) {
      if (data === null || typeof data !== "object") return null;
      const cell = (v) => inspect(v, { depth: v !== null && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 2 ? -1 : 0, maxArrayLength: 3, breakLength: Infinity });
      const indexes = (n) => Array.from({ length: n }, (_, i) => cell(i));
      if (data instanceof Map) {
        const keys = [];
        const values = [];
        for (const [k, v] of data) { keys.push(cell(k)); values.push(cell(v)); }
        return renderTable(["(iteration index)", "Key", "Values"], [indexes(keys.length), keys, values]);
      }
      if (data instanceof Set) {
        const values = [...data].map(cell);
        return renderTable(["(iteration index)", "Values"], [indexes(values.length), values]);
      }
      const map = Object.create(null);
      let hasPrimitives = false;
      const valuesKeyArray = [];
      const indexKeyArray = Object.keys(data);
      for (let i = 0; i < indexKeyArray.length; i++) {
        const item = data[indexKeyArray[i]];
        const primitive = item === null || (typeof item !== "function" && typeof item !== "object");
        if (properties === undefined && primitive) {
          hasPrimitives = true;
          valuesKeyArray[i] = cell(item);
        } else {
          for (const key of properties || Object.keys(item)) {
            map[key] ??= [];
            map[key][i] = (primitive && properties) || !hasOwn(item, key) ? "" : cell(item[key]);
          }
        }
      }
      const keys = Object.keys(map);
      const values = Object.values(map);
      if (hasPrimitives) { keys.push("Values"); values.push(valuesKeyArray); }
      return renderTable(["(index)", ...keys], [indexKeyArray, ...values]);
    }

    return { inspect, format, table };
  }

  function workerMain(makeFormatter) {
    const { inspect, format, table } = makeFormatter();
    const MAX_LINES = 10000;
    let lineCount = 0;
    let finished = false;
    let settleMs = 30;
    let indent = "";
    let report = { value: null, raw: null, hasValue: false };
    globalThis.__output = [];   // what the program printed so far, readable by challenge tests

    const emitText = (stream, text) => {
      if (finished) return;   // Node has exited: nothing more is printed
      if (indent) text = indent + text.replace(/\n/g, "\n" + indent);
      if (stream === "out") globalThis.__output.push(text);
      if (++lineCount <= MAX_LINES) postMessage({ type: "line", line: { stream, text } });
      else if (lineCount === MAX_LINES + 1) postMessage({ type: "line", line: { stream: "err", text: "(output truncated after " + MAX_LINES + " lines)" } });
    };
    const emit = (stream) => (...args) => emitText(stream, format(args));
    console.log = emit("out"); console.info = emit("out"); console.debug = emit("out");
    console.error = emit("err"); console.warn = emit("err");
    console.dir = (v, options) => emitText("out", inspect(v, options && options.depth !== undefined ? { depth: options.depth } : undefined));
    console.trace = (...a) => emitText("err", "Trace" + (a.length ? ": " + format(a) : ""));
    console.group = console.groupCollapsed = (...a) => { if (a.length) emit("out")(...a); indent += "  "; };
    console.groupEnd = () => { indent = indent.slice(2); };
    const counts = new Map();
    console.count = (label = "default") => { label = String(label); counts.set(label, (counts.get(label) || 0) + 1); emitText("out", label + ": " + counts.get(label)); };
    console.countReset = (label = "default") => { counts.delete(String(label)); };
    console.assert = (cond, ...a) => {
      if (cond) return;
      if (a.length) a[0] = "Assertion failed: " + a[0]; else a = ["Assertion failed"];
      emit("err")(...a);
    };
    const timers = new Map();
    const formatTime = (ms) => (ms >= 1000 ? (ms / 1000).toFixed(3) + "s" : Number(ms.toFixed(3)) + "ms");
    const timeLine = (label, end, extra) => {
      label = String(label);
      if (!timers.has(label)) { emitText("err", "Warning: No such label '" + label + "' for console." + (end ? "timeEnd()" : "timeLog()")); return; }
      emitText("out", [label + ": " + formatTime(performance.now() - timers.get(label)), ...extra.map((x) => (typeof x === "string" ? x : inspect(x)))].join(" "));
      if (end) timers.delete(label);
    };
    console.time = (label = "default") => { timers.set(String(label), performance.now()); };
    console.timeEnd = (label = "default") => timeLine(label, true, []);
    console.timeLog = (label = "default", ...extra) => timeLine(label, false, extra);
    console.table = (data, properties) => { const t = table(data, properties); t === null ? console.log(data) : emitText("out", t); };

    // ---------------------------------------------------------------- the event loop, as Node runs it
    const realSetTimeout = setTimeout;
    const realClearTimeout = clearTimeout;
    const realSetInterval = setInterval;
    const realClearInterval = clearInterval;
    const live = new Set();   // pending timers: the run is not over while any remain
    const describe = (err) => (err instanceof Error || (err && typeof err.name === "string" && typeof err.message === "string") ? err.name + ": " + err.message : inspect(err));
    function finish(error) {
      if (finished) return;
      finished = true;
      postMessage({ type: "done", result: { ...report, error: error === undefined ? null : error } });
    }
    const uncaught = (err) => finish(describe(err));
    function checkDone() {
      // wait a moment so promise callbacks and unhandled-rejection events are processed first
      realSetTimeout(() => { if (!live.size) finish(); }, settleMs);
    }
    const guard = (fn, args) => {
      try { typeof fn === "function" ? fn(...args) : (0, eval)(String(fn)); } catch (err) { uncaught(err); }
    };
    globalThis.setTimeout = (fn, ms, ...args) => {
      const id = realSetTimeout(() => { live.delete(id); guard(fn, args); checkDone(); }, ms);
      live.add(id);
      return id;
    };
    globalThis.clearTimeout = (id) => { if (live.delete(id)) { realClearTimeout(id); checkDone(); } };
    globalThis.setInterval = (fn, ms, ...args) => {
      const id = realSetInterval(() => guard(fn, args), ms);
      live.add(id);
      return id;
    };
    globalThis.clearInterval = (id) => { if (live.delete(id)) { realClearInterval(id); checkDone(); } };
    globalThis.setImmediate = (fn, ...args) => globalThis.setTimeout(fn, 0, ...args);
    globalThis.clearImmediate = (id) => globalThis.clearTimeout(id);
    addEventListener("unhandledrejection", (e) => { e.preventDefault(); uncaught(e.reason); });
    addEventListener("error", (e) => { e.preventDefault(); uncaught(e.error !== undefined ? e.error : e.message); });

    onmessage = (e) => {
      settleMs = e.data.settleMs;
      let value;
      try {
        value = (0, eval)(e.data.code);
      } catch (err) {
        uncaught(err);
        return;
      }
      let shown;
      try { shown = inspect(value); } catch { shown = String(value); }
      report = { value: shown, raw: typeof value === "string" ? value : null, hasValue: true };
      checkDone();
    };
  }

  const workerSource = `${workerMain.toString()}\nworkerMain(${makeFormatter.toString()});`;
  const url = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));

  function run(code, { timeoutMs = 5000, settleMs = 30 } = {}) {
    return new Promise((resolve) => {
      const worker = new Worker(url);
      const lines = [];
      const end = (result) => {
        clearTimeout(timer);
        worker.terminate();
        resolve({ lines, value: null, raw: null, hasValue: false, error: null, timedOut: false, timeoutMs, ...result });
      };
      const timer = setTimeout(() => end({ timedOut: true }), timeoutMs);
      worker.onmessage = (e) => (e.data.type === "line" ? lines.push(e.data.line) : end(e.data.result));
      worker.onerror = (e) => { e.preventDefault(); end({ error: e.message }); };
      worker.postMessage({ code, settleMs });
    });
  }
  // The text a learner sees for a run: console output, then the error (as Node reports an uncaught one).
  function transcript(r) {
    const out = r.lines.map((l) => l.text);
    if (r.error) out.push("Uncaught " + r.error);
    if (r.timedOut) out.push(`(stopped after ${Math.round((r.timeoutMs ?? 5000) / 1000)} seconds: an infinite loop, or a timer that never stops?)`);
    return out.join("\n");
  }
  window.JsRunner = { run, transcript };
})();
