# CORE Showcase Applications

This directory contains distinct, runnable browser demos written as **AXT CORE** documents with the `.xtcr` extension.

Each project uses CORE's supported web bridge: `<html>`, `<css>`, and `<javascript>` blocks. Build a demo with the repository's `compileWeb` API or adapt it as the starting point for your own project.

## Applications

| Project | What it demonstrates |
|---|---|
| [Calculator](calculator.xtcr) | Arithmetic, keyboard controls, input state |
| [Task Board](todo-list.xtcr) | Dynamic lists, form handling, completion state |
| [Stopwatch](stopwatch.xtcr) | Timing, intervals, lap records |
| [Focus Timer](pomodoro.xtcr) | Countdown sessions and user configuration |
| [Unit Converter](unit-converter.xtcr) | Numeric conversion and select controls |
| [Tip & Split](tip-splitter.xtcr) | Form inputs and derived totals |
| [Quick Quiz](quiz.xtcr) | Multiple-choice interaction and scoring |
| [Color Studio](color-studio.xtcr) | Random palette generation and clipboard action |
| [Typing Sprint](typing-test.xtcr) | Text input, timing, accuracy and speed |
| [Number Guess](number-guess.xtcr) | Random numbers, validation and game state |
| [Expense Tracker](expense-tracker.xtcr) | In-memory records, category labels and totals |
| [Memory Match](memory-match.xtcr) | Shuffled data, matching logic and delayed UI updates |

## Run a demo

From the repository root, install dependencies and use Node.js 20 or newer:

```sh
npm install
node --input-type=module -e "import { readFileSync } from 'node:fs'; import { compileWeb } from './src/web-runtime.js'; const source = readFileSync('examples/showcase/calculator.xtcr', 'utf8'); process.stdout.write(compileWeb(source));"
```

Save the output as an HTML file and open it in a modern browser. You can change the path to any demo in the table.

## Scope and language support

These are real project examples maintained in the AXT CORE repository. They demonstrate the currently implemented browser bridge and are useful as learning material, starter projects, and regression fixtures.

The browser bridge currently compiles HTML, CSS, and JavaScript blocks. It does not execute Python, Rust, Java, or other preserved foreign-language blocks. These repository-owned examples are **not independent third-party adoption evidence** for GitHub Linguist; independent projects must be created and maintained by their respective authors.
