# AXT CORE repository family

AXT CORE is maintained across focused repositories. These repositories are parts of one language ecosystem, not separate programming languages.

| Repository | Role | What belongs here |
|---|---|---|
| [core](https://github.com/ebidarya630-bit/core) | **Language implementation** | Parser, AST, runtime, web compiler, CLI, package metadata, specifications, documentation, and CI. Canonical source of truth for language behavior. |
| [axt-core-showcase](https://github.com/ebidarya630-bit/axt-core-showcase) | **Programs and examples** | Standalone .xtcr applications, practical demos, categorized tools, and showcase projects built with CORE. It consumes the language; it does not define the runtime. |
| [axt-core-grammar](https://github.com/ebidarya630-bit/axt-core-grammar) | **Editor and syntax tooling** | TextMate grammar, embedded-language scopes, VS Code configuration, snippets, extension packaging, and syntax tests. It provides editor support; it does not execute CORE programs. |

## How they fit together

- **CORE itself:** core owns language rules, parser, runtime, CLI, package, and official docs.
- **Programs:** axt-core-showcase contains applications and demonstrations written with CORE.
- **Editor support:** axt-core-grammar contains syntax highlighting and VS Code extension assets.

## Canonical links

- Language implementation: https://github.com/ebidarya630-bit/core
- Programs and showcase: https://github.com/ebidarya630-bit/axt-core-showcase
- Grammar and VS Code extension: https://github.com/ebidarya630-bit/axt-core-grammar
- Documentation hub: https://github.com/ebidarya630-bit/core/tree/main/docs

## Repository boundaries

- Language semantics and runtime changes belong in core.
- New applications and demonstrations belong in axt-core-showcase.
- Syntax highlighting, editor snippets, and VS Code packaging belong in axt-core-grammar.
- Cross-repository compatibility changes should link to the relevant commit or release in the other repository.
- A showcase project is evidence that the project authors use CORE, not independent third-party adoption.
- GitHub does not automatically merge multiple repositories into one project or one Linguist language. This index and reciprocal links make the relationship explicit to visitors and maintainers; they do not create upstream Linguist recognition.

## For contributors

Start with the [CORE contribution guide](https://github.com/ebidarya630-bit/core/blob/main/CONTRIBUTING.md) and [getting-started guide](https://github.com/ebidarya630-bit/core/blob/main/docs/getting-started.md). Choose the repository matching the type of change.
