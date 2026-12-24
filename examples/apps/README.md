# AXT CORE Applications

This folder is the central home for runnable CORE web applications.

## Included apps

| File | What it does |
|---|---|
| calculator.xtcr | Everyday calculator with keyboard support |
| expense-tracker.xtcr | Expense records and totals |
| knowledge-quiz.xtcr | Interactive quiz and scoring |
| task-board.xtcr | Task management with filters |
| accessibility-auditor.xtcr | Local quick audit for common HTML accessibility issues |
| contrast-checker.xtcr | WCAG text contrast calculations |
| budget-planner.xtcr | Income, expenses, category tracking, CSV export |
| csv-inspector.xtcr | Local CSV parsing, preview, and column summaries |
| security-headers-checklist.xtcr | Review pasted HTTP security headers |

## Run

From the repository root:

    npm install
    node bin/core.js check examples/apps/calculator.xtcr
    node bin/core.js run examples/apps/calculator.xtcr

For browser apps, compile with compileWeb(source) or use the GitHub Pages build workflow.

## Data and safety

- These are practical examples, not audited production systems.
- Expense Tracker and Task Board attempt browser storage. Opaque-origin iframe sandboxes may block it.
- Budget Planner and CSV Inspector process data locally and offer CSV export where applicable.
- Security Headers Checklist reviews only pasted header text. It does not scan a live website.
- Accessibility Auditor is a quick static check, not a complete WCAG conformance test.
- Contrast Checker checks color contrast only.

Contributions should be useful, original, documented, accessible, and tested. Do not add filler files to inflate GitHub language statistics.
