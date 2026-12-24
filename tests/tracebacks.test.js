import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";

const source = `<core>
  <function name="inner"><throw value="failure"/></function>
  <function name="outer"><call name="inner"/></function>
  <call name="outer"/>
</core>`;

test("attaches ordered CORE call frames to synchronous errors", () => {
  assert.throws(() => run(source), error => {
    assert.equal(error.code, "CORE_USER_THROW");
    assert.deepEqual(error.coreTrace, ["outer", "inner"]);
    assert.deepEqual(error.coreStack.split("\n"), ["  at inner (CORE)", "  at outer (CORE)"]);
    return true;
  });
});

test("attaches ordered CORE call frames to asynchronous errors", async () => {
  await assert.rejects(runAsync(source), error => {
    assert.equal(error.code, "CORE_USER_THROW");
    assert.deepEqual(error.coreTrace, ["outer", "inner"]);
    assert.deepEqual(error.coreStack.split("\n"), ["  at inner (CORE)", "  at outer (CORE)"]);
    return true;
  });
});
