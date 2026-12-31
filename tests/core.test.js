import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import os from "node:os";
import path from "node:path";
import { loadCore, parseCore, CoreSyntaxError } from "../src/index.js";

test("parses imports and multiple XOXE blocks inside one CORE root", () => {
  const source = '<core>\n' +
    '  import html txt\n' +
    '  <xoxe>\n    section = cxp\n    <text>value = "AXT"</text>\n  </xoxe>\n' +
    '  <xoxe>\n    section = cxp\n    <text>value = "CORE"</text>\n  </xoxe>\n' +
    '</core>';
  const parsed = parseCore(source);
  assert.deepEqual(parsed.imports, ["html txt"]);
  assert.equal(parsed.xoxeBlocks.length, 2);
});

test("rejects malformed roots, unsupported statements and unclosed XOXE blocks", () => {
  assert.throws(() => parseCore("import hello"), CoreSyntaxError);
  assert.throws(() => parseCore("<core>unknown hello</core>"), /Unsupported CORE statement/);
  assert.throws(() => parseCore("<core><xoxe>section = cxp</core>"), /matching/);
});

test("rejects duplicate imports and the obsolete XOXE import form", () => {
  assert.throws(() => parseCore("<core>\nimport html txt\nimport html txt\n</core>"), /Duplicate CORE import/);
  assert.throws(() => parseCore("<core>\nimport xoxe cxp\n</core>"), /built into CORE/);
});

test("loadCore resolves COXTEX and compiles inline and imported XOXE", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-core-"));
  try {
    await mkdir(path.join(root, "hero"));
    await writeFile(path.join(root, "hero", "txt.xtcr"),
      'name = hero heading\n\n<xoxe>\n  section = cxp\n  <text>\n    value = "Imported AXT"\n    color = "#08FFC8"\n  </text>\n</xoxe>\n');
    const source = '<core>\n' +
      '  import hero heading\n' +
      '  <xoxe>\n    section = cxp\n    <text>\n      value = "Inline CORE"\n      size = 30px\n    </text>\n  </xoxe>\n' +
      '</core>';
    const project = await loadCore(source, { roots: [root] });
    assert.match(project.imports["hero heading"], /Imported AXT/);
    assert.match(project.rendered["hero heading"], /Imported AXT/);
    assert.match(project.xoxe.html, /Inline CORE/);
    assert.match(project.xoxe.html, /Imported AXT/);
    assert.ok(project.sections.cxp);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("loadCore works without COXTEX imports and exposes integrated XOXE output", async () => {
  const project = await loadCore('<core>\n<xoxe>\n  section = cxp\n  <text>value = "CORE ENGINE"</text>\n</xoxe>\n</core>');
  assert.deepEqual(Object.keys(project.imports), []);
  assert.match(project.xoxe.html, /CORE ENGINE/);
});

test("loadCore exposes CXP 3D mesh descriptors from the unified CORE root", async () => {
  const source = `<core>
    <xoxe>
      section = cxp
      <text>value = "AXT CORE"</text>
      <mesh id="core-logo" text="AXT" font="axt-display" size="1.2" depth="0.3" material="metal" />
    </xoxe>
  </core>`;
  const project = await loadCore(source);
  assert.equal(project.xoxe.meshes.length, 1);
  assert.equal(project.xoxe.meshes[0].id, "core-logo");
  assert.equal(project.xoxe.meshes[0].text, "AXT");
  assert.equal(project.xoxe.meshes[0].font, "axt-display");
  assert.equal(project.sections.cxp.meshes.length, 1);
});


test("the published CORE example loads end-to-end with the real COXTEX example directory", async () => {
  const source = await readFile(new URL("../axtcore.xtcr", import.meta.url), "utf8");
  const contentRoot = fileURLToPath(new URL("../examples/COXTEX/", import.meta.url));
  const project = await loadCore(source, { roots: [contentRoot] });
  assert.deepEqual(project.importNames, ["html txt"]);
  assert.match(project.imports["html txt"], /Welcome to my website!/);
  assert.match(project.xoxe.html, /AXT CORE/);
  assert.match(project.xoxe.html, /COXTEX \+ XOXE are built in/);
  assert.match(project.rendered["html txt"], /Welcome to my website!/);
});
