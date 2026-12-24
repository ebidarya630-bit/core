import test from "node:test";
import assert from "node:assert/strict";
import { parse } from "../src/parser.js";
import { evaluateTemplate } from "../src/template.js";

test("attaches parsed interpolation templates to text nodes", () => {
  const ast = parse("<core><text>Hello {{ user.name }}!</text></core>");
  const text = ast.children[0].children[0].children[0];
  assert.equal(text.type, "Text");
  assert.equal(
    evaluateTemplate(text.template, { variables: { user: { name: "Abid" } } }),
    "Hello Abid!"
  );
});

test("attaches parsed interpolation templates to attributes", () => {
  const ast = parse('<core><input value="{{ count + 1 }}"/></core>');
  const input = ast.children[0].children[0];
  assert.equal(input.attributes.value, "{{ count + 1 }}");
  assert.equal(
    evaluateTemplate(input.attributeTemplates.value, { variables: { count: 4 } }),
    5
  );
});

test("leaves ordinary text and attributes unchanged", () => {
  const ast = parse('<core><text color="blue">Plain text</text></core>');
  const text = ast.children[0].children[0].children[0];
  const element = ast.children[0].children[0];
  assert.equal(text.template, undefined);
  assert.equal(element.attributeTemplates, undefined);
});

test("reports invalid expression syntax while parsing a document", () => {
  assert.throws(() => parse('<core><text value="{{ 1 + }}"/></core>'), /expression error/);
});
