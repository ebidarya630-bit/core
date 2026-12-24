import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { CORE_TYPES, parseCoreType, matchesCoreType, coreTypeOf } from "../src/types.js";

test("exports the supported CORE type catalog", () => {
  assert.ok(CORE_TYPES.includes("any"));
  assert.ok(CORE_TYPES.includes("integer"));
  assert.equal(coreTypeOf([1]), "array");
  assert.equal(coreTypeOf(null), "null");
  assert.equal(coreTypeOf(4), "integer");
  assert.equal(coreTypeOf(4.5), "number");
});

test("parses single and union type annotations", () => {
  assert.deepEqual(parseCoreType("number"), ["number"]);
  assert.deepEqual(parseCoreType("number | string"), ["number", "string"]);
  assert.equal(matchesCoreType(4, "number"), true);
  assert.equal(matchesCoreType("four", "number|string"), true);
  assert.equal(matchesCoreType(null, "number|string"), false);
  assert.equal(matchesCoreType({ value: 1 }, "object"), true);
});

test("rejects unknown, empty, duplicate, and ambiguous type specifications", () => {
  for (const type of ["", "wat", "number|", "number|number", "any|string"]) {
    assert.throws(() => parseCoreType(type), TypeError);
  }
});

test("enforces variable types at declaration and assignment", () => {
  const result = run('<core><let name="count" type="number" value="{{ 4 }}"/><set name="count" value="{{ 5.5 }}"/><emit value="{{ count }}"/></core>');
  assert.deepEqual(result.output, [5.5]);
  assert.throws(
    () => run('<core><let name="count" type="number" value="{{ 4 }}"/><set name="count" value="five"/></core>'),
    error => error.code === "CORE_TYPE_MISMATCH"
  );
  assert.throws(
    () => run('<core><let name="count" type="number" value="five"/></core>'),
    error => error.code === "CORE_TYPE_MISMATCH"
  );
});

test("supports union, integer, null, and any annotations", () => {
  const result = run('<core><let name="choice" type="number|string" value="hello"/><let name="index" type="integer" value="{{ 3 }}"/><let name="empty" type="null" value="{{ null }}"/><let name="anything" type="any" value="{{ false }}"/><emit value="{{ choice }}"/><emit value="{{ index }}"/></core>');
  assert.deepEqual(result.output, ["hello", 3]);
  assert.throws(
    () => run('<core><let name="index" type="integer" value="{{ 2.5 }}"/></core>'),
    error => error.code === "CORE_TYPE_MISMATCH"
  );
});

test("validates function parameter types", () => {
  const source = '<core><function name="double"><param name="value" type="number"/><return value="{{ value * 2 }}"/></function><call name="double" result="answer"><arg value="{{ 21 }}"/></call><emit value="{{ answer }}"/></core>';
  assert.deepEqual(run(source).output, [42]);
  const invalid = source.replace('value="{{ 21 }}"', 'value="twenty-one"');
  assert.throws(() => run(invalid), error => error.code === "CORE_TYPE_MISMATCH");
});

test("validates declared function return types", () => {
  const valid = '<core><function name="answer" returnType="number"><return value="{{ 42 }}"/></function><call name="answer" result="value"/><emit value="{{ value }}"/></core>';
  assert.deepEqual(run(valid).output, [42]);
  const invalid = '<core><function name="answer" returnType="string"><return value="{{ 42 }}"/></function><call name="answer"/></core>';
  assert.throws(() => run(invalid), error => error.code === "CORE_TYPE_MISMATCH");
});

test("rejects invalid type names in declarations and function signatures", () => {
  assert.throws(() => run('<core><let name="x" type="mystery" value="1"/></core>'), error => error.code === "CORE_INVALID_TYPE");
  assert.throws(() => run('<core><function name="f"><param name="x" type="mystery"/></function></core>'), error => error.code === "CORE_INVALID_TYPE");
  assert.throws(() => run('<core><function name="f" returnType="mystery"/></core>'), error => error.code === "CORE_INVALID_TYPE");
});

test("does not invoke accessors while classifying object values", () => {
  let invoked = false;
  const value = {};
  Object.defineProperty(value, "__coreFunction", { get() { invoked = true; return true; } });
  assert.equal(coreTypeOf(value), "object");
  assert.equal(invoked, false);
});
