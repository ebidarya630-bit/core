import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";

test("creates isolated namespaces and exposes their values through qualified access", () => {
  const source = '<core><let name="outside" value="{{ 7 }}"/><namespace name="math"><let name="answer" value="{{ 40 + 2 }}"/></namespace><emit value="{{ math.answer }}"/></core>';
  const result = run(source);
  assert.deepEqual(result.output, [42]);
  assert.equal(result.variables.math.answer, 42);
  assert.equal(Object.hasOwn(result.variables.math, "outside"), false);
  assert.equal(result.variables.outside, 7);
});

test("calls namespace functions from CORE expressions", () => {
  const source = '<core><namespace name="math"><function name="add" returnType="number"><param name="a" type="number"/><param name="b" type="number"/><return value="{{ a + b }}"/></function></namespace><let name="total" value="{{ math.add(20, 22) }}"/><emit value="{{ total }}"/></core>';
  assert.deepEqual(run(source).output, [42]);
});

test("supports nested namespaces and qualified call tags", () => {
  const source = '<core><namespace name="app"><namespace name="math"><function name="double"><param name="n"/><return value="{{ n * 2 }}"/></function></namespace></namespace><call name="app.math.double" result="answer"><arg value="{{ 21 }}"/></call><emit value="{{ answer }}"/></core>';
  assert.deepEqual(run(source).output, [42]);
});

test("keeps namespace declarations scoped and immutable", () => {
  const result = run('<core><namespace name="tools"><let name="secret" value="hidden"/></namespace></core>');
  assert.equal(Object.hasOwn(result.variables, "secret"), false);
  assert.equal(Object.hasOwn(result.variables.tools, "secret"), true);
  assert.throws(() => run('<core><namespace name="tools"/><namespace name="tools"/></core>'), /Duplicate or empty declaration/);
});

test("rejects unsafe namespace names and invalid qualified call paths", () => {
  assert.throws(() => run('<core><namespace name="constructor"/></core>'), error => error.code === "CORE_INVALID_NAMESPACE");
  assert.throws(() => run('<core><namespace name="safe"><function name="f"/></namespace><call name="safe.constructor"/></core>'), error => error.code === "CORE_INVALID_QUALIFIED_NAME");
});

test("namespace-qualified function names do not collide with global functions", () => {
  const source = '<core><function name="value"><return value="global"/></function><namespace name="box"><function name="value"><return value="local"/></function></namespace><let name="a" value="{{ value() }}"/><let name="b" value="{{ box.value() }}"/><emit value="{{ a }}"/><emit value="{{ b }}"/></core>';
  assert.deepEqual(run(source).output, ["global", "local"]);
});

test("namespace member access does not execute accessor properties", () => {
  let invoked = false;
  const host = {};
  Object.defineProperty(host, "x", { enumerable: true, get() { invoked = true; return 1; } });
  const source = '<core><namespace name="n"><let name="data" value="{{ host }}"/></namespace><emit value="{{ n.data.x }}"/></core>';
  assert.throws(() => run(source, { variables: { host } }), /accessor properties/);
  assert.equal(invoked, false);
});
