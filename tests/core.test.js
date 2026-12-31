import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadCore, parseCore, resolveCXP, loadXOXEFonts, compileXOXE, renderXOXEText, runXOXE } from "../src/index.js";

const block = body => "<xoxe>\nsection = cxp\n" + body + "\n</xoxe>";

test("parses named CXP imports inside the CORE root", () => assert.deepEqual(parseCore("<core>\n import html txt\n</core>"), { imports: ["html txt"] }));
test("rejects malformed CORE roots and unsupported statements", () => {
  assert.throws(() => parseCore("import hello"));
  assert.throws(() => parseCore("<core>\nunknown hello\n</core>"), /Unsupported CORE statement/);
});
test("loads a COXTEX entry by public name and removes comment lines", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-"));
  try {
    await mkdir(path.join(root, "html"));
    await writeFile(path.join(root, "html", "txt.xtcr"), "name = html txt\n\nWelcome!\n# hidden\n");
    assert.equal((await loadCore("<core>\nimport html txt\n</core>", { roots: [root] })).imports["html txt"], "Welcome!");
  } finally { await rm(root, { recursive: true, force: true }); }
});
test("rejects ambiguous COXTEX names", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-"));
  try {
    for (const folder of ["one", "two"]) {
      await mkdir(path.join(root, folder));
      await writeFile(path.join(root, folder, "txt.xtcr"), "name = shared\ntext");
    }
    await assert.rejects(loadCore("<core>\nimport shared\n</core>", { roots: [root] }), { code: "CXP_AMBIGUOUS" });
  } finally { await rm(root, { recursive: true, force: true }); }
});
test("rejects COXTEX entries without a name declaration", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-"));
  try {
    await mkdir(path.join(root, "bad"));
    await writeFile(path.join(root, "bad", "txt.xtcr"), "plain text");
    await assert.rejects(resolveCXP("bad", [root]));
  } finally { await rm(root, { recursive: true, force: true }); }
});
test("enables XOXE CXP as an extension, not a content import", async () => {
  const result = await loadCore("<core>\nimport xoxe cxp\n</core>");
  assert.equal(result.extensions.xoxeCxp, true);
  assert.deepEqual(Object.keys(result.imports), []);
});
test("rejects duplicate CORE imports and extension declarations", async () => {
  await assert.rejects(loadCore("<core>\nimport xoxe cxp\nimport xoxe cxp\n</core>"), /Duplicate extension/);
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-"));
  try {
    await mkdir(path.join(root, "title"));
    await writeFile(path.join(root, "title", "txt.xtcr"), "name = title\nHello");
    await assert.rejects(loadCore("<core>\nimport title\nimport title\n</core>", { roots: [root] }), /Duplicate CXP import/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
test("escapes HTML in text output", () => {
  const html = renderXOXEText(block('<text>\nvalue = "<script>alert(1)</script>"\n</text>'));
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});
test("renders typography, color, alignment and direction", () => {
  const html = renderXOXEText(block('<text>\nvalue = "AXT"\nfont = Arial\nsize = 28px\nweight = 800\nitalic = true\nstretch = condensed\ncolor = "#08FFC8"\nbackground = "#101820"\nopacity = 0.8\ntext-transform = uppercase\ndecoration = underline\nalign = center\ndirection = rtl\n</text>'));
  for (const value of ["font-family", "font-size:28px", "font-weight:800", "font-style:italic", "font-stretch:condensed", "color:#08FFC8", "background-color:#101820", "opacity:0.8", "text-transform:uppercase", "text-decoration:underline", "text-align:center", "direction:rtl"]) assert.ok(html.includes(value), value);
});
test("renders spacing, borders, outline and shadows", () => {
  const html = renderXOXEText(block('<text>\nvalue = "Box"\nletter-spacing = 2px\nword-spacing = 3px\nline-height = 1.4\nmargin = 8px\nmargin-left = 2px\npadding = 10px\npadding-bottom = 4px\nborder-radius = 8px\nborder-width = 2px\nborder-color = red\nborder-style = solid\noutline-width = 1px\noutline-color = blue\noutline-style = dashed\ntext-shadow = 1px 1px 2px black\nbox-shadow = 0 2px 4px #000\n</text>'));
  for (const value of ["letter-spacing:2px", "word-spacing:3px", "line-height:1.4", "margin:8px", "margin-left:2px", "padding:10px", "padding-bottom:4px", "border-radius:8px", "border-width:2px", "border-color:red", "border-style:solid", "outline-width:1px", "outline-color:blue", "outline-style:dashed", "text-shadow:", "box-shadow:"]) assert.ok(html.includes(value), value);
});
test("renders linear, radial and conic gradients", () => {
  for (const kind of ["linear-gradient", "radial-gradient", "conic-gradient"]) {
    const html = renderXOXEText(block('<text>\nvalue = "Gradient"\ngradient = ' + kind + '(red, blue)\n</text>'));
    assert.ok(html.includes(kind));
    assert.ok(html.includes("background-clip:text"));
  }
});
test("renders all nine supported material treatments", () => {
  for (const material of ["flat", "metallic", "glow", "glass", "liquid", "wood", "stone", "paper", "fabric"]) {
    const html = renderXOXEText(block('<text>\nvalue = "Material"\nmaterial = ' + material + '\n</text>'));
    assert.match(html, /Material/);
    if (material !== "flat") assert.match(html, /style=/);
  }
});
test("rejects unsupported material names", () => assert.throws(() => renderXOXEText(block('<text>\nvalue = "x"\nmaterial = lava\n</text>')), { code: "XOXE_UNSUPPORTED_MATERIAL" }));
test("renders rotations, skew, scaling, perspective, depth and origin", () => {
  const html = renderXOXEText(block('<text>\nvalue = "3D"\nrotate = 12deg\nrotatex = 18deg\nrotatey = -12deg\nrotatez = 4deg\nskewx = 8deg\nskewy = -2deg\nscaleX = 1.2\nscaleY = 0.8\nperspective = 700px\ndepth = 5px\norigin = top left\n</text>'));
  for (const value of ["rotate(12deg)", "rotateX(18deg)", "rotateY(-12deg)", "rotateZ(4deg)", "skewX(8deg)", "skewY(-2deg)", "scaleX(1.2)", "scaleY(0.8)", "perspective(700px)", "transform-origin:top left", "text-shadow:"]) assert.ok(html.includes(value), value);
});
test("renders curved text with SVG textPath", () => {
  const html = renderXOXEText(block('<text>\nvalue = "Curved AXT"\ncurve = 42px\nsize = 30px\ncolor = "#08FFC8"\n</text>'));
  assert.match(html, /<svg/);
  assert.match(html, /<textPath/);
});
test("renders independent word and character token styles", () => {
  const html = renderXOXEText(block('<text>\nvalue = "Hello AXT"\n<word value="AXT" color="#08FFC8" weight="900" />\n<char value="X" rotate="-8deg" />\n</text>'));
  assert.match(html, /color:#08FFC8/);
  assert.match(html, /rotate\(-8deg\)/);
});
test("rejects unsafe CSS, invalid origin and invalid background images", () => {
  assert.throws(() => renderXOXEText(block('<text>\nvalue = "x"\ncolor = "red;position:fixed"\n</text>')), { code: "XOXE_INVALID_STYLE" });
  assert.throws(() => renderXOXEText(block('<text>\nvalue = "x"\nrotate = 5deg\norigin = "center;position:fixed"\n</text>')), { code: "XOXE_INVALID_STYLE" });
  assert.throws(() => renderXOXEText(block('<text>\nvalue = "x"\nbackground-image = "url(https://bad)"\n</text>')), { code: "XOXE_INVALID_STYLE" });
});
test("rejects invalid lengths, colors, opacity, weights and angles", () => {
  for (const line of ["size = 12banana", "color = #12345", "opacity = 2", "weight = 1200", "rotatex = sideways", "line-height = 4px;position:fixed"]) {
    assert.throws(() => renderXOXEText(block('<text>\nvalue = "x"\n' + line + '\n</text>')), { code: "XOXE_INVALID_STYLE" });
  }
});
test("requires text and word values", () => {
  assert.throws(() => renderXOXEText(block("<text>\nsize = 20px\n</text>")), { code: "XOXE_VALUE_REQUIRED" });
  assert.throws(() => renderXOXEText(block('<text>\nvalue = "x"\n<word color="red" />\n</text>')), { code: "XOXE_VALUE_REQUIRED" });
});
test("filters XOXE blocks by section ownership", () => {
  const html = renderXOXEText(block('<text>\nvalue = "CXP"\n</text>') + '<xoxe>\nsection = other\n<text>\nvalue = "Other"\n</text>\n</xoxe>');
  assert.match(html, /CXP/);
  assert.doesNotMatch(html, /Other/);
});
test("compiles text, numeric and boolean input values with correct types", () => {
  const result = compileXOXE(block('<input name="title" type="text" value="AXT" />\n<input name="count" type="number" value="12" />\n<input name="active" type="boolean" value="true" />'));
  assert.deepEqual(result.inputs, [{ name: "title", type: "text", value: "AXT" }, { name: "count", type: "number", value: 12 }, { name: "active", type: "boolean", value: true }]);
});
test("rejects invalid and duplicate inputs", () => {
  assert.throws(() => compileXOXE(block('<input name="count" type="number" value="NaN" />')), { code: "XOXE_INVALID_INPUT" });
  assert.throws(() => compileXOXE(block('<input name="active" type="boolean" value="yes" />')), { code: "XOXE_INVALID_INPUT" });
  assert.throws(() => compileXOXE(block('<input name="x" /><input name="x" />')), { code: "XOXE_DUPLICATE_INPUT" });
});
test("runs restricted functions with set, update and declared parameters", () => {
  const runtime = runXOXE(block('<input name="headline" type="text" value="AXT" />\n<function name="revise" params="next">\nset headline = $next\nupdate status = ready\n</function>'));
  assert.deepEqual({ ...runtime.state }, { headline: "AXT" });
  assert.deepEqual(runtime.call("revise", { next: "CORE" }), { headline: "CORE", status: "ready" });
});
test("rejects duplicate functions, unsupported statements and unknown variables", () => {
  assert.throws(() => compileXOXE(block('<function name="same"></function><function name="same"></function>')), { code: "XOXE_DUPLICATE_FUNCTION" });
  const unsupported = runXOXE(block('<function name="bad">\nwhile true\n</function>'));
  assert.throws(() => unsupported.call("bad"), { code: "XOXE_UNSUPPORTED_STATEMENT" });
  const missing = runXOXE(block('<function name="bad">\nset x = $missing\n</function>'));
  assert.throws(() => missing.call("bad"), { code: "XOXE_UNKNOWN_VARIABLE" });
});
test("rejects undeclared function arguments and unknown functions", () => {
  const runtime = runXOXE(block('<function name="hello" params="name">\nset greeting = $name\n</function>'));
  assert.throws(() => runtime.call("hello", { extra: "x" }), { code: "XOXE_INVALID_ARGUMENTS" });
  assert.throws(() => runtime.call("missing"), { code: "XOXE_FUNCTION_NOT_FOUND" });
});
test("loads a local font and emits font-face CSS", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-fonts-"));
  try {
    await mkdir(path.join(root, "assets", "fonts"), { recursive: true });
    const bytes = Buffer.from([0, 1, 2, 3, 250, 251]);
    await writeFile(path.join(root, "assets", "fonts", "AXT-Sans.woff2"), bytes);
    const result = await loadXOXEFonts(block('import font "assets/fonts/AXT-Sans.woff2" as axt-sans\n<text>\nvalue = "AXT"\nfont = axt-sans\n</text>'), { assetRoots: [root] });
    assert.equal(result.fonts[0].alias, "axt-sans");
    assert.equal(result.fonts[0].mimeType, "font/woff2");
    assert.equal(result.fonts[0].dataUrl, "data:font/woff2;base64," + bytes.toString("base64"));
    assert.match(result.css, /@font-face/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
test("supports all documented font formats", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-fonts-"));
  try {
    await mkdir(path.join(root, "fonts"));
    for (const ext of ["woff2", "woff", "ttf", "otf"]) await writeFile(path.join(root, "fonts", "a." + ext), Buffer.from([1, 2]));
    const source = block(["woff2", "woff", "ttf", "otf"].map((ext, i) => 'import font "fonts/a.' + ext + '" as font' + i).join("\n"));
    assert.equal((await loadXOXEFonts(source, { assetRoots: [root] })).fonts.length, 4);
  } finally { await rm(root, { recursive: true, force: true }); }
});
test("rejects unsafe, missing, unsupported and duplicate font imports", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-fonts-"));
  try {
    await assert.rejects(loadXOXEFonts(block('import font "../outside.woff2" as outside'), { assetRoots: [root] }), { code: "XOXE_UNSAFE_FONT_PATH" });
    await assert.rejects(loadXOXEFonts(block('import font "missing.woff2" as missing'), { assetRoots: [root] }), { code: "XOXE_FONT_NOT_FOUND" });
    await assert.rejects(loadXOXEFonts(block('import font "font.xyz" as bad'), { assetRoots: [root] }), { code: "XOXE_UNSUPPORTED_FONT_FORMAT" });
    await assert.rejects(loadXOXEFonts(block('import font "a.woff2" as same\nimport font "b.woff2" as same'), { assetRoots: [root] }), { code: "XOXE_DUPLICATE_FONT_ALIAS" });
  } finally { await rm(root, { recursive: true, force: true }); }
});
test("ignores font imports owned by another section", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-fonts-"));
  try {
    const result = await loadXOXEFonts('<xoxe>\nsection = other\nimport font "missing.woff2" as missing\n</xoxe>', { assetRoots: [root] });
    assert.equal(result.fonts.length, 0);
  } finally { await rm(root, { recursive: true, force: true }); }
});


test("covers every per-side margin and padding declaration", () => {
  const html = renderXOXEText(block('<text>\nvalue = "Sides"\nmargin-top = 1px\nmargin-right = 2px\nmargin-bottom = 3px\nmargin-left = 4px\npadding-top = 5px\npadding-right = 6px\npadding-bottom = 7px\npadding-left = 8px\n</text>'));
  for (const value of ["margin-top:1px", "margin-right:2px", "margin-bottom:3px", "margin-left:4px", "padding-top:5px", "padding-right:6px", "padding-bottom:7px", "padding-left:8px"]) assert.ok(html.includes(value), value);
});
test("covers the curve3d switch and curved word token output", () => {
  const raised = renderXOXEText(block('<text>\nvalue = "Raised"\ncurve3d = true\n</text>'));
  assert.match(raised, /perspective\(500px\) rotateX\(12deg\)/);
  const curved = renderXOXEText(block('<text>\nvalue = "AXT"\n<word value="CORE" curve="30px" />\n</text>'));
  assert.match(curved, /<svg/);
  assert.match(curved, /<textPath/);
});
test("rejects malformed font declarations before file lookup", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-fonts-"));
  try {
    await assert.rejects(loadXOXEFonts(block('import font "missing.woff2" as'), { assetRoots: [root] }), { code: "XOXE_INVALID_FONT_IMPORT" });
  } finally { await rm(root, { recursive: true, force: true }); }
});
test("rejects font files larger than the documented 10 MiB limit", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-fonts-"));
  try {
    await mkdir(path.join(root, "fonts"));
    await writeFile(path.join(root, "fonts", "large.woff2"), Buffer.alloc(10 * 1024 * 1024 + 1));
    await assert.rejects(loadXOXEFonts(block('import font "fonts/large.woff2" as large'), { assetRoots: [root] }), { code: "XOXE_FONT_TOO_LARGE" });
  } finally { await rm(root, { recursive: true, force: true }); }
});


// Implemented CXP capabilities and explicit exclusions.
test("compiles named animation timelines and applies them to text", () => {
  const source = block('<timeline name="fade" duration="1.5s" timing="ease-in-out" iterations="2">\\n<keyframe at="0%" opacity="0" />\\n<keyframe at="100%" opacity="1" />\\n</timeline>\\n<text animation="fade">\\nvalue = "Animated"\\n</text>');
  const result = compileXOXE(source);
  assert.equal(result.timelines.length, 1);
  assert.match(result.animationCss, /@keyframes xoxe-fade/);
  assert.match(result.html, /animation:xoxe-fade 1.5s ease-in-out 2/);
  assert.throws(() => compileXOXE(block('<timeline name="bad"><keyframe at="0%" opacity="0" /></timeline>')), { code: "XOXE_INVALID_TIMELINE" });
});

test("supports validated custom multi-segment SVG paths", () => {
  const source = block('<text>\\nvalue = "Path"\\npath = "M 0 0 L 50 50 C 60 60 80 80 100 0"\\n</text>');
  const html = compileXOXE(source).html;
  assert.match(html, /<textPath/);
  assert.match(html, /C 60 60 80 80/);
  assert.throws(() => compileXOXE(block('<text>\\nvalue = "Bad"\\npath = "M 0 0; fill:red"\\n</text>')), { code: "XOXE_INVALID_PATH" });
});

test("character start/end ranges style the selected source range", () => {
  const html = compileXOXE(block('<text>\\nvalue = "ABCDE"\\n<char start="1" end="4" color="red" />\\n</text>')).html;
  assert.ok(html.includes('A<span style="color:red">BCD</span>E'));
  assert.throws(() => compileXOXE(block('<text>\\nvalue = "ABC"\\n<char start="2" end="9" color="red" />\\n</text>')), { code: "XOXE_INVALID_RANGE" });
});

test("word declarations style every matching whole-word occurrence", () => {
  const html = compileXOXE(block('<text>\\nvalue = "AXT makes AXT, not AXThing"\\n<word value="AXT" color="red" />\\n</text>')).html;
  assert.equal(html.split('style="color:red"').length - 1, 2);
  assert.match(html, /AXThing/);
});

test("input declarations generate safe browser controls and a binding script", () => {
  const result = compileXOXE(block('<input name="headline" type="text" value="AXT" />\\n<input name="enabled" type="boolean" value="true" />\\n<text bind="headline">\\nvalue = "AXT"\\n</text>'));
  assert.match(result.html, /<input type="text"/);
  assert.match(result.html, /type="checkbox"/);
  assert.match(result.html, /data-xoxe-bind="headline"/);
  assert.match(result.browserScript, /xoxe:change/);
  assert.equal(result.inputs.length, 2);
});

test("state updates re-render bound text and expose updated state", () => {
  const runtime = runXOXE(block('<input name="headline" type="text" value="AXT" />\\n<text bind="headline">\\nvalue = "$headline"\\n</text>\\n<function name="change" params="next">\\nset headline = $next\\n</function>'));
  assert.ok(runtime.html.includes('>AXT</span>'));
  const state = runtime.call("change", { next: "CORE" });
  assert.equal(state.headline, "CORE");
  assert.equal(runtime.state.headline, "CORE");
  assert.ok(runtime.html.includes('>CORE</span>'));
  assert.equal(runtime.render().outputs[0].value, "CORE");
});

test("CXP does not support general conditionals, loops or arbitrary JavaScript", () => {
  for (const statement of ["if true", "for item in items", "while true", "return 1", "console.log(1)"]) {
    const runtime = runXOXE(block('<function name="probe">\\n' + statement + '\\n</function>'));
    assert.throws(() => runtime.call("probe"), { code: "XOXE_UNSUPPORTED_STATEMENT" }, statement);
  }
});

test("3D styling remains CSS-based and does not create mesh geometry", () => {
  const html = compileXOXE(block('<text>\\nvalue = "Tilt"\\nrotatex = 25deg\\nrotatey = 15deg\\nperspective = 600px\\ndepth = 8px\\n</text>')).html;
  assert.ok(html.includes('perspective(600px)'));
  assert.ok(html.includes('rotateX(25deg)'));
  assert.ok(html.includes('rotateY(15deg)'));
  assert.doesNotMatch(html, /<canvas|<mesh|<model/);
});
