import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";

test("runs context manager enter and exit around a CORE using block", () => {
  const source = `<core>
    <class name="Resource">
      <field name="state" value="new"/>
      <method name="enter">
        <set-property object="self" name="state" value="open"/>
        <return value="{{ self }}"/>
      </method>
      <method name="exit">
        <param name="error"/>
        <set-property object="self" name="state" value="closed"/>
        <return value="{{ false }}"/>
      </method>
    </class>
    <new class="Resource" name="resource"/>
    <using object="resource" as="active">
      <emit value="{{ active.state }}"/>
    </using>
    <emit value="{{ resource.state }}"/>
  </core>`;
  assert.deepEqual(run(source).output, ["open", "closed"]);
});

test("allows a context manager to suppress an exception", () => {
  const source = `<core>
    <class name="Suppressor">
      <method name="enter"><return value="{{ self }}"/></method>
      <method name="exit">
        <param name="error"/>
        <return value="{{ error != null }}"/>
      </method>
    </class>
    <new class="Suppressor" name="manager"/>
    <using object="manager">
      <throw value="handled"/>
    </using>
    <emit value="continued"/>
  </core>`;
  assert.deepEqual(run(source).output, ["continued"]);
});

test("awaits asynchronous enter and exit methods", async () => {
  const events = [];
  const source = `<core>
    <class name="AsyncResource">
      <method name="enter"><return value="{{ acquire() }}"/></method>
      <method name="exit"><param name="error"/><return value="{{ release(error) }}"/></method>
    </class>
    <new class="AsyncResource" name="manager"/>
    <using object="manager" as="token">
      <emit value="{{ token }}"/>
    </using>
  </core>`;
  const result = await runAsync(source, {
    functions: {
      async acquire() { events.push("enter"); return "resource-token"; },
      async release(error) { events.push(error === null ? "exit-ok" : "exit-error"); return false; }
    }
  });
  assert.deepEqual(result.output, ["resource-token"]);
  assert.deepEqual(events, ["enter", "exit-ok"]);
});

test("rejects objects without the context manager protocol", () => {
  assert.throws(() => run('<core><object name="plain"/><using object="plain"/></core>'), /CORE instance/);
});
