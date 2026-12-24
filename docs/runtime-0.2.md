# CORE Runtime Specification 0.2.0 (Draft)

**Status:** Initial interpreter implementation. The runtime executes the logic tags documented here; visual tags remain inert until the renderer milestone.

## Runtime API

- `new CoreRuntime(options)`: creates an isolated interpreter.
- `runtime.evaluate(sourceOrAst, initialVariables)`: returns `{ variables, output, steps }`.
- `run(source, options)`: convenience API; supports `options.variables`, `options.functions`, and `options.maxSteps`.
- `CoreRuntimeError`: runtime failure with a source offset.

## Declarations and values

```xml
<core>
  <let name="count" value="{{ 2 + 3 }}"/>
  <const name="limit" value="10"/>
  <set name="count" value="{{ count * 2 }}"/>
  <array name="scores"><item value="{{ 10 }}"/><item value="{{ 20 }}"/></array>
  <object name="user"><property name="name" value="Ava"/></object>
</core>
```

- `let` declares a mutable binding; `const` declares an immutable binding.
- `set` updates an existing mutable binding in the nearest enclosing lexical scope.
- `array` contains `item value` children; `object` contains `property name/value` children.
- Prototype-sensitive object property names are rejected.

## Functions and control flow

```xml
<core>
  <function name="add"><param name="a"/><param name="b"/><return value="{{ a + b }}"/></function>
  <call name="add" result="answer"><arg value="{{ 20 }}"/><arg value="{{ 22 }}"/></call>
  <if test="{{ answer == 42 }}"><then><emit value="CORE works"/></then><else><emit value="Try again"/></else></if>
  <repeat count="{{ 3 }}"><emit value="{{ index }}"/></repeat>
  <for each="score" in="{{ scores }}"><emit value="{{ score }}"/></for>
</core>
```

Functions capture their declaration environment (lexical scope). Arguments are positional and must match parameter count. `return` exits the current function. `if` selects `then` or `else`. `repeat` creates a local immutable `index`, starting at zero. `for` iterates arrays and creates a local immutable item binding. `emit` appends a value to the runtime output list.

## Safety and limitations

The configurable execution-step limit defaults to 10,000. Expressions continue to use the safe evaluator, not JavaScript `eval()` or `Function()`. This version does not support asynchronous execution, nested object mutation, break/continue, language-level exception handling, or arbitrary JavaScript execution. Visual elements are inert: DOM rendering, CSS generation, browser events, and HTML/CSS/JavaScript compilation are later milestones.
