# CORE Language Specification 0.1.0 (Draft)

**Language:** AXT CORE  
**File extension:** `.core`  
**Syntax family:** Tag-based, XML-like  
**Status:** Initial parser foundation

## 1. Document structure

Every valid CORE source document has exactly one root element named `core`.

```xml
<core>
    <text>Hello, CORE!</text>
</core>
```

The root element is case-sensitive. `<CORE>` is not equivalent to `<core>`.

## 2. Elements

Elements use opening and closing tags:

```xml
<text>Hello</text>
```

Empty elements may use the self-closing form:

```xml
<background color="blue"/>
```

Tag names begin with an ASCII letter or underscore and may then contain letters, digits, underscores, and hyphens.

## 3. Attributes

Attributes use quoted string values. Both single and double quotes are accepted. Attribute names must be unique within an element.

```xml
<text color="white" size='24px'>Hello</text>
```

Attribute values are strings at the lexical layer. Typed values and expression interpolation are reserved for a later specification.

## 4. Whitespace and text

Whitespace between structural tokens does not affect parsing. Text nodes preserve their original source characters. Whitespace normalization for rendering will be specified by the runtime and standard library.

## 5. Comments

```xml
<!-- This is a CORE comment -->
```

Comments are retained in the AST and may be discarded by production compilation.

## 6. Initial AST

The parser produces a Program node containing Element, Text, and Comment nodes. Element nodes contain a name, an attribute map, children, self-closing flag, and source location.

## 7. Diagnostics

Syntax errors include a line and column. The initial validator checks the required root element and rejects non-whitespace text outside it.

## 8. Not implemented yet

The following are design targets, not implemented features in 0.1.0:

- Expression parser and interpolation
- Variables, constants, arrays and objects
- Functions, conditions and loops
- DOM rendering and CSS generation
- Events and state management
- Imports and package management
- HTML/CSS/JavaScript compiler output

These features must not be described as implemented until code and tests exist.