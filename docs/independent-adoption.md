# Independent AXT CORE project: adoption kit

This guide helps a developer create a useful project with AXT CORE and makes the result easy to verify. Independent use is voluntary; this kit does not imply that any third party has adopted CORE.

## 1. Start with the supported runtime

Requirements: Node.js 20+ and npm.

Install the current repository version:

```sh
npm install github:ebidarya630-bit/core
```

The package import name is `@axt/core`. The package is not represented as published on the npm registry unless and until a public npm release exists.

## 2. Create a real project

Choose a small but useful problem, such as a personal site, interactive learning tool, data viewer, or reusable UI component. Create a new `.xtcr` entry file and implement the actual project. Do not simply copy the showcase project and rename it.

For a browser app, the currently supported web bridge compiles embedded HTML, CSS, and JavaScript. Other embedded language tags may be recognized and preserved but are not automatically executed by the browser bridge.

## 3. Verify before publishing

From the project directory:

```sh
npm test
npm run check
```

Also test the project using the documented runtime API and describe any limitations honestly.

## 4. Publish independently

Publish the source in a public repository under your own account or organization. Include:
- a project-specific README describing what it does;
- setup and run instructions;
- meaningful `.xtcr` source files;
- a license you selected for your project;
- tests or a short manual verification procedure.

Do not add empty files, duplicate samples, unrelated renamed files, or generated file batches for language-statistics purposes.

## 5. Report the project

Open a new [Independent adoption report](https://github.com/ebidarya630-bit/core/issues/new?template=independent_adoption.yml) issue in the CORE repository. Include the public repository URL, the relevant `.xtcr` paths, the CORE version/commit used, and what the project does. You may instead open an issue privately with maintainers if publishing details would expose sensitive information; do not post secrets.

Reports are reviewed manually. A submitted report does not automatically count toward GitHub Linguist thresholds. Maintainers should verify ownership, project substance, source history, and whether the project is genuinely independent before including it in any public adoption summary.
