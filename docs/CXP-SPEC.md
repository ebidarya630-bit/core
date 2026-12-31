# CXP Specification

CXP is AXT's advanced text-file system. Its purpose is to create, organize, resolve, process, and present professional text content.

## 1. System components

- CXP: the overall advanced text-file system.
- COXTEX: the named text-entry storage format and resolver.
- XOXE CXP: the advanced text programming and rendering engine.
- CORE: the unified language kernel that includes COXTEX resolution and XOXE compilation.

COXTEX and XOXE are built into CORE. XOXE blocks are written directly inside the single `<core>` root, and `section = cxp` identifies the CXP-owned block. No separate `import xoxe cxp` declaration or external CXP runtime is required.

## 2. COXTEX entry format

Every COXTEX entry is a UTF-8 text file physically named txt.xtcr.

Its first non-empty, non-comment line declares the public name:

    name = hero heading

    Welcome to AXT.

The public name is independent of the directory and filename. Comment lines whose first non-whitespace character is # are omitted from resolved content.

## 3. Resolution

The host supplies allowed search roots. The resolver recursively searches for txt.xtcr entries.

- Exactly one matching declared name: return its content.
- No match: return CXP_NOT_FOUND.
- Multiple matches: return CXP_AMBIGUOUS.
- Missing or invalid name declarations: return a validation error.

The resolver does not infer public names from directories.

## 4. XOXE CXP ownership

Every XOXE section uses the same tags:

    <xoxe>
      section = cxp
      ...
    </xoxe>

section identifies the owning section-specific kernel. The tag names remain the same for all sections.

The official one-word pronunciation of XOXE is کوکس, with Latin phonetic spelling COXE.

## 5. Text processing model

XOXE CXP processes text content and presentation. It intentionally does not provide general-purpose conditionals, loops, or arbitrary JavaScript. Function bodies are restricted to the supported set and update statements.

Character ranges are zero-based and end-exclusive, measured in grapheme clusters. A grapheme cluster may contain multiple Unicode code points, such as a joined emoji or a base character plus a combining mark.

Nested style elements form a style tree. Child styles inherit parent declarations and can override individual properties.

## 6. Output and host responsibilities

XOXE CXP compiles text into HTML/SVG and returns metadata, CSS animation definitions, input declarations, and generated browser binding code. The host is responsible for placing the output in a document, including font-face CSS, and executing the generated binding script when interactive controls are used.

## 7. Security

- Text and attributes are HTML-escaped.
- CSS values are validated before output.
- Font paths must remain inside host-approved asset roots.
- Font formats and file size are restricted.
- XOXE function bodies do not execute arbitrary JavaScript.

## 8. Rendering boundaries

CSS transforms, perspective, and depth shadows are 2D HTML/SVG presentation effects. The separate XOXE 3D adapter creates actual extruded mesh geometry with Three.js. PBR controls surface appearance, not physical simulation.

## 9. Versioning

Breaking changes to COXTEX naming, comment handling, resolution behavior, or XOXE syntax require a major version change.


## 10. 3D text mesh declarations

A section may declare one or more self-closing `<mesh />` elements inside its `<xoxe>` block. Supported attributes:

- `id`: unique mesh identifier within the selected section.
- `text` or `value`: non-empty text, maximum 2000 characters.
- `font`: host-provided Three.js Font alias.
- `size`, `depth`, `bevel`, `bevel-segments`, `curve-segments`, `steps`.
- `material`, `color`, `roughness`, `metalness`.
- `position`, `rotation`, `scale`: three comma-separated numeric components. Rotation is in degrees.

Example:

```text
<xoxe>
  section = cxp
  <mesh id="logo" text="AXT" font="axt-display" size="1.2" depth="0.3" bevel="0.03" material="metal" color="#08FFC8" />
</xoxe>
```

`compileXOXE` returns validated mesh descriptors in `meshes`. It does not create WebGL objects during compilation.

## 11. 3D runtime and PBR materials

The mesh font alias must resolve to a Three.js Font object loaded with FontLoader from typeface JSON. It is separate from CSS WOFF/TTF font aliases. The host injects a compatible Three.js namespace and loaded Three.js Font:

```js
import { compileXOXE, createXOXE3D, mountXOXE3D } from "@axt/core";
const compiled = compileXOXE(source);
const descriptor = compiled.meshes[0];
const object = createXOXE3D(THREE, loadedFont, descriptor);
const mounted = mountXOXE3D(container, THREE, loadedFont, descriptor);
mounted.dispose();
```

The runtime builds actual extruded glyph geometry with bevel options and centers it. It applies `MeshPhysicalMaterial` with these presets: standard, metal, glass, stone, wood, ceramic, fabric and liquid. Roughness, metalness, transmission, thickness, IOR, clearcoat and sheen are physical-rendering parameters. Optional map textures can be injected by the host.

This is physically based rendering, not a physical simulation of matter. It does not simulate deformation, fluid dynamics, fractures or material forces. The host remains responsible for loading Three.js, fonts and texture maps, selecting an environment map, and choosing a compatible WebGL renderer configuration.
