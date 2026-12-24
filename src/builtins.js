const forbiddenKeys = new Set(["__proto__", "prototype", "constructor"]);

function requireNumber(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(name + " expects finite number arguments.");
  }
  return value;
}

function requireArray(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + " expects an array.");
  const result = [];
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(name + " does not accept sparse arrays or accessor elements.");
    }
    result.push(descriptor.value);
  }
  return result;
}

function requireObject(value, name) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(name + " expects a non-array object.");
  }
  return value;
}

function ownEntries(value, name) {
  const object = requireObject(value, name);
  const entries = [];
  for (const key of Object.keys(object)) {
    if (forbiddenKeys.has(key)) throw new TypeError(name + " encountered a forbidden property.");
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(name + " does not read accessor properties.");
    }
    entries.push([key, descriptor.value]);
  }
  return entries;
}

function requireSafeInteger(value, name) {
  if (!Number.isSafeInteger(value)) throw new TypeError(name + " expects safe integer arguments.");
  return value;
}

function requireSameType(value, expected, name) {
  if (typeof value !== expected) throw new TypeError(name + " expects " + expected + " arguments.");
  return value;
}

function checkedResult(value, name) {
  if (!Number.isFinite(value)) throw new RangeError(name + " result must be finite.");
  return value;
}


function requireDate(value, name) {
  if (typeof value !== "string" || value.trim() === "") throw new TypeError(name + " expects a non-empty ISO date string.");
  const time = Date.parse(value);
  if (!Number.isFinite(time)) throw new TypeError(name + " expects a valid date string.");
  return new Date(time);
}

function requireDateUnit(unit, name) {
  if (!["milliseconds", "seconds", "minutes", "hours", "days"].includes(unit)) {
    throw new TypeError(name + " unit must be milliseconds, seconds, minutes, hours, or days.");
  }
  return unit;
}

function dateUnitScale(unit) {
  return ({ milliseconds: 1, seconds: 1000, minutes: 60000, hours: 3600000, days: 86400000 })[unit];
}

function safeObjectResult(entries) {
  const result = Object.create(null);
  for (const [key, value] of entries) result[key] = value;
  return result;
}

