import test from "node:test";
import assert from "node:assert/strict";
import { formatMci, getMciLanguages, registerMciFormatter } from "../src/mci.js";
import { parse } from "../src/parser.js";

test("parses the positional MCI selection syntax", () => {
  const ast = parse('<core><mci "all"/></core>');
  assert.equal(ast.children[0].children[0].attributes.target, "all");
  const compact = parse('<core><mci "all"></core>');
  assert.equal(compact.children[0].children[0].selfClosing, true);
});

test("accepts the compact <mci \"all\"> directive", () => {
  const result = formatMci('<core><mci "all"><json>{"x":1}</json></core>');
  assert.ok(result.code.includes('"x": 1'));
  assert.deepEqual(result.formatted, ["json"]);
});

test("MCI all formats JSON blocks and preserves unsupported languages", () => {
  const source = '<core><mci "all"/><json>{"hello":"world","items":[1,2]}</json><python>print(  1 )</python></core>';
  const result = formatMci(source);
  assert.ok(result.code.includes('"hello": "world"'));
  assert.ok(result.code.includes("<python>print(  1 )</python>"));
  assert.deepEqual(result.formatted, ["json"]);
  assert.deepEqual(result.skipped.map(item => item.language), ["python"]);
});

test("MCI can format only a selected language", () => {
  const source = '<core><mci "json"/><json>{"a":1}</json></core>';
  const result = formatMci(source);
  assert.ok(result.code.includes('"a": 1'));
  assert.deepEqual(result.formatted, ["json"]);
});

test("custom language formatters can be registered", () => {
  const unregister = registerMciFormatter("py", code => code.trim());
  try {
    const result = formatMci('<core><mci "all"/><python>  print(1)  </python></core>');
    assert.ok(result.code.includes("<python>print(1)</python>"));
    assert.deepEqual(result.formatted, ["python"]);
  } finally {
    unregister();
  }
});

test("reports invalid embedded JSON without destroying its source", () => {
  const source = '<core><mci "all"/><json>{bad json}</json></core>';
  const result = formatMci(source);
  assert.ok(result.code.includes("{bad json}"));
  assert.equal(result.skipped[0].language, "json");
  assert.match(result.skipped[0].reason, /JSON|position|property/i);
});

test("does not mistake MCI-looking text inside foreign code for a directive", () => {
  const source = '<core><python>print(\'<mci "all"/ >\')</python><json>{"a":1}</json></core>';
  const result = formatMci(source);
  assert.ok(result.code.includes('<mci "all"/>'));
  assert.ok(result.code.includes('"a": 1'));
  assert.deepEqual(result.formatted, ["json"]);
});

test("lists the built-in MCI formatter registry", () => {
  assert.ok(getMciLanguages().includes("json"));
});
