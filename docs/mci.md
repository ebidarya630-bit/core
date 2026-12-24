# MCI: Multi-language Code Improver

MCI is CORE's formatter coordinator. Put one of these directives inside a CORE document:

```xml
<core>
  <mci "all">
  <html><main><h1>Hello</h1></main></html>
  <css>.card{padding:16px;color:#222}</css>
  <javascript>const card={title:"CORE",active:true}</javascript>
  <json>{"project":"CORE","version":6}</json>
</core>
```

- `<mci "all">` selects every embedded language block that has a registered formatter.
- `<mci "javascript">` selects only JavaScript blocks.
- `<mci "all"/>` is accepted too.
- Selection is case-insensitive.
- CORE structure is formatted on every run.
- MCI directives are removed from the formatted output.

## Built-in formatter coverage

MCI uses Prettier 3 for these embedded languages:

| Language | CORE tags / aliases |
|---|---|
| HTML | `html` |
| CSS | `css` |
| JavaScript | `javascript`, `js`, `mjs`, `cjs` |
| JSX | `jsx` |
| TypeScript | `typescript`, `ts` |
| TSX | `tsx` |
| JSON | `json` |
| YAML | `yaml`, `yml` |
| Markdown | `markdown`, `md` |
| GraphQL | `graphql` |

Python, Rust, Java, SQL, XML, and the other recognized CORE foreign blocks are preserved unchanged unless a formatter is registered for them. This is deliberate: MCI never guesses at a language's syntax or risks corrupting source code.

## JavaScript API

```js
import { formatMci, registerMciFormatter } from "@axt/core";

const result = await formatMci(source);
console.log(result.code);
console.log(result.formatted);
console.log(result.skipped);
```

MCI is asynchronous because formatters can be asynchronous. It returns:

```js
{
  code: "formatted CORE source",
  formatted: ["html", "css", "javascript", "json"],
  skipped: [
    {
      language: "python",
      reason: "No MCI formatter is registered for this language."
    }
  ]
}
```

## Register another language formatter

A formatter can be synchronous or asynchronous. It receives the exact embedded source and an options object with the canonical language name. It must return a string.

```js
const unregister = registerMciFormatter("python", async source => {
  // Call a Python formatter in your own environment.
  return await runPythonFormatter(source);
});

// Later, remove this registration:
unregister();
```

Custom formatters are integrations. CORE does not execute embedded Python, Rust, or other foreign code as part of formatting.

## Formatting options

MCI passes compatible options through to Prettier:

- `tabWidth` or CORE's `indent`
- `useTabs`
- `printWidth`
- `singleQuote`
- `semi`
- `trailingComma`
- `endOfLine`

You can also select languages through the API:

```js
const result = await formatMci(source, {
  languages: ["json", "css"],
  printWidth: 80,
  tabWidth: 2
});
```

If a language has no registered formatter, or a formatter rejects invalid source, MCI leaves that block unchanged and reports it in `skipped`.
