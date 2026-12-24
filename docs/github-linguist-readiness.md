# GitHub Linguist recognition for AXT CORE

**Status: technically prepared, adoption evidence not yet eligible.** AXT CORE is not currently listed in GitHub Linguist. This document tracks the actual upstream requirements and the work completed so far.

## Proposed language definition

- Display name: `AXT CORE`
- Linguist name: `AXT CORE`
- Primary extension: `.xtcr`
- Legacy extension: `.core` (kept for local/editor backward compatibility; not proposed to Linguist)
- Type: `programming`
- TextMate scope: `source.core`
- Proposed language color: `#08FFC8`
- Grammar source: https://github.com/ebidarya630-bit/axt-core-grammar
- Grammar license: MIT

These are proposed values, not an accepted upstream language definition.

## Completed technical preparation

- [x] Public language implementation repository with MIT license.
- [x] Primary `.xtcr` extension selected; legacy `.core` retained only for compatibility.
- [x] Standalone public TextMate grammar repository published.
- [x] Grammar repository uses the `source.core` scope and advertises only `.xtcr`.
- [x] Grammar repository is MIT-licensed.
- [x] Automated grammar JSON, metadata, license, and regular-expression validation.
- [x] CI workflow runs the grammar tests.
- [x] Separate CI workflow runs the official upstream `script/add-grammar` command against the public grammar repository.
- [x] Official Linguist grammar compilation workflow passed on 2026-12-24: https://github.com/ebidarya630-bit/axt-core-grammar/actions/runs/51516216786
- [x] Main CORE repository grammar package synchronized with the standalone grammar source.
- [x] Sample source and license provenance preparation documented in [linguist sample provenance](linguist-sample-provenance.md).

The successful `script/add-grammar` workflow proves that the grammar can be consumed by the official compiler. It does **not** mean the language has been added to Linguist or that GitHub recognizes `.xtcr`.

## Remaining upstream requirements

According to the current Linguist contribution instructions, a contribution must include:

1. A language entry in `lib/linguist/languages.yml`, alphabetically placed, initially without a manually assigned `language_id`.
2. A TextMate grammar added through `script/add-grammar` from its public grammar repository.
3. Representative real-world samples in `samples/AXT CORE/`, with original source links and an individual license statement for every sample.
4. A generated language ID using `script/update-ids`.
5. Relevant tests in `test/test_blob.rb` and successful Linguist CI/cross-validation.
6. GitHub code-search evidence for the proposed extension, excluding forks, with sufficient indexed usage and a reasonable spread across independent `user/repo` combinations.

### Adoption threshold

The current contribution instructions specify at least **2,000 indexed files in the last year** for extensions expected to occur more than once per repository, or **200 indexed files** for once-per-repository files/extensions. Results must be distributed across independent repositories; concentrated usage may be filtered. Since CORE projects can contain multiple `.xtcr` files, we must not assume the lower 200-file threshold applies. Linguist maintainers make the final assessment.

The 2026-12-24 search audit found zero indexed `.xtcr` files. That is a positive early signal for extension uniqueness, but it does not demonstrate adoption. The legacy `.core` extension has unrelated hardware/IP-core collisions and is intentionally excluded from the Linguist proposal.

**Do not open an upstream pull request until the real-world usage threshold and all sample/test requirements are met.** A successful grammar compilation alone is not sufficient.

## Official references

- [Current Linguist contribution instructions](https://github.com/github-linguist/linguist/blob/main/AGENTS.md)
- [Linguist CONTRIBUTING.md](https://github.com/github-linguist/linguist/blob/main/CONTRIBUTING.md)
- [Language definitions and required fields](https://github.com/github-linguist/linguist/blob/main/lib/linguist/languages.yml)
- [How Linguist works](https://github.com/github-linguist/linguist/blob/main/docs/how-linguist-works.md)
- [Linguist overrides](https://github.com/github-linguist/linguist/blob/main/docs/overrides.md)
