import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";

test("supports lazy synchronous generators and resumable yield", () => {
  const source = `<core>
    <array name="source"><item value="{{ 2 }}"/><item value="{{ 4 }}"/><item value="{{ 6 }}"/></array>
    <generator name="values">
      <for each="item" in="{{ source }}"><yield value="{{ item * 3 }}"/></for>
      <return value="finished"/>
    </generator>
    <let name="stream" value="{{ values() }}"/>
    <emit value="{{ iterNext(stream) }}"/>
    <emit value="{{ iterNext(stream) }}"/>
    <emit value="{{ iterNext(stream) }}"/>
    <emit value="{{ iterNext(stream) }}"/>
  </core>`;
  const result = run(source);
  assert.deepEqual(result.output, [
    { done: false, value: 6 },
    { done: false, value: 12 },
    { done: false, value: 18 },
    { done: true, value: "finished" }
  ]);
});

test("supports lazy asynchronous generators with awaited work", async () => {
  const source = `<core>
    <array name="source"><item value="{{ 1 }}"/><item value="{{ 2 }}"/><item value="{{ 3 }}"/></array>
    <generator name="values">
      <for each="item" in="{{ source }}">
        <await value="{{ pause(item) }}" result="ready"/>
        <yield value="{{ ready * 10 }}"/>
      </for>
      <return value="complete"/>
    </generator>
    <let name="stream" value="{{ values() }}"/>
    <await value="{{ asyncIterCollect(asyncIterTake(stream, 3)) }}" result="collected"/>
    <emit value="{{ collected }}"/>
    <await value="{{ asyncIterNext(stream) }}" result="finished"/>
    <emit value="{{ finished }}"/>
  </core>`;
  const result = await runAsync(source, {
    functions: { async pause(value) { await Promise.resolve(); return value; } }
  });
  assert.deepEqual(result.output, [[10, 20, 30], { done: true, value: "complete" }]);
});
