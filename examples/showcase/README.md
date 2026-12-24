# CORE Showcase Applications

This directory contains **72 distinct browser demos** written as AXT CORE documents with the `.xtcr` extension.

Each project uses CORE's browser bridge with `<html>`, `<css>`, and `<javascript>` blocks. The demos cover calculators, text tools, planning utilities, color tools, games, and learning aids.

## Applications

| Project | What it demonstrates |
|---|---|
| [Age Calculator](age-calculator.xtcr) | Years and months from a birth date |
| [Aspect Ratio Calculator](aspect-ratio.xtcr) | Simplifying image and screen dimensions |
| [Number Base Converter](base-converter.xtcr) | Binary, octal, decimal, and hexadecimal |
| [Binary Number Explorer](binary-clock.xtcr) | Decimal, binary, octal, and hexadecimal values |
| [BMI Calculator](bmi-calculator.xtcr) | A simple metric calculation with context |
| [Calculator](calculator.xtcr) | Arithmetic and keyboard controls |
| [Mini Calendar](calendar.xtcr) | Month navigation and date selection |
| [Text Case Converter](case-converter.xtcr) | Uppercase, lowercase, and title case |
| [RGB Color Mixer](color-mixer.xtcr) | Live RGB and hexadecimal color mixing |
| [Color Studio](color-studio.xtcr) | Palette generation |
| [Counter Lab](counter-lab.xtcr) | Increment, decrement, and custom steps |
| [Percentage Toolkit](currency-math.xtcr) | Percentage and discount calculations |
| [Decision Picker](decision-wheel.xtcr) | Random choice from a custom list |
| [Dice Roller](dice-roller.xtcr) | Random dice rolls |
| [Discount Calculator](discount-calculator.xtcr) | Savings and final price calculation |
| [Expense Tracker](expense-tracker.xtcr) | Expense entries and totals |
| [Fibonacci Explorer](fibonacci-lab.xtcr) | Generate a sequence of Fibonacci numbers |
| [Flashcards](flashcards.xtcr) | Question-and-answer study cards |
| [Grade Calculator](grade-calculator.xtcr) | Weighted score calculations |
| [Gradient Lab](gradient-lab.xtcr) | CSS gradient builder |
| [Habit Tracker](habit-tracker.xtcr) | Daily habit checklist |
| [JSON Formatter](json-pretty.xtcr) | Validate and pretty-print JSON |
| [Loan Planner](loan-planner.xtcr) | Estimate monthly loan payments |
| [Markdown Preview](markdown-preview.xtcr) | Text editing and safe preview rendering |
| [Meeting Agenda Builder](meeting-agenda.xtcr) | Timed agenda items and duration totals |
| [Memory Match](memory-match.xtcr) | Matching game and game state |
| [Morse Translator](morse-translator.xtcr) | Text and Morse conversion |
| [Number Guess](number-guess.xtcr) | Number guessing game |
| [Password Maker](password-maker.xtcr) | Random password generation |
| [Daily Planner](pomodoro-planner.xtcr) | Time-sorted daily plan |
| [Focus Timer](pomodoro.xtcr) | Focus and break countdowns |
| [Prime Number Checker](prime-checker.xtcr) | Test whether an integer is prime |
| [Quick Quiz](quiz.xtcr) | Multiple-choice scoring |
| [Random Picker](random-picker.xtcr) | Random selection from a list |
| [Random Team Splitter](random-team.xtcr) | Shuffle participants into balanced teams |
| [Reading List](reading-list.xtcr) | Read/unread item tracking |
| [Reading Progress Bar](reading-progress.xtcr) | Book page progress and remaining pages |
| [Recipe Scaler](recipe-scaler.xtcr) | Ingredient quantity scaling |
| [Shopping Checklist](shopping-checklist.xtcr) | Interactive checked and unchecked items |
| [URL Slug Maker](slug-maker.xtcr) | Create URL-friendly slugs from titles |
| [Countdown Timer](stopwatch-countdown.xtcr) | Configurable countdown |
| [Stopwatch](stopwatch.xtcr) | Timing and lap records |
| [Text Analyzer](text-counter.xtcr) | Character, word, and sentence counts |
| [Text Length Comparator](text-diff.xtcr) | Compare character counts of two texts |
| [UTC Offset Helper](timezone-offset.xtcr) | Convert a UTC offset to local display time |
| [Tip & Split](tip-splitter.xtcr) | Tip and bill splitting |
| [Task Board](todo-list.xtcr) | Dynamic lists and completion state |
| [Typing Sprint](typing-test.xtcr) | Typing speed and accuracy |
| [Unit Converter](unit-converter.xtcr) | Metric and imperial conversions |
| [Unit Price Comparator](unit-price.xtcr) | Compare prices per unit |
| [Word Frequency](word-frequency.xtcr) | Count and rank words in text |
| [World Clock](world-clock.xtcr) | Time-zone aware clock |

| [Tic Tac Toe](tic-tac-toe.xtcr) | Two-player grid game with win and draw detection |
| [Rock Paper Scissors](rock-paper-scissors.xtcr) | Play against a randomized computer opponent |
| [Reaction Timer](reaction-timer.xtcr) | Measure visual reaction time |
| [Coin Flip](coin-flip.xtcr) | Random heads or tails with a flip counter |
| [VAT Calculator](vat-calculator.xtcr) | Calculate tax amount and gross price |
| [Temperature Converter](temperature-tool.xtcr) | Convert Celsius, Fahrenheit, and Kelvin |
| [Date Difference](date-difference.xtcr) | Calculate the number of days between dates |
| [GPA Calculator](gpa-calculator.xtcr) | Credit-weighted grade point average |
| [URL Encoder / Decoder](url-codec.xtcr) | Encode and decode URL components |
| [HTML Text Escaper](html-escape.xtcr) | Escape special characters for safe text output |
| [Password Strength Meter](password-meter.xtcr) | Local, approximate password strength feedback |
| [Quick Notes](quick-notes.xtcr) | Save a note in browser-local storage |
| [Days Until Date](countdown-days.xtcr) | Count days to or since a chosen date |
| [Roman Numeral Converter](roman-numerals.xtcr) | Convert integers to Roman numerals |
| [Line Sorter](line-sorter.xtcr) | Sort lines and remove duplicates |
| [Random Color](random-color.xtcr) | Generate a random hexadecimal color |
| [ASCII Code Explorer](ascii-converter.xtcr) | Convert text to code points and back |
| [Image Dimensions Inspector](image-dimensions.xtcr) | Read local image dimensions and file size |
| [Word Scramble](word-scramble.xtcr) | Unscramble randomized words |
| [File Size Converter](file-size-converter.xtcr) | Convert bytes, KiB, MiB, and GiB |

## Run a demo

From the repository root, install dependencies and use Node.js 20 or newer:

```sh
npm install
node --input-type=module -e "import { readFileSync } from 'node:fs'; import { compileWeb } from './src/web-runtime.js'; const source = readFileSync('examples/showcase/calculator.xtcr', 'utf8'); process.stdout.write(compileWeb(source));"
```

Save the output as an HTML file and open it in a modern browser. Replace the source path with any demo listed above.

## Scope and language support

The current browser bridge compiles embedded HTML, CSS, and JavaScript blocks. It does not execute Python, Rust, Java, or other preserved foreign-language blocks.

These examples are maintained in the CORE repository as starter projects and regression fixtures. They are **not independent third-party adoption evidence** for GitHub Linguist. Linguist adoption requires independent projects created and maintained by their respective authors.
