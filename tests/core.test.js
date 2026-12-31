import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadCore, parseCore } from "../src/index.js";

test("parses named CXP imports inside the CORE root", () => {
  assert.deepEqual(parseCore("<core>\n import html txt\n</core>"), { imports: ["html txt"] });
});

test("loads a COXTEX txt.xtcr entry by its declared name", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-core-"));
  try {
    await mkdir(path.join(root, "html"), { recursive: true });
    await writeFile(path.join(root, "html", "txt.xtcr"), "name = html txt\n\nWelcome!\n# hidden comment\n");
    const result = await loadCore("<core>\nimport html txt\n</core>", { roots: [root] });
    assert.equal(result.imports["html txt"], "Welcome!");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("rejects ambiguous COXTEX names", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-core-"));
  try {
    for (const folder of ["one", "two"]) {
      await mkdir(path.join(root, folder), { recursive: true });
      await writeFile(path.join(root, folder, "txt.xtcr"), "name = shared\ntext");
    }
    await assert.rejects(loadCore("<core>\nimport shared\n</core>", { roots: [root] }), { code: "CXP_AMBIGUOUS" });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("enables XOXE CXP without treating it as a COXTEX content name", async () => {
  const result = await loadCore("<core>\\nimport xoxe cxp\\n</core>");
  assert.equal(result.extensions.xoxeCxp, true);
  assert.deepEqual(Object.keys(result.imports), []);
});
