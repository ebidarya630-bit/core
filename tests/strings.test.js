import test from "node:test";
import assert from "node:assert/strict";
import { CORE_STRING_FUNCTIONS as strings } from "../src/strings.js";

test("counts Unicode code points instead of UTF-16 code units", () => {
  assert.equal(strings.strLength("A😀é"), 3);
});

test("supports case conversion and whitespace trimming", () => {
  assert.equal(strings.strUpper("Core"), "CORE");
  assert.equal(strings.strLower("CORE"), "core");
  assert.equal(strings.strTrim("  CORE  "), "CORE");
});

test("supports literal search and replacement", () => {
  assert.equal(strings.strIncludes("hello core", "core"), true);
  assert.equal(strings.strStartsWith("hello", "he"), true);
  assert.equal(strings.strEndsWith("hello", "lo"), true);
  assert.equal(strings.strReplace("one one", "one", "two"), "two one");
  assert.equal(strings.strReplaceAll("one one", "one", "two"), "two two");
});

test("slices and splits strings by Unicode code points", () => {
  assert.equal(strings.strSlice("A😀BC", 1, 3), "😀B");
  assert.deepEqual(strings.strSplit("A😀B", ""), ["A", "😀", "B"]);
  assert.deepEqual(strings.strSplit("a,b,c", ",", 2), ["a", "b"]);
});

test("joins arrays and converts scalar values explicitly", () => {
  assert.equal(strings.strJoin(["CORE", 2, true, null], " | "), "CORE | 2 | true | null");
  assert.equal(strings.str(undefined), "undefined");
});

test("rejects unsafe or ambiguous string arguments", () => {
  assert.throws(() => strings.strLength(42), /expects a string/);
  assert.throws(() => strings.strReplaceAll("abc", "", "x"), /cannot be empty/);
  assert.throws(() => strings.strSlice("abc", 1.5), /safe integer/);
  assert.throws(() => strings.strJoin("not an array", ","), /expects an array/);
});
