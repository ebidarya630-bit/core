# MCI: Multi-language Code Improver

MCI is CORE's asynchronous formatter coordinator. It formats CORE structure and then delegates each selected embedded block to a real language formatter.

## Quick start

```xml
<core>
  <mci "all">
  <html><main><h1>Hello</h1></main></html>
  <css>.card{padding:16px;color:#222}</css>
  <javascript>const card={title:"CORE",active:true}</javascript>
  <php><?php $user=["name"=>"CORE"]; echo $user["name"]; ?></php>
  <sql>select id,name from users where active=true</sql>
  <toml>name="CORE"</toml>
</core>
```

- `<mci "all">` selects every embedded language block that has a registered formatter.
- `<mci "javascript">` selects only JavaScript blocks.
- `<mci "all"/>` is accepted too.
- Selection is case-insensitive.
- CORE structure is formatted on every run.
- MCI directives are removed from formatted output.

## Built-in formatter coverage

MCI 0.9.0 includes 43 canonical formatter entries:

| Family | Languages / CORE tags |
|---|---|
| Web markup and frameworks | HTML, Angular, Vue, Svelte, Astro, Jinja, Twig |
| Stylesheets | CSS, Less, SCSS |
| JavaScript ecosystem | JavaScript, JSX, Flow, TypeScript, TSX |
| Data and documentation | JSON, JSON5, JSONC, YAML, Markdown, MDX, GraphQL, TOML |
| Backend and systems | PHP, Java, Python, Rust, Ruby, Kotlin, Swift, Go, C, C++, C#, Objective-C, Lua, Bash/Shell, Dockerfile, Zig |
| Other | XML, SQL, Protocol Buffers, WGSL (WebGPU Shading Language) |

Common aliases include `js`, `mjs`, `cjs`, `ts`, `mts`, `cts`, `yml`, `md`, `gql`, `rs`, `sh`, `zsh`, `ps1`, `psm1`, `sol`, `svg`, and `xhtml`.

The CORE lexer also recognizes Dart, PowerShell, Perl, R, Scala, Elixir, Haskell, Properties, Solidity, and Assembly blocks. These are preserved unchanged, but they do not have bundled formatters in this release. Register a formatter for them through the API below. We do not label a language as formatter-connected until an actual formatter is installed and wired.

Python uses Ruff's WebAssembly formatter; Rust uses rustfmt compiled to WebAssembly; Go uses gofmt; C, C++, C#, and Objective-C use Clang-Format; Lua uses StyLua compiled to WebAssembly; Zig uses zig fmt compiled to WebAssembly; WGSL uses a dedicated WGSL formatter; Protobuf uses Clang-Format; Astro, Jinja, and Twig use the Web formatter's WASM engine; Ruby, Kotlin, and Swift use dedicated Scalar WebAssembly formatters. These adapters are loaded lazily when called. Some community plugins describe themselves as still under development. MCI catches formatter errors and leaves the affected source block unchanged, reporting the reason in `skipped`.

## JavaScript API

```js
import { formatMci, getMciLanguages, registerMciFormatter } from "@axt/core";

const result = await formatMci(source);
console.log(result.code);
console.log(result.formatted);
console.log(result.skipped);
console.log(getMciLanguages());
```

MCI is asynchronous because formatter engines may be asynchronous. It returns:

```js
{
  code: "formatted CORE source",
  formatted: ["html", "css", "javascript", "json", "sql"],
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

You can select languages through the API:

```js
const result = await formatMci(source, {
  languages: ["json", "css", "sql"],
  printWidth: 80,
  tabWidth: 2
});
```

If a language has no registered formatter, or a formatter rejects invalid source, MCI leaves that block unchanged and reports it in `skipped`.
