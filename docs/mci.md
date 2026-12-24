# MCI: Multi-language Code Improver

MCI is CORE's formatting coordinator. Place a directive inside a CORE document:

```xml
<core>
  <mci "all">
  <json>{"project":"CORE","version":5}</json>
  <python>
def greet(name):
    print("Hello, " + name)
  </python>
</core>
```

- `<mci "all">` selects every embedded language block.
- `<mci "json">` selects only JSON blocks.
- The self-closing spelling `<mci "all"/>` is also accepted.
- CORE structure is formatted regardless of the selected embedded languages.

## JavaScript API

```js
import { formatMci, registerMciFormatter } from "@axt/core";

const result = formatMci(source);
console.log(result.code);
console.log(result.formatted);
console.log(result.skipped);
```

Register a formatter for a language:

```js
const unregister = registerMciFormatter("python", source => {
  // Call a real Python formatter here and return its formatted source.
  return source;
});
```

A formatter must be synchronous and return a string. The callback receives the embedded source and an options object containing the canonical language name.

## Safety and current coverage

The built-in formatter registry currently includes JSON. Other languages are not guessed or rewritten. They are reported in `skipped` until a formatter is registered. If a formatter throws or returns a non-string value, MCI leaves that block unchanged and reports the reason.

MCI does not execute embedded code. It only formats source text. For production-quality formatting, connect language-specific formatters such as Prettier for supported web languages or a dedicated formatter for Python, Rust, and other languages.

## Result shape

```js
{
  code: "formatted CORE source",
  formatted: ["json"],
  skipped: [
    {
      language: "python",
      reason: "No MCI formatter is registered for this language."
    }
  ]
}
```
