import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";
import { CORE_STANDARD_LIBRARY as std } from "../src/standard-library.js";

test("provides mathematical combinatorics and numerical statistics", () => {
  assert.equal(std.mathComb(10, 3), 120);
  assert.equal(std.mathPerm(5, 2), 20);
  assert.equal(std.mathIsClose(0.1 + 0.2, 0.3), true);
  assert.equal(std.statsMean([2, 4, 6]), 4);
  assert.equal(std.statsMedian([9, 1, 5, 3]), 4);
  assert.deepEqual(std.statsMode([1, 2, 2, 3, 3]), [2, 3]);
  assert.equal(std.statsVariance([2, 4, 6]), 8 / 3);
  assert.equal(std.statsStdDev([2, 4, 6]), Math.sqrt(8 / 3));
  assert.equal(std.statsPercentile([0, 10, 20], 25), 5);
});

test("provides Python-inspired text transformations and encodings", () => {
  assert.equal(std.strSwapCase("Core Lang"), "cORE lANG");
  assert.equal(std.strCenter("CORE", 8, "-"), "--CORE--");
  assert.deepEqual(std.strPartition("a=b=c", "="), ["a", "=", "b=c"]);
  assert.deepEqual(std.strRPartition("a=b=c", "="), ["a=b", "=", "c"]);
  assert.equal(std.strRemovePrefix("XTCORE", "XT"), "CORE");
  assert.equal(std.strRemoveSuffix("file.xtcr", ".xtcr"), "file");
  assert.equal(std.strDecodeUri(std.strEncodeUri("hello world")), "hello world");
  assert.equal(std.strDecodeBase64(std.strEncodeBase64("CORE سلام")), "CORE سلام");
});

