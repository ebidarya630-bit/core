import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";

test("finally runs after a successful try body",()=>{
 const result=run('<core><let name="state" value="before"/><try><set name="state" value="success"/></try><finally><set name="state" value="{{ state + \'!\' }}"/></finally></core>');
 assert.equal(result.variables.state,"success!");
});
test("finally runs after a caught exception",()=>{
 const result=run('<core><let name="state" value="start"/><try><throw value="bad"/></try><catch name="problem"><set name="state" value="{{ problem.message }}"/></catch><finally><set name="state" value="{{ state + \'!\' }}"/></finally></core>');
 assert.equal(result.variables.state,"bad!");
});
test("finally runs before an unhandled error is rethrown",()=>{
 let cleaned=false;
 assert.throws(()=>run('<core><try><throw value="original"/></try><finally><print value="cleanup"/></finally></core>'),e=>e.code==="CORE_USER_THROW"&&e.value==="original");
 const result=run('<core><try><throw value="original"/></try><catch name="e"><print value="{{ e.message }}"/></catch><finally><print value="cleanup"/></finally></core>');
 assert.deepEqual(result.output,["original","cleanup"]);
});
test("finally runs when catch handler throws and finalizer errors take precedence",()=>{
 assert.throws(()=>run('<core><try><throw value="first"/></try><catch name="e"><throw value="second"/></catch><finally><print value="cleanup"/></finally></core>'),e=>e.value==="second");
 assert.throws(()=>run('<core><try><throw value="first"/></try><finally><throw value="final"/></finally></core>'),e=>e.value==="final");
});
test("async runtime awaits finally after handled errors",async()=>{
 const result=await runAsync('<core><let name="state" value="start"/><try><throw value="bad"/></try><catch name="e"><set name="state" value="{{ e.message }}"/></catch><finally><set name="state" value="{{ state + \'!\' }}"/></finally></core>');
 assert.equal(result.variables.state,"bad!");
});
