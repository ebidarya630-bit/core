# Changelog

## 0.1.1 - Expression foundation

- Added a standalone expression lexer and Pratt parser.
- Added safe evaluation for literals, variables, own-property access, arithmetic, comparison, logical operators, unary operators, and explicitly registered named functions.
- Added source-located expression errors.
- Blocked prototype-related property access.
- Exported the expression APIs from the package entry point.
- Added expression tests, an example, and an EBNF grammar reference.
- Clarified that expression interpolation is not yet integrated into CORE document rendering.

## 0.1.0 - Initial parser foundation

- Added the first CORE lexer.
- Added structural parser and AST.
- Added required-root validation.
- Added initial automated tests and hello-world example.
- Added project README and draft language specification.
