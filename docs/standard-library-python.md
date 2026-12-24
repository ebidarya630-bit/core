# CORE Standard Library: Python-inspired foundation

This document is the central inventory for CORE's general-purpose language features. The first implementation phase is intentionally focused on programming-language and standard-library capabilities. HTML, CSS, DOM, browser UI, and web-framework features belong to a later phase and are out of scope here.

CORE is not Python syntax translated into tags. It is an independent tag-based language that adopts useful ideas from Python and gives them CORE-native names, semantics, runtime behavior, safety limits, tests, and documentation.

## Current language foundation

The runtime already provides variables and constants, typed declarations, expressions and operators, native output, conditionals, switch branches, counted/array/conditional loops, loop control, functions, returns, arrays, objects, imports/exports, namespaces, exceptions, async execution, host capabilities, and execution/call-depth limits.

## Existing standard-library modules

| Area | Existing CORE APIs |
|---|---|
| Numeric | `numAbs`, `numCeil`, `numFloor`, `numRound`, `numTrunc`, `numSqrt`, `numPow`, `numMin`, `numMax`, `numClamp`, `numMod`, `numLog`, `numSin`, `numCos`, `numTan` |
| Types and conversion | `typeOf`, `isArray`, `isString`, `isNumber`, `isBoolean`, `isNull`, `isObject`, `toNumber`, `toInteger`, `toBoolean` |
| Arrays | `arrayLength`, `arrayIncludes`, `arrayIndexOf`, `arraySlice`, `arrayConcat`, `arrayReverse`, `arrayUnique`, `arrayAt`, `arrayChunk`, `arrayFlatten`, `arrayCount`, `range` |
| Objects | `objectKeys`, `objectValues`, `objectHas`, `objectSize`, `objectEntries`, `objectPick`, `objectOmit`, `objectMerge` |
| Strings | `str`, `strLength`, `strUpper`, `strLower`, `strTrim`, `strIncludes`, `strStartsWith`, `strEndsWith`, `strReplace`, `strReplaceAll`, `strSlice`, `strSplit`, `strJoin` |
| Dates | `dateIsValid`, `dateToISO`, `dateAdd`, `dateDiff`, `dateParts` |

## Python-inspired CORE additions in this release

Implemented in `src/python-stdlib.js`, exported as `CORE_PYTHON_INSPIRED_FUNCTIONS`, and available in both synchronous and asynchronous runtimes.

### Mathematics

- `mathFactorial(n)`
- `mathGcd(...integers)`
- `mathLcm(...integers)`
- `mathHypot(...numbers)`
- `mathLog(value, base?)`
- `mathLog2(value)`, `mathLog10(value)`, `mathExp(value)`
- `mathDegrees(radians)`, `mathRadians(degrees)`
- `mathIsInteger(value)`, `mathIsEven(integer)`, `mathIsOdd(integer)`

### Strings

- `strCapitalize(value)`, `strTitle(value)`
- `strCount(value, search)`, `strFind(value, search)`, `strRFind(value, search)`
- `strReverse(value)`, `strRepeat(value, count)`
- `strPadStart(value, width, fill?)`, `strPadEnd(value, width, fill?)`
- `strIsAlpha(value)`, `strIsDigit(value)`, `strIsAlnum(value)`, `strIsWhitespace(value)`

### Sequences

- `arraySum(values)`, `arrayProduct(values)`, `arrayAverage(values)`
- `arrayFirst(values)`, `arrayLast(values)`
- `arrayEnumerate(values, start?)`, `arrayZip(left, right)`
- `arrayCompact(values)`, `arraySorted(values)`

### Dictionaries

- `dictGet(object, key)`, `dictGetDefault(object, key, fallback)`
- `dictFromEntries(pairs)`, `dictUpdate(object, patch)`

## Example

```xml
<core>
  <array name="scores">
    <item value="{{ 12 }}"/>
    <item value="{{ 18 }}"/>
    <item value="{{ 20 }}"/>
  </array>

  <let name="average" value="{{ arrayAverage(scores) }}"/>
  <let name="total" value="{{ arraySum(scores) }}"/>

  <print value="{{ strTitle('core standard library') }}"/>
  <print value="{{ mathFactorial(5) }}"/>
  <print value="{{ average }}"/>
  <print value="{{ total }}"/>
</core>
```

## Safety and semantics

- Built-ins validate argument types instead of silently coercing arbitrary values.
- Array helpers reject sparse arrays and accessor-backed elements.
- Dictionary helpers read own data properties only and reject prototype-sensitive keys.
- Helpers that conceptually transform arrays return new arrays and do not mutate caller-owned inputs.
- Potentially expensive operations have explicit upper bounds.
- No ambient filesystem, process, network, or console access is introduced by this library.
- The same standard-library functions are available to the sync and async runtimes.

## Remaining Python-inspired roadmap

The following are planned, not claimed as implemented:

1. Class/object model: classes, instances, constructors, methods, inheritance, properties, encapsulation, polymorphism, static/class methods.
2. Iteration protocol: iterators, generators, lazy iteration, and generator control.
3. Functional tools: first-class CORE function values, map/filter/reduce, sorting keys, and callbacks.
4. Context management: deterministic resource scopes and cleanup.
5. Decorator-like function metadata and wrappers.
6. Rich exception taxonomy, chained causes, and structured tracebacks.
7. File and path APIs through explicitly granted host capabilities.
8. JSON parsing/serialization, CSV, and safe text/binary codecs.
9. Regular expressions with bounded execution.
10. Package manager and standard module import conventions.
11. Type aliases, generic/container types, and richer static checking.
12. Concurrency primitives, task groups, cancellation, and async iteration.

These are language/runtime work items. They must be implemented and tested before being described as supported CORE features.

## Phase boundary

This phase completes CORE as a general-purpose language first. Web-specific features such as HTML templates, CSS styling, DOM access, browser events, routing, and UI components are deliberately postponed until the general-purpose language and standard library are substantially complete.
