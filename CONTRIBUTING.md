# Contributing to AXT CORE

Thank you for considering a contribution. This guide is for independent users and contributors as well as maintainers.

## Try CORE first

- Use Node.js 20 or newer.
- Follow [Getting started](docs/getting-started.md).
- Use `.xtcr` for new source files. The legacy `.core` extension remains supported.
- Install the repository version with `npm install github:ebidarya630-bit/core` while the package is not published to npm.
- Run `npm test` and `npm run check` before submitting changes.

## Report a reproducible issue

Include:
1. CORE version or Git commit.
2. Node.js version and operating system, if relevant.
3. The smallest source file that reproduces the problem.
4. The exact command or API call and the observed output.
5. The expected output.

Remove access tokens, passwords, personal data, and other secrets before sharing logs or source.

## Propose a change

- Open an issue first for substantial language or runtime changes.
- Keep changes focused and add regression tests.
- Update the relevant language/runtime specification and documentation when behavior changes.
- Do not describe preserved embedded source as executable unless the relevant runtime actually executes it.
- Do not add generated or duplicated `.xtcr` files to inflate GitHub Linguist usage counts.

## Independent projects and adoption reports

We welcome genuinely independent projects using CORE. A project should have a distinct purpose, meaningful source, its own maintainers, and a public repository that can be reviewed. Please use the [independent adoption guide](docs/independent-adoption.md) and submit a report through the **Independent adoption report** issue template.

An adoption report is a request for review, not an endorsement or proof of Linguist eligibility. Forks, copied showcase samples, mass-generated files, and repositories controlled by the CORE maintainers are not independent adoption evidence.

## Pull requests

- Explain the problem and the chosen solution.
- Link the related issue when one exists.
- Include tests and documentation updates.
- Keep commits understandable and avoid unrelated formatting changes.
- Be respectful and constructive in review discussions.

By contributing, you agree that your contributions are submitted under the repository's MIT license.
