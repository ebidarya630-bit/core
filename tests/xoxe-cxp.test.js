import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { compileXOXE, renderXOXEText, runXOXE } from "../src/index.js";

const block = body => `<xoxe>
  section = cxp
  <text>
    value = "AXT CORE"
    ${body}
  </text>
</xoxe>`;

test("typography properties compile to the expected CSS", () => {
  const html = renderXOXEText(block(`
    font = Arial
    size = 28px
    weight = 800
    italic = true
    stretch = 120%
    color = #08FFC8
    background = #101820
    opacity = 0.8
    text-transform = uppercase
    letter-spacing = 2px
    word-spacing = 4px
    line-height = 1.4
    align = center
    direction = rtl
    decoration = underline
  `));
  for (const expected of [
    "font-family:", "font-size:28px", "font-weight:800", "font-style:italic",
    "font-stretch:120%", "color:#08FFC8", "background-color:#101820",
    "opacity:0.8", "text-transform:uppercase", "letter-spacing:2px",
    "word-spacing:4px", "line-height:1.4", "text-align:center",
    "direction:rtl", "text-decoration:underline"
  ]) assert.ok(html.includes(expected), "missing CSS: " + expected);
});

test("spacing, border, outline and shadows compile", () => {
  const html = renderXOXEText(block(`
    margin = 8px
    margin-top = 2px
    margin-right = 3px
    margin-bottom = 4px
    margin-left = 5px
    padding = 12px
    padding-top = 1px
    padding-right = 2px
    padding-bottom = 3px
    padding-left = 4px
    border-radius = 6px
    border-width = 1px
    border-color = #ffffff
    border-style = solid
    outline-width = 2px
    outline-color = #08FFC8
    outline-style = dashed
    text-shadow = 1px 2px 3px #000000
    box-shadow = 0 2px 4px #000000
  `));
  for (const expected of [
    "margin:8px", "margin-top:2px", "margin-right:3px", "margin-bottom:4px",
    "margin-left:5px", "padding:12px", "padding-top:1px", "padding-right:2px",
    "padding-bottom:3px", "padding-left:4px", "border-radius:6px",
    "border-width:1px", "border-color:#ffffff", "border-style:solid",
    "outline-width:2px", "outline-color:#08FFC8", "outline-style:dashed",
    "text-shadow:1px 2px 3px #000000", "box-shadow:0 2px 4px #000000"
  ]) assert.ok(html.includes(expected), "missing CSS: " + expected);
});

test("linear, radial and conic gradients render", () => {
  for (const gradient of [
    "linear-gradient(90deg,#08FFC8,#ffffff)",
    "radial-gradient(circle,#08FFC8,#ffffff)",
    "conic-gradient(#08FFC8,#ffffff)"
  ]) {
    const html = renderXOXEText(block("gradient = " + gradient));
    assert.ok(html.includes(gradient));
    assert.ok(html.includes("background-clip:text"));
  }
});

test("every currently supported material has a rendering treatment", () => {
  for (const material of ["flat", "metallic", "glow", "glass", "liquid", "wood", "stone", "paper", "fabric"]) {
    assert.doesNotThrow(() => renderXOXEText(block("material = " + material + "\nmaterial-color = #08FFC8")), material);
  }
  assert.throws(() => renderXOXEText(block("material = holographic")), { code: "XOXE_UNSUPPORTED_MATERIAL" });
});

test("2D and 3D transforms, perspective and depth compile", () => {
  const html = renderXOXEText(block(`
    rotate = 12deg
    rotatex = 18deg
    rotatey = -12deg
    rotatez = 4deg
    skewx = 8deg
    skewy = -3deg
    scaleX = 1.2
    scaleY = 0.8
    perspective = 700px
    depth = 5px
  `));
  for (const expected of [
    "rotate(12deg)", "rotateX(18deg)", "rotateY(-12deg)", "rotateZ(4deg)",
    "skewX(8deg)", "skewY(-3deg)", "scaleX(1.2)", "scaleY(0.8)",
    "perspective(700px)", "text-shadow:"
  ]) assert.ok(html.includes(expected), "missing transform: " + expected);
});

test("block-level curved text is emitted as SVG text on a path", () => {
  const html = renderXOXEText(block("curve = 42px\nsize = 30px"));
  assert.ok(html.includes("<svg"));
  assert.ok(html.includes("<textPath"));
  assert.ok(html.includes("xoxe-curved-text"));
});

test("word-level curved text is emitted as an SVG path", () => {
  const html = renderXOXEText(block('<word value="AXT" curve="30px" />'));
  assert.ok(html.includes("<svg"));
  assert.ok(html.includes("<textPath"));
});

test("word and character tokens receive independent styles", () => {
  const html = renderXOXEText(block(`
    <word value="AXT" color="#08FFC8" weight="900" />
    <char value="CORE" rotate="-8deg" color="#ffffff" />
  `));
  assert.ok(html.includes(">AXT</span>"));
  assert.ok(html.includes("color:#08FFC8"));
  assert.ok(html.includes("rotate(-8deg)"));
  assert.ok(html.includes(">CORE</span>"));
});