export const CORE_BUILTIN_FUNCTIONS = Object.freeze({
  numAbs(value) { return Math.abs(requireNumber(value, "numAbs")); },
  numCeil(value) { return Math.ceil(requireNumber(value, "numCeil")); },
  numFloor(value) { return Math.floor(requireNumber(value, "numFloor")); },
  numRound(value) { return Math.round(requireNumber(value, "numRound")); },
  numTrunc(value) { return Math.trunc(requireNumber(value, "numTrunc")); },
  numSqrt(value) { return checkedResult(Math.sqrt(requireNumber(value, "numSqrt")), "numSqrt"); },
  numPow(base, exponent) {
    return checkedResult(Math.pow(requireNumber(base, "numPow"), requireNumber(exponent, "numPow")), "numPow");
  },
  numMin(...values) {
    if (!values.length) throw new TypeError("numMin expects at least one number.");
    return Math.min(...values.map(value => requireNumber(value, "numMin")));
  },
  numMax(...values) {
    if (!values.length) throw new TypeError("numMax expects at least one number.");
    return Math.max(...values.map(value => requireNumber(value, "numMax")));
  },
  numClamp(value, minimum, maximum) {
    const number = requireNumber(value, "numClamp");
    const min = requireNumber(minimum, "numClamp");
    const max = requireNumber(maximum, "numClamp");
    if (min > max) throw new RangeError("numClamp minimum cannot exceed maximum.");
    return Math.min(max, Math.max(min, number));
  },
  numIsFinite(value) { return typeof value === "number" && Number.isFinite(value); },
  numSign(value) { return Math.sign(requireNumber(value, "numSign")); },
  numMod(value, divisor) {
    const number = requireNumber(value, "numMod");
    const by = requireNumber(divisor, "numMod");
    if (by === 0) throw new RangeError("numMod divisor cannot be zero.");
    return checkedResult(number % by, "numMod");
  },
  numLog(value) { return checkedResult(Math.log(requireNumber(value, "numLog")), "numLog"); },
  numSin(value) { return checkedResult(Math.sin(requireNumber(value, "numSin")), "numSin"); },
  numCos(value) { return checkedResult(Math.cos(requireNumber(value, "numCos")), "numCos"); },
  numTan(value) { return checkedResult(Math.tan(requireNumber(value, "numTan")), "numTan"); },

  arrayLength(value) { return requireArray(value, "arrayLength").length; },
  arrayIncludes(value, search) { return requireArray(value, "arrayIncludes").includes(search); },
  arrayIndexOf(value, search) { return requireArray(value, "arrayIndexOf").indexOf(search); },
  arraySlice(value, start, end) {
    const array = requireArray(value, "arraySlice");
    const from = requireSafeInteger(start, "arraySlice");
    const to = end === undefined ? undefined : requireSafeInteger(end, "arraySlice");
    return array.slice(from, to);
  },
  arrayConcat(value, other) {
    return [...requireArray(value, "arrayConcat"), ...requireArray(other, "arrayConcat")];
  },
  arrayReverse(value) { return requireArray(value, "arrayReverse").reverse(); },
  arrayUnique(value) { return [...new Set(requireArray(value, "arrayUnique"))]; },
  arrayAt(value, index) {
    const array = requireArray(value, "arrayAt");
    const position = requireSafeInteger(index, "arrayAt");
    return array.at(position);
  },
  arrayChunk(value, size) {
    const array = requireArray(value, "arrayChunk");
    const width = requireSafeInteger(size, "arrayChunk");
    if (width < 1) throw new RangeError("arrayChunk size must be at least 1.");
    const chunks = [];
    for (let index = 0; index < array.length; index += width) chunks.push(array.slice(index, index + width));
    return chunks;
  },
  arrayFlatten(value, depth = 1) {
    const array = requireArray(value, "arrayFlatten");
    const level = requireSafeInteger(depth, "arrayFlatten");
    if (level < 0 || level > 100) throw new RangeError("arrayFlatten depth must be between 0 and 100.");
    const flatten = (items, remaining) => {
      const output = [];
      for (const item of items) {
        if (remaining > 0 && Array.isArray(item)) output.push(...flatten(requireArray(item, "arrayFlatten"), remaining - 1));
        else output.push(item);
        if (output.length > 100000) throw new RangeError("arrayFlatten result exceeds 100000 items.");
      }
      return output;
    };
    return flatten(array, level);
  },
  arrayCount(value, search) { return requireArray(value, "arrayCount").filter(item => Object.is(item, search)).length; },
  range(start, end, step = 1) {
    const first = requireSafeInteger(start, "range");
    const last = requireSafeInteger(end, "range");
    const increment = requireSafeInteger(step, "range");
    if (increment === 0) throw new RangeError("range step cannot be zero.");
    if ((last > first && increment < 0) || (last < first && increment > 0)) return [];
    const count = Math.max(0, Math.ceil((last - first) / increment));
    if (count > 10000) throw new RangeError("range cannot create more than 10000 items.");
    return Array.from({ length: count }, (_, index) => first + index * increment);
  },

  typeOf(value) {
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";
    return typeof value;
  },
  isArray(value) { return Array.isArray(value); },
  isString(value) { return typeof value === "string"; },
  isNumber(value) { return typeof value === "number" && Number.isFinite(value); },
  isBoolean(value) { return typeof value === "boolean"; },
  isNull(value) { return value === null; },
  isObject(value) { return value !== null && typeof value === "object" && !Array.isArray(value); },
  toNumber(value) {
    if (typeof value === "number") return requireNumber(value, "toNumber");
    if (typeof value !== "string" || value.trim() === "") {
      throw new TypeError("toNumber expects a finite number or a non-empty numeric string.");
    }
    const converted = Number(value.trim());
    return requireNumber(converted, "toNumber");
  },
  toInteger(value) {
    const number = requireNumber(value, "toInteger");
    if (!Number.isSafeInteger(number)) throw new RangeError("toInteger expects a safe integer value.");
    return number;
  },
  toBoolean(value) {
    if (typeof value === "boolean") return value;
    if (value === 0) return false;
    if (value === 1) return true;
    if (value === "true") return true;
    if (value === "false") return false;
    throw new TypeError('toBoolean accepts only booleans, 0, 1, "true", or "false".');
  },

  objectKeys(value) { return ownEntries(value, "objectKeys").map(([key]) => key); },
  objectValues(value) { return ownEntries(value, "objectValues").map(([, item]) => item); },
  objectHas(value, key) {
    requireSameType(key, "string", "objectHas");
    if (forbiddenKeys.has(key)) return false;
    const object = requireObject(value, "objectHas");
    return Object.hasOwn(object, key);
  },
  objectSize(value) { return ownEntries(value, "objectSize").length; },
  objectEntries(value) { return ownEntries(value, "objectEntries").map(([key, item]) => [key, item]); },
  objectPick(value, keys) {
    const entries = ownEntries(value, "objectPick");
    const selected = new Set(requireArray(keys, "objectPick").map(key => requireSameType(key, "string", "objectPick")));
    for (const key of selected) if (forbiddenKeys.has(key)) throw new TypeError("objectPick does not accept forbidden keys.");
    return safeObjectResult(entries.filter(([key]) => selected.has(key)));
  },
  objectOmit(value, keys) {
    const entries = ownEntries(value, "objectOmit");
    const omitted = new Set(requireArray(keys, "objectOmit").map(key => requireSameType(key, "string", "objectOmit")));
    return safeObjectResult(entries.filter(([key]) => !omitted.has(key)));
  },
  dateIsValid(value) {
    if (typeof value !== "string" || value.trim() === "") return false;
    return Number.isFinite(Date.parse(value));
  },
  dateToISO(value) { return requireDate(value, "dateToISO").toISOString(); },
  dateAdd(value, amount, unit) {
    const date = requireDate(value, "dateAdd");
    const delta = requireNumber(amount, "dateAdd") * dateUnitScale(requireDateUnit(unit, "dateAdd"));
    const result = date.getTime() + delta;
    if (!Number.isFinite(result) || Math.abs(result) > 8640000000000000) throw new RangeError("dateAdd result is outside the supported date range.");
    return new Date(result).toISOString();
  },
  dateDiff(start, end, unit = "milliseconds") {
    const first = requireDate(start, "dateDiff").getTime();
    const last = requireDate(end, "dateDiff").getTime();
    return checkedResult((last - first) / dateUnitScale(requireDateUnit(unit, "dateDiff")), "dateDiff");
  },
  dateParts(value) {
    const date = requireDate(value, "dateParts");
    return safeObjectResult([
      ["year", date.getUTCFullYear()], ["month", date.getUTCMonth() + 1],
      ["day", date.getUTCDate()], ["hour", date.getUTCHours()],
      ["minute", date.getUTCMinutes()], ["second", date.getUTCSeconds()],
      ["millisecond", date.getUTCMilliseconds()], ["weekday", date.getUTCDay()]
    ]);
  },
  objectMerge(...values) {
    const result = Object.create(null);
    for (const value of values) {
      for (const [key, item] of ownEntries(value, "objectMerge")) result[key] = item;
    }
    return result;
  }
});
