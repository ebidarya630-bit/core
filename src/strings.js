const requireString = (value, name) => {
  if (typeof value !== "string") {
    throw new TypeError(name + " expects a string.");
  }
  return value;
};

const requireIndex = (value, name) => {
  if (!Number.isSafeInteger(value)) {
    throw new TypeError(name + " expects a safe integer index.");
  }
  return value;
};

const toCoreString = value => {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (["string", "number", "boolean", "bigint"].includes(typeof value)) return String(value);
  throw new TypeError("str expects a string, number, boolean, bigint, null, or undefined.");
};

const codePoints = value => Array.from(requireString(value, "String operation"));

export const CORE_STRING_FUNCTIONS = Object.freeze({
  str: toCoreString,
  strLength(value) {
    return codePoints(value).length;
  },
  strUpper(value) {
    return requireString(value, "strUpper").toUpperCase();
  },
  strLower(value) {
    return requireString(value, "strLower").toLowerCase();
  },
  strTrim(value) {
    return requireString(value, "strTrim").trim();
  },
  strIncludes(value, search) {
    return requireString(value, "strIncludes").includes(requireString(search, "strIncludes search"));
  },
  strStartsWith(value, search) {
    return requireString(value, "strStartsWith").startsWith(requireString(search, "strStartsWith search"));
  },
  strEndsWith(value, search) {
    return requireString(value, "strEndsWith").endsWith(requireString(search, "strEndsWith search"));
  },
  strReplace(value, search, replacement) {
    return requireString(value, "strReplace").replace(
      requireString(search, "strReplace search"),
      requireString(replacement, "strReplace replacement")
    );
  },
  strReplaceAll(value, search, replacement) {
    const needle = requireString(search, "strReplaceAll search");
    if (!needle) throw new RangeError("strReplaceAll search cannot be empty.");
    return requireString(value, "strReplaceAll").replaceAll(
      needle,
      requireString(replacement, "strReplaceAll replacement")
    );
  },
  strSlice(value, start, end) {
    const points = codePoints(value);
    const from = requireIndex(start, "strSlice");
    const to = end === undefined ? undefined : requireIndex(end, "strSlice");
    return points.slice(from, to).join("");
  },
  strSplit(value, separator, limit) {
    const input = requireString(value, "strSplit");
    const delimiter = requireString(separator, "strSplit separator");
    if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0)) {
      throw new TypeError("strSplit limit must be a non-negative safe integer.");
    }
    const parts = delimiter === "" ? codePoints(input) : input.split(delimiter);
    return limit === undefined ? parts : parts.slice(0, limit);
  },
  strJoin(values, separator) {
    if (!Array.isArray(values)) throw new TypeError("strJoin expects an array.");
    const delimiter = requireString(separator, "strJoin separator");
    return values.map(toCoreString).join(delimiter);
  }
});
