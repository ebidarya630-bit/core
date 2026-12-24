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

The grammar is JSON and can be loaded by TextMate-compatible editors. Run `node test/validate.mjs` from this directory to validate JSON structure, required scopes, and regular-expression compilation.

## Linguist publication note

GitHub Linguist vendors grammar **repositories**, not individual files. This directory is a prepared source package inside the main AXT CORE repository; it is not yet a standalone grammar repository and must be published separately before `script/add-grammar` can consume it. Keep this package focused on the grammar and its license when publishing it as its own public repository.
