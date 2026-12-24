# Publish an AXT CORE website with GitHub Pages

AXT CORE uses `axtcore.xtcr` as the default website entry file.

## How it works

1. Write the website in the root-level `axtcore.xtcr` file.
2. Put browser markup in `<html>`, styles in `<css>`, and browser code in `<javascript>` or `<js>` blocks inside the root `<core>` element.
3. Run `npm run build:pages`. The CORE Web Runtime validates and compiles the source into `dist/index.html`.
4. The repository's **Build and deploy AXT CORE site** GitHub Actions workflow builds the file and publishes the generated `dist/` artifact to GitHub Pages when the entry file or compiler changes.

GitHub Pages serves the generated static HTML, CSS, and JavaScript. The browser does not execute the raw `.xtcr` file directly; the CORE compiler converts it during the build. This is the intended static-hosting model and does not require a server-side runtime.

## Local build

Requirements: Node.js 20 or newer.

```sh
npm run build:pages
```

The generated site is written to `dist/index.html`. The `dist/` directory is ignored by Git and uploaded as a Pages artifact by GitHub Actions.

## GitHub Pages setup

In the repository's **Settings → Pages**, set the build and deployment source to **GitHub Actions**. The workflow needs the repository's Pages deployment permission and the `github-pages` environment. After that one-time repository setting, pushes to `main` that change the CORE entry file or compiler trigger a build and deployment.

## Current web-language support

The current web compiler executes embedded HTML, CSS, and JavaScript. Other recognized languages remain preserved source and are not executed by this Pages build. TypeScript requires a compiler bridge and is not supported by this build yet. The generated website is static; server-side features require a separate host/service.
