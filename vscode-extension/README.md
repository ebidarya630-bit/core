# AXT CORE for Visual Studio Code

Mint-accented editor support for `.core` files.

## Features

- CORE language registration for `.core` files
- Syntax highlighting for tags, attributes, control-flow keywords, literals, numbers, operators, strings, and `{{ ... }}` interpolation
- Automatic bracket and tag closing, indentation rules, and starter snippets

## Install locally

From the repository root, package and install with the VS Code Extension Manager (`vsce`):

```sh
npx @vscode/vsce package ./vscode-extension
code --install-extension axt-core-language-0.1.0.vsix
```

The extension is in the repository but is not yet published to the Visual Studio Marketplace. The mint identity color is **#08FFC8**. Syntax token colors follow the active VS Code theme; the extension does not force users to change their editor theme.

## Snippets

Type `core`, `let`, `function`, `if`, `for`, `html`, `css`, or `js` in a `.core` file and choose a CORE snippet.
