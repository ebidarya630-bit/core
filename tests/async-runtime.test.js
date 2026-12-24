import test from "node:test";
import assert from "node:assert/strict";
import { run, CoreRuntimeError } from "../src/runtime.js";
import { runAsync, AsyncCoreRuntime } from "../src/async-runtime.js";
import { evaluateExpressionAsync, parseExpression } from "../src/expression.js";

test("awaits asynchronous host functions in CORE expressions", async () => {
  const result = await runAsync('<core><let name="profile" value="{{ fetchProfile(7) }}"/><emit value="{{ profile.name }}"/></core>', {
    functions: { async fetchProfile(id) { await Promise.resolve(); return { id, name: "Ada" }; } }
  });
  assert.deepEqual(result.output, ["Ada"]);
  assert.equal(result.variables.profile.id, 7);
});

test("supports explicit await tag and async CORE function calls", async () => {
  const result = await runAsync('<core><function name="load"><param name="id"/><return value="{{ getValue(id) }}"/></function><await value="{{ load(4) }}" result="answer"/><emit value="{{ answer }}"/></core>', {
    functions: { async getValue(id) { return id * 10; } }
  });
  assert.deepEqual(result.output, [40]);
  assert.equal(result.variables.answer, 40);
});

test("supports asynchronous read, write, and delete capabilities", async () => {
  const store = new Map([["item", "old"]]);
  const result = await runAsync('<core><io capability="store" action="read" key="item" result="before"/><io capability="store" action="write" key="item" value="new" result="saved"/><io capability="store" action="read" key="item" result="after"/><io capability="store" action="delete" key="item" result="deleted"/><emit value="{{ before }}"/><emit value="{{ after }}"/><emit value="{{ deleted }}"/></core>', {
    capabilities: {
      store: {
        async read(key) { await Promise.resolve(); return store.get(key) ?? null; },
        async write(key, value) { await Promise.resolve(); store.set(key, value); return true; },
        async delete(key) { await Promise.resolve(); return store.delete(key); }
      }
    }
  });
  assert.deepEqual(result.output, ["old", "new", true]);
  assert.equal(result.variables.saved, true);
  assert.equal(store.has("item"), false);
});

test("catches rejected async host operations with CORE try/catch", async () => {
  const result = await runAsync('<core><try><await value="{{ fail() }}" result="value"/></try><catch name="problem"><emit value="{{ problem.code }}"/></catch><emit value="continued"/></core>', {
    functions: { async fail() { throw new Error("offline"); } }
  });
  assert.deepEqual(result.output, ["CORE_ASYNC_EVALUATION_ERROR", "continued"]);
});

test("awaits async calls in expression arguments and preserves short circuiting", async () => {
  let calls = 0;
  const value = await evaluateExpressionAsync(parseExpression("false && dangerous()"), {
    functions: { async dangerous() { calls++; return true; } }
  });
  assert.equal(value, false);
  assert.equal(calls, 0);
  const result = await runAsync('<core><emit value="{{ addAsync(2, 3) }}"/></core>', {
    functions: { async addAsync(a, b) { return a + b; } }
  });
  assert.deepEqual(result.output, [5]);
});

test("preserves synchronous runtime rejection of asynchronous I/O", () => {
  assert.throws(() => run('<core><io capability="remote" action="read" key="x"/></core>', {
    capabilities: { remote: { async read() { return "value"; } } }
  }), error => error.code === "CORE_ASYNC_CAPABILITY");
});

test("validates async runtime limits and capability grants", async () => {
  assert.throws(() => new AsyncCoreRuntime({ maxSteps: 0 }), /maxSteps/);
  await assert.rejects(
    runAsync('<core><io capability="remote" action="read" key="x"/></core>'),
    error => error.code === "CORE_CAPABILITY_DENIED"
  );
});

test("enforces execution step limits in async loops", async () => {
  await assert.rejects(
    runAsync('<core><while test="{{ true }}"><emit value="x"/></while></core>', { maxSteps: 8 }),
    error => /step limit/i.test(error.message)
  );
});


test("exposes asyncIterNext for async generator completion", async () => {
  const result = await runAsync(`<core><generator name="one"><yield value="{{ 7 }}"/></generator><let name="stream" value="{{ one() }}"/><await value="{{ asyncIterNext(stream) }}" result="first"/><await value="{{ asyncIterNext(stream) }}" result="last"/><emit value="{{ first }}"/><emit value="{{ last }}"/></core>`);
  assert.deepEqual(result.output, [{ done: false, value: 7 }, { done: true, value: undefined }]);
});

test("supports lazy asynchronous iterators with map, filter, take, and collect", async () => {
  const source = `<core>
    <lambda name="double"><param name="value"/><return value="{{ value * 2 }}"/></lambda>
    <lambda name="keepEven"><param name="value"/><return value="{{ value % 2 === 0 }}"/></lambda>
    <array name="source"><item value="{{ 1 }}"/><item value="{{ 2 }}"/><item value="{{ 3 }}"/><item value="{{ 4 }}"/></array>
    <let name="stream" value="{{ asyncIterCreate(source) }}"/>
    <let name="mapped" value="{{ asyncIterMap(stream, double) }}"/>
    <let name="filtered" value="{{ asyncIterFilter(mapped, keepEven) }}"/>
    <let name="limited" value="{{ asyncIterTake(filtered, 2) }}"/>
    <await value="{{ asyncIterCollect(limited) }}" result="values"/>
    <emit value="{{ values }}"/>
  </core>`;
  const result = await runAsync(source);
  assert.deepEqual(result.output, [[2, 4]]);
});

test("runs async task groups concurrently and returns results in declaration order", async () => {
  const source = `<core>
    <lambda name="first"><param name="signal"/><return value="{{ work(1, signal) }}"/></lambda>
    <lambda name="second"><param name="signal"/><return value="{{ work(2, signal) }}"/></lambda>
    <array name="tasks"><item value="{{ first }}"/><item value="{{ second }}"/></array>
    <await value="{{ asyncTaskGroup(tasks) }}" result="results"/>
    <emit value="{{ results }}"/>
  </core>`;
  const result = await runAsync(source, {
    functions: { async work(value, signal) { await Promise.resolve(); return value + (signal.aborted ? 100 : 10); } }
  });
  assert.deepEqual(result.output, [[11, 12]]);
});

test("aborts sibling tasks when an async task group fails", async () => {
  let siblingObservedAbort = false;
  const source = `<core>
    <lambda name="fails"><param name="signal"/><return value="{{ work(1, signal) }}"/></lambda>
    <lambda name="sibling"><param name="signal"/><return value="{{ work(2, signal) }}"/></lambda>
    <array name="tasks"><item value="{{ fails }}"/><item value="{{ sibling }}"/></array>
    <await value="{{ asyncTaskGroup(tasks) }}" result="results"/>
  </core>`;
  await assert.rejects(runAsync(source, {
    functions: { async work(value, signal) {
      if (value === 1) { await Promise.resolve(); throw new Error("task failed"); }
      await new Promise(resolve => signal.addEventListener("abort", resolve, { once: true }));
      siblingObservedAbort = signal.aborted;
      return "cancelled";
    } }
  }), /task failed/);
  assert.equal(siblingObservedAbort, true);
});
