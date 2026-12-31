# Multi-file CORE projects

CORE modules use explicit imports and exports. Each module is a normal `.xtcr` file with one `<core>` root.

## Export a value

```xml
<core>
  <let name="message" value="'Hello from a module'"/>
  <export name="message"/>
</core>
```

## Import a module

```xml
<core>
  <import src="./modules/greeting.xtcr" as="greeting"/>
  <emit value="{{ greeting.message }}"/>
</core>
```

## Example layout

```text
my-project/
├── axtcore.xtcr
└── modules/
    ├── greeting.xtcr
    └── details.xtcr
```

The host supplies `resolveModule(specifier, importerId)` to `runModules`. This keeps file and network access under host control. The CORE runtime itself does not read arbitrary paths.

The current reference loader detects circular imports and caches module exports during one run.
