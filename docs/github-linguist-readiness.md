# GitHub Linguist recognition for CORE

**Status: not yet recognized by GitHub Linguist.** CORE has a repository-local VS Code extension, but that does not add CORE to GitHub's central language registry or change the language statistics bar.

## Requested identity

- Language name: `CORE`
- Primary file extension: `.xtcr`
- Legacy compatibility extension: `.core` (not proposed for Linguist registration)
- Proposed GitHub language color: `#08FFC8`
- Proposed Linguist type: `programming`
- Proposed TextMate scope: `source.core`

These are proposal values, not an accepted Linguist definition. The final fields must match the published grammar and Linguist's review requirements.

## Why an upstream pull request is not being submitted yet

Linguist's current contribution guidance requires GitHub search evidence for each extension: at least **2,000 indexed files for common extensions**, or **200 for once-per-repository files/extensions**, excluding forks. Results must be reasonably distributed across distinct repositories and owners; high-proportion users may be filtered during review. A new language also needs a TextMate-compatible grammar under an approved license, real sample files with original-source links and individual license statements, generated language IDs, and passing Linguist tests. The repository's current [AGENTS.md contribution instructions](https://github.com/github-linguist/linguist/blob/main/AGENTS.md) are the controlling checklist.

CORE currently has its own project repository and editor grammar, but that is not evidence of the required independent adoption across public repositories. The former `.core` extension had severe collisions: a historical code-search audit found 40,256 matches, many unrelated hardware/IP-core files. The new `.xtcr` extension was checked against GitHub code search on 2026-12-24 and returned zero indexed files, including zero matching CORE's root tag. Searches for CORE's distinctive `<core>` and `</core>` tags returned only 6 and 0 results respectively. The old `.core` extension presents a serious collision risk; the zero-result `.xtcr` search is encouraging for uniqueness but is not proof of AXT CORE adoption. See the [extension usage audit](github-linguist-usage-audit.md). The repository now has an MIT license. The MIT-licensed grammar is now published as a standalone public repository at https://github.com/ebidarya630-bit/axt-core-grammar. It still needs to pass Linguist's own grammar compiler/vendor workflow before it can be proposed upstream.

For those reasons, **no upstream Linguist pull request should be opened yet**. Submitting one before meeting the published requirements would likely be closed.

## Readiness checklist

- [x] Define the desired language name, extension, and mint color.
- [x] Create a repository-local VS Code syntax grammar and editor extension.
- [x] Align the VS Code grammar with the prepared Linguist grammar package and validate its regular expressions.
- [x] Choose and publish an appropriate open-source license for CORE and its grammar (MIT).
- [x] Prepare an MIT-licensed TextMate grammar package with a `source.core` scope, `.xtcr` file type, README, and validation test inside the CORE repository.
- [x] Publish the MIT-licensed grammar as its own public repository: https://github.com/ebidarya630-bit/axt-core-grammar.
- [ ] Validate the standalone grammar repository with Linguist's official `script/add-grammar` workflow.
- [x] Select `.xtcr` as the primary extension; retain `.core` only as a legacy compatibility extension.
- [ ] Build real CORE projects and gather independently authored public GitHub usage.
- [ ] Reassess `.xtcr` usage and distribution as independent projects are published; zero existing indexed files means the adoption threshold is not yet met.
- [ ] Verify eligible AXT CORE files meet Linguist's current usage threshold and repository-distribution rules.
- [ ] Add representative sample files and document each sample's original source and license.
- [ ] Prepare the Linguist language definition and generated ID, run the upstream test suite, and submit a pull request only when all requirements are met.
- [ ] Wait for upstream review, merge, and GitHub's Linguist rollout before expecting CORE to appear in repository language statistics.

## Official references

- [Linguist: adding a new language](https://github.com/github-linguist/linguist/blob/main/AGENTS.md)
- [Linguist language definitions](https://github.com/github-linguist/linguist/blob/main/lib/linguist/languages.yml)
- [How Linguist determines repository languages](https://github.com/github-linguist/linguist/blob/main/docs/how-linguist-works.md)
- [Linguist overrides](https://github.com/github-linguist/linguist/blob/main/docs/overrides.md)
