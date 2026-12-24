# AXT CORE for Visual Studio Code

Mint-accented editor support for `.xtcr` files, with backward compatibility for legacy `.core` files.

## Features

- CORE language registration for `.xtcr` and legacy `.core` files
- Optional **CORE Mint** dark theme with the signature `#08FFC8` mint accent
- Syntax highlighting for tags, attributes, control-flow keywords, literals, numbers, operators, strings, and `{{ ... }}` interpolation
- Automatic bracket and tag closing, indentation rules, and starter snippets

## Install locally

From the repository root, package and install with the VS Code Extension Manager (`vsce`):

```sh
cd vscode-extension
npx @vscode/vsce package
code --install-extension axt-core-language-0.1.0.vsix
```

The extension is in the repository but is not yet published to the Visual Studio Marketplace. The mint identity color is **#08FFC8**. Choose **Preferences → Color Theme → CORE Mint** to use the included dark mint theme; users can keep their existing theme if they prefer.

## Snippets

Type `core`, `let`, `function`, `if`, `for`, `html`, `css`, or `js` in a `.xtcr` file and choose a CORE snippet.
