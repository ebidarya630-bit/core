import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";

test("supports named lambda declarations as first-class CORE functions", () => {
  const source = `<core>
    <lambda name="square"><param name="n"/><return value="{{ n * n }}"/></lambda>
    <array name="values"><item value="{{ 2 }}"/><item value="{{ 3 }}"/></array>
    <emit value="{{ square(4) }}"/>
    <emit value="{{ functionalMap(values, square) }}"/>
  </core>`;
  assert.deepEqual(run(source).output, [16, [4, 9]]);
});

test("unpacks arrays and objects with optional rest bindings", () => {
  const source = `<core>
    <unpack value="{{ pair }}" names="first,second" rest="tail"/>
    <unpack value="{{ person }}" names="name,age" keys="displayName,years" rest="extra"/>
    <emit value="{{ first }}"/><emit value="{{ second }}"/><emit value="{{ tail }}"/><emit value="{{ name }}"/><emit value="{{ age }}"/><emit value="{{ extra.city }}"/>
  </core>`;
  const result = run(source, { variables: {
    pair: [10, 20, 30, 40],
    person: { displayName: "Ada", years: 12, city: "London" }
  }});
  assert.deepEqual(result.output, [10, 20, [30, 40], "Ada", 12, "London"]);
});

test("rejects unsafe or incomplete destructuring without partial bindings", () => {
  assert.throws(() => run('<core><unpack value="{{ pair }}" names="a,b"/></core>', { variables: { pair: [1] } }), e => e.code === "CORE_UNPACK_LENGTH");
  assert.throws(() => run('<core><unpack value="{{ item }}" names="__proto__"/></core>', { variables: { item: [1] } }), e => e.code === "CORE_INVALID_UNPACK");
});

test("supports filtered array and object comprehensions", () => {
  const source = `<core>
    <array name="numbers"><item value="{{ 1 }}"/><item value="{{ 2 }}"/><item value="{{ 3 }}"/><item value="{{ 4 }}"/></array>
    <comprehension name="squares" each="n" in="{{ numbers }}" where="{{ n > 1 }}" select="{{ n * n }}"/>
    <array name="names"><item value="Ada"/><item value="Lin"/></array>
    <object-comprehension name="lengths" each="name" in="{{ names }}" key="{{ name }}" value="{{ strLength(name) }}"/>
    <emit value="{{ squares }}"/>
    <emit value="{{ lengths.Ada }}"/>
  </core>`;
  assert.deepEqual(run(source).output, [[4, 9, 16], 3]);
});

test("supports value and type pattern matching", () => {
  const source = `<core>
    <let name="input" value="{{ 42 }}"/>
    <match value="{{ input }}">
      <case value="{{ 0 }}"><emit value="zero"/></case>
      <case type="integer" as="matched"><emit value="{{ matched + 1 }}"/></case>
      <default><emit value="other"/></default>
    </match>
  </core>`;
  assert.deepEqual(run(source).output, [43]);
});

test("mirrors lambdas, destructuring, comprehensions and match in async runtime", async () => {
  const source = `<core>
    <lambda name="double"><param name="n"/><return value="{{ fetch(n) }}"/></lambda>
    <array name="numbers"><item value="{{ 2 }}"/><item value="{{ 3 }}"/></array>
    <comprehension name="results" each="n" in="{{ numbers }}" select="{{ double(n) }}"/>
    <unpack value="{{ results }}" names="first,second"/>
    <match value="{{ first }}"><case type="integer" as="number"><emit value="{{ number + second }}"/></case></match>
  </core>`;
  const result = await runAsync(source, { functions: { async fetch(value) { return value * 2; } } });
  assert.deepEqual(result.output, [10]);
});
