# CORE extension usage audit for GitHub Linguist

> Update 2026-12-24: AXT has selected `.xtcr` as the primary file extension. The former `.core` extension remains supported only for backward compatibility and is not proposed for Linguist registration.

**Audit date:** 2026-12-24  
**Purpose:** Compare the retired `.core` extension with the new `.xtcr` primary extension for GitHub Linguist suitability.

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
- The legacy `.core` extension should not be registered as a normal, unconditional language mapping. The new `.xtcr` extension has no observed code-search collisions, but it also has no observed adoption yet, so it is not ready for Linguist registration.
- A heuristic may be necessary if Linguist maintainers accept the language, but it must be based on stable syntax features and tested against real unrelated `.core` files. We should not invent a heuristic before assembling a representative negative sample set.
- The extension decision is now made: `.xtcr` is the primary extension, and `.core` remains supported only for backward compatibility.

## Evidence and reproducibility

GitHub code search:

- [All files with the .core extension](https://github.com/search?q=extension%3Acore&type=code)
- [Files containing the CORE opening tag](https://github.com/search?q=extension%3Acore+%22%3Ccore%3E%22&type=code)
- [Files containing the CORE closing tag](https://github.com/search?q=extension%3Acore+%22%3C%2Fcore%3E%22&type=code)
- [Files containing a CORE let tag](https://github.com/search?q=extension%3Acore+%22%3Clet%22&type=code)

Search results and counts can change. Re-run these searches before preparing any upstream contribution.

## New `.xtcr` extension check

GitHub code search was queried for `extension:xtcr` and `extension:xtcr "<core>"`. Both returned **zero indexed results** on 2026-12-24. This is a useful collision signal, but it also means there is not yet evidence of public adoption. The extension must accumulate real, independently authored files across distinct repositories before it can satisfy Linguist's usage requirements.

## Decision

**Do not submit a Linguist pull request yet.** The current evidence does not establish eligible adoption of AXT CORE. The legacy `.core` suffix has substantial collisions, while `.xtcr` currently has no indexed usage. The standalone MIT-licensed grammar is now public at https://github.com/ebidarya630-bit/axt-core-grammar, and its official `script/add-grammar` workflow has passed. Grammar readiness is therefore no longer the blocker. The remaining major blocker is real, independently authored `.xtcr` usage across distinct repositories, followed by final sample provenance and upstream classifier tests. Re-run the search audit as adoption grows.
