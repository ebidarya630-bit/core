## 0.61.0 - Motion, transforms, and semantic content

- Added 25 CSS helpers for transitions, animation controls, 3D transforms, and text emphasis.
- Added 16 semantic HTML builders for search, disclosure, ruby, definitions, inline code, quotations, and related content.
- Fixed the 0.60 SVG stroke-width test expectation and registered all 0.60 APIs in the CORE web-authoring registry.
- Added validation, exports, documentation, and regression tests.

## 0.60.0 - Typography and SVG graphics

- Added 30 CSS helpers for advanced font controls, text wrapping, SVG fill/stroke, opacity, baselines, and paint order.
- Added 2 semantic HTML builders for ruby parentheses and inline quotations.
- Added allowlist and numeric-range validation, registry entries, public exports, documentation, and regression tests.

## 0.59.0 - Typography and embedded HTML

- Added 26 CSS helpers for text decoration, bidi, font variants, wrapping, hyphenation, initial letters, and advanced multi-column layout.
- Added 13 HTML builders for definition structures, figure captions, iframe/embed/object/param, and h1-h6.
- Added accessible iframe title enforcement, URL safety validation, registry entries, public exports, documentation, and regression tests.

## 0.58.0 - Web layout, scrolling, and text-flow controls

- Added 24 CSS helpers for interaction styling, scroll snapping, text decoration, shapes, masks, columns, fragmentation, scrollbars, writing modes, and text rendering.
- Added 6 HTML builders for span/dfn/no-script elements and void line-control elements.
- Added allowlist validation, CSS safety checks, registry entries, public exports, and regression tests.

## 0.57.0 - Typography, containment, and semantic HTML\n\n- Added 12 CSS helpers for containment, scrolling, typography, masks, and clipping.\n- Added 10 HTML builders for hgroup, bidirectional text, citations, revisions, disclosure, option groups, and ruby annotations.\n- Added validation and regression tests.\n\n## 0.56.0 - Advanced CSS and HTML primitives\n\n- Added 9 modern CSS authoring helpers for page rules, counter styles, scroll timelines, view transitions, and anchor positioning.\n- Added 7 HTML builders for source, canvas, image maps, data, slots, and templates.\n- Added regression tests for validation, output, and unsafe URL rejection.\n- Fixed scoped CSS boundary serialization from CORE 0.55.\n\n## 0.55.0 - Modern CSS authoring\n\n- Added typed CSS custom-property registration through `corePaintProperty`.\n- Added scoped CSS blocks with `corePaintScope` and entry-state rules with `corePaintStartingStyle`.\n- Added regression coverage for grammar, property-name, and structured-rule validation.\n\n## 0.45.0 - CORE native controls, data structures, and design vocabulary

- Added 15 semantic builders for video/audio, dialog, search, data lists, output, fieldsets, option groups, structured tables, column groups, and safe SVG primitives.
- Added 18 visual design builders for color, backgrounds, spacing, grid placement, flex flow, alignment, image fitting, typography, text behavior, transforms, and reduced-motion preferences.
- Registered and exported the new APIs with regression tests for rendering, invalid inputs, and safe SVG composition.

## 0.44.0 - CORE semantic media and layout expansion

- Added 11 semantic content and media builders, including responsive picture sources, captions tracks, meter, time, definition lists, and address content.
- Added 15 visual layout builders for positioning, display, opacity, depth, overflow, typography, line clamping, grid areas, flex items, backdrop filters, responsive rules, transitions, and isolation layers.
- Registered and exported all 26 capabilities with validation and regression coverage.\n\n## 0.43.0 - CORE-native semantic web and visual vocabulary\n\n- Added 23 semantic web structure, text, form, disclosure, progress, and media built-ins under the `coreWeb` vocabulary.\n- Added 13 visual composition built-ins under the `corePaint` vocabulary for sizing, spacing, borders, motion, filters, columns, ratios, and shadows.\n- Registered the new capabilities in the CORE runtime and exported them from the package entry point.\n- Added regression tests for safe composition, URL validation, CSS value validation, and built-in registration.\n- Fixed a duplicate renderer declaration that prevented the previous web-authoring syntax check from passing.\n\n## 0.42.0 - Expanded native HTML and CSS authoring

