# CORE Standard Library and Python-Inspired Systems

This is the general-purpose language phase of AXT CORE. The scope is language/runtime functionality and standard programming libraries. HTML, CSS, DOM, browser UI, and web-framework work are deliberately deferred to a later phase.

CORE is an independent language, not a Python interpreter. The APIs below use CORE naming and semantics while adopting useful ideas from Python and other general-purpose languages. Similarity does not imply Python source compatibility.

## Language features already present in the runtime

- Mutable and constant bindings, typed declarations, assignment, expressions, operators, and lexical scopes.
- Native output through `print(...)`, `<print>`, `<println>`, and backward-compatible `<emit>`.
- `if/then/else`, `switch/case/default`, counted `repeat`, array `for`, conditional `while`, `break`, and `continue`.
- Named functions, first-class function values, higher-order callbacks, parameters, calls, return values, recursion limits, host functions, native classes, constructors, instance methods, fields, and single inheritance.
- Arrays, objects, namespaces, imports/exports, and package manifest/version resolution.
- `try/catch`, thrown errors, async runtime, awaited host functions, and explicit read/write/delete capabilities.
- Runtime step limits, call-depth limits, typed bindings, and guarded host-value access.

## Standard library modules

### Existing foundation
- Numeric helpers: absolute value, rounding, square root, powers, min/max, clamp, modulo, logarithms, and trigonometry.
- Type inspection and conversions.
- Array helpers: length, includes, index, slicing, concatenation, reverse, uniqueness, indexing, chunking, flattening, counting, and ranges.
- Object helpers: keys, values, entries, membership, size, pick, omit, and merge.
- String helpers: conversion, length, case conversion, trimming, searching, replacement, slicing, splitting, and joining.
- Date helpers: validation, ISO conversion, addition, difference, and parts.

### Python-inspired extension (`src/python-stdlib.js`)
- Math: factorial, GCD, LCM, hypot, logarithms, exponential, degree/radian conversion, parity and integer checks.
- Strings: capitalize/title, count/find/rfind, reverse/repeat/padding, and character-class checks.
- Arrays: sum/product/average, first/last, enumerate, zip, compact, and sorting.
- Dictionaries: get/default, construction from entries, and update.

### General-purpose standard library (`src/standard-library.js`)
- **Math and statistics:** combinations, permutations, finite/NaN checks, sign, cube root, exp/log helpers, closeness, sum, mean, median, mode, variance, standard deviation, percentile.
- **Text and encoding:** swap case, centering, partition/rpartition, prefix/suffix removal, URI encoding, UTF-8 Base64.
- **Sets and sequences:** union, intersection, difference, symmetric difference, take/drop, sliding windows, partitioning, grouping, and seeded/unseeded shuffle.
- **Dictionaries:** has, keys, values, entries, pop-with-rest, and clear.
- **Structured data:** JSON parse/stringify with defensive copying; CSV parse/stringify and header-based object conversion.
- **Regular expressions:** test, first match, find-all, replace, with pattern length and result-count limits plus rejection of selected risky constructs.
- **Dates and time:** current UTC timestamp, parse, epoch milliseconds, ISO conversion, and UTC date parts.\n- **Paths:** platform-neutral POSIX normalization, joining, splitting, basename/dirname, extensions/stems, absolute checks, relative paths, and containment checks. These are pure string utilities and do not access the filesystem.
- **Explicit iterators:** create, next, and bounded collect over finite arrays.
- **Random, itertools, and collections:** reproducible random helpers, bounded combinatorics, counters, deque-style transforms, binary search, and min-heaps.

All these helpers are registered in the synchronous runtime and inherited by the asynchronous runtime. They are exported as `CORE_STANDARD_LIBRARY` from the package root and the `@axt/core/standard-library` subpath.

## First-class functions and functional collections

CORE function declarations are first-class values. A declared function can be passed to a standard functional operation as a callback:

```xml
<core>
  <array name="numbers"><item value="{{ 1 }}"/><item value="{{ 2 }}"/><item value="{{ 3 }}"/></array>
  <function name="double"><param name="value"/><return value="{{ value * 2 }}"/></function>
  <function name="isEven"><param name="value"/><return value="{{ value % 2 == 0 }}"/></function>
  <print value="{{ functionalMap(numbers, double) }}"/>
  <print value="{{ functionalFilter(numbers, isEven) }}"/>
</core>
```

Available operations: `functionalMap`, `functionalFilter`, `functionalReduce`, `functionalFind`, `functionalEvery`, `functionalSome`, and `functionalFlatMap`. Callbacks receive the current value and may optionally declare index and source-array parameters. Reduction callbacks receive accumulator, current value, index, and source array. Both sync and async runtimes support CORE callbacks; the async runtime awaits asynchronous work performed inside a callback. Inputs and outputs are bounded by runtime execution limits.

## Native context managers

CORE provides a structured `<using object="manager" as="resource">` block for deterministic resource cleanup. The manager must be a CORE class instance with an `enter()` method taking no parameters and an `exit(error)` method taking one parameter.

