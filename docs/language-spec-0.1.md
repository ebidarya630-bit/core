# CORE Language Specification 0.1.2 (Draft)

**Language:** AXT CORE  
**Primary extension:** `.xtcr`  
**Legacy extension:** `.core` (backward compatibility only)  
**Syntax:** Tag-based, XML-like  
**Implementation status:** Lexer, structural parser, root validator, safe expression parser/evaluator, and template interpolation integration implemented.

## 1. Document structure

A valid CORE document has exactly one root element named `core`. The root is case-sensitive.

```xml
<core>
  <text>Hello, CORE!</text>
</core>
```

## 2. Elements and attributes

Elements use matching opening and closing tags, or self-closing syntax. Names start with an ASCII letter or underscore and may contain letters, digits, underscores, and hyphens. Attribute values must be single- or double-quoted. Duplicate attributes are syntax errors.

## 3. Whitespace, text, and comments

Text nodes preserve source characters. Structural whitespace is tokenized as text and is not silently rewritten by the parser. Rendering whitespace rules remain a runtime concern. Comments use `<!-- ... -->` and are retained in the AST.

## 4. Expressions 0.1.1

The expression module is available through `parseExpression(source)` and `evaluateExpression(ast, context)`. An expression may optionally be wrapped in `{{ ... }}`.

Supported values: finite numbers, quoted strings, `true`, `false`, `null`, identifiers, and safe own-property access.

Supported operators, from low to high precedence:

1. `||`
2. `&&`
3. `== != === !==` (all equality operators use strict equality semantics)
4. `> >= < <=`
5. `+ -`
6. `* / %`
7. Unary `! + -`
8. Property access and named function calls

Parentheses may group expressions. Function calls are permitted only by name and resolve exclusively through the host-provided `context.functions` map. Variables resolve through `context.variables` (or the context object itself when no variables map is supplied). Prototype-related properties `__proto__`, `prototype`, and `constructor` are forbidden.

The evaluator is an interpreter over a CORE expression AST. It does not use JavaScript `eval()` or `Function()`.

## 5. Template interpolation 0.1.2

Text nodes and attribute values may contain interpolation segments written as `{{ expression }}`. Literal interpolation openers can be escaped as `\\{{`. The template parser produces text and expression segments. A template containing exactly one expression preserves the evaluated value type; mixed templates produce strings. Interpolation is now represented in the document AST for text nodes and attributes. DOM rendering and context/state lifecycle are still not implemented.

## 6. Public API

- `tokenize(source)`: produces source-located lexical tokens.
- `parse(source)`: produces the structural Program AST.
- `validate(ast)`: validates the document root.
- `analyze(source)`: parses and validates a document.
- `parseExpression(source)`: parses a standalone expression.
- `evaluateExpression(ast, context)`: safely evaluates a parsed expression with explicit variables and functions.
- `parseTemplate(source)`: parses text and attribute interpolation segments.
- `evaluateTemplate(template, context)`: evaluates a parsed template.

## 7. Not implemented yet

The following remain planned and are not represented as implemented features:

- Variables, constants, arrays, objects, and lexical scopes as language declarations
- Function declarations, return, conditions, and loops as CORE tags
- DOM rendering, design system, and CSS generation
- Events, state management, animations, and API access
- HTML/CSS/JavaScript bridge and full compiler
- Imports, package manager, CLI, and IDE tooling

Each feature will receive a dedicated specification, implementation, and tests before being marked complete.