test("provides set and sequence operations without mutating input", () => {
  const values = [1, 2, 3, 4, 5];
  assert.deepEqual(std.setUnion([1, 2], [2, 3]), [1, 2, 3]);
  assert.deepEqual(std.setIntersection([1, 2, 3], [2, 3, 4]), [2, 3]);
  assert.deepEqual(std.setDifference([1, 2, 3], [2]), [1, 3]);
  assert.deepEqual(std.setSymmetricDifference([1, 2], [2, 3]), [1, 3]);
  assert.deepEqual(std.arrayTake(values, 2), [1, 2]);
  assert.deepEqual(std.arrayDrop(values, 3), [4, 5]);
  assert.deepEqual(std.arrayWindow(values, 3, 2), [[1, 2, 3], [3, 4, 5]]);
  assert.deepEqual(std.arrayPartition(values, 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(values, [1, 2, 3, 4, 5]);
});

test("provides safe dictionary operations", () => {
  const source = { name: "Ada", age: 12 };
  assert.equal(std.dictHas(source, "name"), true);
  assert.deepEqual(std.dictKeys(source), ["name", "age"]);
  assert.deepEqual(std.dictValues(source), ["Ada", 12]);
  assert.deepEqual(std.dictEntries(source), [["name", "Ada"], ["age", 12]]);
  const popped = std.dictPop(source, "age");
  assert.equal(popped.value, 12);
  assert.equal(popped.rest.name, "Ada");
  assert.deepEqual(source, { name: "Ada", age: 12 });
});

test("supports JSON parsing and serialization with safe object copying", () => {
  const parsed = std.jsonParse('{"name":"CORE","items":[1,2]}');
  assert.equal(parsed.name, "CORE");
  assert.equal(std.jsonStringify(parsed), '{"name":"CORE","items":[1,2]}');
  assert.throws(() => std.jsonParse('{"__proto__":{"polluted":true}}'), /unsafe keys/);
  assert.throws(() => std.jsonStringify({ value: Infinity }), /non-finite/);
});

test("supports RFC-style CSV quoting and object conversion", () => {
  const rows = [["name", "note"], ["Ada", 'said "hello", CORE'], ["Lin", "line\nbreak"]];
  const encoded = std.csvStringify(rows);
  assert.deepEqual(std.csvParse(encoded), rows);
  const records = std.csvToObjects('name,age\nAda,12\nLin,13');
  assert.deepEqual(records.map(row => [row.name, row.age]), [["Ada", "12"], ["Lin", "13"]]);
  assert.throws(() => std.csvParse('"unclosed'), /Unclosed/);
});

test("supports bounded regular expression helpers", () => {
  assert.equal(std.regexTest("^core$", "core", "i"), true);
  assert.deepEqual(std.regexMatch("(co)(re)", "a core!"), { match: "core", groups: ["co", "re"], index: 2 });
  assert.deepEqual(std.regexFindAll("[0-9]+", "a12b3"), [
    { match: "12", groups: [], index: 1 }, { match: "3", groups: [], index: 4 }
  ]);
  assert.equal(std.regexReplace("[0-9]+", "a12b3", "#", "g"), "a#b#");
  assert.throws(() => std.regexTest("(a+)+$", "aaaa"), /catastrophic/);
  assert.throws(() => std.regexTest("(a)\\1", "aa"), /backreferences/);
});

test("supports UTC date and timestamp helpers", () => {
  assert.equal(std.dateParse("2026-01-02T03:04:05.000Z"), "2026-01-02T03:04:05.000Z");
  assert.equal(std.dateTimestamp("1970-01-01T00:00:01.000Z"), 1000);
  assert.equal(std.dateFromTimestamp(1000), "1970-01-01T00:00:01.000Z");
  assert.deepEqual(std.dateFormatParts("2026-01-02T03:04:05.006Z"), {
    year: 2026, month: 1, day: 2, weekday: 5, hour: 3, minute: 4, second: 5, millisecond: 6
  });
});

test("provides explicit finite iterators", () => {
  const iterator = std.iterCreate(["a", "b"]);
  assert.deepEqual(std.iterNext(iterator), { done: false, value: "a" });
  assert.deepEqual(std.iterNext(iterator), { done: false, value: "b" });
  assert.deepEqual(std.iterNext(iterator), { done: true, value: null });
});

test("registers standard library functions in sync and async CORE runtimes", async () => {
  const source = '<core><emit value="{{ statsMean(values) }}"/><emit value="{{ jsonParse(json).name }}"/><emit value="{{ csvParse(csv) }}"/><emit value="{{ mathComb(5, 2) }}"/></core>';
  const options = { variables: { values: [2, 4, 6], json: '{"name":"CORE"}', csv: 'a,b\n1,2' } };
  const sync = run(source, options);
  assert.deepEqual(sync.output, [4, "CORE", [["a", "b"], ["1", "2"]], 10]);
  const async = await runAsync(source, options);
  assert.deepEqual(async.output, sync.output);
});

test("rejects unsafe and out-of-range standard library input", () => {
  assert.throws(() => std.mathComb(3, 4), /0 <= r <= n/);
  assert.throws(() => std.arrayPartition([1], 0), /positive/);
  assert.throws(() => std.jsonParse('{"constructor":1}'), /unsafe keys/);
  assert.throws(() => std.csvToObjects('name,name\nAda,12'), /unique and safe/);
  assert.throws(() => std.iterCollect(std.iterCreate([1, 2]), 1), /limit exceeded/);
});


test("provides expanded native types, arrays, dictionaries, and byte codecs", () => {
  assert.equal(std.typeName(4), "integer");
  assert.equal(std.typeName([1]), "array");
  assert.equal(std.typeIs(4, "number"), true);
  assert.deepEqual(std.arrayInsert([1, 3], 1, 2), [1, 2, 3]);
  assert.deepEqual(std.arrayRemoveAt([1, 2, 3], -1), {value:3,rest:[1,2]});
  assert.deepEqual(std.arrayReplace([1, 2], 0, 9), [9, 2]);
  assert.equal(std.arrayCount([1, 2, 1], 1), 2);
  const merged = std.dictMerge({a:1},{b:2});
  assert.equal(Object.getPrototypeOf(merged), null);
  assert.deepEqual({...merged}, {a:1,b:2});
  assert.equal(std.dictGet({a:1}, "missing", 7), 7);
  assert.equal(std.dictSet({a:1}, "b", 2).b, 2);
  assert.deepEqual(std.bytesFromHex(std.bytesToHex([0, 15, 255])), [0, 15, 255]);
  assert.deepEqual(std.bytesFromBase64(std.bytesToBase64([0, 128, 255])), [0, 128, 255]);
  assert.equal(std.textDecodeUtf8(std.textEncodeUtf8("CORE سلام")), "CORE سلام");
});

test("supports lazy range, take, enumerate, and zip iterators", () => {
  const range = std.iterRange(2, 10, 2);
  assert.deepEqual(std.iterNext(range), {done:false,value:2});
  assert.deepEqual(std.iterCollect(std.iterTake(std.iterRange(0, 1000000), 4)), [0,1,2,3]);
  assert.deepEqual(std.iterCollect(std.iterEnumerate(std.iterCreate(["a","b"]), 5)), [[5,"a"],[6,"b"]]);
  assert.deepEqual(std.iterCollect(std.iterZip(std.iterCreate([1,2]),std.iterCreate(["a","b","c"]))), [[1,"a"],[2,"b"]]);
  assert.throws(() => std.iterRange(0, 10, 0), /cannot be zero/);
});


test("provides safe, normalized POSIX path utilities", () => {
  assert.equal(std.pathNormalize("/a//b/../c/./"), "/a/c");
  assert.equal(std.pathNormalize("../../a/../b"), "../../b");
  assert.equal(std.pathJoin("src", "core", "../index.xtcr"), "src/index.xtcr");
  assert.equal(std.pathJoin("/root", "/etc", "config"), "/etc/config");
  assert.equal(std.pathBasename("/src/main.xtcr"), "main.xtcr");
  assert.equal(std.pathDirname("/src/main.xtcr"), "/src");
  assert.equal(std.pathExtname(".env"), "");
  assert.equal(std.pathExtname("archive.tar.gz"), ".gz");
  assert.equal(std.pathStem("archive.tar.gz"), "archive.tar");
  assert.deepEqual(std.pathSplit("src/main.xtcr"), ["src", "main.xtcr"]);
  assert.equal(std.pathIsAbsolute("/tmp/file"), true);
  assert.equal(std.pathIsAbsolute("tmp/file"), false);
  assert.equal(std.pathRelative("/a/b", "/a/c/d"), "../c/d");
  assert.equal(std.pathRelative("a/b", "a/b"), ".");
  assert.equal(std.pathIsWithin("/safe", "/safe/file.txt"), true);
  assert.equal(std.pathIsWithin("/safe", "/safeevil/file.txt"), false);
  assert.equal(std.pathIsWithin("/safe", "/safe/../secret"), false);
  assert.throws(() => std.pathNormalize("bad\0path"), /null bytes/);
  assert.throws(() => std.pathRelative("/a", "a/b"), /same absolute/);
});


test("provides common Python-style string and sequence helpers", () => {
  assert.equal(std.strLower("CORE"), "core");
  assert.equal(std.strUpper("core"), "CORE");
  assert.equal(std.strStartsWith("calculator.xtcr", "calc"), true);
  assert.equal(std.strEndsWith("calculator.xtcr", ".xtcr"), true);
  assert.equal(std.strContains("AXT CORE", "CORE"), true);
  assert.deepEqual(std.strSplit("one two\\nthree"), ["one", "two", "three"]);
  assert.deepEqual(std.strSplit("a,b,c", ","), ["a", "b", "c"]);
  assert.equal(std.strJoin("-", ["a", "b", "c"]), "a-b-c");
  assert.equal(std.strReplace("one fish, two fish", "fish", "bird"), "one bird, two bird");
  assert.deepEqual(std.arrayReversed([1, 2, 3]), [3, 2, 1]);
  assert.deepEqual(std.arrayUnique([1, 2, 1, 3, 2]), [1, 2, 3]);
  assert.deepEqual(std.arrayFlatten([1, [2, [3]]], 2), [1, 2, 3]);
  assert.throws(() => std.strSplit("abc", ""), /cannot be empty/);
  assert.throws(() => std.strJoin("-", ["a", 2]), /all be strings/);
  assert.throws(() => std.arrayFlatten([1], 33), /between 0 and 32/);
});
