# CORE Runtime Specification 0.3.0

**Status:** Implemented synchronous interpreter features. The runtime executes CORE logic tags and exposes a controlled output buffer. Visual tags remain inert unless handled by the web renderer.

## Runtime API

- `new CoreRuntime(options)`: creates an isolated interpreter.
- `runtime.evaluate(sourceOrAst, initialVariables)`: returns `{ variables, output, exports, foreignBlocks, steps }`.
- `run(source, options)`: convenience API; supports `options.variables`, `options.functions`, `options.capabilities`, `options.maxSteps`, and `options.maxCallDepth`.
- `CoreRuntimeError`: runtime failure with a source offset and stable error code.

## Variables and data

```xml
<core>
  <let name="count" value="{{ 2 + 3 }}"/>
  <const name="limit" value="10"/>
  <set name="count" value="{{ count * 2 }}"/>
  <array name="scores"><item value="{{ 10 }}"/><item value="{{ 20 }}"/></array>
  <object name="user"><property name="name" value="Ava"/></object>
</core>
```

- `let` declares a mutable variable.
- `const` declares an immutable constant.
- `set` updates an existing mutable variable in the nearest enclosing lexical scope.
- `array` creates an array from `item` children.
- `object` creates a safe object from `property` children.
- Optional declared types are checked at runtime.

## Output: print, println, emit

CORE has native output statements. They append values to the result's `output` array; they do not access the host console or browser automatically.

```xml
<core>
  <print value="Hello, CORE!"/>
  <println value="{{ 6 * 7 }}"/>
  <emit value="This older output tag still works."/>
  <let name="saved" value="{{ print('Printed and returned') }}"/>
</core>
```

- `<print value="..."/>` appends one evaluated value.
- `<println value="..."/>` is an explicit line-output alias and appends one evaluated value.
- `<emit value="..."/>` remains supported for backward compatibility.
- The expression built-in `print(...values)` appends one output record. One argument is recorded as-is; multiple arguments are recorded as an array. It also returns the recorded value.

The host decides how to display `output`. For example, a CLI can write each record to stdout, while a web application can render it in a console panel.

## Conditions

```xml
<core>
  <if test="{{ score >= 90 }}">
    <then><print value="Excellent"/></then>
    <else><print value="Keep practising"/></else>
  </if>
  <switch value="{{ grade }}">
    <case value="A"><print value="Top grade"/></case>
    <case value="B"><print value="Good work"/></case>
    <default><print value="Try again"/></default>
  </switch>
</core>
```

- `if` evaluates its `test` expression and executes `then` or `else`.
- `switch` selects the first strictly equal `case`; `default` runs when no case matches.

## Loops

```xml
<core>
  <repeat count="{{ 3 }}"><print value="{{ index }}"/></repeat>
  <while test="{{ count < 5 }}">
    <set name="count" value="{{ count + 1 }}"/>
  </while>
  <for each="score" in="{{ scores }}">
    <print value="{{ score }}"/>
  </for>
</core>
```

- `repeat` runs a fixed non-negative integer number of times and exposes a local immutable `index`, starting at zero.
- `while` repeats while its `test` expression is truthy.
- `for` iterates an array and exposes the current item through the name in `each`.
- `break` exits the nearest loop.
- `continue` skips to the next iteration.
- Loops and recursive function calls are bounded by runtime step and call-depth limits.

## Functions

```xml
<core>
  <function name="add" returnType="number">
    <param name="a" type="number"/>
    <param name="b" type="number"/>
    <return value="{{ a + b }}"/>
  </function>
  <call name="add" result="answer">
    <arg value="{{ 20 }}"/>
    <arg value="{{ 22 }}"/>
  </call>
  <print value="{{ answer }}"/>
</core>
```

Functions use lexical closures, positional arguments, optional parameter/return types, and `return`. Calling a function with the wrong number of arguments is an error.

## Errors, modules, and host capabilities

- `try` with a following `catch` handles runtime errors.
- `throw` raises a CORE runtime error.
- `import` and `export` support module graphs through `runModules()`.
- `io` accesses only explicitly supplied host capabilities. CORE has no ambient filesystem, network, or process access.
- `namespace` groups named functions and values.

## Standard library

Expressions can use the built-in string, number, array, object, date, and type functions exported from `src/builtins.js` and `src/strings.js`. Examples include `strUpper`, `strLength`, `numRound`, `numSqrt`, `arrayLength`, `arrayIncludes`, `arraySlice`, `objectKeys`, `objectHas`, `dateToISO`, `dateDiff`, and `typeOf`. The native `print(...values)` output function is supplied by the runtime.

## Safety and execution model

CORE expressions use the dedicated safe expression evaluator, not JavaScript `eval()` or `Function()`. Runtime execution has configurable step and call-depth limits. Host functions and I/O capabilities must be passed explicitly. HTML/CSS/JavaScript foreign blocks are handled by the separate web compiler; the language runtime does not silently execute arbitrary foreign code.
