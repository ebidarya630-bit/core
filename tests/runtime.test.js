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

test("supports while loops and stops when the condition becomes false", () => {
  const result = run('<core><let name="count" value="{{ 0 }}"/><while test="{{ count < 4 }}"><set name="count" value="{{ count + 1 }}"/></while></core>');
  assert.equal(result.variables.count, 4);
});

test("bounds recursive function calls before the host stack overflows", () => {
  const source = '<core><function name="again"><call name="again"/></function><call name="again"/></core>';
  assert.throws(() => run(source, { maxCallDepth: 8 }), error => {
    assert.equal(error.code, "CORE_CALL_DEPTH_LIMIT");
    return true;
  });
});

test("rejects accessor-backed host functions and initial variables without invoking getters", () => {
  let invoked = false;
  const functions = {};
  Object.defineProperty(functions, "danger", { enumerable: true, get() { invoked = true; return () => 1; } });
  assert.throws(() => run("<core/>", { functions }), /accessor properties/);
  const variables = {};
  Object.defineProperty(variables, "danger", { enumerable: true, get() { invoked = true; return 1; } });
  assert.throws(() => run("<core/>", { variables }), /accessor properties/);
  assert.equal(invoked, false);
});

test("validates runtime resource limits", () => {
  assert.throws(() => new CoreRuntime({ maxSteps: 0 }), /maxSteps/);
  assert.throws(() => new CoreRuntime({ maxCallDepth: -1 }), /maxCallDepth/);
});


test("break exits the nearest loop", () => {
  const result = run('<core><let name="count" value="{{ 0 }}"/><while test="{{ count < 10 }}"><set name="count" value="{{ count + 1 }}"/><if test="{{ count == 3 }}"><then><break/></then></if></while><let name="afterLoop" value="{{ true }}"/></core>');
  assert.equal(result.variables.count, 3);
  assert.equal(result.variables.afterLoop, true);
});

test("continue skips the rest of the current iteration", () => {
  const result = run('<core><let name="total" value="{{ 0 }}"/><array name="values"><item value="{{ 1 }}"/><item value="{{ 2 }}"/><item value="{{ 3 }}"/><item value="{{ 4 }}"/></array><for each="value" in="{{ values }}"><if test="{{ value == 2 }}"><then><continue/></then></if><set name="total" value="{{ total + value }}"/></for></core>');
  assert.equal(result.variables.total, 8);
});

test("break affects only the innermost repeat loop", () => {
  const result = run('<core><let name="total" value="{{ 0 }}"/><repeat count="{{ 3 }}"><repeat count="{{ 5 }}"><set name="total" value="{{ total + 1 }}"/><break/></repeat></repeat></core>');
  assert.equal(result.variables.total, 3);
});

test("rejects loop control outside loops and inside called functions", () => {
  assert.throws(() => run("<core><break/></core>"), error => error.code === "CORE_LOOP_CONTROL_OUTSIDE_LOOP");
  const source = '<core><function name="stop"><break/></function><repeat count="{{ 1 }}"><call name="stop"/></repeat></core>';
  assert.throws(() => run(source), error => error.code === "CORE_LOOP_CONTROL_OUTSIDE_LOOP");
});


test("switch selects the first strictly matching case", () => {
  const result = run('<core><let name="grade" value="A"/><switch value="{{ grade }}"><case value="B"><emit value="Good"/></case><case value="A"><emit value="Excellent"/></case><default><emit value="Unknown"/></default></switch></core>');
  assert.deepEqual(result.output, ["Excellent"]);
});

test("switch uses default when no case matches and does nothing without a default", () => {
  const withDefault = run('<core><switch value="{{ 9 }}"><case value="{{ 8 }}"><emit value="Eight"/></case><default><emit value="Other"/></default></switch></core>');
  const withoutDefault = run('<core><switch value="{{ 9 }}"><case value="{{ 8 }}"><emit value="Eight"/></case></switch></core>');
  assert.deepEqual(withDefault.output, ["Other"]);
  assert.deepEqual(withoutDefault.output, []);
});