```xml
<core>
  <class name="Resource">
    <method name="enter"><return value="{{ acquire() }}"/></method>
    <method name="exit">
      <param name="error"/>
      <return value="{{ release(error) }}"/>
    </method>
  </class>
  <new class="Resource" name="manager"/>
  <using object="manager" as="resource">
    <print value="{{ resource }}"/>
  </using>
</core>
```

The runtime calls `enter()` before the body and `exit(null)` after normal completion. If the body throws, `exit(error)` runs; returning a truthy value suppresses that error, while a falsey value rethrows it. Both sync and async runtimes support the protocol and await asynchronous methods in async mode. Cleanup is not called if `enter()` itself fails.

## Variable declarations and mutation

CORE variables are native runtime bindings. Synchronous and asynchronous execution use the same rules.

- `<let name="score" value="{{ 10 }}"/>` declares a mutable variable.
- `<var name="pending"/>` is a mutable declaration that starts as `undefined`. An uninitialized `<let>` behaves the same way.
- `<const name="limit" value="{{ 100 }}"/>` declares an immutable binding and must have an initial value.
- `<set name="score" value="{{ score + 5 }}"/>` assigns a new value while preserving any declared type.
- `<unset name="pending"/>` removes a mutable binding from the nearest lexical scope. Constants cannot be unset.
- Optional `type` annotations are checked on declaration and assignment. An uninitialized typed variable must accept `undefined` (or use `any`) before it can be assigned another value.

Variable updates are explicit:

```xml
<core>
  <var name="count"/>
  <set name="count" value="{{ 4 }}"/>
  <increment name="count"/>
  <decrement name="count" by="{{ 2 }}"/>
  <update name="count" operation="multiply" value="{{ 3 }}"/>
  <var name="message" value="CORE"/>
  <update name="message" operation="append" value=" language"/>
  <print value="{{ count }}"/>
  <print value="{{ message }}"/>
</core>
```

Supported `operation` values: `add`, `subtract`, `multiply`, `divide`, `modulo`, and `append`. Append accepts two strings or two arrays and returns a new array rather than mutating the original. Division/modulo by zero and non-finite numeric results are rejected. Increment/decrement default to a step of 1 and accept an optional `by` attribute.

## Native function decorators

A CORE function declaration may specify `decorator="wrapperName"`. The wrapper receives the original function as its first parameter, followed by the decorated function's normal arguments. Its parameter count must therefore be exactly one greater than the target function's parameter count. The wrapper can call the original function by name as an ordinary CORE function value.

```xml
<core>
  <function name="withPrefix">
    <param name="original"/>
    <param name="value"/>
    <return value="{{ 'CORE: ' + original(value) }}"/>
  </function>
  <function name="message" decorator="withPrefix">
    <param name="name"/>
    <return value="{{ 'Hello ' + name }}"/>
  </function>
  <print value="{{ message('Ada') }}"/>
</core>
```

Decorators work in synchronous and asynchronous execution. This initial design supports one named wrapper per function declaration; decorator stacking, metadata preservation, parameter forwarding/spread, and annotation syntax are future work.

## Native object-oriented programming

CORE now supports native class declarations and instance creation in both synchronous and asynchronous runtimes:

```xml
<core>
  <class name="Animal">
    <field name="name" value="unknown"/>
    <method name="speak">
      <return value="{{ self.name }}"/>
    </method>
  </class>
  <class name="Dog" extends="Animal">
    <field name="legs" value="{{ 4 }}"/>
    <constructor>
      <param name="name"/>
      <set-property object="self" name="name" value="{{ name }}"/>
    </constructor>
    <method name="speak">
      <return value="{{ self.name + ' says woof' }}"/>
    </method>
  </class>
  <new class="Dog" name="pet"><arg value="Rex"/></new>
  <print value="{{ pet.speak() }}"/>
  <set-property object="pet" name="legs" value="{{ 3 }}"/>
</core>
```

- `<class name="Name" extends="Base">` declares a class with optional single inheritance.
- `<field>` declares per-instance data; each instance receives its own initialized field values.
- `<method>` declares an instance method. Methods access their instance through the reserved `self` binding.
- `<constructor>` is optional and receives arguments supplied by `<new>`; inherited constructors are used when a subclass does not declare one.
- `<new class="Name" name="instance">` creates an instance. `<arg>` children provide constructor arguments.
- `<set-property object="instance" name="field">` updates an existing field. It cannot create arbitrary properties or overwrite methods.
- Subclasses inherit base fields and methods and may override methods. A subclass constructor currently replaces rather than automatically invokes its base constructor; explicit super-constructor dispatch is future work.
- Classes are runtime values, not Python-compatible class syntax. Static methods, properties/descriptors, multiple inheritance, metaclasses, and automatic super dispatch are not implemented.

## Example

```xml
<core>
  <array name="scores">
    <item value="{{ 12 }}"/>
    <item value="{{ 18 }}"/>
    <item value="{{ 20 }}"/>
  </array>
  <let name="average" value="{{ statsMean(scores) }}"/>
  <let name="report" value="{{ jsonStringify({ average: average, passed: average >= 15 }) }}"/>
  <print value="{{ report }}"/>
  <print value="{{ mathComb(5, 2) }}"/>
</core>
```

