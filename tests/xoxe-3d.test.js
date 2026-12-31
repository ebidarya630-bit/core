import test from "node:test";
import { readFile } from "node:fs/promises";
import * as THREE from "three";
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import assert from "node:assert/strict";
import { compileXOXE, parseXOXE3D, createXOXE3D, XOXE3DMaterialPresets } from "../src/index.js";

const source = (mesh, section = "cxp") => "<xoxe>\n  section = " + section + "\n  " + mesh + "\n</xoxe>";

test("XOXE compilation exposes validated 3D mesh descriptors", () => {
  const compiled = compileXOXE(source('<mesh id="hero" text="AXT" font="axt-display" size="1.4" depth="0.3" material="metal" color="#08FFC8" />'));
  assert.equal(compiled.meshes.length, 1);
  assert.equal(compiled.meshes[0].id, "hero");
  assert.equal(compiled.meshes[0].text, "AXT");
  assert.equal(compiled.meshes[0].material, "metal");
  assert.equal(compiled.meshes[0].depth, 0.3);
});

test("3D declarations are section-owned and ignore other XOXE sections", () => {
  const all = source('<mesh text="CXP" font="axt" />') + source('<mesh text="STUDIO" font="axt" />', "studio");
  assert.equal(parseXOXE3D(all).length, 1);
  assert.equal(parseXOXE3D(all, { section: "studio" })[0].text, "STUDIO");
});

test("3D mesh validation rejects missing fonts, unsafe colors and unsupported materials", () => {
  assert.throws(() => parseXOXE3D(source('<mesh text="AXT" />')), { code: "XOXE_3D_MISSING_FONT_OR_TEXT" });
  assert.throws(() => parseXOXE3D(source('<mesh text="AXT" font="axt" material="hologram" />')), { code: "XOXE_3D_UNSUPPORTED_MATERIAL" });
  assert.throws(() => parseXOXE3D(source('<mesh text="AXT" font="axt" color="red;position:fixed" />')), { code: "XOXE_3D_INVALID_COLOR" });
  assert.throws(() => parseXOXE3D(source('<mesh text="AXT" font="axt" depth="0" />')), { code: "XOXE_3D_INVALID_CONFIG" });
  assert.throws(() => parseXOXE3D(source('<mesh id="same" text="A" font="a" /><mesh id="same" text="B" font="a" />')), { code: "XOXE_3D_DUPLICATE_ID" });
});

test("PBR presets provide physically based settings for every supported material", () => {
  for (const name of ["standard", "metal", "glass", "stone", "wood", "ceramic", "fabric", "liquid"]) {
    assert.ok(Number.isFinite(XOXE3DMaterialPresets[name].roughness), name);
    assert.ok(Number.isFinite(XOXE3DMaterialPresets[name].metalness), name);
  }
  assert.ok(XOXE3DMaterialPresets.glass.transmission > 0.9);
  assert.ok(XOXE3DMaterialPresets.metal.metalness > 0.8);
});

test("createXOXE3D builds centered extruded geometry and MeshPhysicalMaterial", () => {
  class Group {
    constructor() {
      this.children = [];
      this.position = { set: (...v) => { this.position.values = v; } };
      this.rotation = { set: (...v) => { this.rotation.values = v; } };
      this.scale = { set: (...v) => { this.scale.values = v; } };
      this.userData = {};
    }
    add(child) { this.children.push(child); }
  }
  class Geometry {
    constructor(shapes, options) {
      this.shapes = shapes;
      this.options = options;
      this.boundingBox = { min: { x: 0, y: 0, z: 0 }, max: { x: 4, y: 2, z: 1 } };
    }
    computeVertexNormals() { this.normalsComputed = true; }
    computeBoundingBox() { this.boundsComputed = true; }
    translate(...values) { this.translation = values; }
  }
  class Material { constructor(options) { this.options = options; } }
  class Mesh {
    constructor(geometry, material) { this.geometry = geometry; this.material = material; }
  }
  const THREE = { Group, ExtrudeGeometry: Geometry, MeshPhysicalMaterial: Material, Mesh, DoubleSide: 2 };
  const font = { generateShapes: (text, size) => [{ text, size }] };
  const descriptor = parseXOXE3D(source('<mesh id="logo" text="AXT" font="axt" material="metal" rotation="0,15,0" />'))[0];
  const group = createXOXE3D(THREE, font, descriptor);
  const mesh = group.children[0];
  assert.equal(mesh.geometry.options.depth, descriptor.depth);
  assert.equal(mesh.geometry.options.bevelEnabled, true);
  assert.deepEqual(mesh.geometry.translation, [-2, -1, -0.5]);
  assert.equal(mesh.material.options.metalness, descriptor.metalness);
  assert.equal(mesh.material.options.roughness, descriptor.roughness);
  assert.equal(group.rotation.values[1], Math.PI / 12);
  assert.equal(group.userData.materialModel, "physically-based-rendering");
});

