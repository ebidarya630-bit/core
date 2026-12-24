import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";

test("wraps a CORE function with a native declaration decorator", () => {
  const source = `<core>
    <function name="label">
      <param name="original"/>
      <param name="value"/>
      <let name="answer" value="{{ original(value) }}"/>
      <return value="{{ 'decorated:' + answer }}"/>
    </function>
    <function name="greet" decorator="label">
      <param name="name"/>
      <return value="{{ 'hello ' + name }}"/>
    </function>
    <emit value="{{ greet('Ada') }}"/>
  </core>`;
  assert.deepEqual(run(source).output, ["decorated:hello Ada"]);
});

test("supports decorators in the asynchronous runtime", async () => {
  const source = `<core>
    <function name="withSuffix">
      <param name="original"/>
      <param name="value"/>
      <let name="answer" value="{{ original(value) }}"/>
      <return value="{{ answer + '!' }}"/>
    </function>
    <function name="loadGreeting" decorator="withSuffix">
      <param name="name"/>
      <return value="{{ loadName(name) }}"/>
    </function>
    <emit value="{{ loadGreeting('Ada') }}"/>
  </core>`;
  const result = await runAsync(source, { functions: { async loadName(name) { return "Hello " + name; } } });
  assert.deepEqual(result.output, ["Hello Ada!"]);
});

test("rejects decorators whose wrapper signature does not match the target", () => {
  const source = `<core>
    <function name="bad"><param name="only"/></function>
    <function name="target" decorator="bad"><param name="value"/></function>
  </core>`;
  assert.throws(() => run(source), /must be a CORE function accepting the original function/);
});
