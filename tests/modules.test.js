import test from "node:test";
import assert from "node:assert/strict";
import { runModules } from "../src/runtime.js";

test("loads a module namespace and exposes declared exports", async () => {
  const entry = '<core><import src="./math.core" as="math"/><emit value="{{ math.answer }}"/></core>';
  const math = '<core><let name="answer" value="{{ 40 + 2 }}"/><export name="answer"/></core>';
  const result = await runModules(entry, {
    entryId: "app.core",
    resolveModule: async (specifier, importerId) => {
      assert.equal(importerId, "app.core");
      assert.equal(specifier, "./math.core");
      return { id: "math.core", source: math };
    }
  });
  assert.equal(result.output[0], 42);
  assert.deepEqual(result.modules, ["math.core", "app.core"]);
});

test("loads nested modules before evaluating the importer", async () => {
  const entry = '<core><import src="./middle.core" as="middle"/><emit value="{{ middle.answer }}"/></core>';
  const middle = '<core><import src="./base.core" as="base"/><let name="answer" value="{{ base.value + 1 }}"/><export name="answer"/></core>';
  const base = '<core><let name="value" value="{{ 41 }}"/><export name="value"/></core>';
  const sources = { "./middle.core": middle, "./base.core": base };
  const result = await runModules(entry, {
    resolveModule: async specifier => ({ id: specifier, source: sources[specifier] })
  });
  assert.equal(result.output[0], 42);
  assert.deepEqual(result.modules, ["./base.core", "./middle.core", "<entry>"]);
});

test("rejects circular module dependencies", async () => {
  const sources = {
    "a.core": '<core><import src="b.core" as="b"/></core>',
    "b.core": '<core><import src="a.core" as="a"/></core>'
  };
  await assert.rejects(
    runModules(sources["a.core"], {
      entryId: "a.core",
      resolveModule: async specifier => ({ id: specifier, source: sources[specifier] })
    }),
    error => error.code === "CORE_MODULE_CYCLE"
  );
});

test("rejects duplicate aliases, missing exports and malformed resolver results", async () => {
  const duplicate = '<core><import src="a.core" as="a"/><import src="b.core" as="a"/></core>';
  await assert.rejects(runModules(duplicate, {
    resolveModule: async specifier => ({ id: specifier, source: "<core/>" })
  }), error => error.code === "CORE_DUPLICATE_IMPORT");

  const missingExport = '<core><let name="value" value="{{ 1 }}"/><export name="missing"/></core>';
  await assert.rejects(runModules('<core><import src="bad.core" as="bad"/></core>', {
    resolveModule: async () => ({ id: "bad.core", source: missingExport })
  }), /Unknown CORE variable/);

  await assert.rejects(runModules('<core><import src="bad.core" as="bad"/></core>', {
    resolveModule: async () => ({ nope: true })
  }), error => error.code === "CORE_INVALID_MODULE_RESOLUTION");
});

test("requires explicit module resolution and top-level import/export tags", async () => {
  await assert.rejects(runModules("<core/>"), error => error.code === "CORE_MODULE_RESOLVER_REQUIRED");
  await assert.rejects(runModules('<core><if test="{{ true }}"><then><import src="x" as="x"/></then></if></core>', {
    resolveModule: async () => "<core/>"
  }), error => error.code === "CORE_MODULE_TAG_POSITION");
});
