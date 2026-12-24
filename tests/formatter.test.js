import test from "node:test";
import assert from "node:assert/strict";
import { formatCore } from "../src/formatter.js";

test("formats nested CORE tags with consistent indentation", () => {
  const source = '<core><page><title>Hello</title><button label="Go"/></page></core>';
  assert.equal(formatCore(source), [
    "<core>",
    "  <page>",
    "    <title>Hello</title>",
    '    <button label="Go"/>',
    "  </page>",
    "</core>",
    ""
  ].join("\n"));
});

test("keeps embedded language source byte-for-byte intact", () => {
  const code = "\ndef main():\n    if 2 < 3:\n        print(\"yes\")\n";
  const source = "<core><python>" + code + "</python></core>";
  const formatted = formatCore(source);
  assert.ok(formatted.includes("<python>" + code + "</python>"));
});

test("keeps meaningful mixed text inline", () => {
  const source = "<core><text>Hello <strong>world</strong>!</text></core>";
  assert.equal(formatCore(source), "<core>\n  <text>Hello <strong>world</strong>!</text>\n</core>\n");
});

test("supports custom indentation and newline control", () => {
  const source = "<core><page><title>Hi</title></page></core>";
  assert.equal(formatCore(source, { indent: 4, finalNewline: false }),
    "<core>\n    <page>\n        <title>Hi</title>\n    </page>\n</core>");
});

test("rejects invalid indentation settings", () => {
  assert.throws(() => formatCore("<core/>", { indent: 20 }), /indent/);
});