test("HTML-sensitive text and attributes are escaped", () => {
  const html = renderXOXEText(`<xoxe>
    section = cxp
    <text>
      value = "&lt;script&gt; & AXT"
      <word value="<img src=x>" color="red" />
    </text>
  </xoxe>`);
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<img"));
  assert.ok(html.includes("&amp;"));
});

test("unsafe CSS values and invalid geometry are rejected", () => {
  assert.throws(() => renderXOXEText(block("color = red;position:fixed")), { code: "XOXE_INVALID_STYLE" });
  assert.throws(() => renderXOXEText(block("opacity = 2")), { code: "XOXE_INVALID_STYLE" });
  assert.throws(() => renderXOXEText(block("rotatex = sideways")), { code: "XOXE_INVALID_STYLE" });
  assert.throws(() => renderXOXEText(block("scaleX = 99")), { code: "XOXE_INVALID_STYLE" });
  assert.throws(() => renderXOXEText(block("curve = 999em")), { code: "XOXE_INVALID_STYLE" });
});

test("section ownership filters out blocks belonging to other sections", () => {
  const source = `<xoxe>
    section = cxp
    <text>value = "CXP ONLY"</text>
  </xoxe>
  <xoxe>
    section = another
    <text>value = "NOT CXP"</text>
  </xoxe>`;
  const html = renderXOXEText(source);
  assert.ok(html.includes("CXP ONLY"));
  assert.ok(!html.includes("NOT CXP"));
});

test("compiler exposes HTML output, text outputs, input declarations and function definitions", () => {
  const compiled = compileXOXE(`<xoxe>
    section = cxp
    <input name="headline" type="text" value="AXT" />
    <function name="revise" params="next">
      set headline = $next
      update status = ready
    </function>
    <text>value = "CXP"</text>
  </xoxe>`);
  assert.ok(compiled.html.includes("CXP"));
  assert.equal(compiled.outputs.length, 1);
  assert.deepEqual(compiled.inputs, [{ name: "headline", type: "text", value: "AXT" }]);
  assert.equal(compiled.functions[0].name, "revise");
});

test("restricted XOXE functions update state without evaluating JavaScript", () => {
  const runtime = runXOXE(`<xoxe>
    section = cxp
    <input name="headline" type="text" value="AXT" />
    <function name="revise" params="next">
      set headline = $next
      update status = ready
    </function>
  </xoxe>`);
  assert.deepEqual(runtime.state, { headline: "AXT" });
  assert.deepEqual(runtime.call("revise", { next: "AXT CORE" }), {
    headline: "AXT CORE",
    status: "ready"
  });
  assert.throws(() => runtime.call("missing"), { code: "XOXE_FUNCTION_NOT_FOUND" });
  assert.throws(() => runXOXE(`<xoxe>
    section = cxp
    <function name="bad"><script>alert(1)</script></function>
  </xoxe>`).call("bad"), { code: "XOXE_UNSUPPORTED_STATEMENT" });
});

test("unsupported input types are rejected", () => {
  assert.throws(() => compileXOXE(`<xoxe>
    section = cxp
    <input name="x" type="file" />
  </xoxe>`), { code: "XOXE_INVALID_INPUT" });
});

test("invalid function names are rejected", () => {
  assert.throws(() => compileXOXE(`<xoxe>
    section = cxp
    <function name="not valid">set x = y</function>
  </xoxe>`), { code: "XOXE_INVALID_FUNCTION" });
});


test("curve3d adds the documented CSS perspective tilt", () => {
  const html = renderXOXEText(block("curve3d = true"));
  assert.match(html, /perspective\(500px\) rotateX\(12deg\)/);
  assert.match(html, /display:inline-block/);
});

test("compileXOXE can select a non-default XOXE section", () => {
  const source = `<xoxe>
    section = cxp
    <text>value = "CXP BLOCK"</text>
  </xoxe>
  <xoxe>
    section = studio
    <text>value = "STUDIO BLOCK"</text>
  </xoxe>`;
  const cxp = compileXOXE(source);
  const studio = compileXOXE(source, { section: "studio" });
  assert.equal(cxp.section, "cxp");
  assert.match(cxp.html, /CXP BLOCK/);
  assert.doesNotMatch(cxp.html, /STUDIO BLOCK/);
  assert.equal(studio.section, "studio");
  assert.match(studio.html, /STUDIO BLOCK/);
  assert.doesNotMatch(studio.html, /CXP BLOCK/);
});

test("compileXOXE accepts host-provided font aliases for parent and inline styles", () => {
  const source = `<xoxe>
    section = cxp
    <text>
      value = "AXT"
      font = axt-sans
      <word value="CORE" font="axt-display" />
    </text>
  </xoxe>`;
  const compiled = compileXOXE(source, { fontAliases: ["axt-sans", "axt-display"] });
  assert.match(compiled.html, /font-family:&quot;axt-sans&quot;/);
  assert.match(compiled.html, /font-family:&quot;axt-display&quot;/);
});

