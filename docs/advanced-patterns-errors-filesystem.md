# Advanced patterns, errors, and file capabilities

## Nested destructuring

`<unpack>` accepts the original flat `names` form and a recursive JSON-shaped `pattern`:

```xml
<core>
  <unpack value="{{ profile }}" pattern='{"name":"userName","stats":{"level":"level","score":"score"}}'/>
  <unpack value="{{ coordinates }}" pattern='["x",["y","z"]]'/>
</core>
```

Strings are binding names. Arrays describe nested array positions. Objects map safe own data-property keys to nested patterns. Pattern binding is atomic: names are validated for duplicates before any variable is declared. Sparse arrays, accessors, missing keys, unsafe property names, and mismatched shapes are rejected. The same behavior is available in synchronous and asynchronous runtimes.

## Custom errors

```xml
<core>
  <function name="loadInventory">
    <throw type="InventoryError" code="APP_STOCK_EMPTY" value="No stock remains"/>
  </function>
  <try><call name="loadInventory"/></try>
  <catch name="problem">
    <emit value="{{ problem.name }}"/>
    <emit value="{{ problem.code }}"/>
    <emit value="{{ problem.message }}"/>
    <emit value="{{ problem.coreTrace }}"/>
    <emit value="{{ problem.coreStack }}"/>
  </catch>
</core>
```

Catch bindings expose `name`, `message`, `code`, `value`, `coreTrace`, and `coreStack`. CORE trace metadata is included when available. Custom type and code values are labels, not dynamically loaded host classes.

## File and folder operations

CORE does not open arbitrary host files by default. File operations are only available through explicitly supplied capability handlers. Supported actions are `read`, `write`, `delete`, `list`, `stat`, and `mkdir`.

```xml
<core>
  <io capability="filesystem" action="list" key="reports" result="entries"/>
  <io capability="filesystem" action="read" key="reports/today.txt" result="contents"/>
</core>
```

The host application supplies each allowed handler under `options.capabilities.filesystem`. Only provided operations are granted. The runtime validates capability names, operation names, and non-empty bounded path keys, but the host adapter remains responsible for enforcing its filesystem root, symlink policy, quotas, and operating-system permissions. Do not expose an unrestricted host filesystem adapter to untrusted CORE programs. Async handlers are supported by `runAsync`; synchronous `run` rejects Promise-returning handlers.