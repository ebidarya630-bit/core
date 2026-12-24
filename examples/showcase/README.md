# CORE Showcase Applications

This directory contains distinct browser demos written as **AXT CORE** documents with the `.xtcr` extension.

Each project uses CORE's supported web bridge: `<html>`, `<css>`, and `<javascript>` blocks. They are maintained as runnable examples, starter projects, and regression fixtures.

## Applications

| Project | What it demonstrates |
|---|---|
| [Calculator](calculator.xtcr) | Arithmetic and keyboard controls |
| [Task Board](todo-list.xtcr) | Dynamic lists and completion state |
| [Stopwatch](stopwatch.xtcr) | Timing and lap records |
| [Focus Timer](pomodoro.xtcr) | Focus and break countdowns |
| [Unit Converter](unit-converter.xtcr) | Metric and imperial conversions |
| [Tip & Split](tip-splitter.xtcr) | Tip and bill splitting |
| [Quick Quiz](quiz.xtcr) | Multiple-choice scoring |
| [Color Studio](color-studio.xtcr) | Palette generation |
| [Typing Sprint](typing-test.xtcr) | Typing speed and accuracy |
| [Number Guess](number-guess.xtcr) | Number guessing game |
| [Expense Tracker](expense-tracker.xtcr) | Expense entries and totals |
| [Memory Match](memory-match.xtcr) | Matching game and game state |
| [Password Maker](password-maker.xtcr) | Random password generation |
| [Markdown Preview](markdown-preview.xtcr) | Text editing and safe preview rendering |
| [Mini Calendar](calendar.xtcr) | Month navigation and date selection |
| [World Clock](world-clock.xtcr) | Time-zone aware clock |
| [BMI Calculator](bmi-calculator.xtcr) | Metric BMI calculation |
| [Text Analyzer](text-counter.xtcr) | Character, word, and sentence counts |
| [Habit Tracker](habit-tracker.xtcr) | Daily habit checklist |
| [Random Picker](random-picker.xtcr) | Random selection from a list |
| [Dice Roller](dice-roller.xtcr) | Random dice rolls |
| [Countdown Timer](stopwatch-countdown.xtcr) | Configurable countdown |
| [Reading List](reading-list.xtcr) | Read/unread item tracking |
| [Recipe Scaler](recipe-scaler.xtcr) | Ingredient quantity scaling |
| [Flashcards](flashcards.xtcr) | Question-and-answer study cards |
| [Daily Planner](pomodoro-planner.xtcr) | Time-sorted daily plan |
| [Grade Calculator](grade-calculator.xtcr) | Weighted score calculations |
| [Number Base Converter](base-converter.xtcr) | Binary, octal, decimal, hexadecimal |
| [Gradient Lab](gradient-lab.xtcr) | CSS gradient builder |
| [Counter Lab](counter-lab.xtcr) | Increment, decrement, custom step |
| [Percentage Toolkit](currency-math.xtcr) | Percentage and discount calculations |
| [Morse Translator](morse-translator.xtcr) | Text and Morse conversion |
| [Contrast Checker](palette-contrast.xtcr) | Estimated WCAG color contrast |

## Run a demo

From the repository root, install dependencies and use Node.js 20 or newer:

```sh
npm install
node --input-type=module -e "import { readFileSync } from 'node:fs'; import { compileWeb } from './src/web-runtime.js'; const source = readFileSync('examples/showcase/calculator.xtcr', 'utf8'); process.stdout.write(compileWeb(source));"
```

Save the output as an HTML file and open it in a modern browser. Replace the source path with any demo listed above.

## Scope and language support

The current browser bridge compiles HTML, CSS, and JavaScript blocks. It does not execute Python, Rust, Java, or other preserved foreign-language blocks.

These repository-owned examples are useful project material, but they are **not independent third-party adoption evidence** for GitHub Linguist. Independent projects must be created and maintained by their respective authors.
