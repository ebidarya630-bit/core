const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function fail(message, code = "CORE_PACKAGE_INVALID") {
  const error = new Error(message);
  error.name = "CorePackageError";
  error.code = code;
  throw error;
}

function ownDataEntries(value, label) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fail(label + " must be an object.");
  }
  const entries = [];
  for (const key of Object.keys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      fail(label + " cannot contain accessor properties.", "CORE_PACKAGE_UNSAFE_INPUT");
    }
    entries.push([key, descriptor.value]);
  }
  return entries;
}

function parseVersion(value, label = "version") {
  if (typeof value !== "string") fail(label + " must be a stable semantic version.");
  const match = VERSION.exec(value);
  if (!match) fail(label + " must use MAJOR.MINOR.PATCH without a prerelease suffix.");
  return { text: value, major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

function compareVersions(left, right) {
  for (const key of ["major", "minor", "patch"]) {
    if (left[key] !== right[key]) return left[key] < right[key] ? -1 : 1;
  }
  return 0;
}

function parseRange(range) {
  if (typeof range !== "string" || !range.trim() || range.trim() !== range) {
    fail("Dependency version ranges must be non-empty strings.");
  }
  if (range === "*") return { kind: "any" };
  const operator = range.startsWith(">=") ? ">=" : (range[0] === "^" || range[0] === "~" ? range[0] : "=");
  const versionText = operator === ">=" ? range.slice(2) : (operator === "=" ? range : range.slice(1));
  return { kind: operator, version: parseVersion(versionText, "dependency range") };
}

export function satisfiesCoreVersion(version, range) {
  const candidate = typeof version === "string" ? parseVersion(version) : version;
  const constraint = typeof range === "string" ? parseRange(range) : range;
  if (constraint.kind === "any") return true;
  const comparison = compareVersions(candidate, constraint.version);
  if (constraint.kind === "=") return comparison === 0;
  if (constraint.kind === ">=") return comparison >= 0;
  if (constraint.kind === "^") {
    const base = constraint.version;
    if (comparison < 0) return false;
    if (base.major > 0) return candidate.major === base.major;
    if (base.minor > 0) return candidate.major === 0 && candidate.minor === base.minor;
    return candidate.major === 0 && candidate.minor === 0 && candidate.patch === base.patch;
  }
  if (constraint.kind === "~") {
    return comparison >= 0 && candidate.major === constraint.version.major &&
      candidate.minor === constraint.version.minor;
  }
  fail("Unsupported dependency range operator.", "CORE_PACKAGE_INVALID_RANGE");
}

export function parseCorePackage(input) {
  let manifest = input;
  if (typeof input === "string") {
    try { manifest = JSON.parse(input); }
    catch { fail("Package manifest must contain valid JSON."); }
  }
  const entries = ownDataEntries(manifest, "Package manifest");
  const data = Object.fromEntries(entries);
  const allowed = new Set(["name", "version", "coreVersion", "description", "dependencies"]);
  for (const key of Object.keys(data)) {
    if (!allowed.has(key)) fail("Unknown package manifest field '" + key + "'.");
  }
  if (typeof data.name !== "string" || !PACKAGE_NAME.test(data.name) ||
      data.name.includes("..") || data.name.startsWith("-")) {
    fail("Package name must be a valid lowercase package identifier.");
  }
  const version = parseVersion(data.version);
  if (data.coreVersion !== undefined) parseRange(data.coreVersion);
  if (data.description !== undefined && typeof data.description !== "string") {
    fail("Package description must be a string.");
  }
  const dependencies = Object.create(null);
  if (data.dependencies !== undefined) {
    for (const [name, range] of ownDataEntries(data.dependencies, "Package dependencies")) {
      if (!PACKAGE_NAME.test(name) || name.includes("..") || name.startsWith("-")) {
        fail("Invalid dependency package name '" + name + "'.");
      }
      parseRange(range);
      dependencies[name] = range;
    }
  }
  return Object.freeze({
    name: data.name,
    version: version.text,
    ...(data.coreVersion === undefined ? {} : { coreVersion: data.coreVersion }),
    ...(data.description === undefined ? {} : { description: data.description }),
    dependencies: Object.freeze(dependencies)
  });
}

export function resolveCorePackages(rootInput, registryInput, options = {}) {
  const root = parseCorePackage(rootInput);
  const registry = Object.create(null);
  for (const [name, entries] of ownDataEntries(registryInput, "Package registry")) {
    if (!PACKAGE_NAME.test(name) || name.includes("..")) fail("Invalid registry package name '" + name + "'.");
    if (!Array.isArray(entries)) fail("Registry entries for '" + name + "' must be an array.");
    registry[name] = entries.map(parseCorePackage).sort((a, b) =>
      compareVersions(parseVersion(b.version), parseVersion(a.version)));
    if (registry[name].some(pkg => pkg.name !== name)) {
      fail("Registry key does not match a package manifest name.", "CORE_PACKAGE_REGISTRY_MISMATCH");
    }
  }

  const selected = new Map();
  const active = [];
  const constraints = new Map();
  const maxPackages = options.maxPackages ?? 500;
  if (!Number.isSafeInteger(maxPackages) || maxPackages < 1 || maxPackages > 10000) {
    fail("maxPackages must be a safe integer between 1 and 10000.", "CORE_PACKAGE_INVALID_OPTIONS");
  }

  const visit = (name, range, parent) => {
    const requests = constraints.get(name) ?? [];
    requests.push({ range, parent });
    constraints.set(name, requests);
    const existing = selected.get(name);
    if (existing) {
      if (!satisfiesCoreVersion(existing.version, range)) {
        fail("Dependency conflict for '" + name + "': " + existing.version +
          " does not satisfy '" + range + "'.", "CORE_PACKAGE_VERSION_CONFLICT");
      }
      return;
    }
    if (active.includes(name)) {
      fail("Circular package dependency: " + [...active, name].join(" -> "), "CORE_PACKAGE_CYCLE");
    }
    const candidates = registry[name] ?? [];
    const chosen = candidates.find(candidate => satisfiesCoreVersion(candidate.version, range));
    if (!chosen) {
      fail("No registered version of '" + name + "' satisfies '" + range + "'.", "CORE_PACKAGE_NOT_FOUND");
    }
    if (selected.size >= maxPackages) fail("Package graph exceeds maxPackages.", "CORE_PACKAGE_LIMIT");
    active.push(name);
    selected.set(name, chosen);
    try {
      for (const [dependency, dependencyRange] of Object.entries(chosen.dependencies)) {
        visit(dependency, dependencyRange, name);
      }
    } finally {
      active.pop();
    }
  };

  for (const [name, range] of Object.entries(root.dependencies)) visit(name, range, root.name);

  const packages = Object.create(null);
  for (const [name, manifest] of [...selected.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    packages[name] = {
      version: manifest.version,
      dependencies: { ...manifest.dependencies }
    };
  }
  return {
    lockfileVersion: 1,
    root: { name: root.name, version: root.version },
    packages
  };
}
