# GitHub Linguist recognition for CORE

**Status: not yet recognized by GitHub Linguist.** CORE has a repository-local VS Code extension, but that does not add CORE to GitHub's central language registry or change the language statistics bar.

## Requested identity

- Language name: `CORE`
- File extension: `.core`
- Proposed GitHub language color: `#08FFC8`
- Proposed Linguist type: `programming`
- Proposed TextMate scope: `source.core`

These are proposal values, not an accepted Linguist definition. The final fields must match the published grammar and Linguist's review requirements.

## Why an upstream pull request is not being submitted yet

Linguist's current contribution guidance requires evidence of real-world usage on GitHub: at least **200 indexed files for a once-per-repository extension**, or **2,000 files for an extension expected to appear multiple times per repository**, excluding forks. Results must be spread across distinct repositories and owners. A new language also needs a compatible syntax grammar under an approved license, representative sample files with source and license information, generated language IDs, and passing Linguist tests.

CORE currently has its own project repository and editor grammar, but that is not evidence of the required independent adoption across public repositories. Also, this repository has not selected an open-source license yet, so the existing grammar cannot simply be assumed eligible for Linguist's grammar-vendor requirements.

For those reasons, **no upstream Linguist pull request should be opened yet**. Submitting one before meeting the published requirements would likely be closed.

## Readiness checklist

- [x] Define the desired language name, extension, and mint color.
- [x] Create a repository-local VS Code syntax grammar and editor extension.
- [ ] Choose and publish an appropriate open-source license for CORE and its grammar.
- [ ] Publish the grammar in a form Linguist can vendor, using an approved license.
- [ ] Build real CORE projects and gather independently authored public GitHub usage.
- [ ] Verify the `.core` file search meets Linguist's current usage threshold and repository-distribution rules.
- [ ] Add representative sample files and document each sample's original source and license.
- [ ] Prepare the Linguist language definition and generated ID, run the upstream test suite, and submit a pull request only when all requirements are met.
- [ ] Wait for upstream review, merge, and GitHub's Linguist rollout before expecting CORE to appear in repository language statistics.

## Official references

- [Linguist: adding a new language](https://github.com/github-linguist/linguist/blob/main/AGENTS.md)
- [Linguist language definitions](https://github.com/github-linguist/linguist/blob/main/lib/linguist/languages.yml)
- [How Linguist determines repository languages](https://github.com/github-linguist/linguist/blob/main/docs/how-linguist-works.md)
- [Linguist overrides](https://github.com/github-linguist/linguist/blob/main/docs/overrides.md)