test("XOXE block-level styles are inherited by text outputs and local values override them", () => {
  const source = `<xoxe>
    section = cxp
    size = 20px
    color = #08FFC8
    weight = 700
    <text>
      value = "Parent style"
    </text>
    <text>
      value = "Local override"
      size = 32px
      color = #ffffff
    </text>
  </xoxe>`;
  const result = compileXOXE(source);
  assert.equal(result.outputs.length, 2);
  assert.match(result.outputs[0].style, /font-size:20px/);
  assert.match(result.outputs[0].style, /color:#08FFC8/);
  assert.match(result.outputs[1].style, /font-size:32px/);
  assert.match(result.outputs[1].style, /color:#ffffff/);
  assert.match(result.outputs[1].style, /font-weight:700/);
});

test("font loading reports missing asset roots explicitly", async () => {
  const { loadXOXEFonts } = await import("../src/index.js");
  await assert.rejects(
    loadXOXEFonts(`<xoxe>
      section = cxp
      import font "fonts/a.woff2" as a
    </xoxe>`),
    { code: "XOXE_NO_ASSET_ROOTS" }
  );
});

test("font loading rejects the same relative font found in multiple asset roots", async () => {
  const { loadXOXEFonts } = await import("../src/index.js");
  const roots = await Promise.all([
    mkdtemp(path.join(os.tmpdir(), "axt-font-root-a-")),
    mkdtemp(path.join(os.tmpdir(), "axt-font-root-b-"))
  ]);
  try {
    for (const root of roots) {
      await mkdir(path.join(root, "fonts"));
      await writeFile(path.join(root, "fonts", "same.woff2"), Buffer.from([1, 2, 3]));
    }
    await assert.rejects(
      loadXOXEFonts(`<xoxe>
        section = cxp
        import font "fonts/same.woff2" as same
      </xoxe>`, { assetRoots: roots }),
      { code: "XOXE_FONT_AMBIGUOUS" }
    );
  } finally {
    await Promise.all(roots.map(root => rm(root, { recursive: true, force: true })));
  }
});

test("unknown sections compile to an empty, correctly identified result", () => {
  const result = compileXOXE(block("size = 20px"), { section: "not-cxp" });
  assert.equal(result.section, "not-cxp");
  assert.deepEqual(result.outputs, []);
  assert.equal(result.html, "");
});

test("curve amounts accept pixels and percentages but reject malformed units", () => {
  assert.match(renderXOXEText(block("curve = 35px")), /<textPath/);
  assert.match(renderXOXEText(block("curve = -12%")), /<textPath/);
  assert.throws(() => renderXOXEText(block("curve = 12em")), { code: "XOXE_INVALID_STYLE" });
});


test("text element attributes provide styles and inner declarations override them", () => {
  const html = renderXOXEText(`<xoxe>
    section = cxp
    <text size="24px" color="#08FFC8" weight="700">
      value = "Attribute styles"
      size = 32px
    </text>
  </xoxe>`);
  assert.match(html, /font-size:32px/);
  assert.match(html, /color:#08FFC8/);
  assert.match(html, /font-weight:700/);
});

test("character ranges count grapheme clusters, including joined emoji and combining marks", () => {
  const html = renderXOXEText(`<xoxe>
    section = cxp
    <text>
      value = "A👨‍👩‍👧‍👦éZ"
      <char start="1" end="2" color="#08FFC8" />
      <char start="2" end="3" weight="900" />
    </text>
  </xoxe>`);
  assert.match(html, /👨‍👩‍👧‍👦/);
  assert.match(html, /é/);
  assert.match(html, /color:#08FFC8/);
  assert.match(html, /font-weight:900/);
  assert.throws(() => renderXOXEText(`<xoxe>
    section = cxp
    <text>
      value = "A👨‍👩‍👧‍👦Z"
      <char start="1" end="4" />
    </text>
  </xoxe>`), { code: "XOXE_INVALID_RANGE" });
});

test("nested style trees inherit parent styles and allow child overrides", () => {
  const html = renderXOXEText(`<xoxe>
    section = cxp
    <text>
      value = "Build the future with AXT"
      <style color="#08FFC8" weight="700">
        Build the
        <style color="#ffffff" weight="900">future</style>
        with AXT
      </style>
    </text>
  </xoxe>`);
  assert.match(html, /color:#08FFC8/);
  assert.match(html, /font-weight:700/);
  assert.match(html, /color:#ffffff/);
  assert.match(html, /font-weight:900/);
  assert.throws(() => renderXOXEText(`<xoxe>
    section = cxp
    <text>value = "AXT"
      <style color="red">AXT
    </text>
  </xoxe>`), { code: "XOXE_INVALID_STYLE_TREE" });
});
