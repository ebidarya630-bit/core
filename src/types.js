const CORE_TYPE_NAMES = new Set([
  "any", "undefined", "null", "boolean", "number", "integer",
  "string", "array", "object", "function"
]);

export function parseCoreType(specification) {
  if (typeof specification !== "string" || specification.trim() === "") {
    throw new TypeError("A non-empty CORE type annotation is required.");
  }
  const parts = specification.split("|").map(part => part.trim());
  if (parts.some(part => !part || !CORE_TYPE_NAMES.has(part))) {
    throw new TypeError("Unknown CORE type. Supported types: " + [...CORE_TYPE_NAMES].join(", ") + ".");
  }
  if (new Set(parts).size !== parts.length) {
    throw new TypeError("A CORE union type cannot contain duplicate members.");
  }
  if (parts.includes("any") && parts.length > 1) {
    throw new TypeError("'any' cannot be combined with other CORE types.");
  }
  return Object.freeze(parts);
}

export function coreTypeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "function") return "function";
  if (value && typeof value === "object") {
    const descriptor = Object.getOwnPropertyDescriptor(value, "__coreFunction");
    if (descriptor && Object.hasOwn(descriptor, "value") && descriptor.value === true) return "function";
  }
  if (typeof value === "number" && Number.isSafeInteger(value)) return "integer";
  return typeof value;
}

export function matchesCoreType(value, specification) {
  const types = Array.isArray(specification) ? specification : parseCoreType(specification);
  if (types.includes("any")) return true;
  const actual = coreTypeOf(value);
  return types.includes(actual) || (actual === "integer" && types.includes("number"));
}

export function assertCoreType(value, specification, label = "Value") {
  const types = Array.isArray(specification) ? specification : parseCoreType(specification);
  if (!matchesCoreType(value, types)) {
    throw new TypeError(label + " must be " + types.join(" or ") + "; received " + coreTypeOf(value) + ".");
  }
  return value;
}

export const CORE_TYPES = Object.freeze([...CORE_TYPE_NAMES]);
