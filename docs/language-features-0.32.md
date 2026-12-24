# CORE language features 0.32.0

This release adds native syntax to both the synchronous and asynchronous runtimes.

## Lambda declarations

A named lambda is a function value and can be called directly or passed to functional collection helpers.

```xml
<core>
  <lambda name="double">
    <param name="value"/>
    <return value="{{ value * 2 }}"/>
  </lambda>
  <emit value="{{ double(21) }}"/>
</core>
```

The first release uses a named declaration form. Inline anonymous lambda expressions are still a separate parser feature and are not claimed here.

## Destructuring

Use `<unpack>` to bind array positions or selected object keys. `rest` captures the remaining array items or object properties. `constant="true"` creates immutable bindings.

```xml
<core>
  <unpack value="{{ coordinates }}" names="x,y" rest="remaining"/>
  <unpack value="{{ person }}" names="displayName,age" keys="name,years"/>
  <emit value="{{ x + y }}"/>
  <emit value="{{ displayName }}"/>
</core>
```

Destructuring rejects sparse arrays, accessors, unsafe property names, missing keys, duplicate names, and invalid input before creating bindings.

## Array comprehensions

`<comprehension>` evaluates a source array once, creates a fresh read-only iteration binding for each item, optionally filters it with `where`, and appends the `select` expression result.

```xml
<core>
  <array name="numbers">
    <item value="{{ 1 }}"/><item value="{{ 2 }}"/><item value="{{ 3 }}"/>
  </array>
  <comprehension name="squares" each="number"
    in="{{ numbers }}"
    where="{{ number > 1 }}"
    select="{{ number * number }}"/>
  <emit value="{{ squares }}"/>
</core>
```

## Object comprehensions

`<object-comprehension>` uses `key` and `value` expressions to build a safe dictionary. Keys must be unique, non-empty strings and cannot be prototype-sensitive names.

```xml
<core>
  <array name="names"><item value="Ada"/><item value="Lin"/></array>
  <object-comprehension name="lengths" each="name"
    in="{{ names }}"
    key="{{ name }}"
    value="{{ strLength(name) }}"/>
  <emit value="{{ lengths.Ada }}"/>
</core>
```

## Pattern matching

`<match>` supports strict value cases and runtime type cases. The first matching case runs; `<default>` is optional. A case may use `as` to bind the matched value immutably inside that case.

```xml
<core>
  <let name="result" value="{{ 42 }}"/>
  <match value="{{ result }}">
    <case value="{{ 0 }}"><emit value="zero"/></case>
    <case type="integer" as="number"><emit value="{{ number + 1 }}"/></case>
    <default><emit value="other"/></default>
  </match>
</core>
```

## Runtime parity and safety

All features above are implemented in both runtimes. Comprehensions enforce the runtime execution-step budget, and the async runtime awaits each expression in source order. Destructuring and object construction use own data properties only and reject accessors and unsafe keys.

## Still not implemented by this release

This release does not add inline anonymous lambda expressions, true resumable `yield` generators, nested destructuring patterns, guards with structural object/array patterns, generic types, multiple inheritance, `super`, static properties, async iterators, task groups, cancellation, or a debugger/package installer. These require separate parser, runtime, and tooling work rather than library-name aliases.

## Static class methods (0.33.0)

Declare a method with `static="true"` to attach it to the class namespace rather than each instance. Call it through the class name; no object construction is needed. Static methods do not receive an implicit `self` parameter.

```xml
<core>
  <class name="MathBox">
    <method name="double" static="true">
      <param name="value"/>
      <return value="{{ value * 2 }}"/>
    </method>
  </class>
  <emit value="{{ MathBox.double(21) }}"/>
</core>
```

Static methods support typed parameters, return types, lexical closures, and asynchronous calls in the async runtime. Unsafe names and collisions with class metadata are rejected. This release does not yet add static fields or automatic inherited static-member lookup.

## Static class fields (0.34.0)

Declare a class-level value with `static="true"` on a field. It is initialized once when the class is declared and accessed through the class name, not copied onto each instance.

```xml
<core>
  <class name="Settings">
    <field name="limit" static="true" value="{{ 12 }}"/>
    <method name="doubleLimit" static="true">
      <return value="{{ Settings.limit * 2 }}"/>
    </method>
  </class>
  <emit value="{{ Settings.doubleLimit() }}"/>
</core>
```

Static fields are distinct from per-instance fields and may use asynchronous initializers in the async runtime. Static inheritance and static properties with getter/setter behavior remain future work.