test("switch compares values strictly and propagates loop control to its enclosing loop", () => {
  const strict = run('<core><switch value="{{ 1 }}"><case value="{{ true }}"><emit value="Wrong"/></case><default><emit value="Strict"/></default></switch></core>');
  const loop = run('<core><let name="count" value="{{ 0 }}"/><while test="{{ count < 10 }}"><set name="count" value="{{ count + 1 }}"/><switch value="{{ count }}"><case value="{{ 3 }}"><break/></case></switch></while></core>');
  assert.deepEqual(strict.output, ["Strict"]);
  assert.equal(loop.variables.count, 3);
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


test("catches explicitly thrown values and exposes safe error details", () => {
  const result = run('<core><try><throw value="boom"/></try><catch name="problem"><emit value="{{ problem.message }}"/><emit value="{{ problem.code }}"/><emit value="{{ problem.value }}"/></catch></core>');
  assert.deepEqual(result.output, ["boom", "CORE_USER_THROW", "boom"]);
});

test("catches runtime errors and continues after the catch branch", () => {
  const result = run('<core><try><set name="missing" value="{{ 10 }}"/></try><catch name="problem"><emit value="{{ problem.code }}"/></catch><emit value="continued"/></core>');
  assert.deepEqual(result.output, ["CORE_RUNTIME_ERROR", "continued"]);
});

test("uncaught throws propagate as CORE runtime errors", () => {
  assert.throws(() => run('<core><throw value="{{ 42 }}"/></core>'), error => {
    assert.equal(error.code, "CORE_USER_THROW");
    assert.equal(error.value, 42);
    return true;
  });
});

test("catch bindings are scoped and catch name validation is enforced", () => {
  const result = run('<core><try><throw value="x"/></try><catch name="problem"><let name="inside" value="{{ true }}"/></catch></core>');
  assert.equal(Object.hasOwn(result.variables, "problem"), false);
  assert.equal(Object.hasOwn(result.variables, "inside"), false);
  assert.throws(() => run('<core><try><throw value="x"/></try><catch name="constructor"/></core>'), error => error.code === "CORE_INVALID_CATCH");
});

test("nested try blocks handle errors at the nearest catch", () => {
  const result = run('<core><try><try><throw value="inner"/></try><catch name="innerError"><emit value="inner caught"/></catch><throw value="outer"/></try><catch name="outerError"><emit value="outer caught"/></catch></core>');
  assert.deepEqual(result.output, ["inner caught", "outer caught"]);
});


test("exposes the standard string library inside CORE expressions", () => {
  const result = run('<core><let name="message" value="{{ strUpper(strTrim(\'  hello core  \')) }}"/><emit value="{{ strLength(message) }}"/><emit value="{{ strReplace(message, \'CORE\', \'WORLD\') }}"/></core>');
  assert.deepEqual(result.output, [10, "HELLO WORLD"]);
});

test("string functions are available inside imported modules too", async () => {
  const { runModules } = await import("../src/runtime.js");
  const result = await runModules('<core><import src="text" as="text"/><emit value="{{ text.result }}"/></core>', {
    resolveModule: async () => '<core><let name="result" value="{{ strUpper(\'core\') }}"/><export name="result"/></core>'
  });
  assert.deepEqual(result.output, ["CORE"]);
});


test("supports native print and println tags in the runtime output buffer", () => {
  const result = run('<core><let name="answer" value="{{ 6 * 7 }}"/><print value="Hello, CORE!"/><println value="{{ answer }}"/></core>');
  assert.deepEqual(result.output, ["Hello, CORE!", 42]);
});

test("supports print() as a CORE expression built-in", () => {
  const result = run('<core><let name="answer" value="{{ print(40 + 2) }}"/><emit value="{{ answer }}"/></core>');
  assert.equal(result.variables.answer, 42);
  assert.deepEqual(result.output, [42, 42]);
});

test("print() accepts multiple values as one output record", () => {
  const result = run('<core><let name="printed" value="{{ print(1, \'two\', true) }}"/></core>');
  assert.deepEqual(result.output, [[1, "two", true]]);
  assert.deepEqual(result.variables.printed, [1, "two", true]);
});
