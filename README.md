# <img src="brand/core-logo.webp" width="220" alt="AXT CORE official logo">

# AXT CORE

**CORE** is a tag-based programming language designed by **AXT** for web pages, user interfaces, interactive widgets, and mixed-language projects.

- Official extension: `.xtcr` (legacy `.core` files remain supported)
- Syntax language: English
- Implementation language: JavaScript (ES modules)
- Current development version: **0.58.0**

## GitHub Linguist recognition

CORE is not yet included in GitHub Linguist. Its standalone MIT-licensed TextMate grammar is published and passes the official grammar compiler; the remaining major prerequisite is sufficient independent public usage of `.xtcr` files. We will not manufacture files or inflate counts. See the [Linguist readiness checklist](docs/github-linguist-readiness.md), [usage audit](docs/github-linguist-usage-audit.md), and [real-world adoption playbook](docs/linguist-adoption-playbook.md), and [sample provenance register](docs/linguist-sample-provenance.md).

## Official repository family

AXT CORE is maintained across three focused repositories: [core](https://github.com/ebidarya630-bit/core) is the language implementation and runtime, [axt-core-showcase](https://github.com/ebidarya630-bit/axt-core-showcase) contains applications and example programs, and [axt-core-grammar](https://github.com/ebidarya630-bit/axt-core-grammar) provides TextMate grammar and VS Code support. See the [repository family map](docs/repositories.md) for responsibilities and boundaries.

## Project profile

For a concise introduction to AXT CORE's purpose, identity, file extensions, current capabilities, and proposed GitHub language-bar color, see the [AXT CORE Project Profile](docs/project-profile.md).

## Browser Web Runtime (0.21.0)

CORE now has its first executable web-language bridge. `compileWeb(source)` extracts embedded `<html>`, `<css>`, and `<javascript>` / `<js>` blocks and produces a browser document. Repeated blocks are combined in source order. `renderWeb(source, { target })` mounts that document in an iframe sandboxed with `allow-scripts` but without `allow-same-origin`, so embedded JavaScript can interact with its own page but cannot access the parent page's DOM.

```js
import { renderWeb } from "@axt/core";

const app = document.querySelector("#app");
renderWeb(
  `<core>
    <html><h1 id="title">Hello CORE!</h1><button id="go">Click me</button></html>
    <css>h1 { color: goldenrod; }</css>
    <javascript>
      document.getElementById('go').onclick = () => {
        document.getElementById('title').textContent = 'CORE WORKS!';
      };
    </javascript>
  </core>`,
  { target: app }
);
```

`compileWeb` also works in Node.js because it only generates a document string. `renderWeb` requires a browser DOM and a target element. This release executes HTML fragments, CSS, and JavaScript blocks only. Other embedded languages are rejected by the web compiler; TypeScript is recognized by the parser but reports that a TypeScript compiler bridge is required. The iframe sandbox is an isolation boundary, not a complete security guarantee for untrusted code.


## GitHub Pages with CORE

The default website entry file is **`axtcore.xtcr`**. Write HTML, CSS, and JavaScript inside its CORE document, then run `npm run build:pages` to compile it into `dist/index.html`. A GitHub Actions workflow builds and deploys this static output to GitHub Pages when the entry file or compiler changes. GitHub Pages serves the generated HTML/CSS/JavaScript, not the raw `.xtcr` source. See the [GitHub Pages guide](docs/github-pages.md) for setup and current limitations.

## Embedded language blocks

CORE can contain source blocks from other languages. Their contents are opaque to the CORE parser, so markup, comparison operators, braces, indentation, and whitespace are preserved as written.

```xml
<core>
  <html>
    <main>
      <h1>Hello from HTML</h1>
      <p>This markup stays intact.</p>
    </main>
  </html>

  <css>
    main { font-family: sans-serif; }
  </css>

  <python>
def greet(name):
    return "Hello " + name
print(greet("CORE"))
  </python>

  <javascript>
    console.log("Hello from JavaScript");
  </javascript>
</core>
```

Recognized tags include HTML, CSS, JavaScript/JS, TypeScript/TS, JSX/TSX, Python/PY, Java, Kotlin, Swift, Go, Rust, C/C++, C#, PHP, Ruby, SQL, shell, PowerShell, Lua, Perl, R, Scala, Dart, Elixir, Haskell, GraphQL, JSON, YAML, TOML, XML, Markdown, and Dockerfile.

The parser stores each block as a `ForeignBlock` AST node with its language, exact source text, attributes, and source offset. The runtime exposes them in `result.foreignBlocks` in document order.

**Important:** the parser preserves all recognized embedded source. The browser Web Runtime executes HTML, CSS, and JavaScript blocks in a sandboxed iframe. Other languages remain preserved source and are not executed.

## MCI multi-language formatter

MCI is CORE's formatter coordinator. Add `<mci "all">` inside a CORE document to request formatting of every embedded language that has a registered formatter. Select one language with `<mci "json">`. MCI always formats CORE structure too.

```xml
<core>
  <mci "all">
  <json>{"name":"CORE","version":5}</json>
  <python>
def hello():
    print("Hello")
  </python>
</core>
```

The built-in MCI formatter registry now covers 42 language and markup formats, including HTML, Angular, Vue, Svelte, Astro, Jinja, Twig, CSS, Less, SCSS, JavaScript, JSX, Flow, TypeScript, TSX, JSON, JSON5, JSONC, YAML, Markdown, MDX, GraphQL, PHP, XML, Java, Python, Rust, Ruby, Kotlin, Swift, Go, C, C++, C#, Objective-C, Lua, Bash/Shell, Dockerfile, SQL, TOML, Zig, and Protocol Buffers. Dart, PowerShell, Solidity, Properties, Perl, R, Scala, Elixir, Haskell, Assembly, and WGSL remain preserved until a dedicated formatter is registered with `registerMciFormatter(language, formatter)`. The WASM-backed engines are loaded only when their language is selected, avoiding unnecessary startup cost. MCI returns `{ code, formatted, skipped }`, so unsupported or invalid blocks are reported instead of silently rewritten. `formatMci` is asynchronous and must be awaited.

```js
import { formatMci, registerMciFormatter } from "@axt/core";

const result = await formatMci(source);
console.log(result.code);
console.log(result.skipped);
```

## CORE formatter

CORE now includes `formatCore(source, options)`, a source formatter that normalizes tag indentation and layout. The default indentation is two spaces; use `{ indent: 4 }` for four spaces or `{ finalNewline: false }` to omit the final newline. Embedded foreign-language blocks are preserved verbatim so formatting CORE does not accidentally rewrite Python, HTML, CSS, or other embedded source. This release does not claim to format the internal syntax of every embedded language.

```js
import { formatCore } from "@axt/core";

const formatted = formatCore(source, { indent: 2 });
```

## Controlled host I/O (0.17.0)

CORE programs can request only capabilities explicitly supplied by the host. CORE itself has no ambient filesystem, network, or process access. The host passes a named `capabilities` registry to `run()`; each capability exposes only approved `read`, `write`, and/or `delete` handlers. A program requests an operation with `<io capability="settings" action="read" key="theme" result="theme"/>`. Writes also require a `value` attribute. An optional `result` attribute stores the handler result.

The host configures these handlers in JavaScript, for example: `run(source, { capabilities: { settings: { read: key => store.get(key) ?? null, write: (key, value) => store.set(key, value), delete: key => store.delete(key) } } })`.

Every operation is denied unless the host registered that exact handler. Capability names and keys are validated, accessor-backed registries are rejected without invoking getters, and host errors receive stable CORE error codes. The synchronous runtime rejects Promise-returning handlers with `CORE_ASYNC_CAPABILITY`; asynchronous I/O will require a future async execution API. This is a host-controlled bridge, not built-in filesystem or internet access.
## Asynchronous runtime (0.20.0)

Use `runAsync(source, options)` when a CORE program needs asynchronous host work. The async runtime supports Promise-returning host functions in expressions, async `read`/`write`/`delete` capability handlers, CORE functions that await nested calls, and an explicit `<await value="{{ loadData() }}" result="data"/>` tag. `run()` remains synchronous and continues to reject Promise-returning I/O handlers. Async operations are awaited in source order, errors can be handled with the existing `<try>` / `<catch>` structure, and the same execution-step and call-depth limits remain active.

```js
import { runAsync } from "@axt/core";

const result = await runAsync(
  '<core><await value="{{ fetchProfile(7) }}" result="profile"/><emit value="{{ profile.name }}"/></core>',
  { functions: { async fetchProfile(id) { return { id, name: "CORE user" }; } } }
);
console.log(result.output);
```

Async capabilities remain explicitly granted by the host; CORE does not gain ambient filesystem, network, or process access. The CLI `core run` command now awaits async programs as well.

## Native language feature expansion (0.32.0)

CORE now supports named `<lambda>` declarations, array/object destructuring through `<unpack>`, filtered array comprehensions, object comprehensions, and value/type pattern matching through `<match>`. These constructs run in both synchronous and asynchronous runtimes. See the [language feature guide](docs/language-features-0.32.md) for syntax, safety rules, and the remaining boundaries of this release.

## Current runtime

CORE 0.2 introduced variables, constants, arrays, objects, lexical scopes, functions, return values, conditions, `switch`/`case` selection, loops, structured error handling, and output collection. The runtime now also supports condition-controlled `<while test="{{ ... }}">` loops, `<break/>` and `<continue/>` loop control, a configurable function call-depth limit (default 100), validated execution budgets, and safe copying of host-provided variables/functions without invoking getters.

```xml
<core>
  <let name="total" value="{{ 0 }}"/>
  <array name="numbers">
    <item value="{{ 10 }}"/>
    <item value="{{ 20 }}"/>
  </array>
  <for each="number" in="{{ numbers }}">
    <set name="total" value="{{ total + number }}"/>
  </for>
  <emit value="{{ total }}"/>
</core>
```

```xml
<core>
  <let name="grade" value="A"/>
  <switch value="{{ grade }}">
    <case value="A"><emit value="Excellent"/></case>
    <case value="B"><emit value="Good"/></case>
    <default><emit value="Try again"/></default>
  </switch>
</core>
```
## Built-in function library (0.13.0, expanded in 0.16.0)

CORE expressions now include a safe built-in library for numeric calculations, arrays, type checks, conversions, and objects. Numeric helpers include `numAbs`, `numCeil`, `numFloor`, `numRound`, `numTrunc`, `numSqrt`, `numPow`, `numMin`, `numMax`, `numClamp`, and `numIsFinite`.

Array helpers include `arrayLength`, `arrayIncludes`, `arrayIndexOf`, `arraySlice`, `arrayConcat`, `arrayReverse`, `arrayUnique`, and `arrayAt`. The 0.16.0 expansion adds `range(start, end, step)`, `arrayChunk`, `arrayFlatten`, and `arrayCount`. Ranges are end-exclusive and limited to 10,000 generated items; flattening is bounded and all collection helpers avoid mutating their inputs.

Type and conversion helpers include `typeOf`, `isArray`, `isString`, `isNumber`, `isBoolean`, `isNull`, `isObject`, `toNumber`, `toInteger`, and `toBoolean`. Object helpers include `objectKeys`, `objectValues`, `objectHas`, `objectSize`, and `objectMerge`. Version 0.16.0 adds `objectEntries`, `objectPick`, and `objectOmit`. Numeric helpers now also include `numSign`, `numMod`, `numLog`, `numSin`, `numCos`, and `numTan`.

Date helpers added in 0.16.0 are `dateIsValid`, `dateToISO`, `dateAdd`, `dateDiff`, and `dateParts`. They use UTC semantics for predictable results and accept explicit units (`milliseconds`, `seconds`, `minutes`, `hours`, `days`). No implicit current-time or local-time dependency is introduced. Functions validate argument types, reject non-finite numeric inputs, avoid accessor properties, and block prototype-sensitive object keys. Host-provided functions may explicitly override a built-in with the same name. The library is exported as `CORE_BUILTIN_FUNCTIONS` from the package entry point and the `@axt/core/builtins` and `@axt/core/stdlib` subpaths.

```xml
<core>
  <let name="price" value="{{ numClamp(125, 0, 100) }}"/>
  <array name="scores">
    <item value="{{ 10 }}"/>
    <item value="{{ 20 }}"/>
    <item value="{{ 20 }}"/>
  </array>
  <emit value="{{ arrayUnique(scores) }}"/>
  <emit value="{{ typeOf(price) }}"/>
</core>
```

## Namespace system (0.15.0)

Use `<namespace name="...">...</namespace>` to group declarations in an isolated lexical scope. Namespace members are available through safe dot access in expressions, and namespace functions can be called as `math.add(1, 2)` or through the call tag's qualified name attribute (`<call name="math.add">`). Nested namespaces are supported. Namespace declarations are immutable bindings; members are not copied into the surrounding scope. Names must be safe identifiers, and forbidden prototype-sensitive path segments are rejected.

```xml
<core>
  <namespace name="math">
    <let name="answer" type="number" value="{{ 42 }}"/>
    <function name="double" returnType="number">
      <param name="value" type="number"/>
      <return value="{{ value * 2 }}"/>
    </function>
  </namespace>

  <let name="result" value="{{ math.double(math.answer) }}"/>
  <emit value="{{ result }}"/>
</core>
```

Namespace functions retain their lexical closures and participate in the same runtime step and call-depth limits as ordinary CORE functions. Namespace member access uses own data properties only; accessors are not executed. This feature organizes CORE symbols but does not yet provide cross-module namespace merging or dynamic namespace mutation.

## Type system (0.14.0)

CORE supports optional runtime type annotations on variables and function signatures. Use the `type` attribute on `<let>` and `<const>`, the `type` attribute on `<param>`, and `returnType` on `<function>`. Unannotated declarations remain dynamically typed.

Supported types are `any`, `undefined`, `null`, `boolean`, `number`, `integer`, `string`, `array`, `object`, and `function`. Union types use a pipe, such as `number|string`. The `number` type accepts integers and decimals; `integer` accepts safe integers only. Type checks run when values are declared, assigned, passed to typed parameters, and returned from typed functions. Mismatches raise `CORE_TYPE_MISMATCH`; unknown or malformed annotations raise `CORE_INVALID_TYPE`.

```xml
<core>
  <let name="score" type="number" value="{{ 98.5 }}"/>
  <function name="double" returnType="number">
    <param name="value" type="number"/>
    <return value="{{ value * 2 }}"/>
  </function>
  <call name="double" result="finalScore">
    <arg value="{{ score }}"/>
  </call>
  <emit value="{{ finalScore }}"/>
</core>
```

The public type utilities are exported from `@axt/core` and the `@axt/core/types` subpath: `CORE_TYPES`, `parseCoreType`, `coreTypeOf`, `matchesCoreType`, and `assertCoreType`.

## String system (0.12.0)

CORE now provides a small, explicit standard string library inside expressions. Built-ins include `str`, `strLength`, `strUpper`, `strLower`, `strTrim`, `strIncludes`, `strStartsWith`, `strEndsWith`, `strReplace`, `strReplaceAll`, `strSlice`, `strSplit`, and `strJoin`. String length, slicing, and splitting by an empty delimiter operate on Unicode code points. Search and replacement are literal, not regular-expression based. Invalid argument types are rejected rather than silently coerced.

String literals support newline, carriage return, tab, backspace, form feed, vertical tab, null, quote, backslash, and four-digit Unicode escapes. These escapes are decoded when CORE parses the expression, so `strLength` and other string functions receive the actual characters.

```xml
<core>
  <let name="message" value="{{ strUpper(strTrim('  hello core  ')) }}"/>
  <emit value="{{ strLength(message) }}"/>
  <emit value="{{ strReplace(message, 'CORE', 'WORLD') }}"/>
</core>
```

The standard functions are also exported as `CORE_STRING_FUNCTIONS` from the package entry point and `@axt/core/strings`.

## Error handling (0.11.0)

CORE supports structured error handling with `<try>`, `<catch name="error">`, and `<throw value="..."/>`. Place `<catch>` immediately after the closing `</try>` tag. A thrown value becomes a `CoreRuntimeError` with code `CORE_USER_THROW` and is available as `error.value`; `error.message` and `error.code` are also available. Runtime errors and host-function errors can be caught too. The catch variable is immutable and scoped to the catch branch. If no catch branch exists, the error propagates to the host.

```xml
<core>
  <try>
    <throw value="Something went wrong"/>
  </try>
  <catch name="problem">
    <emit value="{{ problem.message }}"/>
  </catch>
</core>
```

## Multi-file modules (0.10.0)

CORE supports asynchronous module loading through `runModules(source, options)`. Use `<import src="./math.xtcr" as="math"/>` directly inside `<core>` to import a module namespace, and `<export name="sum"/>` to expose a declared variable. Access exported values with expressions such as `math.sum`. Module resolution is explicit and host-controlled through `resolveModule(specifier, importerId)`, which returns source text or `{ id, source }`; CORE does not read arbitrary files or access the network by itself. Canonical IDs are used for caching and circular-dependency detection. Import aliases must be unique, and imports/exports must be direct children of `<core>`.

```js
import { runModules } from "@axt/core";

const result = await runModules(entrySource, {
  entryId: "app.xtcr",
  resolveModule: async (specifier, importerId) => ({
    id: "math.xtcr",
    source: mathModuleSource
  })
});
```

```xml
<core>
  <import src="./math.xtcr" as="math"/>
  <emit value="{{ math.sum }}"/>
</core>
```

```xml
<core>
  <let name="sum" value="{{ 20 + 22 }}"/>
  <export name="sum"/>
</core>
```

## Package system (0.18.0)

CORE 0.18 introduces a metadata-first package manager. A package manifest is JSON with a lowercase package name, a stable `MAJOR.MINOR.PATCH` version, optional `coreVersion`, and a `dependencies` object. Dependency ranges support exact versions, caret (`^`), tilde (`~`), minimum (`>=`), and wildcard (`*`) constraints. Prerelease versions and remote registry access are intentionally not supported yet.

Example manifest:

```json
{
  "name": "@axt/my-app",
  "version": "1.0.0",
  "coreVersion": "^0.18.0",
  "dependencies": {
    "@axt/math": "^1.2.0",
    "@axt/ui": "~2.1.0"
  }
}
```

Use the exported package utilities to validate a manifest and resolve dependencies against a registry supplied by the host:

```js
import { parseCorePackage, resolveCorePackages } from "@axt/core";

const app = parseCorePackage(manifestText);
const lock = resolveCorePackages(app, packageRegistry);
```

The resolver selects the highest compatible stable version from each supplied package list, follows transitive dependencies, and returns deterministic lock data containing exact selected versions. Missing packages, incompatible constraints, dependency cycles, unsafe accessor-backed input, and oversized graphs produce stable `CorePackageError` codes. When two dependency paths require incompatible versions of the same package, resolution fails explicitly rather than silently choosing one.

This release resolves package metadata only. It does not download code, run install scripts, access the network, or automatically execute package contents. Registry transport and package execution remain explicit host responsibilities.

## CLI and interactive REPL (0.19.0)

CORE includes a Node.js command-line interface. Install the package, then use `core run app.xtcr` to execute a file, `core check app.xtcr` to parse and validate without running it, `core format app.xtcr` to print formatted source (add `--write` to update the file), and `core package check core.package.json` to validate a package manifest. Run `core repl` for an interactive session, `core --help` for commands, and `core --version` for the installed version. The CLI requires Node.js 20 or newer. It reads files only when a CLI command explicitly requests a file; CORE programs still receive no ambient filesystem or network access.

```sh
npm install
npm link
core run examples/hello.xtcr
core check examples/hello.xtcr
core format examples/hello.xtcr --write
core repl
```

## Public APIs

- `tokenize(source)`, `parse(source)`, `validate(ast)`, `analyze(source)`
- `parseExpression(source)`, `evaluateExpression(ast, context)`
- `parseTemplate(source)`, `evaluateTemplate(template, context)`
- `formatCore(source, options)`, `formatMci(source, options)`, `registerMciFormatter(language, formatter)`, `getMciLanguages()`
- `compileWeb(source)`, `renderWeb(source, options)` for browser output
- `new CoreRuntime(options)`, `run(source, options)`, `runModules(source, options)` (options: `maxSteps` default 10,000, `maxCallDepth` default 100, `variables`, `functions`, `capabilities`)
- `parseCorePackage(manifest)`, `satisfiesCoreVersion(version, range)`, `resolveCorePackages(rootManifest, registry, options)`

Requires Node.js 20 or newer. Run `npm test` and `npm run check`.

## Development roadmap

Completed milestones:

1. **0.10.0** Module and import system
2. **0.11.0** Structured error handling
3. **0.12.0** String function library
4. **0.13.0** General built-in function library
5. **0.14.0** Type system and type validation
6. **0.15.0** Namespaces and qualified symbol access

7. **0.16.0** Expanded standard library
8. **0.17.0** Controlled I/O through explicit host capabilities

9. **0.18.0** Package system and dependency management

10. **0.19.0** CORE CLI and interactive REPL

11. **0.20.0** Async runtime and asynchronous host capabilities

Next planned milestones:

12. **0.21.0** Browser Web Runtime for HTML, CSS, and JavaScript

Planned milestones are not considered complete until implemented, documented, and tested.

## License

AXT CORE is released under the [MIT License](LICENSE). See the [file-extension migration guide](docs/file-extension-migration.md) for moving existing projects from `.core` to the official `.xtcr` suffix.


## GitHub Codespaces

You can open this repository in a browser-based VS Code environment and start writing CORE without installing Node.js locally. Open the repository, choose **Code** → **Codespaces** → **Create codespace on main**, and wait for dependencies to install. See [the Codespaces guide](docs/github-codespaces.md) for run commands and editor tasks. GitHub Codespaces usage and included hours depend on your GitHub plan.


## Official editor support

The repository includes an early VS Code language extension under [`vscode-extension/`](vscode-extension/). It provides `.xtcr` syntax highlighting (and legacy `.core` compatibility), snippets, bracket pairing, indentation rules, and an optional **CORE Mint** dark theme using the brand color **#08FFC8**. See the [extension setup guide](vscode-extension/README.md). It is not yet published to the Visual Studio Marketplace.

CORE's requested GitHub language-bar color is also **#08FFC8**. GitHub's language statistics use the central Linguist language registry; repository-level `.gitattributes` can remap files only to languages already known to Linguist. A dedicated CORE entry and its color therefore require an upstream Linguist contribution and acceptance. CORE is not in that registry yet, and the public-usage threshold and grammar-vendoring requirements are not yet met. See the [CORE Linguist readiness plan](docs/github-linguist-readiness.md) and [extension collision audit](docs/github-linguist-usage-audit.md), plus [Linguist's language definitions](https://github.com/github-linguist/linguist/blob/main/lib/linguist/languages.yml), and [override documentation](https://github.com/github-linguist/linguist/blob/main/docs/overrides.md).


## CORE application gallery

The main repository now includes a maintained collection of practical, runnable CORE applications under [examples/apps/](examples/apps/). Start with the [application catalog](examples/apps/README.md). Each app uses the 0.21 browser runtime and is covered by automated validation and compilation tests in [tests/applications.test.js](tests/applications.test.js).


### CORE-native web and visual vocabulary (0.43.0)

The native web authoring runtime now includes semantic `coreWeb...` builders for page structure, text, forms, disclosures, progress, and media, plus `corePaint...` builders for responsive sizing, spacing, borders, shadows, motion, columns, ratios, filters, and outlines. These are CORE built-ins with validated inputs. Direct XTCR declarative syntax and the `imp(...)` header are still being developed separately.


### CORE-native web and visual vocabulary (0.44.0)

The web foundation now includes semantic picture/media, time, meter, definition-list, and address builders, alongside dedicated CORE layout presets for positioning, display, typography, overflow, responsive rules, transitions, grid areas, and flex items. See [native HTML and CSS capabilities](docs/native-html-css.md) for the full list.


### CORE-native forms and design system (0.46.0)

CORE 0.46 adds validated text, email, number, choice, range, date, and file controls; grouped form actions, error messages, validation descriptors, and serializable form-state descriptors. The design layer adds named breakpoints, fluid typography, containers, themes, palettes, spacing/type scales, focus rings, and elevation presets. These are structured CORE authoring APIs; browser-side state/event execution and direct declarative XTCR syntax are still separate milestones.


### CORE-native interaction vocabulary (0.47.0)

CORE 0.47 adds validated UI action, event, and state descriptors plus accessible builders for toggles, tabs, accordions, toast messages, tooltips, menus, and popovers. These are semantic structures and descriptors, not yet a live browser event dispatcher or state renderer.


### CORE-native CSS behavior vocabulary (0.48.0)

CORE 0.48 adds validated pseudo-state and pseudo-element rules, media/container/reduced-motion query builders, keyframe and animation presets, transition presets, scroll snapping, grid auto-flow, text wrapping, and color-scheme controls. CSS output is generated through CORE's structured rule and value validators.


### CORE-native semantic HTML and accessibility (0.49.0)

CORE 0.49 expands its semantic HTML vocabulary with headings, buttons, images, ordered/unordered lists, breadcrumbs, cards, badges, callouts, dividers, skip links, visually-hidden content, and blockquotes. All builders use CORE's safe HTML tree and validated URL/attribute handling.


### CORE-native form input coverage (0.50.0)

CORE 0.50 expands native form controls with password, search, telephone, URL, color, time, month, week, and local date-time inputs, plus hidden fields, submit/reset buttons, and required markers. The generic `coreWebInputField` only accepts an explicit allowlist of browser input types.


### CORE-native typography and CSS control vocabulary (0.51.0)

CORE 0.51 adds validated typography, text transformation, list and border styles, box sizing, object positioning, scrolling, pointer/user selection, visibility, stacking order, and outline offset controls.


### CORE-native structured tables and semantic text (0.52.0)

CORE 0.52 adds table cells, scoped header cells, captions, head/body/foot sections, complete data-table composition, and semantic text elements for abbreviations, keyboard input, sample output, variables, ruby annotations, word breaks, and line breaks.


### CORE-native grid and flex layout controls (0.53.0)

CORE 0.53 adds validated flex sizing/order/alignment, grid auto tracks and named template areas, and combined place-items/place-content controls.


### CORE 0.54 component safety hardening

This maintenance release fixes class-token composition for cards, skip links, and visually-hidden content, and ensures hidden, submit, and reset controls retain their semantic input/button types even when caller attributes include conflicting values.


### CORE-native modern CSS authoring (0.55.0)

CORE 0.55 adds typed CSS custom-property registration, scoped style blocks, and starting-style rules. These are generated from validated CORE inputs and structured CSS rules, not raw CSS source fragments.


### CORE 0.56: advanced web platform primitives

CORE 0.56 expands modern CSS pagination, counters, scroll timelines, view transitions, and anchor positioning, alongside HTML source, canvas, image maps, data elements, slots, and templates. Inputs are validated and generated from structured CORE values.


### CORE 0.57: typography and semantic HTML

CORE 0.57 expands layout containment, scroll behavior, OpenType and variable-font typography, masking and clipping, plus semantic builders for international text, revisions, disclosure summaries, option groups, and ruby annotations.


### CORE-native web authoring expansion (0.58.0)

CORE 0.58 adds 24 CSS authoring controls covering scroll snapping, text decoration, masks, multi-column layout, fragmentation, scrollbars, writing modes, and text rendering. It also adds six HTML builders for inline semantics, no-script fallbacks, and line-control elements. All new APIs are registered, exported, documented, and covered by regression tests.


### CORE web authoring expansion (0.59.0)

The 0.59 release adds 26 CSS controls for advanced typography, bidirectional text, font variants, hyphenation, and multi-column layout, plus 13 HTML builders for definition lists, figures, accessible embedded content, object parameters, and explicit heading levels. The APIs are registered in the CORE web expression registry and covered by tests.
