import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/runtime.js";
import { runAsync } from "../src/async-runtime.js";

test("declares classes, creates instances, calls methods, and mutates fields", () => {
  const source = `<core>
    <class name="Animal">
      <field name="name" value="unknown"/>
      <method name="identity"><return value="{{ self.name }}"/></method>
    </class>
    <class name="Dog" extends="Animal">
      <field name="legs" value="{{ 4 }}"/>
      <method name="speak"><return value="{{ self.name + ' says woof' }}"/></method>
      <constructor><param name="name"/><set-property object="self" name="name" value="{{ name }}"/></constructor>
    </class>
    <new class="Dog" name="dog"><arg value="Rex"/></new>
    <emit value="{{ dog.identity() }}"/>
    <emit value="{{ dog.speak() }}"/>
    <set-property object="dog" name="legs" value="{{ 3 }}"/>
    <emit value="{{ dog.legs }}"/>
  </core>`;
  const result = run(source);
  assert.deepEqual(result.output, ["Rex", "Rex says woof", 3]);
  assert.equal(result.variables.dog.name, "Rex");
});

test("supports inherited methods and per-instance field state", () => {
  const source = `<core>
    <class name="Counter">
      <field name="value" value="{{ 0 }}"/>
      <method name="read"><return value="{{ self.value }}"/></method>
    </class>
    <new class="Counter" name="first"/>
    <new class="Counter" name="second"/>
    <set-property object="first" name="value" value="{{ 9 }}"/>
    <emit value="{{ first.read() }}"/>
    <emit value="{{ second.read() }}"/>
  </core>`;
  const result = run(source);
  assert.deepEqual(result.output, [9, 0]);
});

test("supports async class methods and asynchronous constructors", async () => {
  const source = `<core>
    <class name="Profile">
      <field name="name" value="pending"/>
      <constructor>
        <param name="id"/>
        <set-property object="self" name="name" value="{{ loadName(id) }}"/>
      </constructor>
      <method name="greeting"><return value="{{ 'Hello ' + self.name }}"/></method>
    </class>
    <new class="Profile" name="profile"><arg value="{{ 7 }}"/></new>
    <emit value="{{ profile.greeting() }}"/>
  </core>`;
  const result = await runAsync(source, {
    functions: { async loadName(id) { return id === 7 ? "Ada" : "Unknown"; } }
  });
  assert.deepEqual(result.output, ["Hello Ada"]);
});

test("rejects unsafe class members and invalid constructor arguments", () => {
  assert.throws(() => run('<core><class name="Bad"><field name="__proto__" value="x"/></class></core>'), error => error.code === "CORE_INVALID_CLASS_FIELD");
  assert.throws(() => run('<core><class name="Thing"/><new class="Thing" name="item"><arg value="1"/></new></core>'), error => error.code === "CORE_CONSTRUCTOR_ARGUMENTS");
});

test("supports static class methods without constructing an instance", () => {
  const source = `<core>
    <class name="MathBox">
      <method name="double" static="true">
        <param name="value"/>
        <return value="{{ value * 2 }}"/>
      </method>
      <method name="identity">
        <return value="instance"/>
      </method>
    </class>
    <emit value="{{ MathBox.double(21) }}"/>
    <new class="MathBox" name="box"/>
    <emit value="{{ box.identity() }}"/>
  </core>`;
  assert.deepEqual(run(source).output, [42, "instance"]);
});

test("supports asynchronous static class methods", async () => {
  const source = `<core>
    <class name="Remote">
      <method name="load" static="true">
        <param name="id"/>
        <return value="{{ fetchRecord(id) }}"/>
      </method>
    </class>
    <emit value="{{ Remote.load(7) }}"/>
  </core>`;
  const result = await runAsync(source, {
    functions: { async fetchRecord(id) { return "record-" + id; } }
  });
  assert.deepEqual(result.output, ["record-7"]);
});

test("rejects unsafe and colliding static method names", () => {
  assert.throws(() => run('<core><class name="Bad"><method name="__proto__" static="true"/></class></core>'),
    error => error.code === "CORE_INVALID_STATIC_METHOD");
});

test("supports static class fields and static method access to class data", () => {
  const source = `<core>
    <class name="Settings">
      <field name="limit" static="true" value="{{ 12 }}"/>
      <method name="doubleLimit" static="true">
        <return value="{{ Settings.limit * 2 }}"/>
      </method>
    </class>
    <emit value="{{ Settings.limit }}"/>
    <emit value="{{ Settings.doubleLimit() }}"/>
  </core>`;
  assert.deepEqual(run(source).output, [12, 24]);
});

test("supports asynchronous static field initialization", async () => {
  const source = `<core>
    <class name="RemoteSettings">
      <field name="token" static="true" value="{{ loadToken() }}"/>
    </class>
    <emit value="{{ RemoteSettings.token }}"/>
  </core>`;
  const result = await runAsync(source, {
    functions: { async loadToken() { return "ready"; } }
  });
  assert.deepEqual(result.output, ["ready"]);
});

test("rejects unsafe static field names", () => {
  assert.throws(() => run('<core><class name="Bad"><field name="constructor" static="true" value="x"/></class></core>'),
    error => error.code === "CORE_INVALID_STATIC_FIELD");
});
