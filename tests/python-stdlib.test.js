import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";
import { CORE_PYTHON_INSPIRED_FUNCTIONS as py } from "../src/python-stdlib.js";

test("adds Python-inspired math helpers as native CORE functions", () => {
  const result = run('<core><emit value="{{ mathFactorial(5) }}"/><emit value="{{ mathGcd(18, 24, 30) }}"/><emit value="{{ mathLcm(4, 6, 8) }}"/><emit value="{{ mathHypot(3, 4) }}"/><emit value="{{ mathLog(100, 10) }}"/><emit value="{{ mathDegrees(3.141592653589793) }}"/><emit value="{{ mathIsEven(42) }}"/></core>');
  assert.deepEqual(result.output, [120, 6, 24, 5, 2, 180, true]);
});

test("adds Python-inspired string helpers", () => {
  const result = run('<core><emit value="{{ strCapitalize(\'hELLO WORLD\') }}"/><emit value="{{ strTitle(\'hello core world\') }}"/><emit value="{{ strCount(\'banana\', \'an\') }}"/><emit value="{{ strFind(\'hello\', \'ll\') }}"/><emit value="{{ strRFind(\'level\', \'e\') }}"/><emit value="{{ strReverse(\'CORE\') }}"/><emit value="{{ strRepeat(\'x\', 3) }}"/><emit value="{{ strPadStart(\'7\', 3, \'0\') }}"/><emit value="{{ strIsAlpha(\'سلام\') }}"/><emit value="{{ strIsDigit(\'۱۲۳\') }}"/></core>');
  assert.deepEqual(result.output, ["Hello world", "Hello Core World", 2, 2, 3, "EROC", "xxx", "007", true, true]);
});

test("adds Python-inspired sequence helpers without mutating input", () => {
  const result = run('<core><array name="values"><item value="{{ 4 }}"/><item value="{{ 2 }}"/><item value="{{ 8 }}"/></array><emit value="{{ arraySum(values) }}"/><emit value="{{ arrayProduct(values) }}"/><emit value="{{ arrayAverage(values) }}"/><emit value="{{ arrayFirst(values) }}"/><emit value="{{ arrayLast(values) }}"/><emit value="{{ arrayEnumerate(values, 1) }}"/><emit value="{{ arrayZip(values, values) }}"/><emit value="{{ arraySorted(values) }}"/></core>');
  assert.deepEqual(result.output, [14, 64, 14 / 3, 4, 8, [[1, 4], [2, 2], [3, 8]], [[4, 4], [2, 2], [8, 8]], [2, 4, 8]]);
  assert.deepEqual(result.variables.values, [4, 2, 8]);
});

test("adds safe dictionary helpers", () => {
  const result = run('<core><object name="user"><property name="name" value="Ada"/><property name="age" value="{{ 12 }}"/></object><emit value="{{ dictGet(user, \'name\') }}"/><emit value="{{ dictGetDefault(user, \'missing\', \'guest\') }}"/><emit value="{{ dictUpdate(user, patch) }}"/><emit value="{{ dictFromEntries(entries) }}"/></core>', { variables: { patch: { active: true }, entries: [["x", 1], ["y", 2]] } });
  assert.equal(result.output[0], "Ada");
  assert.equal(result.output[1], "guest");
  assert.equal(result.output[2].active, true);
  assert.deepEqual(Object.keys(result.output[3]), ["x", "y"]);
});

test("rejects unsafe inputs and bounded-operation violations", () => {
  assert.throws(() => py.mathFactorial(171), /0 to 170/);
  assert.throws(() => py.mathGcd(2.5, 5), /safe integers/);
  assert.throws(() => py.strCount("abc", ""), /cannot be empty/);
  assert.throws(() => py.strRepeat("x", 10001), /between 0 and 10000/);
  assert.throws(() => py.arrayAverage([]), /at least one/);
  assert.throws(() => py.arraySorted([1, "2"]), /only finite numbers or only strings/);
  assert.throws(() => py.dictFromEntries([["__proto__", 1]]), /unique safe/);
});

test("Python-inspired standard library is also available in async runtime", async () => {
  const result = await runAsync('<core><emit value="{{ mathFactorial(6) }}"/><emit value="{{ strReverse(\'XTCR\') }}"/></core>');
  assert.deepEqual(result.output, [720, "RCT X".replace(" ", "")]);
});
