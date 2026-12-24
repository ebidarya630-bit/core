import test from "node:test";
import assert from "node:assert/strict";
import { run, CoreRuntime } from "../src/runtime.js";

test("declares mutable and constant variables", () => {
  const result = run('<core><let name="count" value="{{ 2 + 3 }}"/><const name="limit" value="{{ 10 }}"/><set name="count" value="{{ count * 2 }}"/></core>');
  assert.equal(result.variables.count, 10);
  assert.equal(result.variables.limit, 10);
});

test("supports arrays and safe object properties", () => {
  const result = run('<core><array name="scores"><item value="{{ 10 }}"/><item value="{{ 20 }}"/></array><object name="user"><property name="name" value="Ava"/><property name="score" value="{{ 20 }}"/></object></core>');
  assert.deepEqual(result.variables.scores, [10, 20]);
  assert.equal(result.variables.user.name, "Ava");
  assert.equal(result.variables.user.score, 20);
});

test("uses lexical scopes in array loops", () => {
  const result = run('<core><let name="total" value="{{ 0 }}"/><array name="values"><item value="{{ 1 }}"/><item value="{{ 2 }}"/><item value="{{ 3 }}"/></array><for each="value" in="{{ values }}"><set name="total" value="{{ total + value }}"/></for></core>');
  assert.equal(result.variables.total, 6);
  assert.equal(Object.hasOwn(result.variables, "value"), false);
});

test("executes if and else branches", () => {
  const yes = run('<core><let name="answer" value="{{ 0 }}"/><if test="{{ 5 > 3 }}"><then><set name="answer" value="{{ 1 }}"/></then><else><set name="answer" value="{{ 2 }}"/></else></if></core>');
  const no = run('<core><let name="answer" value="{{ 0 }}"/><if test="{{ false }}"><then><set name="answer" value="{{ 1 }}"/></then><else><set name="answer" value="{{ 2 }}"/></else></if></core>');
  assert.equal(yes.variables.answer, 1);
  assert.equal(no.variables.answer, 2);
});

test("supports bounded repeat with a local index", () => {
  const result = run('<core><let name="total" value="{{ 0 }}"/><repeat count="{{ 3 }}"><set name="total" value="{{ total + index + 1 }}"/></repeat></core>');
  assert.equal(result.variables.total, 6);
});

test("defines and calls functions with return values", () => {
  const result = run('<core><function name="add"><param name="a"/><param name="b"/><return value="{{ a + b }}"/></function><call name="add" result="answer"><arg value="{{ 20 }}"/><arg value="{{ 22 }}"/></call></core>');
  assert.equal(result.variables.answer, 42);
});

test("supports host functions and emit output", () => {
  const result = run('<core><let name="answer" value="{{ double(21) }}"/><emit value="{{ answer }}"/></core>', { functions: { double: value => value * 2 } });
  assert.equal(result.variables.answer, 42);
  assert.deepEqual(result.output, [42]);
});

test("rejects constant assignment, bad calls and excessive execution", () => {
  assert.throws(() => run('<core><const name="x" value="1"/><set name="x" value="2"/></core>'), /constant/);
  assert.throws(() => run('<core><function name="f"><param name="x"/></function><call name="f"/></core>'), /expected 1 arguments/);
  assert.throws(() => new CoreRuntime({ maxSteps: 2 }).evaluate('<core><repeat count="{{ 10 }}"/></core>'), /step limit/);
});
