# AXT CORE documentation

Welcome to the documentation hub for **AXT CORE**, AXT's tag-based programming language. New source files use .xtcr; the older .core extension is retained for compatibility.

## Start here

1. [Getting started](getting-started.md) — install CORE, analyze a document, run CORE logic, and render a web document.
2. [Project profile](project-profile.md) — language identity, goals, current capabilities, and proposed GitHub language-bar color.
3. [Language specification](language-spec-0.1.md) — document structure, syntax, expressions, and public API.
4. [Runtime specification](runtime-0.2.md) — variables, functions, control flow, execution limits, and runtime behavior.
5. [CORE Standard Library and General-purpose Language Systems](standard-library-python.md) — the general-purpose language and standard-library inventory, current APIs, and roadmap.
6. [MCI formatter guide](mci.md) — format CORE and supported embedded-language blocks.
6. [Repository family map](repositories.md) — which repository contains the language, programs, and editor tooling.

## Guides

| Guide | What it covers |
|---|---|
| [GitHub Pages](github-pages.md) | Build and publish a CORE-powered static website |
| [GitHub Codespaces](github-codespaces.md) | Develop the repository in a cloud workspace |
| [File extension migration](file-extension-migration.md) | Move older .core files to .xtcr |
| [MCI formatting](mci.md) | Format CORE and embedded source blocks |
| [Grammar and syntax](grammar-0.1.1.ebnf) | EBNF grammar reference |
| [Independent adoption kit](independent-adoption.md) | Build a real third-party project and report verifiable usage |
| [Repository family map](repositories.md) | Understand the three official repositories and their boundaries |

## GitHub Linguist and language-bar status

CORE is **not currently registered in GitHub Linguist**. The project requests the mint color #08FFC8 for a future language definition, but GitHub has not assigned or accepted that color.

Read these documents before making any claim about recognition:

- [Linguist readiness checklist](github-linguist-readiness.md)
- [Extension usage audit](github-linguist-usage-audit.md)
- [Adoption playbook](linguist-adoption-playbook.md)
- [Sample provenance register](linguist-sample-provenance.md)
- [Language definition proposal](linguist-language-definition-proposal.md)

The standalone [TextMate grammar repository](https://github.com/ebidarya630-bit/axt-core-grammar) has passed its grammar compilation workflow. That validates the grammar build only. It does not add CORE to GitHub's language registry.

## Project repositories

See the [official AXT CORE repository family map](repositories.md) for the purpose and boundaries of each repository:

- [CORE implementation and runtime](https://github.com/ebidarya630-bit/core)
- [Application and example showcase](https://github.com/ebidarya630-bit/axt-core-showcase)
- [TextMate grammar and VS Code extension](https://github.com/ebidarya630-bit/axt-core-grammar)

## Contributing and reporting issues

See the repository's [contribution guide](../CONTRIBUTING.md). Please open an issue in the relevant repository with a minimal reproducible example, the CORE version, the Node.js version where relevant, and the exact command or API used. Do not include secrets or private data in bug reports.

For changes to language behavior, update the relevant specification and tests together. For embedded languages, distinguish between source preservation, formatting support, and actual execution: these are separate capabilities.

## Accuracy policy

Documentation describes released behavior, not future goals. In particular:

- The browser web bridge currently executes embedded HTML, CSS, and JavaScript in a sandboxed iframe.
- Other recognized foreign-language blocks may be preserved as source, but are not automatically executed by that browser bridge.
- TypeScript web compilation requires a compiler bridge.
- Host I/O is capability-based; CORE does not have ambient filesystem, network, or process access.
- A passing test suite or grammar compiler does not establish that GitHub Linguist has accepted CORE.
