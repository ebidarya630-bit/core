# Generators, async iterators, and task groups

## Lazy generators

Declare a generator with `<generator>` and suspend it with `<yield>`:

```xml
<core>
  <array name="numbers">
    <item value="{{ 2 }}"/>
    <item value="{{ 4 }}"/>
    <item value="{{ 6 }}"/>
  </array>
  <generator name="triples">
    <for each="number" in="{{ numbers }}">
      <yield value="{{ number * 3 }}"/>
    </for>
    <return value="complete"/>
  </generator>
  <let name="stream" value="{{ triples() }}"/>
  <emit value="{{ iterNext(stream) }}"/>
  <emit value="{{ iterCollect(stream) }}"/>
</core>
```

Synchronous generators implement the CORE iterator protocol and can be consumed with `iterNext`, `iterTake`, and `iterCollect`. Async generators use the async iterator protocol and can be consumed with `asyncIterNext` and `asyncIterCollect`.

Generator execution is lazy: the body advances only when `next` is requested. The current generator subset supports declarations, assignments, calls, conditionals, array-based `for` loops, output, yield, and return. Async generators additionally support `await`. Unsupported tags and loop forms raise explicit errors rather than silently running incorrectly.

## Async iterator helpers

- `asyncIterCreate(array)`
- `asyncIterFrom(iterator)`
- `asyncIterNext(iterator)`
- `asyncIterMap(iterator, callback)`
- `asyncIterFilter(iterator, callback)`
- `asyncIterTake(iterator, count)`
- `asyncIterCollect(iterator, limit = 10000)`

Mapping and filtering callbacks are CORE functions and may themselves be asynchronous. Collection is bounded.

## Structured task groups

`asyncTaskGroup([taskA, taskB, ...])` runs CORE functions concurrently. Every task must accept one parameter, an `AbortSignal`. Results preserve declaration order. If a task rejects, the group aborts its shared signal, waits for sibling tasks to settle, and then rethrows the original failure.

Tasks that perform cancellable host work should pass the signal to that host operation and respond to its abort event. Cancellation is cooperative; the runtime cannot forcibly stop arbitrary host code.
