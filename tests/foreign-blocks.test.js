import test from "node:test";
import assert from "node:assert/strict";
import { parse } from "../src/parser.js";
import { run } from "../src/runtime.js";

test("captures HTML as an opaque embedded block", () => {
  const source = '<core><html><main><h1>Hello</h1><p>2 < 3</p></main></html></core>';
  const ast = parse(source);
  const block = ast.children[0].children[0];
  assert.equal(block.type, "ForeignBlock");
  assert.equal(block.language, "html");
  assert.match(block.code, /<h1>Hello<\/h1>/);
  assert.match(block.code, /2 < 3/);
});

test("preserves Python operators and indentation", () => {
  const code = "def total(values):\\n    return sum(values)\\n\\nprint(total([1, 2, 3]))";
  const ast = parse("<core><python>" + code + "</python></core>");
  assert.equal(ast.children[0].children[0].code, code);
});

test("returns multiple embedded languages in document order", () => {
  const source = '<core><html><p>Hi</p></html><python>print(1 < 2)</python><css>p { color: red; }</css></core>';
  const result = run(source);
  assert.deepEqual(result.foreignBlocks.map(block => block.language), ["html", "python", "css"]);
  assert.match(result.foreignBlocks[1].code, /1 < 2/);
});

test("supports common language aliases", () => {
  const ast = parse("<core><js>const x = 1;</js><py>print(1)</py><ts>const y: number = 2;</ts></core>");
  assert.deepEqual(ast.children[0].children.map(block => block.language), ["js", "py", "ts"]);
});

test("reports unclosed embedded-language blocks", () => {
  assert.throws(() => parse('<core><python>print("oops")</core>'), /Unclosed embedded-language block/);
});
