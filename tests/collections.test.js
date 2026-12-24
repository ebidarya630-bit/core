import test from "node:test";
import assert from "node:assert/strict";
import { CORE_STANDARD_LIBRARY as std } from "../src/standard-library.js";
import { run } from "../src/runtime.js";

test("provides deterministic and bounded random helpers", () => {
  assert.equal(std.randomFloat(123), std.randomFloat(123));
  assert.equal(std.randomInt(1, 10, 55), std.randomInt(1, 10, 55));
  assert.equal(std.randomChoice(["a", "b", "c"], 9), std.randomChoice(["a", "b", "c"], 9));
  assert.deepEqual(std.randomSample([1, 2, 3, 4], 2, 17), std.randomSample([1, 2, 3, 4], 2, 17));
  assert.throws(() => std.randomInt(10, 1, 1), /ordered range/);
});

test("provides finite itertools-style products, combinations and permutations", () => {
  assert.deepEqual(std.iterChain([1, 2], [3]), [1, 2, 3]);
  assert.deepEqual(std.iterRepeat("x", 3), ["x", "x", "x"]);
  assert.deepEqual(std.iterCount(2, 3, 4), [2, 5, 8, 11]);
  assert.deepEqual(std.iterProduct([1, 2], ["a", "b"]), [[1, "a"], [1, "b"], [2, "a"], [2, "b"]]);
  assert.deepEqual(std.iterCombinations([1, 2, 3], 2), [[1, 2], [1, 3], [2, 3]]);
  assert.deepEqual(std.iterPermutations([1, 2, 3], 2), [[1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2]]);
  assert.deepEqual(std.iterGroupBy([1, 1, 2, 1]), [
    { value: 1, items: [1, 1] }, { value: 2, items: [2] }, { value: 1, items: [1] }
  ]);
  assert.throws(() => std.iterProduct([1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3]), /output limit/);
});

test("provides counters and immutable deque operations", () => {
  const counts = std.counterCreate(["a", "b", "a", "c", "a", "b"]);
  assert.equal(counts.a, 3);
  assert.deepEqual(std.counterMostCommon(counts, 2), [["a", 3], ["b", 2]]);
  assert.deepEqual(std.dequeAppend([1, 2], 3), [1, 2, 3]);
  assert.deepEqual(std.dequeAppendLeft([1, 2], 0), [0, 1, 2]);
  assert.deepEqual(std.dequePop([1, 2, 3]), { value: 3, rest: [1, 2] });
  assert.deepEqual(std.dequePopLeft([1, 2, 3]), { value: 1, rest: [2, 3] });
  assert.deepEqual(std.dequeRotate([1, 2, 3], 1), [3, 1, 2]);
});

test("provides binary search and min-heap operations", () => {
  assert.equal(std.bisectLeft([1, 2, 2, 4], 2), 1);
  assert.equal(std.bisectRight([1, 2, 2, 4], 2), 3);
  const heap = std.heapify([7, 2, 5, 1]);
  assert.equal(heap[0], 1);
  const pushed = std.heapPush(heap, 0);
  assert.equal(pushed[0], 0);
  assert.deepEqual(std.heapPop(pushed), { value: 0, rest: [1, 2, 5, 7] });
});

test("registers new collection helpers in the CORE runtime", () => {
  const source = `<core>
    <array name="values"><item value="{{ 1 }}"/><item value="{{ 2 }}"/><item value="{{ 3 }}"/></array>
    <emit value="{{ iterCombinations(values, 2) }}"/>
    <emit value="{{ randomInt(1, 1, 9) }}"/>
  </core>`;
  assert.deepEqual(run(source).output, [[[1, 2], [1, 3], [2, 3]], 1]);
});
