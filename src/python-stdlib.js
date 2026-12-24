const forbidden = new Set(["__proto__", "prototype", "constructor"]);

function string(value, name) {
  if (typeof value !== "string") throw new TypeError(name + " expects a string.");
  return value;
}
function array(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + " expects an array.");
  const copy = [];
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i));
    if (!d || !Object.hasOwn(d, "value")) throw new TypeError(name + " rejects sparse arrays and accessors.");
    copy.push(d.value);
  }
  return copy;
}
function finite(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(name + " expects finite numbers.");
  return value;
}
function integer(value, name) {
  if (!Number.isSafeInteger(value)) throw new TypeError(name + " expects safe integers.");
  return value;
}
function ownObject(value, name) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new TypeError(name + " expects an object.");
  const entries = [];
  for (const key of Object.keys(value)) {
    if (forbidden.has(key)) throw new TypeError(name + " rejects unsafe keys.");
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (!d || !Object.hasOwn(d, "value")) throw new TypeError(name + " rejects accessor properties.");
    entries.push([key, d.value]);
  }
  return entries;
}
function gcdPair(a, b) {
  a = Math.abs(integer(a, "mathGcd"));
  b = Math.abs(integer(b, "mathGcd"));
  while (b) [a, b] = [b, a % b];
  return a;
}
function safeResult(value, name) {
  if (!Number.isFinite(value)) throw new RangeError(name + " result must be finite.");
  return value;
}

