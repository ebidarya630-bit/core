# Growing real-world AXT CORE adoption

This guide describes the legitimate path toward GitHub Linguist recognition. It does not promise that reaching a particular number guarantees acceptance.

## 1. Keep the language easy to try

- Use `.xtcr` for all new AXT CORE source files.
- Keep `.core` support only for older projects.
- Maintain a working interpreter/runtime, a versioned language specification, and tested examples.
- Keep the VS Code grammar and snippets synchronized with the actual language syntax.
- Publish clear installation instructions and runnable starter projects.

## 2. Build useful, independent projects

Create complete projects that solve different real problems, for example:

- a small personal website using the CORE web runtime;
- a data transformation or reporting tool using the CORE runtime;
- a reusable UI component or interactive demo;
- a command-line utility using the supported runtime and host capabilities.

Each project should have its own purpose, documentation, tests, and source history. Do not copy one sample into many repositories, create empty repositories just to increase a count, rename unrelated files to `.xtcr`, or count forks as independent adoption. Those practices do not demonstrate real use and may be filtered during review.

## 3. Help other developers use CORE

- Publish a starter template and a short quick-start tutorial.
- Provide examples that can be run with the currently released runtime.
- Invite independent contributors to build and publish their own projects.
- Fix reported bugs and document compatibility between releases.
- Ask contributors to link their actual project so examples and issues can be traced to real use.

## 4. Collect evidence honestly

Before proposing CORE to Linguist, search GitHub for `.xtcr` files and inspect the results manually.

The current Linguist contribution guidance asks for:
- at least 2,000 indexed files in the last year for extensions expected to occur more than once per repository;
- at least 200 indexed files for extensions or filenames expected to occur only once per repository;
- reasonable distribution across independent `user/repo` combinations;
- exclusion of forks and filtering of users or repositories that dominate the results.

Do not assume that `.xtcr` automatically qualifies for the 200-file category. CORE projects may contain multiple source files, so the maintainers may assess it against the higher threshold. The final classification is for Linguist maintainers to determine.

Useful search starting points:
- [GitHub search for .xtcr files](https://github.com/search?q=extension%3Axtcr&type=code)
- [GitHub search for CORE root tags in .xtcr files](https://github.com/search?q=extension%3Axtcr+%22%3Ccore%3E%22&type=code)

Search counts change over time and are not, by themselves, proof of independent adoption. Record the audit date, query, count, and a sample of distinct repositories when reassessing.

## 5. Prepare the Linguist contribution only when eligible

Before opening an upstream pull request:

- publish a stable TextMate grammar in a repository/location Linguist can vendor;
- verify that the grammar's license is on Linguist's approved list;
- provide representative real-world sample files with original-source links and individual license statements;
- add the language definition without a hand-written language ID, then generate the ID using Linguist's documented script;
- run Linguist's test suite and classifier cross-validation;
- include the required GitHub search evidence in the pull request template.

Do not edit Linguist's generated grammar/vendor files by hand. Do not open a pull request while usage, sample provenance, grammar licensing, or tests are missing.

## Current project status

As of 2026-12-24, AXT CORE has a public MIT-licensed language repository, a JavaScript runtime, a VS Code extension, a standalone MIT-licensed TextMate grammar, automated grammar metadata/license/regex tests, and a passing run of Linguist's official `script/add-grammar` compiler. Candidate real-world samples and their individual MIT license provenance are documented in [linguist-sample-provenance.md](linguist-sample-provenance.md). This is a stronger technical foundation, but it is not independent ecosystem adoption. The `.xtcr` extension has not yet demonstrated the required public usage. No upstream Linguist pull request should be submitted yet.

## Official guidance

- [Linguist agent contribution instructions](https://github.com/github-linguist/linguist/blob/main/AGENTS.md)
- [Linguist contribution guide](https://github.com/github-linguist/linguist/blob/main/CONTRIBUTING.md)
- [How Linguist detects languages](https://github.com/github-linguist/linguist/blob/main/docs/how-linguist-works.md)
