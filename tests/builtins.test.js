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

test("provides bounded numeric ranges and advanced array helpers", () => {
  const result = run('<core><emit value="{{ range(1, 6) }}"/><emit value="{{ range(5, 0, -2) }}"/><array name="nested"><item value="{{ 1 }}"/><item value="{{ inner }}"/></array><emit value="{{ arrayChunk(range(1, 6), 2) }}"/><emit value="{{ arrayFlatten(nested, 2) }}"/><emit value="{{ arrayCount(range(1, 6), 3) }}"/></core>', { variables: { inner: [2, [3, 4]] } });
  assert.deepEqual(result.output, [[1, 2, 3, 4, 5], [5, 3, 1], [[1, 2], [3, 4], [5]], [1, 2, 3, 4], 1]);
  assert.throws(() => CORE_BUILTIN_FUNCTIONS.range(0, 1, 0), /step cannot be zero/);
  assert.throws(() => CORE_BUILTIN_FUNCTIONS.range(0, 10001), /10000 items/);
  assert.throws(() => CORE_BUILTIN_FUNCTIONS.arrayChunk([1], 0), /at least 1/);
});

test("provides deterministic UTC date helpers", () => {
  const result = run('<core><emit value="{{ dateIsValid(\'2024-02-29T12:00:00Z\') }}"/><emit value="{{ dateIsValid(\'not-a-date\') }}"/><emit value="{{ dateToISO(\'2024-02-29T12:00:00Z\') }}"/><emit value="{{ dateAdd(\'2024-02-29T12:00:00Z\', 1, \'days\') }}"/><emit value="{{ dateDiff(\'2024-02-28T00:00:00Z\', \'2024-03-01T00:00:00Z\', \'days\') }}"/><emit value="{{ dateParts(\'2024-02-29T12:34:56Z\') }}"/></core>');
  assert.deepEqual(result.output, [
    true, false, "2024-02-29T12:00:00.000Z", "2024-03-01T12:00:00.000Z", 2,
    Object.assign(Object.create(null), { year: 2024, month: 2, day: 29, hour: 12, minute: 34, second: 56, millisecond: 0, weekday: 4 })
  ]);
  assert.throws(() => CORE_BUILTIN_FUNCTIONS.dateAdd("2024-01-01", 1, "weeks"), /unit must be/);
});

test("adds safe object entry, pick and omit helpers", () => {
  const result = run('<core><object name="record"><property name="name" value="Ada"/><property name="age" value="{{ 12 }}"/><property name="active" value="{{ true }}"/></object><emit value="{{ objectEntries(record) }}"/><emit value="{{ objectPick(record, keys) }}"/><emit value="{{ objectOmit(record, keys) }}"/></core>', { variables: { keys: ["name", "age"] } });
  assert.deepEqual(result.output, [
    [["name", "Ada"], ["age", 12], ["active", true]],
    Object.assign(Object.create(null), { name: "Ada", age: 12 }),
    Object.assign(Object.create(null), { active: true })
  ]);
});
