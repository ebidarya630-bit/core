import test from "node:test";
import assert from "node:assert/strict";
import { loadCore, parseCore, CoreSyntaxError } from "../src/index.js";

test("parses named import declarations inside the CORE root", () => {
  assert.deepEqual(parseCore("<core>\n import html txt\n import footer\n</core>"), {
    imports: ["html txt", "footer"]
  });
});

test("rejects malformed CORE roots and unsupported statements", () => {
  assert.throws(() => parseCore("import hello"), CoreSyntaxError);
  assert.throws(() => parseCore("<core>\nunknown hello\n</core>"), /Unsupported CORE statement/);
});

test("rejects duplicate import declarations", () => {
  assert.throws(() => parseCore("<core>\nimport html txt\nimport html txt\n</core>"), /Duplicate CORE import/);
});

test("loadCore only parses CORE and does not compile CXP or XOXE", () => {
  const result = loadCore("<core>\nimport html txt\n</core>");
  assert.deepEqual(result, { imports: ["html txt"] });
  assert.equal("xoxe" in result, false);
  assert.equal("extensions" in result, false);
});

test("rejects XOXE CXP as a CORE import", () => {
  assert.throws(() => parseCore("<core>\nimport xoxe cxp\n</core>"), /belongs to the independent CXP-core package/);
});
