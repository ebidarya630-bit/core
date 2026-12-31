# CORE language basics

CORE is an English, tag-based programming language. Source files use the official `.xtcr` extension. The conventional entry file is `axtcore.xtcr`.

## Document root

Every source file has exactly one `<core>...</core>` root.

## Variables and output

```xml
<core>
  <let name="count" value="3"/>
  <set name="count" value="{{ count + 1 }}"/>
  <emit value="{{ count }}"/>
</core>
```

`let` declares a variable, `set` updates an existing variable, and `emit` adds a value to program output. Expressions use double braces. Values that are not wrapped in double braces are evaluated as JavaScript literals or expressions by the reference runtime.

## Conditions

```xml
<core>
  <let name="score" value="92"/>
  <if test="{{ score >= 60 }}">
    <emit value="'Passed'"/>
  </if>
</core>
```

## Comments

XML-style comments are supported:

```xml
<core>
  <!-- This is a CORE comment. -->
  <emit value="'Hello'"/>
</core>
```

## Embedded web languages

`html`, `css`, `javascript`, and `js` blocks are preserved as web source and can be compiled with the CORE web command.

## Runtime boundary

The reference runtime evaluates expressions using Node.js VM contexts. It is designed for local development with trusted source, not as a security sandbox for running hostile programs. Applications that execute third-party CORE source must isolate execution at the operating-system or service boundary.