- Added HTML fragments, semantic element helpers, safe class and ID utilities, list and table builders.
- Added CSS variables, calculations, important values, media/supports/container queries, layers, keyframes, font-face, nested rule groups, transitions, gradients, grid and flex presets.
- Registered the expanded APIs as CORE runtime functions and exported them from the package entry point.
- Added regression coverage for HTML safety, CSS serialization, responsive rules, animation and layout helpers.
- The `imp(...)` language import header is a separate upcoming compiler/runtime feature; these HTML/CSS APIs do not pretend to implement that syntax.

## 0.41.0 - Native HTML and CSS foundations

- Added immutable structured HTML nodes, safe text and attribute escaping, boolean attributes, void-element validation, and HTML5 document generation.
- Added structured CSS rules, camelCase property normalization, CSS serialization, and basic injection guards.
- Added regression tests and documentation for the first native HTML/CSS authoring APIs.
- These APIs are host-library primitives; direct XTCR syntax integration and the `<imp...>` module loader remain future work.

## 0.40.0 - Native web platform kernel

- Added URL parsing and query parameter utilities.
- Added named and wildcard route matching.
- Added normalized requests, validated headers, safe cookie parsing, and validated response records.
- Exported native web platform APIs and documented the 25-domain, 500-capability target.
- Added regression tests for web platform primitives.

# Changelog

## 0.39.0 - Patterns, exceptions, and file capabilities

- Added recursive nested array/object destructuring through JSON-shaped `pattern` definitions in `<unpack>`.
- Added custom thrown error names and codes, plus structured catch metadata for error name, message, value, CORE trace, and stack.
- Expanded explicitly granted host I/O capabilities with `list`, `stat`, and `mkdir` operations in synchronous and asynchronous runtimes.
- Added regression coverage for nested patterns, custom errors, and opt-in file/folder operations.


## 0.38.0 - Generators and asynchronous concurrency

- Added lazy synchronous and asynchronous CORE generator functions with resumable `yield` values and return values.
- Added asynchronous iterator creation, wrapping, mapping, filtering, taking, stepping, and bounded collection.
- Added structured async task groups that run CORE tasks concurrently and abort sibling tasks after a failure.
- Added tests for generator resumption, async iterator pipelines, task ordering, and sibling cancellation.
- Generator bodies currently support declarations, assignments, calls, conditionals, array-based `for` loops, output, await (async generators), yield, and return; unsupported control constructs fail explicitly.


## 0.37.0 - CORE exception traces

- Added ordered CORE function call frames to synchronous and asynchronous runtime errors.
- Exposed `coreTrace` as a structured frame list and `coreStack` as readable CORE stack text.
- Added regression tests for nested synchronous and asynchronous failures.


## 0.36.0 - Common string and sequence helpers

- Added native string case conversion, prefix/suffix and containment checks, splitting, joining, and literal replacement.
- Added array reversal, stable uniqueness, and bounded-depth flattening.
- Added validation and edge-case tests for empty separators, mixed join values, and flatten depth limits.


## 0.34.0 - Static class fields

- Added static data fields declared with `<field static="true">`.
- Static fields initialize once when the class is declared and are available through the class namespace.
- Static field initializers support asynchronous expressions in the async runtime.
- Added safe-name and metadata-collision validation plus sync/async tests.

# Changelog

## 0.33.0 - Static class methods

- Added static methods declared with `static="true"` on CORE class methods.
- Static methods are available from the class namespace without constructing an instance.
- Added sync and async runtime support, safe member validation, tests, and documentation.

## 0.32.0 - Native language constructs

- Added named lambda declarations as first-class CORE function values.
- Added safe array/object destructuring with optional rest bindings.
- Added filtered array and object comprehensions with bounded execution.
- Added strict value/type pattern matching with scoped immutable bindings.
- Implemented matching behavior in synchronous and asynchronous runtimes.
- Added feature tests and a dedicated syntax/safety guide.

