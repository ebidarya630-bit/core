# COXTEX Entry Format

COXTEX stores named text content in separate files so CORE source can request it by a stable name.

## Physical file

Every entry uses the same filename:

```text
txt.xtcr
```

Entries can live in different directories and still share that filename.

## Declaring a name

The first non-empty, non-comment line must declare the public name:

```text
name = html txt

Welcome to my website!
This text is provided by COXTEX.
# This comment is ignored by the resolver.
```

The content name is `html txt`. It is not the path and not the filename.

## Importing from CORE

```xml
<core>
  import html txt
</core>
```

The CORE host provides the directories to search. CXP finds the matching `txt.xtcr`, removes comment lines beginning with `#`, and returns the remaining text.

## Duplicate names

Two entries with the same declared name inside the supplied search roots are ambiguous. The resolver must report an error rather than silently selecting one.
