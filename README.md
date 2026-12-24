# AXT CORE

**CORE** is a tag-based programming language designed by **AXT** for building web pages, user interfaces, and interactive widgets.

- Official extension: `.core`
- Syntax language: English
- Initial implementation: JavaScript (ES modules)
- Current version: 0.1.0 foundation

## Project status

CORE is under active development. Version 0.1.0 establishes the first lexer, parser, structural validator, AST model, and automated tests. It does **not** yet render UI or compile to HTML/CSS/JavaScript.

## Repository structure

```text
.
├── src/
│   ├── lexer.js
│   ├── parser.js
│   ├── validator.js
│   └── index.js
├── tests/
│   └── core.test.js
├── examples/
│   └── hello.core
├── docs/
│   └── language-spec-0.1.md
└── package.json
```

## Example

```xml
<core>
    <text>Hello, CORE!</text>
</core>
```

## Development

Requires Node.js 20 or newer.

```bash
npm test
npm run check
```

## Roadmap

1. **0.1** Lexer, parser, AST, structural validation
2. **0.2** Design schema and CSS generation
3. **0.3** Expressions, variables, functions and interactions
4. **0.4** HTML/CSS/JavaScript interoperability
5. **0.5** Multi-file projects and module resolution
6. **0.6** Package format and dependency management
7. **0.7** Animation and advanced UI features
8. **0.8** CLI, diagnostics and developer tooling
9. **1.0** Stable public release

Roadmap items are planned until implemented and tested.

## License

No open-source license has been selected yet. All rights are reserved by default until AXT chooses and adds a license.