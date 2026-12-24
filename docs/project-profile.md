# AXT CORE — Project Profile

> A concise introduction to the AXT CORE language and the identity proposed for its GitHub language listing.

## Identity

| Field | Project definition |
|---|---|
| Official name | **AXT CORE** |
| Short name | **CORE** |
| Creator / organization | **AXT** |
| Category | Tag-based programming language |
| Primary file extension | `.xtcr` |\n| Default website entry file | `axtcore.xtcr` |
| Legacy file extension | `.core` (backward compatibility in the editor) |
| Root element | `<core> ... </core>` |
| TextMate scope | `source.core` |
| Proposed GitHub Linguist color | **`#08FFC8`** (mint / vivid turquoise) |
| Repository | https://github.com/ebidarya630-bit/core |

The color above is the project's requested identity for a future Linguist language definition. It is **not** a claim that GitHub has accepted CORE or assigned this color.

## What is AXT CORE?

AXT CORE is a tag-based programming language designed to organize program logic and combine it with source blocks from other languages in one structured document. Its syntax uses explicit tags, attributes, and expressions.

A minimal structural example:

```xml
<core>
  <let name="message" value="Hello from CORE!"/>
  <emit value="{{ message }}"/>
</core>
```

New source files should use the `.xtcr` extension. Existing `.core` files remain supported by the repository's VS Code extension for compatibility.

## Why was it created?

CORE aims to provide one structured language environment for:

- expressing program logic with readable, tag-based syntax;
- building web experiences through embedded HTML, CSS, and JavaScript blocks;
- keeping mixed-language source blocks together in a single document;
- supporting reusable runtime features such as variables, functions, conditions, loops, modules, and controlled host capabilities;
- providing a consistent foundation for editor tooling, formatting, and future language integrations.

## What can it do today?

The repository contains a JavaScript implementation with a parser, runtime, CLI tooling, formatting support, and a browser web-runtime bridge.

The browser bridge currently compiles CORE documents containing HTML, CSS, and JavaScript blocks into a document and can render it in a sandboxed iframe. The repository's default website entry point is `axtcore.xtcr`; a GitHub Actions workflow compiles it into static HTML for GitHub Pages. Other recognized embedded languages can be preserved as source blocks, but are **not automatically executed** by that browser bridge. TypeScript is recognized by the parser, but its web compilation requires a TypeScript compiler bridge.

See the [README](../README.md) and [language specification](language-spec-0.1.md) for the current implementation details and limitations.

## GitHub language-bar identity

If CORE is accepted into GitHub Linguist in the future, the project requests:

- **Displayed language name:** CORE
- **Color:** `#08FFC8`
- **Primary extension:** `.xtcr`
- **Language type proposal:** `programming`
- **TextMate scope proposal:** `source.core`

These are project preferences and proposed metadata, not current GitHub platform settings. GitHub's Linguist maintainers make the final decision about registration and metadata. The repository's readiness status and evidence are tracked in [GitHub Linguist readiness](github-linguist-readiness.md) and the [usage audit](github-linguist-usage-audit.md).

## Current recognition status

**AXT CORE is not currently listed as a recognized language in GitHub Linguist.** The repository-local VS Code extension provides editor support, but does not independently add CORE to GitHub's central language registry or language statistics.

The project will only submit an upstream Linguist contribution when its published usage, grammar, sample provenance, licensing, and testing requirements are satisfied. No artificial usage counts or generated adoption claims are used.

## Project links

- [Main repository](https://github.com/ebidarya630-bit/core)
- [Quick overview and implementation details](../README.md)
- [Language specification](language-spec-0.1.md)\n- [Build and publish a GitHub Pages website](github-pages.md)
- [File extension migration](file-extension-migration.md)
- [VS Code extension](../vscode-extension/README.md)
- [Linguist readiness checklist](github-linguist-readiness.md)
- [Linguist usage audit](github-linguist-usage-audit.md)
- [Real-world adoption plan](linguist-adoption-playbook.md)
