# AXT CORE

**CORE** is a tag-based programming language designed by **AXT** for web pages, user interfaces, and interactive widgets.

- Official extension: `.core`
- Syntax language: English
- Implementation language: JavaScript (ES modules)
- Current development version: **0.2.0**

## Project status

CORE 0.2.0 adds its first executable interpreter for logic tags: declarations, lexical scopes, arrays, objects, functions, return values, conditions, loops, and output collection. The parser, safe expression evaluator, and template interpolation remain available.

**Important:** visual/UI tags are not rendered yet. This release does not generate DOM, CSS, HTML, or JavaScript, and it does not yet provide browser events, state binding, animations, imports, or a package manager.

## Public APIs

- `tokenize(source)`, `parse(source)`, `validate(ast)`, `analyze(source)`
- `parseExpression(source)`, `evaluateExpression(ast, context)`
- `parseTemplate(source)`, `evaluateTemplate(template, context)`
- `new CoreRuntime(options)`, `run(source, options)`

## Runtime example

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

```js
import { run } from "@axt/core";

const result = run(source);
console.log(result.variables.total); // 30
console.log(result.output);          // [30]
```

Plain attribute text remains a string. Use `{{ expression }}` when a value should be evaluated as a number, boolean, variable, or expression.

## Development

Requires Node.js 20 or newer.

```bash
npm test
npm run check
```

## Roadmap

1. **0.1.x** Lexer, parser, AST, validation, expressions, templates
2. **0.2** Initial interpreter for logic tags
3. **0.3** Design schema, DOM rendering, and CSS generation
4. **0.4** Events, state, and HTML/CSS/JavaScript interoperability
5. **0.5** Multi-file projects and module resolution
6. **0.6** Package format and dependency management
7. **0.7** Animation and advanced UI features
8. **0.8** CLI, diagnostics, and developer tooling
9. **1.0** Stable public release

Roadmap items are planned until implemented and tested.

## License

No open-source license has been selected yet. All rights are reserved by default until AXT chooses and adds a license.

