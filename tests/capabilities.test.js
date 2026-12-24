import test from "node:test";
import assert from "node:assert/strict";
import { run, CoreRuntime } from "../src/runtime.js";

test("uses explicitly granted host capabilities for read and write", () => {
  const store = new Map([["theme", "gold"]]);
  const result = run('<core><io capability="settings" action="read" key="theme" result="current"/><io capability="settings" action="write" key="theme" value="dark" result="saved"/><io capability="settings" action="read" key="theme" result="updated"/><emit value="{{ current }}"/><emit value="{{ updated }}"/><emit value="{{ saved }}"/></core>', {
    capabilities: {
      settings: {
        read(key) { return store.get(key) ?? null; },
        write(key, value) { store.set(key, value); return true; }
      }
    }
  });
  assert.deepEqual(result.output, ["gold", "dark", true]);
  assert.equal(store.get("theme"), "dark");
});

test("requires explicit permission for each I/O operation", () => {
  assert.throws(
    () => run('<core><io capability="settings" action="delete" key="theme"/></core>', {
      capabilities: { settings: { read() { return null; } } }
    }),
    error => error.code === "CORE_CAPABILITY_DENIED"
  );
  assert.throws(
    () => run('<core><io capability="filesystem" action="read" key="secret"/></core>'),
    error => error.code === "CORE_CAPABILITY_DENIED"
  );
});

test("validates capability names, operations, and keys", () => {
  assert.throws(() => new CoreRuntime({ capabilities: { constructor: { read() {} } } }), error => error.code === "CORE_INVALID_CAPABILITY");
  assert.throws(() => new CoreRuntime({ capabilities: { store: { execute() {} } } }), error => error.code === "CORE_INVALID_CAPABILITY");
  assert.throws(() => run('<core><io capability="store" action="run" key="x"/></core>', { capabilities: { store: {} } }), error => error.code === "CORE_INVALID_IO_ACTION");
  assert.throws(() => run('<core><io capability="store" action="read" key=""/></core>', { capabilities: { store: { read() {} } } }), error => error.code === "CORE_INVALID_IO_KEY");
});

test("rejects accessor-backed capability registries without invoking getters", () => {
  let invoked = false;
  const capability = {};
  Object.defineProperty(capability, "read", { enumerable: true, get() { invoked = true; return () => "unsafe"; } });
  assert.throws(() => new CoreRuntime({ capabilities: { store: capability } }), /accessor properties/);
  assert.equal(invoked, false);
});

test("rejects asynchronous handlers in the synchronous runtime", () => {
  assert.throws(
    () => run('<core><io capability="remote" action="read" key="item"/></core>', {
      capabilities: { remote: { async read() { return "value"; } } }
    }),
    error => error.code === "CORE_ASYNC_CAPABILITY"
  );
});

test("wraps host capability failures as stable CORE errors", () => {
  assert.throws(
    () => run('<core><io capability="store" action="read" key="x"/></core>', {
      capabilities: { store: { read() { throw new Error("unavailable"); } } }
    }),
    error => error.code === "CORE_CAPABILITY_ERROR" && /unavailable/.test(error.message)
  );
});