## 0.31.3 - Runtime and CI corrections

- Added explicit output handling for `<print>` and `<println>` in the async runtime.
- Made bounded iterator collection reject output that exceeds its requested limit.
- Updated release metadata and corrected a test that compared a null-prototype dictionary with a plain object.
- Removed a stale hard-coded CLI version expectation.

## 0.31.1 - Iterator export syntax fix

- Corrected the standard-library export closure detected by CI before the test stage.


## 0.31.0 - Native data, byte, and lazy iterator expansion

- Added runtime value inspection and strict primitive conversions.
- Added non-mutating array operations and safe dictionary construction/update helpers.
- Added byte-array, hexadecimal, Base64, and UTF-8 conversion utilities.
- Added stateful lazy range, take, enumerate, and zip iterators with bounded collection.
- Added tests and documented the remaining distinction between lazy iterators and language-level generators.


## 0.30.0 - Native finally blocks

- Added sibling `<finally>` blocks after optional `<catch>` blocks.
- Guaranteed finalizer execution on success, handled errors, unhandled errors, and catch-handler failures.
- Defined error and control-flow precedence when the finalizer itself fails or transfers control.
- Added matching synchronous and asynchronous runtime behavior.

## 0.29.0 - Native variable declarations and updates

- Added uninitialized mutable declarations with `<let>` and `<var>`.
- Required initial values for immutable `<const>` declarations.
- Added `<unset>` with lexical-scope resolution and constant protection.
- Added `<update>` operations and `<increment>` / `<decrement>` shorthand.
- Mirrored semantics across synchronous and asynchronous runtimes, including type enforcement and division-by-zero checks.

## 0.28.0 - Random, itertools and collections

- Added seeded random generation, choice, and sampling.
- Added finite chain, repeat, count, product, combinations, permutations, and grouping helpers.
- Added counter summaries, immutable deque operations, binary search, and min-heap helpers.
- Added bounds for combinatorial result growth and tests for the new APIs.

## 0.27.0 - Native context managers

- Added `<using>` resource blocks using class `enter()` and `exit(error)` methods.
- Added deterministic cleanup on normal completion and exceptions, including optional exception suppression.
- Added sync and async context manager support with awaited enter/exit methods in async runtime.
- Added tests for cleanup, suppression, async resources, and invalid manager objects.

## 0.26.0 - Native function decorators

- Added named wrapper decorators through the `decorator` attribute on function declarations.
- Decorated functions preserve their original parameter contract and invoke the wrapper with the original function plus call arguments.
- Added synchronous and asynchronous decorator execution and validation for wrapper signatures.
- Added tests for wrapped return values, async wrappers, and invalid decorator signatures.

## 0.25.0 - First-class functions and functional collections

- Enabled CORE function values as callbacks for higher-order collection operations.
- Added map, filter, reduce, find, every, some, and flat-map operations.
- Added synchronous and asynchronous callback execution with array and step limits.
- Added tests for callback parameters, reduction edge cases, and awaited async callbacks.

## 0.24.0 - Native object-oriented programming

- Added native class declarations, per-instance fields, constructors, instance methods, and single inheritance.
- Added instance creation with constructor arguments, method calls through object namespaces, and safe mutation of existing fields.
- Added matching synchronous and asynchronous runtime support, including awaited async constructor work.
- Added tests for class instances, inherited methods, per-instance state, constructors, method dispatch, and async behavior.

## 0.23.0 - General-purpose standard library expansion

- Added native mathematics, combinatorics, descriptive statistics, string, encoding, set, sequence, and dictionary utilities.
- Added defensive JSON parsing/serialization, CSV parsing/serialization, bounded regex helpers, UTC date/time utilities, and finite iterators.
- Registered the expanded standard library in both synchronous and asynchronous CORE runtimes.
- Exported `CORE_STANDARD_LIBRARY` and added the `@axt/core/standard-library` package subpath.
- Added focused tests and documented which deeper Python language features still need dedicated runtime work.