test("createXOXE3D rejects missing Three.js or font runtime", () => {
  const descriptor = parseXOXE3D(source('<mesh text="AXT" font="axt" />'))[0];
  assert.throws(() => createXOXE3D({}, {}, descriptor), { code: "XOXE_3D_THREE_REQUIRED" });
  assert.throws(() => createXOXE3D({ Group() {} }, {}, descriptor), { code: "XOXE_3D_THREE_REQUIRED" });
});


test("mountXOXE3D creates a lit WebGL scene and disposes resources", async () => {
  const { mountXOXE3D } = await import("../src/index.js");
  class Group {
    constructor() {
      this.children = [];
      this.position = { set() {} };
      this.rotation = { set() {} };
      this.scale = { set() {} };
      this.userData = {};
    }
    add(child) { this.children.push(child); }
    traverse(callback) { callback(this); for (const child of this.children) callback(child); }
  }
  class Geometry {
    constructor() { this.boundingBox = { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } }; }
    computeVertexNormals() {}
    computeBoundingBox() {}
    translate() {}
    dispose() { this.disposed = true; }
  }
  class Material {
    constructor(options) { this.options = options; }
    dispose() { this.disposed = true; }
  }
  class Mesh {
    constructor(geometry, material) { this.geometry = geometry; this.material = material; }
  }
  class Scene { constructor() { this.children = []; } add(value) { this.children.push(value); } }
  class Camera {
    constructor() { this.position = { set() {} }; }
    lookAt() {}
    updateProjectionMatrix() {}
  }
  class Light { constructor() { this.position = { set() {} }; } }
  class Renderer {
    constructor() { this.domElement = { remove() { this.removed = true; } }; this.shadowMap = {}; this.renderCount = 0; }
    setPixelRatio() {}
    setSize() {}
    render() { this.renderCount++; }
    dispose() { this.disposed = true; }
  }
  class Observer {
    constructor(callback) { this.callback = callback; }
    observe() {}
    disconnect() { this.disconnected = true; }
  }
  const view = {
    devicePixelRatio: 2,
    ResizeObserver: Observer,
    addEventListener() {},
    removeEventListener() {}
  };
  const container = {
    clientWidth: 480,
    clientHeight: 240,
    children: [],
    ownerDocument: { defaultView: view },
    appendChild(node) { this.children.push(node); }
  };
  const THREE = {
    Group, ExtrudeGeometry: Geometry, MeshPhysicalMaterial: Material, Mesh,
    Scene, Color: class { constructor(value) { this.value = value; } },
    PerspectiveCamera: Camera, AmbientLight: Light, DirectionalLight: Light,
    WebGLRenderer: Renderer, DoubleSide: 2
  };
  const descriptor = parseXOXE3D(source('<mesh text="AXT" font="axt" material="ceramic" />'))[0];
  const mounted = mountXOXE3D(container, THREE, { generateShapes: () => [{}] }, descriptor);
  assert.equal(container.children.length, 1);
  assert.equal(mounted.scene.children.length, 3 + 1);
  assert.equal(mounted.renderer.renderCount, 1);
  mounted.dispose();
  assert.equal(mounted.renderer.disposed, true);
  assert.equal(mounted.object.children[0].geometry.disposed, true);
  assert.equal(mounted.object.children[0].material.disposed, true);
});


test("real Three.js creates actual extruded AXT glyph geometry and a PBR material", async () => {
  const fontData = JSON.parse(await readFile(
    new URL("../node_modules/three/examples/fonts/helvetiker_regular.typeface.json", import.meta.url),
    "utf8"
  ));
  const font = new FontLoader().parse(fontData);
  const descriptor = parseXOXE3D(source(
    '<mesh id="real-axt" text="AXT CORE" font="helvetiker" size="1.1" depth="0.28" bevel="0.025" material="metal" color="#08FFC8" />'
  ))[0];
  const group = createXOXE3D(THREE, font, descriptor);
  const mesh = group.children[0];
  assert.equal(group.name, "real-axt");
  assert.equal(mesh.name, "real-axt");
  assert.equal(mesh.geometry.isBufferGeometry, true);
  assert.ok(mesh.geometry.attributes.position.count > 0);
  assert.ok(mesh.geometry.attributes.normal.count > 0);
  assert.equal(mesh.material.isMeshPhysicalMaterial, true);
  assert.equal(mesh.material.metalness, descriptor.metalness);
  assert.equal(mesh.material.roughness, descriptor.roughness);
  assert.ok(mesh.geometry.boundingBox.max.x > mesh.geometry.boundingBox.min.x);
  mesh.geometry.dispose();
  mesh.material.dispose();
});
