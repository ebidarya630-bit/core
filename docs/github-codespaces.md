# Use AXT CORE in GitHub Codespaces

The CORE repository includes a development-container configuration for GitHub Codespaces.

## Start coding

1. Open https://github.com/ebidarya630-bit/core.
2. Select **Code** → **Codespaces** → **Create codespace on main**.
3. Wait for the development container to finish setup. It installs the repository's npm dependencies.
4. Open a `.xtcr` file under `examples/`, or create your own file ending in `.xtcr`. Legacy `.core` files remain supported.
5. Open the integrated terminal and run:

```sh
node bin/core.js check examples/hello-web.xtcr
node bin/core.js run examples/hello-web.xtcr
```

The `run` command executes CORE's language runtime. The current web runtime is a JavaScript API: it can compile embedded HTML/CSS/JavaScript into a document, and `renderWeb()` mounts it in a browser. It is not yet a standalone browser IDE or a one-click `.xtcr` web preview.

## VS Code tasks

Use **Terminal → Run Task** to select:

- `CORE: Run tests`
- `CORE: Check project`
- `CORE: Check example`
- `CORE: Show CLI help`

## Costs and availability

GitHub Codespaces availability and included usage depend on the GitHub account or organization plan. GitHub may ask the user to select a machine type and confirm who pays for the codespace.
