import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";

const source = '<core><var name="count"/><set name="count" value="{{ 4 }}"/><increment name="count"/><decrement name="count" by="{{ 2 }}"/><update name="count" operation="multiply" value="{{ 3 }}"/><var name="message" value="CORE"/><update name="message" operation="append" value=" language"/><print value="{{ count }}"/><print value="{{ message }}"/></core>';

test("supports uninitialized declarations, reassignment, arithmetic updates and append", () => {
 const result=run(source); assert.deepEqual(result.output,[9,"CORE language"]); assert.equal(result.variables.count,9);
});
test("let may be uninitialized while const requires a value", () => {
 assert.equal(run('<core><let name="x"/><set name="x" value="ready"/></core>').variables.x,"ready");
 assert.throws(()=>run('<core><const name="x"/></core>'),e=>e.code==="CORE_CONST_REQUIRES_VALUE");
 assert.throws(()=>run('<core><const name="x" value="1"/><unset name="x"/></core>'),e=>e.code==="CORE_CONSTANT_UNSET");
});
test("unset removes mutable bindings and missing names fail", () => {
 assert.equal(Object.hasOwn(run('<core><let name="x" value="1"/><unset name="x"/></core>').variables,"x"),false);
 assert.throws(()=>run('<core><unset name="missing"/></core>'),/Unknown CORE variable/);
});
test("invalid updates and division by zero are rejected", () => {
 assert.throws(()=>run('<core><let name="x" value="{{ 1 }}"/><update name="x" operation="divide" value="{{ 0 }}"/></core>'),e=>e.code==="CORE_DIVISION_BY_ZERO");
 assert.throws(()=>run('<core><let name="x" value="a"/><update name="x" operation="append" value="{{ 2 }}"/></core>'),e=>e.code==="CORE_INVALID_UPDATE");
});
test("async runtime mirrors variable semantics",async()=>{
 const result=await runAsync(source); assert.deepEqual(result.output,[9,"CORE language"]); assert.equal(result.variables.count,9);
});
test("typed variable updates are checked",()=>{
 assert.throws(()=>run('<core><let name="score" type="number" value="{{ 2 }}"/><update name="score" operation="append" value="x"/></core>'),e=>e.code==="CORE_TYPE_MISMATCH");
});