## 0.22.0 - Native Output Statements

- Added the native `<print>` and `<println>` output statements.
- Added the `print(...values)` CORE expression built-in.
- Kept `<emit>` fully compatible as the existing output statement.
- Expanded runtime documentation and tests for output behavior.


## 0.21.0 - Browser Web Runtime

- Added `compileWeb()` to combine embedded HTML, CSS, and JavaScript into a browser document.
- Added `renderWeb()` to mount CORE web applications in a sandboxed iframe.
- Added source-order handling for repeated web-language blocks.
- Explicitly rejects non-web execution and reports that TypeScript needs a compiler bridge.
- Added browser-runtime compilation, mounting, and guardrail tests.


## 0.20.0 - Asynchronous runtime

- Added `runAsync()` and `AsyncCoreRuntime` for Promise-aware program execution.
- Added async expression and template evaluation with awaited host function calls.
- Added async host capability support and the explicit `<await>` tag.
- Preserved synchronous `run()` behavior and explicit host permission boundaries.
- Added async runtime, error-handling, function, and capability tests.


## 0.19.0 - CORE CLI and interactive REPL

- Added `core run`, `core check`, `core format`, and `core package check` commands.
- Added an interactive REPL with multiline CORE submissions and built-in help/exit commands.
- Added `--help` and `--version`, readable source diagnostics, and optional in-place formatting.
- Registered the `core` executable and added CLI integration tests.
- Preserved the runtime's explicit host-capability security model; file access belongs to explicit CLI commands.


## 0.18.0 - Package system and dependency management

- Added validated JSON package manifests with stable semantic versions and dependency declarations.
- Added exact, caret, tilde, minimum, and wildcard version-range matching.
- Added deterministic transitive dependency resolution and lockfile data generation from host-provided registries.
- Added explicit errors for missing packages, version conflicts, dependency cycles, unsafe input, and graph limits.
- Exported package utilities and added manifest, range, resolver, and safety tests.
- Kept registry transport and package execution under explicit host control; no implicit network or install scripts.


## 0.17.0 - Controlled host I/O

- Added an explicit host-provided capability registry for CORE runtime I/O.
- Added `<io>` read, write, and delete operations with host-granted per-operation permissions.
- Added key validation, stable error codes, accessor-safe registry ingestion, and host-error wrapping.
- Rejected Promise-returning handlers in the synchronous runtime rather than silently accepting incomplete operations.
- Added capability integration, denial, validation, and safety tests.


## 0.15.0 - Namespace system

- Added isolated `<namespace>` scopes with safe identifier validation.
- Added nested namespace support and own-member namespace objects.
- Added namespace-qualified expression calls and qualified `<call name="...">` calls.
- Preserved lexical closures and existing runtime limits for namespace functions.
- Added accessor-safe namespace traversal and namespace integration tests.


## 0.14.0 - Type system

- Added optional type annotations for variables, function parameters, and function return values.
- Added built-in types for any, undefined, null, booleans, numbers, integers, strings, arrays, objects, and functions.
- Added union type annotations such as `number|string`.
- Enforced types at declaration, assignment, function-call, and function-return boundaries.
- Added stable error codes for invalid type declarations and type mismatches.
- Exported the type catalog and type utility functions; added runtime and safety tests.


## 0.13.0 - Built-in function library

- Added numeric helpers for rounding, powers, ranges, min/max, and finite-number checks.
- Added non-mutating array utilities for slicing, joining arrays, reversing, uniqueness, lookup, and indexing.
- Added explicit type predicates and strict number/integer/boolean conversions.
- Added safe object inspection and merging without invoking getters or accepting prototype-sensitive keys.
- Exported `CORE_BUILTIN_FUNCTIONS` and added runtime, safety, and host-override tests.

## 0.12.0 - String system

