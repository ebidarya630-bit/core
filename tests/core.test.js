import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadCore, parseCore, loadXOXEFonts, renderXOXEText } from "../src/index.js";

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
  const result = await loadCore("<core>\nimport xoxe cxp\n</core>");
  assert.equal(result.extensions.xoxeCxp, true);
  assert.deepEqual(Object.keys(result.imports), []);
});


test("loads a local XOXE font and emits browser-ready font-face CSS", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-fonts-"));
  try {
    await mkdir(path.join(root, "assets", "fonts"), { recursive: true });
    const fontBytes = Buffer.from([0, 1, 2, 3, 250, 251]);
    await writeFile(path.join(root, "assets", "fonts", "AXT-Sans.woff2"), fontBytes);
    await mkdir(path.join(root, "content", "heading"), { recursive: true });
    await writeFile(
      path.join(root, "content", "heading", "txt.xtcr"),
      'name = heading txt\n\n<xoxe>\n  section = cxp\n  import font "assets/fonts/AXT-Sans.woff2" as axt-sans\n  <text>\n    value = "AXT CORE"\n    font = axt-sans\n  </text>\n</xoxe>'
    );

    const result = await loadCore(
      "<core>\nimport xoxe cxp\nimport heading txt\n</core>",
      { roots: [path.join(root, "content")], assetRoots: [root] }
    );

    assert.equal(result.xoxe.fonts.length, 1);
    assert.equal(result.xoxe.fonts[0].alias, "axt-sans");
    assert.equal(result.xoxe.fonts[0].mimeType, "font/woff2");
    assert.equal(result.xoxe.fonts[0].dataUrl, `data:font/woff2;base64,${fontBytes.toString("base64")}`);
    assert.match(result.xoxe.css, /@font-face/);
    assert.match(result.xoxe.css, /font-display: swap/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("rejects XOXE font paths that escape the allowed asset root", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-fonts-"));
  try {
    await assert.rejects(
      loadXOXEFonts('<xoxe>\n  section = cxp\nimport font "../outside.woff2" as outside\n</xoxe>', { assetRoots: [root] }),
      { code: "XOXE_UNSAFE_FONT_PATH" }
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});


test("renders individual XOXE words with their own styles", () => {
  const html = renderXOXEText(`<xoxe>
    section = cxp
    <text>
      value = "Hello AXT world"
      font = Arial
      size = 18px
      <word value="AXT" color="#08FFC8" weight="700" />
      <word value="world" italic="true" decoration="underline" />
    </text>
  </xoxe>`);
  assert.match(html, /Hello /);
  assert.match(html, /<span style="color:#08FFC8;font-weight:700">AXT<\\/span>/);
  assert.match(html, /<span style="font-style:italic;text-decoration:underline">world<\\/span>/);
  assert.match(html, /font-family/);
});

test("rejects unsafe XOXE style values", () => {
  assert.throws(
    () => renderXOXEText(`<xoxe>
      section = cxp
      <text>
        value = "hello"
        <word value="hello" color="red;position:fixed" />
      </text>
    </xoxe>`),
    { code: "XOXE_INVALID_STYLE" }
  );
});


test("compiles XOXE typography, spacing, gradients, materials and 3D transforms", () => {
  const result = renderXOXEText(\`<xoxe>
    section = cxp
    <text>
      value = "AXT CORE"
      size = 28px
      letter-spacing = 2px
      word-spacing = 6px
      margin = 8px
      padding = 12px
      perspective = 700px
      rotatex = 18deg
      rotatey = -12deg
      depth = 5px
      <word value="AXT" material="metallic" material-color="#08FFC8" />
      <word value="CORE" skewx="8deg" scaleY="1.2" />
    </text>
  </xoxe>\`);
  assert.match(result, /letter-spacing:2px/);
  assert.match(result, /perspective\(700px\)/);
  assert.match(result, /rotateX\(18deg\)/);
  assert.match(result, /linear-gradient/);
  assert.match(result, /skewX\(8deg\)/);
});

test("supports XOXE input declarations and safe functions with state updates", async () => {
  const { runXOXE } = await import("../src/xoxe.js");
  const runtime = runXOXE(\`<xoxe>
    section = cxp
    <input name="headline" type="text" value="AXT" />
    <function name="revise" params="next">
      set headline = $next
      update status = ready
    </function>
    <text>
      value = "CXP"
    </text>
  </xoxe>\`);
  assert.deepEqual(runtime.state, { headline: "AXT" });
  assert.deepEqual(runtime.call("revise", { next: "CORE" }), { headline: "CORE", status: "ready" });
});

test("ignores XOXE blocks owned by another section", () => {
  const html = renderXOXEText(\`<xoxe>
    section = cxp
    <text>value = "CXP text"</text>
  </xoxe>
  <xoxe>
    section = other
    <text>value = "not for CXP"</text>
  </xoxe>\`);
  assert.match(html, /CXP text/);
  assert.doesNotMatch(html, /not for CXP/);
});
