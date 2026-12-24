# Getting started with AXT CORE

This guide uses the current public JavaScript implementation of AXT CORE. New source files should use `.xtcr`.

## Requirements

- Node.js 20 or newer
- npm
- A browser for the optional web-rendering example

## Install

Install directly from the public Git repository:

```sh
npm install github:ebidarya630-bit/core
```

The package name is `@axt/core`.

## Your first CORE program

Create `hello.xtcr`:

```xml
<core>
  <let name="message" value="Hello from AXT CORE!"/>
  <emit value="{{ message }}"/>
</core>
```

## Analyze and run CORE logic

Create `hello.mjs`:

```js
import { analyze, run } from "@axt/core";
import { readFile } from "node:fs/promises";

const source = await readFile("./hello.xtcr", "utf8");

const analysis = analyze(source);
if (!analysis.valid) {
  console.error(analysis.diagnostics);
  process.exitCode = 1;
} else {
  const result = run(source);
  console.log(result.output);
}
```

Run it:

```sh
node hello.mjs
```

The runtime evaluates CORE logic tags and returns collected output. Use the API documentation and runtime specification for supported tags, expressions, options, and execution limits.

## Build a web document

A CORE web document can contain HTML, CSS, and JavaScript blocks:

```xml
<core>
  <html>
    <main>
      <h1 id="heading">Hello CORE!</h1>
      <button id="change">Change text</button>
    </main>
  </html>
  <css>
    body { font-family: sans-serif; padding: 2rem; }
    button { padding: .6rem 1rem; }
  </css>
  <javascript>
    document.getElementById("change").addEventListener("click", () => {
      document.getElementById("heading").textContent = "It works!";
    });
  </javascript>
</core>
```

In a browser application:

```js
import { renderWeb } from "@axt/core";

const response = await fetch("/hello.xtcr");
if (!response.ok) throw new Error("Could not load the CORE document");

const source = await response.text();
renderWeb(source, { target: document.querySelector("#app") });
```

The web runtime compiles HTML, CSS, and JavaScript blocks and mounts them in a sandboxed iframe. `renderWeb` requires a browser DOM and a target element. `compileWeb` can generate the document string without mounting it.

## Format source

```js
import { formatCore, formatMci } from "@axt/core";

const coreFormatted = formatCore(source, { indent: 2 });
const allFormatted = await formatMci(coreFormatted);
console.log(allFormatted.code);
console.log(allFormatted.skipped);
```

The CORE formatter normalizes CORE structure. MCI delegates embedded blocks only to languages with registered formatters; unsupported or invalid blocks are reported in `skipped` and are not silently rewritten.

## Important execution and security boundaries

- Recognized embedded languages are not all executable. The browser bridge currently executes HTML, CSS, and JavaScript only.
- TypeScript is recognized, but web compilation requires a TypeScript compiler bridge.
- Other embedded language blocks can be preserved as source without being executed.
- CORE does not provide ambient filesystem, network, or process access. Host I/O must be explicitly granted through capabilities.
- The iframe sandbox is an isolation boundary, not a complete security guarantee for untrusted code. Do not run untrusted source in a privileged host environment.

## Next steps

- [Full documentation index](README.md)
- [Language specification](language-spec-0.1.md)
- [Runtime specification](runtime-0.2.md)
- [MCI formatter guide](mci.md)
- [GitHub Pages guide](github-pages.md)
- [GitHub Linguist readiness](github-linguist-readiness.md)

For runnable projects, see the [AXT CORE Showcase](https://github.com/ebidarya630-bit/axt-core-showcase).
