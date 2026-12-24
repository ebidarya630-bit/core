import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";

test("supports nested array and object destructuring patterns", () => {
  const result = run(`<core>
    <object name="profile">
      <property name="name" value="Ebi"/>
      <property name="stats"><object><property name="level" value="{{ 12 }}"/><property name="score" value="{{ 900 }}"/></object></property>
    </object>
    <unpack value="{{ profile }}" pattern='{"name":"userName","stats":{"level":"level","score":"score"}}'/>
    <emit value="{{ userName }}"/>
    <emit value="{{ level }}"/>
    <emit value="{{ score }}"/>
  </core>`);
  assert.deepEqual(result.output, ["Ebi", 12, 900]);
});

test("supports nested destructuring patterns in the async runtime", async () => {
  const result = await runAsync(`<core>
    <array name="data"><item value="{{ 5 }}"/><item value="{{ 8 }}"/><item value="{{ 13 }}"/></array>
    <unpack value="{{ data }}" pattern='["first",["second","third"]] '/>
    <emit value="{{ first }}"/>
    <emit value="{{ second }}"/>
    <emit value="{{ third }}"/>
  </core>`);
  assert.deepEqual(result.output, [5, 8, 13]);
});

test("rejects unsafe and mismatched nested patterns", () => {
  assert.throws(() => run(`<core><object name="data"><property name="safe" value="1"/></object><unpack value="{{ data }}" pattern='{"__proto__":"bad"}'/></core>`), error => error.code === "CORE_UNSAFE_PATTERN");
  assert.throws(() => run(`<core><array name="data"><item value="1"/></array><unpack value="{{ data }}" pattern='["a","b"]'/></core>`), error => error.code === "CORE_PATTERN_MISMATCH");
});

test("exposes custom exception type, code, and CORE traceback to catch blocks", () => {
  const result = run(`<core>
    <function name="fail"><throw type="InventoryError" code="APP_STOCK_EMPTY" value="empty"/></function>
    <try><call name="fail"/></try>
    <catch name="problem">
      <emit value="{{ problem.name }}"/>
      <emit value="{{ problem.code }}"/>
      <emit value="{{ problem.message }}"/>
      <emit value="{{ problem.coreTrace }}"/>
    </catch>
  </core>`);
  assert.equal(result.output[0], "InventoryError");
  assert.equal(result.output[1], "APP_STOCK_EMPTY");
  assert.equal(result.output[2], "empty");
  assert.deepEqual(result.output[3], ["fail"]);
});

test("grants file and folder operations only through explicit capabilities", () => {
  const calls = [];
  const result = run(`<core>
    <io capability="filesystem" action="mkdir" key="reports" result="created"/>
    <io capability="filesystem" action="write" key="reports/today.txt" value="hello"/>
    <io capability="filesystem" action="read" key="reports/today.txt" result="contents"/>
    <io capability="filesystem" action="list" key="reports" result="entries"/>
    <io capability="filesystem" action="stat" key="reports/today.txt" result="metadata"/>
    <emit value="{{ contents }}"/>
    <emit value="{{ entries }}"/>
    <emit value="{{ metadata.size }}"/>
  </core>`, {
    capabilities: { filesystem: {
      mkdir(path) { calls.push(["mkdir", path]); return true; },
      write(path, value) { calls.push(["write", path, value]); return true; },
      read(path) { calls.push(["read", path]); return "hello"; },
      list(path) { calls.push(["list", path]); return ["today.txt"]; },
      stat(path) { calls.push(["stat", path]); return { size: 5, type: "file" }; }
    } }
  });
  assert.deepEqual(result.output, ["hello", ["today.txt"], 5]);
  assert.equal(calls.length, 5);
  assert.throws(() => run('<core><io capability="filesystem" action="list" key="." /></core>'), error => error.code === "CORE_CAPABILITY_DENIED");
});

test("async filesystem capability handlers may be awaited", async () => {
  const result = await runAsync('<core><io capability="filesystem" action="list" key="docs" result="items"/><emit value="{{ items }}"/></core>', {
    capabilities: { filesystem: { async list(path) { return [path + "/readme.md"]; } } }
  });
  assert.deepEqual(result.output, [["docs/readme.md"]]);
});
