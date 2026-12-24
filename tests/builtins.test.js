import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { CORE_BUILTIN_FUNCTIONS } from "../src/builtins.js";

test("provides safe numeric helpers", () => {
  const result = run('<core><emit value="{{ numAbs(-8) }}"/><emit value="{{ numCeil(2.2) }}"/><emit value="{{ numFloor(2.8) }}"/><emit value="{{ numRound(2.5) }}"/><emit value="{{ numSqrt(81) }}"/><emit value="{{ numPow(2, 5) }}"/><emit value="{{ numMin(8, 3, 5) }}"/><emit value="{{ numMax(8, 3, 5) }}"/><emit value="{{ numClamp(12, 0, 10) }}"/></core>');
  assert.deepEqual(result.output, [8, 3, 2, 3, 9, 32, 3, 8, 10]);
});

test("provides non-mutating array helpers", () => {
  const result = run('<core><array name="items"><item value="a"/><item value="b"/><item value="a"/></array><emit value="{{ arrayLength(items) }}"/><emit value="{{ arrayIncludes(items, \'b\') }}"/><emit value="{{ arrayIndexOf(items, \'b\') }}"/><emit value="{{ arraySlice(items, 1) }}"/><emit value="{{ arrayConcat(items, items) }}"/><emit value="{{ arrayReverse(items) }}"/><emit value="{{ arrayUnique(items) }}"/><emit value="{{ arrayAt(items, -1) }}"/></core>');
  assert.deepEqual(result.output, [3, true, 1, ["b", "a"], ["a", "b", "a", "a", "b", "a"], ["a", "b", "a"], ["a", "b"], "a"]);
  assert.deepEqual(result.variables.items, ["a", "b", "a"]);
});

test("provides type checks and explicit conversions", () => {
  const result = run('<core><emit value="{{ typeOf(null) }}"/><emit value="{{ typeOf(items) }}"/><emit value="{{ isArray(items) }}"/><emit value="{{ isString(\'x\') }}"/><emit value="{{ isNumber(4) }}"/><emit value="{{ isBoolean(false) }}"/><emit value="{{ isNull(null) }}"/><emit value="{{ isObject(user) }}"/><emit value="{{ toNumber(\'12.5\') }}"/><emit value="{{ toInteger(12) }}"/><emit value="{{ toBoolean(\'false\') }}"/></core>', { variables: { items: [1], user: { name: "A" } } });
  assert.deepEqual(result.output, ["null", "array", true, true, true, true, true, true, 12.5, 12, false]);
});

test("provides safe own-property object helpers", () => {
  const result = run('<core><object name="first"><property name="name" value="A"/><property name="score" value="{{ 10 }}"/></object><object name="second"><property name="score" value="{{ 20 }}"/><property name="active" value="{{ true }}"/></object><emit value="{{ objectKeys(first) }}"/><emit value="{{ objectValues(first) }}"/><emit value="{{ objectHas(first, \'name\') }}"/><emit value="{{ objectHas(first, \'missing\') }}"/><emit value="{{ objectSize(first) }}"/><emit value="{{ objectMerge(first, second) }}"/></core>');
  assert.deepEqual(result.output, [["name", "score"], ["A", 10], true, false, 2, Object.assign(Object.create(null), { name: "A", score: 20, active: true })]);
});

test("rejects invalid arguments and accessor-backed values", () => {
  assert.throws(() => CORE_BUILTIN_FUNCTIONS.numSqrt("9"), /finite number/);
  assert.throws(() => CORE_BUILTIN_FUNCTIONS.numClamp(1, 3, 2), /minimum cannot exceed maximum/);
  assert.throws(() => CORE_BUILTIN_FUNCTIONS.toNumber(""), /non-empty numeric string/);
  assert.throws(() => CORE_BUILTIN_FUNCTIONS.toBoolean("yes"), /accepts only/);
  assert.throws(() => CORE_BUILTIN_FUNCTIONS.arrayLength([, 1]), /sparse arrays/);
  let invoked = false;
  const value = {};
  Object.defineProperty(value, "secret", { enumerable: true, get() { invoked = true; return 1; } });
  assert.throws(() => CORE_BUILTIN_FUNCTIONS.objectValues(value), /accessor properties/);
  assert.equal(invoked, false);
});

test("host functions can explicitly override built-ins", () => {
  const result = run('<core><emit value="{{ numAbs(-2) }}"/></core>', { functions: { numAbs: value => value + 100 } });
  assert.deepEqual(result.output, [98]);
});
