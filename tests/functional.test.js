import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";

test("supports CORE functions as values for map, filter, reduce and predicates", () => {
  const source = `<core>
    <array name="numbers"><item value="{{ 1 }}"/><item value="{{ 2 }}"/><item value="{{ 3 }}"/><item value="{{ 4 }}"/></array>
    <function name="double"><param name="value"/><return value="{{ value * 2 }}"/></function>
    <function name="isEven"><param name="value"/><return value="{{ value % 2 == 0 }}"/></function>
    <function name="add"><param name="total"/><param name="value"/><return value="{{ total + value }}"/></function>
    <emit value="{{ functionalMap(numbers, double) }}"/>
    <emit value="{{ functionalFilter(numbers, isEven) }}"/>
    <emit value="{{ functionalReduce(numbers, add, 10) }}"/>
    <emit value="{{ functionalFind(numbers, isEven) }}"/>
    <emit value="{{ functionalEvery(numbers, isEven) }}"/>
    <emit value="{{ functionalSome(numbers, isEven) }}"/>
    <emit value="{{ functionalFlatMap(numbers, double) }}"/>
  </core>`;
  const result = run(source);
  assert.deepEqual(result.output, [[2, 4, 6, 8], [2, 4], 20, 2, false, true, [2, 4, 6, 8]]);
});

test("supports callback index and original-array parameters", () => {
  const source = `<core>
    <array name="items"><item value="a"/><item value="b"/></array>
    <function name="describe"><param name="value"/><param name="index"/><param name="all"/><return value="{{ value + index + arrayLength(all) }}"/></function>
    <emit value="{{ functionalMap(items, describe) }}"/>
  </core>`;
  assert.deepEqual(run(source).output, [["a02", "b12"]]);
});

test("rejects non-CORE callbacks and empty reductions without an initial value", () => {
  assert.throws(() => run('<core><array name="numbers"><item value="{{ 1 }}"/></array><emit value="{{ functionalMap(numbers, 3) }}"/></core>'), error => error.code === "CORE_INVALID_CALLBACK");
  assert.throws(() => run('<core><array name="empty"/><function name="add"><param name="a"/><param name="b"/><return value="{{ a + b }}"/></function><emit value="{{ functionalReduce(empty, add) }}"/></core>'), error => error.code === "CORE_REDUCE_EMPTY");
});

test("awaits asynchronous CORE callbacks in async collection operations", async () => {
  const source = `<core>
    <array name="numbers"><item value="{{ 2 }}"/><item value="{{ 3 }}"/></array>
    <function name="loadDouble"><param name="value"/><return value="{{ fetchValue(value) }}"/></function>
    <let name="mapped" value="{{ functionalMap(numbers, loadDouble) }}"/>
    <emit value="{{ mapped }}"/>
    <function name="sum"><param name="a"/><param name="b"/><return value="{{ a + b }}"/></function>
    <emit value="{{ functionalReduce(mapped, sum, 0) }}"/>
  </core>`;
  const result = await runAsync(source, { functions: { async fetchValue(value) { return value * 2; } } });
  assert.deepEqual(result.output, [[4, 6], 10]);
});
