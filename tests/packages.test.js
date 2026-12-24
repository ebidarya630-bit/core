import test from "node:test";
import assert from "node:assert/strict";
import { parseCorePackage, satisfiesCoreVersion, resolveCorePackages } from "../src/packages.js";

test("parses and validates CORE package manifests", () => {
  const manifest = parseCorePackage(JSON.stringify({
    name: "@axt/math",
    version: "1.2.0",
    coreVersion: "^0.18.0",
    dependencies: { "@axt/utils": "~2.1.0" }
  }));
  assert.equal(manifest.name, "@axt/math");
  assert.equal(manifest.version, "1.2.0");
  assert.equal(manifest.dependencies["@axt/utils"], "~2.1.0");
  assert.throws(() => parseCorePackage({ name: "Bad Name", version: "1.0.0" }), error => error.code === "CORE_PACKAGE_INVALID");
  assert.throws(() => parseCorePackage({ name: "safe", version: "1.0" }), /MAJOR.MINOR.PATCH/);
  assert.throws(() => parseCorePackage({ name: "safe", version: "1.0.0", surprise: true }), /Unknown package manifest field/);
});

test("supports exact, caret, tilde, minimum, and wildcard version ranges", () => {
  assert.equal(satisfiesCoreVersion("1.4.2", "^1.2.0"), true);
  assert.equal(satisfiesCoreVersion("2.0.0", "^1.2.0"), false);
  assert.equal(satisfiesCoreVersion("0.2.8", "^0.2.0"), true);
  assert.equal(satisfiesCoreVersion("0.3.0", "^0.2.0"), false);
  assert.equal(satisfiesCoreVersion("1.2.9", "~1.2.0"), true);
  assert.equal(satisfiesCoreVersion("1.3.0", "~1.2.0"), false);
  assert.equal(satisfiesCoreVersion("2.0.0", ">=1.9.9"), true);
  assert.equal(satisfiesCoreVersion("0.0.1", "*"), true);
  assert.throws(() => satisfiesCoreVersion("1.0.0", "latest"), /MAJOR\\.MINOR\\.PATCH/);
});

test("resolves highest compatible transitive dependencies into deterministic lock data", () => {
  const root = { name: "demo-app", version: "1.0.0", dependencies: { "@axt/math": "^1.0.0" } };
  const registry = {
    "@axt/math": [
      { name: "@axt/math", version: "1.1.0", dependencies: { "@axt/utils": "^2.0.0" } },
      { name: "@axt/math", version: "1.4.0", dependencies: { "@axt/utils": "^2.1.0" } },
      { name: "@axt/math", version: "2.0.0" }
    ],
    "@axt/utils": [
      { name: "@axt/utils", version: "2.1.0" },
      { name: "@axt/utils", version: "2.4.0" },
      { name: "@axt/utils", version: "3.0.0" }
    ]
  };
  const lock = resolveCorePackages(root, registry);
  assert.equal(lock.lockfileVersion, 1);
  assert.equal(lock.packages["@axt/math"].version, "1.4.0");
  assert.equal(lock.packages["@axt/utils"].version, "2.4.0");
  assert.deepEqual(Object.keys(lock.packages), ["@axt/math", "@axt/utils"]);
});

test("reports missing packages, incompatible versions, and dependency cycles", () => {
  assert.throws(() => resolveCorePackages(
    { name: "app", version: "1.0.0", dependencies: { missing: "^1.0.0" } }, {}
  ), error => error.code === "CORE_PACKAGE_NOT_FOUND");
  assert.throws(() => resolveCorePackages(
    { name: "app", version: "1.0.0", dependencies: { lib: "^2.0.0" } },
    { lib: [{ name: "lib", version: "1.0.0" }] }
  ), error => error.code === "CORE_PACKAGE_NOT_FOUND");
  assert.throws(() => resolveCorePackages(
    { name: "app", version: "1.0.0", dependencies: { a: "^1.0.0" } },
    {
      a: [{ name: "a", version: "1.0.0", dependencies: { b: "^1.0.0" } }],
      b: [{ name: "b", version: "1.0.0", dependencies: { a: "^1.0.0" } }]
    }
  ), error => error.code === "CORE_PACKAGE_CYCLE");
});

test("detects version conflicts and bounds package graph size", () => {
  const root = { name: "app", version: "1.0.0", dependencies: { a: "^1.0.0", b: "^1.0.0" } };
  const registry = {
    a: [{ name: "a", version: "1.0.0", dependencies: { shared: "^1.0.0" } }],
    b: [{ name: "b", version: "1.0.0", dependencies: { shared: "^2.0.0" } }],
    shared: [{ name: "shared", version: "1.5.0" }, { name: "shared", version: "2.1.0" }]
  };
  assert.throws(() => resolveCorePackages(root, registry), error => error.code === "CORE_PACKAGE_VERSION_CONFLICT");
  assert.throws(() => resolveCorePackages(
    { name: "app", version: "1.0.0", dependencies: { a: "^1.0.0" } },
    { a: [{ name: "a", version: "1.0.0" }] },
    { maxPackages: 0 }
  ), error => error.code === "CORE_PACKAGE_INVALID_OPTIONS");
});

test("rejects accessor-backed manifests and registries without invoking getters", () => {
  let invoked = false;
  const manifest = { version: "1.0.0" };
  Object.defineProperty(manifest, "name", { enumerable: true, get() { invoked = true; return "safe"; } });
  assert.throws(() => parseCorePackage(manifest), error => error.code === "CORE_PACKAGE_UNSAFE_INPUT");
  const registry = {};
  Object.defineProperty(registry, "safe", { enumerable: true, get() { invoked = true; return []; } });
  assert.throws(() => resolveCorePackages({ name: "app", version: "1.0.0" }, registry), error => error.code === "CORE_PACKAGE_UNSAFE_INPUT");
  assert.equal(invoked, false);
});
