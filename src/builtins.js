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
  objectMerge(...values) {
    const result = Object.create(null);
    for (const value of values) {
      for (const [key, item] of ownEntries(value, "objectMerge")) result[key] = item;
    }
    return result;
  }
});
