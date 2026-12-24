# Proposed GitHub Linguist language entry

This is a proposal for a future contribution to `github-linguist/linguist`. It is not an active Linguist definition and must not be copied upstream until the usage requirements and all contribution checks are satisfied.

Proposed entry (alphabetical insertion point and YAML formatting must be checked against the upstream file at submission time):

```yaml
AXT CORE:
  type: programming
  color: "#08FFC8"
  extensions:
    - ".xtcr"
  tm_scope: source.core
  ace_mode: text
  aliases:
    - CORE
```

## Field rationale

- `type: programming`: CORE is intended to be an executable programming language, not prose or a data format.
- `extensions: [".xtcr"]`: only the selected unique primary extension is proposed. The legacy `.core` extension is excluded because of unrelated hardware/IP-core collisions.
- `tm_scope: source.core`: matches the public MIT-licensed TextMate grammar.
- `ace_mode: text`: use the generic Ace mode unless a real compatible Ace mode exists at contribution time.
- `color`: the project's proposed brand color.
- `aliases`: allows the short project name to be used in language references.

Do not add `language_id` manually. Linguist's documented `script/update-ids` command must generate it after the entry is added in the upstream contribution branch.
