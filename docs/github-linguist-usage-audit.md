# CORE extension usage audit for GitHub Linguist

**Audit date:** 2026-12-24  
**Purpose:** Check whether the existing `.core` extension is safe and sufficiently established for a new CORE language entry in GitHub Linguist.

## Search results

The GitHub code-search API was queried for the exact extension:

- `extension:core` returned **40,256 indexed code results** at the time of this audit.
- `extension:core "<core>"` returned **6 results**.
- `extension:core "</core>"` returned **0 results**.
- `extension:core "<let"` returned **38 results**.

These counts are search snapshots, not a verified count of eligible CORE-language files. GitHub code search results can include unrelated formats, copied files, generated code, forks, and multiple files from the same repository.

## Collision finding

The `.core` extension is already used by unrelated projects, including hardware/IP-core configuration files. Examples in the search results include:

- `chipsalliance/Cores-VeeR-EH1/veer.core`
- `riscv-mcu/e203_hbirdv2/e203_soc.core`
- `openrisc/mor1kx/mor1kx.core`
- `gatecat/CSI2Rx/verilog_cores/csi2.core`

This makes `.core` a **high-collision extension**. Adding it to Linguist without reliable disambiguation could incorrectly classify hardware project files as the AXT CORE programming language.

The searches for CORE's distinctive opening and closing tags did not show a meaningful body of independently published CORE programs. The current AXT CORE repository itself contains only a small number of `.core` examples, so it cannot establish broad adoption.

## What this means

- The raw 40,256 result count must **not** be presented as adoption of the AXT CORE language.
- The extension should not be registered as a normal, unconditional language mapping until the Linguist maintainers' usage and false-positive requirements are satisfied.
- A heuristic may be necessary if Linguist maintainers accept the language, but it must be based on stable syntax features and tested against real unrelated `.core` files. We should not invent a heuristic before assembling a representative negative sample set.
- A more distinctive extension such as `.corelang` could reduce collisions, but changing the language's official extension is a product decision and is not being made in this audit.

## Evidence and reproducibility

GitHub code search:

- [All files with the .core extension](https://github.com/search?q=extension%3Acore&type=code)
- [Files containing the CORE opening tag](https://github.com/search?q=extension%3Acore+%22%3Ccore%3E%22&type=code)
- [Files containing the CORE closing tag](https://github.com/search?q=extension%3Acore+%22%3C%2Fcore%3E%22&type=code)
- [Files containing a CORE let tag](https://github.com/search?q=extension%3Acore+%22%3Clet%22&type=code)

Search results and counts can change. Re-run these searches before preparing any upstream contribution.

## Decision

**Do not submit a Linguist pull request yet.** The current evidence does not establish eligible adoption of AXT CORE, and the extension has substantial naming collisions. First choose a license for CORE and its grammar, publish a stable grammar, build independent real-world usage, and collect positive and negative samples. Then reassess whether `.core` can be safely distinguished or whether a dedicated extension is needed.
