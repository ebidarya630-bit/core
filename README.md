# AXT CORE

**CORE** is a tag-based programming language designed by **AXT** for building web pages, user interfaces, and interactive widgets.

- Official extension: `.core`
- Syntax language: English
- Implementation language: JavaScript (ES modules)
- Current development version: **0.1.2**

## Project status

CORE 0.1.2 includes a source-located lexer, structural parser, AST, root validator, and a standalone safe expression parser/evaluator. Text nodes and attribute values now retain parsed interpolation templates in the AST; the browser rendering/runtime bridge is still not implemented. The project does **not** yet render UI or compile to HTML/CSS/JavaScript.

Implemented APIs:
- `tokenize(source)`
- `parse(source)`
- `validate(ast)`
- `analyze(source)`
- `parseExpression(source)`
- `evaluateExpression(ast, context)`
- `parseTemplate(source)`
- `evaluateTemplate(template, context)`

The expression evaluator uses an explicit variable/function context and does not use JavaScript `eval()` or `Function()`.

## Repository structure

```text
.
├── src/
│   ├── lexer.js
│   ├── parser.js
│   ├── validator.js
│   ├── expression.js
│   ├── template.js
│   └── index.js
├── tests/
│   ├── core.test.js
│   ├── expression.test.js\n│   ├── template.test.js\n│   └── integration.test.js
├── examples/
│   ├── hello.core
│   └── expressions.core
├── docs/
│   ├── language-spec-0.1.md
│   └── grammar-0.1.1.ebnf
└── package.json
```

## Example CORE document

```xml
<core>
    <text>Hello, CORE!</text>
</core>
```

## Expression API example

```js
import { parseExpression, evaluateExpression } from "@axt/core";

const ast = parseExpression("{{ total * quantity }}");
const result = evaluateExpression(ast, {
  variables: { total: 12, quantity: 3 }
});

console.log(result); // 36
```

## Development

Requires Node.js 20 or newer.

```bash
npm test
npm run check
```

## Roadmap

1. **0.1.x** Lexer, parser, AST, structural validation, expression foundation
2. **0.2** Implement declarations, scopes, functions, and control-flow semantics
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