export const CORE_PYTHON_INSPIRED_FUNCTIONS = Object.freeze({
  mathFactorial(value) {
    const n = integer(value, "mathFactorial");
    if (n < 0 || n > 170) throw new RangeError("mathFactorial accepts integers from 0 to 170.");
    let result = 1;
    for (let i = 2; i <= n; i++) result *= i;
    return result;
  },
  mathGcd(...values) {
    if (!values.length) return 0;
    return values.reduce((a, b) => gcdPair(a, b));
  },
  mathLcm(...values) {
    if (!values.length) return 0;
    return values.reduce((a, b) => {
      const x = integer(a, "mathLcm"), y = integer(b, "mathLcm");
      if (!x || !y) return 0;
      const result = Math.abs((x / gcdPair(x, y)) * y);
      if (!Number.isSafeInteger(result)) throw new RangeError("mathLcm result exceeds the safe integer range.");
      return result;
    });
  },
  mathHypot(...values) {
    if (!values.length) return 0;
    return safeResult(Math.hypot(...values.map(v => finite(v, "mathHypot"))), "mathHypot");
  },
  mathLog(value, base) {
    const n = finite(value, "mathLog");
    if (n <= 0) throw new RangeError("mathLog value must be positive.");
    if (base === undefined) return Math.log(n);
    const b = finite(base, "mathLog");
    if (b <= 0 || b === 1) throw new RangeError("mathLog base must be positive and cannot equal 1.");
    return safeResult(Math.log(n) / Math.log(b), "mathLog");
  },
  mathLog2(value) { return safeResult(Math.log2(finite(value, "mathLog2")), "mathLog2"); },
  mathLog10(value) { return safeResult(Math.log10(finite(value, "mathLog10")), "mathLog10"); },
  mathExp(value) { return safeResult(Math.exp(finite(value, "mathExp")), "mathExp"); },
  mathDegrees(value) { return finite(value, "mathDegrees") * 180 / Math.PI; },
  mathRadians(value) { return finite(value, "mathRadians") * Math.PI / 180; },
  mathIsInteger(value) { return typeof value === "number" && Number.isFinite(value) && Number.isInteger(value); },
  mathIsEven(value) { return integer(value, "mathIsEven") % 2 === 0; },
  mathIsOdd(value) { return integer(value, "mathIsOdd") % 2 !== 0; },

  strCapitalize(value) {
    const s = string(value, "strCapitalize");
    const chars = Array.from(s);
    return chars.length ? chars[0].toLocaleUpperCase() + chars.slice(1).join("").toLocaleLowerCase() : s;
  },
  strTitle(value) {
    return string(value, "strTitle").toLocaleLowerCase().replace(/(^|\s)(\p{L})/gu, (_, gap, letter) => gap + letter.toLocaleUpperCase());
  },
  strCount(value, search) {
    const s = string(value, "strCount"), needle = string(search, "strCount search");
    if (!needle) throw new RangeError("strCount search cannot be empty.");
    let count = 0, at = 0;
    while ((at = s.indexOf(needle, at)) !== -1) { count++; at += needle.length; }
    return count;
  },
  strFind(value, search) { return string(value, "strFind").indexOf(string(search, "strFind search")); },
  strRFind(value, search) { return string(value, "strRFind").lastIndexOf(string(search, "strRFind search")); },
  strReverse(value) { return Array.from(string(value, "strReverse")).reverse().join(""); },
  strRepeat(value, count) {
    const n = integer(count, "strRepeat");
    if (n < 0 || n > 10000) throw new RangeError("strRepeat count must be between 0 and 10000.");
    return string(value, "strRepeat").repeat(n);
  },
  strPadStart(value, width, fill = " ") {
    const n = integer(width, "strPadStart");
    if (n < 0 || n > 100000) throw new RangeError("strPadStart width is out of range.");
    return string(value, "strPadStart").padStart(n, string(fill, "strPadStart fill"));
  },
  strPadEnd(value, width, fill = " ") {
    const n = integer(width, "strPadEnd");
    if (n < 0 || n > 100000) throw new RangeError("strPadEnd width is out of range.");
    return string(value, "strPadEnd").padEnd(n, string(fill, "strPadEnd fill"));
  },
  strIsAlpha(value) { const s = string(value, "strIsAlpha"); return s.length > 0 && /^\p{L}+$/u.test(s); },
  strIsDigit(value) { const s = string(value, "strIsDigit"); return s.length > 0 && /^\p{N}+$/u.test(s); },
  strIsAlnum(value) { const s = string(value, "strIsAlnum"); return s.length > 0 && /^[\p{L}\p{N}]+$/u.test(s); },
  strIsWhitespace(value) { const s = string(value, "strIsWhitespace"); return s.length > 0 && /^\s+$/u.test(s); },
  strLower(value) { return string(value, "strLower").toLocaleLowerCase(); },
  strUpper(value) { return string(value, "strUpper").toLocaleUpperCase(); },
  strStartsWith(value, prefix) { return string(value, "strStartsWith").startsWith(string(prefix, "strStartsWith prefix")); },
  strEndsWith(value, suffix) { return string(value, "strEndsWith").endsWith(string(suffix, "strEndsWith suffix")); },
  strContains(value, part) { return string(value, "strContains").includes(string(part, "strContains part")); },
  strSplit(value, separator) {
    const source = string(value, "strSplit");
    if (separator === undefined) return source.trim() ? source.trim().split(/\s+/u) : [];
    const sep = string(separator, "strSplit separator");
    if (!sep) throw new RangeError("strSplit separator cannot be empty.");
    return source.split(sep);
  },
  strJoin(separator, values) {
    const sep = string(separator, "strJoin separator"), items = array(values, "strJoin");
    return items.map(item => {
      if (typeof item !== "string") throw new TypeError("strJoin values must all be strings.");
      return item;
    }).join(sep);
  },
  strReplace(value, search, replacement) {
    const source = string(value, "strReplace"), needle = string(search, "strReplace search");
    if (!needle) throw new RangeError("strReplace search cannot be empty.");
    return source.split(needle).join(string(replacement, "strReplace replacement"));
  },
  arrayReversed(value) { return array(value, "arrayReversed").reverse(); },
  arrayUnique(value) { return [...new Set(array(value, "arrayUnique"))]; },
  arrayFlatten(value, depth = 1) {
    const items = array(value, "arrayFlatten"), levels = integer(depth, "arrayFlatten depth");
    if (levels < 0 || levels > 32) throw new RangeError("arrayFlatten depth must be between 0 and 32.");
    const result = items.flat(levels);
    if (result.length > 10000) throw new RangeError("arrayFlatten output limit exceeded.");
    return result;
  },


  arraySum(value) { return array(value, "arraySum").reduce((sum, item) => sum + finite(item, "arraySum"), 0); },
  arrayProduct(value) { return array(value, "arrayProduct").reduce((product, item) => product * finite(item, "arrayProduct"), 1); },
  arrayAverage(value) {
    const items = array(value, "arrayAverage");
    if (!items.length) throw new RangeError("arrayAverage requires at least one item.");
    return arraySumValue(items) / items.length;
  },
  arrayFirst(value) { const items = array(value, "arrayFirst"); return items.length ? items[0] : null; },
  arrayLast(value) { const items = array(value, "arrayLast"); return items.length ? items[items.length - 1] : null; },
  arrayEnumerate(value, start = 0) {
    const items = array(value, "arrayEnumerate"), first = integer(start, "arrayEnumerate");
    return items.map((item, index) => [first + index, item]);
  },
  arrayZip(left, right) {
    const a = array(left, "arrayZip"), b = array(right, "arrayZip");
    return Array.from({ length: Math.min(a.length, b.length) }, (_, i) => [a[i], b[i]]);
  },
  arrayCompact(value) { return array(value, "arrayCompact").filter(item => item !== null && item !== undefined); },
  arraySorted(value) {
    const items = array(value, "arraySorted");
    if (!items.every(item => typeof item === "number" && Number.isFinite(item)) &&
        !items.every(item => typeof item === "string")) {
      throw new TypeError("arraySorted accepts an array containing only finite numbers or only strings.");
    }
    return items.sort((a, b) => typeof a === "number" ? a - b : a.localeCompare(b));
  },

  dictGet(value, key) {
    const entries = ownObject(value, "dictGet"), name = string(key, "dictGet key");
    return entries.find(([k]) => k === name)?.[1];
  },
  dictGetDefault(value, key, fallback) {
    const entries = ownObject(value, "dictGetDefault"), name = string(key, "dictGetDefault key");
    const entry = entries.find(([k]) => k === name);
    return entry ? entry[1] : fallback;
  },
  dictFromEntries(value) {
    const entries = array(value, "dictFromEntries"), result = Object.create(null);
    for (const entry of entries) {
      const pair = array(entry, "dictFromEntries entry");
      if (pair.length !== 2 || typeof pair[0] !== "string" || forbidden.has(pair[0]) || Object.hasOwn(result, pair[0])) {
        throw new TypeError("dictFromEntries requires unique safe [string, value] pairs.");
      }
      result[pair[0]] = pair[1];
    }
    return result;
  },
  dictUpdate(value, patch) {
    const result = Object.create(null);
    for (const [key, item] of ownObject(value, "dictUpdate")) result[key] = item;
    for (const [key, item] of ownObject(patch, "dictUpdate")) result[key] = item;
    return result;
  }
});

function arraySumValue(items) {
  return items.reduce((sum, item) => sum + finite(item, "arrayAverage"), 0);
}