- Added a standard string library for conversion, Unicode-aware length/slicing, case conversion, trimming, searching, replacement, splitting, and joining.
- Added strict argument validation and literal (non-regex) search/replace semantics.
- Expanded string literal escapes with control characters and four-digit Unicode escapes.
- Exported `CORE_STRING_FUNCTIONS` and added runtime/module integration tests.

## 0.11.0 - Structured error handling

- Added `<try>` followed by `<catch name="...">` for scoped error recovery.
- Added `<throw value="..."/>` with `CORE_USER_THROW` and preserved thrown values.
- Exposed safe `message`, `code`, and `value` fields to catch blocks.
- Added tests for nested catches, uncaught errors, runtime errors, and catch-scope isolation.

## 0.10.0 - Multi-file modules

- Added asynchronous `runModules()` with explicit host-provided module resolution.
- Added `<import src="..." as="...">` module namespaces and `<export name="...">` declarations.
- Added module caching, duplicate-alias checks, safe module IDs, and circular dependency detection.
- Fixed `break` propagation so it exits only the nearest `repeat` loop.

## Unreleased

## 0.54.0 - HTML component safety hardening

- Fixed class merging for cards, skip links, and visually-hidden content.
- Locked hidden-field, submit-button, reset-button, and required-marker semantic attributes against conflicting caller values.
- Added regression tests for attribute precedence and class composition.


## 0.53.0 - Grid and flex layout completion pass

- Added 11 CSS helpers for flex sizing/order, self-alignment, grid auto tracks, named template areas, and place-items/place-content.
- Added strict numeric, keyword, and rectangular grid-row validation.
- Registered all new APIs in the CORE expression registry and package exports with regression tests.


## 0.52.0 - Structured HTML tables and semantic text

- Added 14 builders for accessible table composition and semantic inline text/line-break elements.
- Added strict header-scope validation and structured table section checks.
- Registered all new APIs in the CORE expression registry and package exports with regression tests.


## 0.51.0 - Expanded CSS typography and layout controls

- Added 15 validated CSS helpers for font families/weights, line height, text transform/indent, list and border styles, box sizing, object position, scrolling, pointer events, user selection, visibility, z-index, and outline offset.
- Registered all new APIs in the CORE expression registry and package exports with regression tests.


## 0.50.0 - Expanded native form controls

- Added 14 APIs for validated input types, hidden fields, submit/reset actions, and required markers.
- Added a generic `coreWebInputField` with an explicit input-type allowlist and accessible label association.
- Registered all new APIs in the CORE expression registry and package exports with regression tests.


## 0.49.0 - Semantic HTML and accessibility components

- Added 13 semantic HTML builders for headings, buttons, images, lists, breadcrumbs, cards, badges, callouts, dividers, skip links, visually-hidden text, and blockquotes.
- Reused the safe CORE HTML tree, escaping, URL validation, and attribute validation.
- Registered all 13 APIs in the CORE expression registry and package exports with regression tests.


## 0.48.0 - Native CSS behavior and motion

- Added validated state/pseudo-element rules and media, container, and reduced-motion query builders.
- Added keyframe/animation and transition presets plus scroll snap, grid auto-flow, text wrapping, and color-scheme controls.
- Registered all 12 APIs in the CORE expression registry and package exports with regression tests.


## 0.47.0 - Native interaction vocabulary

- Added validated UI action, event, and state descriptors.
- Added accessible semantic builders for toggles, tabs, accordions, toast messages, tooltips, menus, and popovers.
- Registered all ten APIs in the CORE expression registry and package exports, with behavior and safety tests.
- Kept browser event dispatch and live state rendering as future runtime work.

## 0.46.0 - Native forms and design-system primitives

- Added validated text, email, number, checkbox, radio, choice-group, range, date, and file controls.
- Added form grouping/actions, accessible error messages, validation-rule descriptors, and serializable form-state descriptors.
- Added named responsive breakpoints, fluid typography, container presets, theme tokens, palettes, spacing/type scales, focus rings, and elevation presets.
- Registered all 24 APIs in the CORE expression registry and package exports; added focused safety and behavior tests.



