import test from "node:test";
import assert from "node:assert/strict";
import { tokenize, parse, validate, analyze } from "../src/index.js";

test("tokenizes tags, attributes and text", () => {
  const tokens = tokenize('<core><text color="blue">Hello</text></core>');
  assert.equal(tokens[0].type, "openTag");
  assert.equal(tokens[1].type, "openTag");
  assert.equal(tokens[1].attributes[0].value, "blue");
  assert.equal(tokens[2].value, "Hello");
});

test("parses a valid CORE document", () => {
  const ast = parse("<core><text>Hello</text></core>");
  assert.equal(ast.children[0].name, "core");
  assert.equal(ast.children[0].children[0].name, "text");
});

test("supports self-closing tags", () => {
  const ast = parse('<core><background color="blue"/></core>');
  assert.equal(ast.children[0].children[0].selfClosing, true);
});

test("rejects mismatched closing tags", () => {
  assert.throws(() => parse("<core><text></core>"), /does not match/);
});

test("rejects duplicate attributes", () => {
  assert.throws(() => tokenize('<core><text color="red" color="blue"/></core>'), /Duplicate attribute/);
});

test("validates the required root element", () => {
  assert.equal(validate(parse("<core></core>")).valid, true);
  assert.equal(validate(parse("<page></page>")).valid, false);
});

test("analyze returns an AST and validation status", () => {
  const result = analyze("<core><text>Hello</text></core>");
  assert.equal(result.ast.type, "Program");
  assert.equal(result.valid, true);
  assert.deepEqual(result.diagnostics, []);
});

test("analyze reports invalid document roots", () => {
  const result = analyze("<page></page>");
  assert.equal(result.valid, false);
  assert.equal(result.diagnostics[0].code, "CORE001");
});