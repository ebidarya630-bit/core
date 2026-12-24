# CORE exception traces

CORE runtime errors expose structured language-level call information.

- `error.coreTrace` is an ordered array of function names, from the outermost active CORE call to the function where the error was raised.
- `error.coreStack` is a readable stack string, with the innermost frame first.
- Both synchronous and asynchronous runtimes attach these fields while preserving the original error code, message, and thrown value.

Example:

```js
try {
  run(source);
} catch (error) {
  console.log(error.code);
  console.log(error.coreStack);
}
```

Frames are attached once at the point where the error first crosses a CORE function boundary. Immutable thrown host values are preserved rather than rewritten.