- Added `<switch value="{{ ... }}">` with strict `case` matching and an optional `default` branch.
- Implemented and tested `<break/>` and `<continue/>` across `for`, `while`, and `repeat`, scoped to the nearest loop.

- Added `<break/>` and `<continue/>` for loop control, with errors outside loops and function-boundary isolation.

- Added condition-controlled `<while test="{{ ... }}">` loops to the CORE interpreter.
- Added a configurable function call-depth limit to prevent runaway recursion.
- Validated runtime resource-limit options and hardened host-function/initial-variable ingestion against accessor properties.
- Added stable error codes to CORE runtime errors.

## 0.9.0

- Added lazy WebAssembly formatting for Zig.
- Added Protocol Buffers formatting through the existing Clang-Format WASM engine.
- Extended CORE foreign-block recognition, aliases, formatter registry tests, and MCI documentation.
- Updated the release version to 0.9.0.

## 0.8.0

- Added lazy WebAssembly formatting for Lua through StyLua.
- Added Astro, Jinja, and Twig template formatting through the web formatter engine.
- Extended CORE foreign-block recognition, aliases, and integration tests for all four languages.
- Updated the MCI language catalog and release version to 0.8.0.

## 0.7.0

- Expanded built-in MCI coverage with Prettier plugins for PHP, XML, Java, shell, SQL, Svelte, and TOML.
- Added built-in parser mappings for Angular, Vue, Less, SCSS, Flow, JSON5, JSONC, and MDX.
- Added lazy WebAssembly formatters for Python (Ruff), Rust (rustfmt), Ruby, Kotlin, Swift, Go (gofmt), C/C++/C#/Objective-C (Clang-Format).
- Added aliases for common extensions and language names.
- Expanded the CORE lexer foreign-block registry so newly supported languages are actually parsed as opaque blocks.
- Added integration tests for the new formatter plugins and language registry.

## 0.6.0

- Replaced the JSON-only formatter with an asynchronous MCI coordinator.
- Added Prettier 3 formatters for HTML, CSS, JavaScript, JSX, TypeScript, TSX, JSON, YAML, Markdown, and GraphQL.
- Added compact directive support for `<mci "all">` and language-specific selections.
- MCI directives are parsed structurally and removed from formatted output.
- Added safe formatter registration for synchronous and asynchronous language formatters.
- Unsupported languages and formatter errors are reported without changing embedded source.
- CI now installs declared dependencies before syntax checks and tests.

# Changelog

## 0.5.0

- Added MCI multi-language formatting coordinator.
- Added positional directive syntax: `<mci "all"/>` and language-specific selections.
- Added formatter registration API for language integrations.
- Added built-in JSON formatter.
- Reports unsupported languages and formatter errors without modifying their source.
- Retains the CORE structural formatter and embedded-language source preservation.

# Changelog

## 0.4.0 - CORE formatter foundation

- Added `formatCore(source, options)` for consistent CORE tag indentation and layout.
- Added configurable indentation and final-newline behavior.
- Preserved embedded foreign-language code verbatim during CORE formatting.
- Added formatter tests and public package exports.
- This formatter does not reformat the internal syntax of embedded languages.

## 0.3.0 - Embedded language blocks

- Added opaque embedded-language blocks for common languages and aliases.
- Preserved embedded source text verbatim, including markup, operators, whitespace, and indentation.
- Added `ForeignBlock` AST nodes and ordered `result.foreignBlocks` runtime metadata.
- Added tests for HTML, Python, CSS, JavaScript, aliases, and unclosed blocks.
- Embedded source is preserved, not executed; language runtimes and browser rendering are future work.

## 0.2.0 - Initial CORE interpreter

- Added lexical environments, mutable and immutable declarations, arrays, and objects.
- Added lexical function closures, parameters, calls, and return values.
- Added conditional branches, array iteration, bounded repeat loops, and output emission.
- Added configurable execution-step limits and runtime errors.

## 0.1.x - Parser and expression foundation

- Added the lexer, structural parser, AST, validation, safe expressions, templates, and integration tests.
