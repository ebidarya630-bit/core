# AXT CORE TextMate Grammar

MIT-licensed TextMate grammar for the AXT CORE language, using the `source.core` scope and the primary `.xtcr` extension.

## Included highlighting

- CORE opening, closing, and self-closing tags
- Tag attributes and quoted values
- `<!-- ... -->` comments
- `{{ ... }}` expression interpolation, operators, literals, identifiers, and function calls
- The special `<mci "language">` selector syntax
- Embedded HTML, CSS, and JavaScript/JS blocks delegated to their standard TextMate scopes

The embedded-language scopes reflect the currently supported browser bridge. Other foreign-language blocks are preserved by CORE but are not claimed as browser-executable by this grammar.

## Validation

Run:

```sh
npm test
```

This validates the grammar JSON, required repository entries, and regular-expression compilation.

## GitHub Linguist

This is the standalone public grammar repository intended for use with GitHub Linguist's documented `script/add-grammar` workflow. The grammar is MIT-licensed and its primary file extension is `.xtcr`.

Repository: https://github.com/ebidarya630-bit/axt-core-grammar
Language implementation: https://github.com/ebidarya630-bit/core

The grammar provides syntax highlighting only. It does not implement or replace the CORE parser, interpreter, or browser runtime.
