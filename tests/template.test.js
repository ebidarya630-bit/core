import test from "node:test";
import assert from "node:assert/strict";
import { parseTemplate, evaluateTemplate } from "../src/template.js";

test("parses and evaluates a mixed text template", () => {
  const template = parseTemplate("Hello {{ user.name }}!");
  assert.equal(evaluateTemplate(template, { variables: { user: { name: "Abid" } } }), "Hello Abid!");
});

test("preserves the value type for a single expression", () => {
  const template = parseTemplate("{{ total * quantity }}");
  assert.equal(evaluateTemplate(template, { variables: { total: 12, quantity: 3 } }), 36);
});

test("supports multiple expressions in one template", () => {
  const template = parseTemplate("{{ first }} + {{ second }}");
  assert.equal(evaluateTemplate(template, { variables: { first: 2, second: 5 } }), "2 + 5");
});

test("allows closing braces inside quoted expression strings", () => {
  const template = parseTemplate('Value: {{ "a}}b" }}');
  assert.equal(evaluateTemplate(template), "Value: a}}b");
});

test("escapes a literal interpolation opener", () => {
  const template = parseTemplate("\\{{ not an expression }}");
  assert.equal(evaluateTemplate(template), "{{ not an expression }}");
});

test("rejects empty and unterminated interpolations", () => {
  assert.throws(() => parseTemplate("{{ }}"), /cannot be empty/);
  assert.throws(() => parseTemplate("{{ value"), /Unterminated interpolation/);
});