## Random, itertools, and collections

The general-purpose library also includes:

- Seeded or unseeded random float/integer selection, random choice, and sampling.
- Finite itertools-style chain, repeat, count, cartesian product, combinations, permutations, and consecutive grouping. These materialize bounded arrays rather than providing lazy Python generator objects.
- Counter creation and most-common summaries.
- Immutable deque-style append, append-left, pop, pop-left, and rotation operations.
- Numeric binary-search insertion points and min-heap creation, push, and pop.

Potentially explosive combinatorial operations enforce a 10,000-result cap. Seeded random helpers are reproducible for the same seed. Deque operations return new arrays and do not mutate their inputs.

## Safety and execution model

- Standard-library functions validate argument types and enforce limits for potentially large operations.
- Arrays must be dense and data-property-backed; accessor-backed values are rejected by helpers that inspect input.
- Dictionary/JSON copying rejects prototype-sensitive keys and accessor properties.
- Array transforms return new arrays unless an API explicitly documents stateful behavior (the finite iterator object advances its own index).
- CORE does not gain ambient filesystem, process, network, or console access from this standard library.
- File access and external I/O must be provided through explicitly granted host capabilities. The runtime does not silently expose the host machine.
- Regex restrictions reduce several known risk patterns but are not a formal execution-time guarantee. Do not treat arbitrary user-supplied regex as safe for untrusted server workloads.
- Date helpers use UTC/ISO semantics unless an API explicitly states otherwise.

## Try, catch, and finally

CORE supports deterministic cleanup through a `<finally>` sibling immediately after the optional `<catch>`:

```xml
<core>
  <let name="status" value="starting"/>
  <try>
    <throw value="operation failed"/>
  </try>
  <catch name="problem">
    <set name="status" value="{{ problem.message }}"/>
  </catch>
  <finally>
    <print value="cleanup always runs"/>
  </finally>
  <print value="{{ status }}"/>
</core>
```

- `<finally>` runs after normal completion, after a handled error, and before an unhandled error is rethrown.
- It also runs when the catch block itself throws.
- If the finally block throws, its error takes precedence over the pending error, matching common language-level finally semantics.
- A return, break, or continue signal produced by finally overrides a pending control-flow signal.
- The same ordering and awaited execution are supported by synchronous and asynchronous runtimes.

## Python concepts not yet equivalent in CORE

The following deeper concepts still need dedicated language/runtime work:

1. Advanced object model: static methods, properties/descriptors, multiple inheritance, super-constructor dispatch, interfaces/protocols, and richer polymorphism checks.
2. Anonymous lambda syntax, function composition/partial application, and advanced closure introspection.
3. Lazy iterators and generators with yield/resume state.
4. Decorator stacking, metadata preservation, annotation syntax, and automatic argument forwarding.
5. Advanced context management: async generator-based managers, multiple resource declarations, and built-in file/lock managers.
6. Rich exception classes, chained causes, traceback frames, and custom exception declarations.
7. File/path APIs backed by opt-in host capabilities, plus safe binary streams.
8. Complete codecs, CSV dialect support, date/time zones, locale-aware formatting, and cryptographic primitives.
9. Static type aliases, generics, protocols/interfaces, and stronger compile-time checking.
10. Task groups, cancellation, async iterators, and concurrency primitives.
11. A complete standard module/package ecosystem and lockfile-based dependency installation.

These require dedicated syntax, runtime semantics, security design, tests, and documentation. A similarly named helper is not a substitute for the full Python feature.

## Phase boundary

Complete the general-purpose CORE language and its standard library before beginning the HTML/CSS/web-development phase.


## Expanded native data and iterator systems (0.31.0)

The standard library now also provides:
- Runtime value inspection and conversion: `typeName`, `typeIs`, null/truthiness checks, and strict string/number/integer conversions.
- Non-mutating array operations: copy, insert, remove-at, replace, count, minimum, and maximum.
- Safe dictionary construction and updates: get-with-default, immutable set, merge, and entry conversion. Prototype-sensitive keys and accessor properties are rejected.
- Byte and UTF-8 tools: hexadecimal and Base64 conversion, UTF-8 encode/decode, and byte-range validation.
- Lazy iterator primitives: `iterRange`, `iterTake`, `iterEnumerate`, `iterZip`, `iterNext`, and bounded `iterCollect`. Range iterators do not pre-build their values and can represent very large ranges safely when consumed with a limit.

These iterator primitives are genuine stateful lazy iterators, but they do not yet replace the language-level generator/\`yield\` syntax. That requires suspension and resumption of CORE function execution and remains a separate runtime milestone.


## 0.36.0 string and sequence helpers

- String case conversion, prefix/suffix checks, containment, splitting, joining, and literal replacement.
- Array reversal, stable uniqueness, and bounded-depth flattening.
- These helpers validate input types and reject unsafe or excessive operations.
