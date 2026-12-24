# Changelog

## 0.2.0 - Initial CORE interpreter

- Added lexical environments, mutable and immutable declarations, arrays, and objects.
- Added lexical function closures, parameters, calls, and return values.
- Added conditional branches, array iteration, bounded repeat loops, and output emission.
- Added configurable execution-step limits, runtime errors, tests, and a draft runtime specification.
- Visual/UI tags remain inert; DOM rendering and CSS generation are not included.

## 0.1.2 - Template interpolation

- Added template parsing for literal text and `{{ expression }}` segments.
- Added safe template evaluation; a single expression preserves its value type, while mixed templates produce strings.
- Integrated parsed templates into text nodes and element attribute metadata in the structural AST.
- Added escaping for literal interpolation openers using `\\{{`.
- Added template and parser integration tests.

## 0.1.1 - Expression foundation

- Added a standalone expression lexer and Pratt parser.
- Added safe evaluation for literals, variables, own-property access, arithmetic, comparison, logical operators, unary operators, and explicitly registered named functions.
- Added source-located expression errors.
- Blocked prototype-related property access.
- Exported the expression APIs from the package entry point.
- Added expression tests, an example, and an EBNF grammar reference.

## 0.1.0 - Initial parser foundation

- Added the first CORE lexer.
- Added structural parser and AST.
- Added required-root validation.
- Added initial automated tests and documentation.
