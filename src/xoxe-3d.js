const MATERIAL_PRESETS = Object.freeze({
  standard: { metalness: 0, roughness: 0.45 },
  metal: { metalness: 0.92, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.18 },
  glass: { metalness: 0, roughness: 0.06, transmission: 0.96, thickness: 0.55, ior: 1.5, transparent: true, opacity: 0.48, clearcoat: 1 },
  stone: { metalness: 0, roughness: 0.88 },
  wood: { metalness: 0, roughness: 0.62, clearcoat: 0.08 },
  ceramic: { metalness: 0.04, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.12 },
  fabric: { metalness: 0, roughness: 0.96, sheen: 0.85, sheenRoughness: 0.72 },
  liquid: { metalness: 0.02, roughness: 0.035, transmission: 0.94, thickness: 0.8, ior: 1.333, transparent: true, opacity: 0.7, clearcoat: 1 }
});
const MATERIAL_NAMES = new Set(Object.keys(MATERIAL_PRESETS));
const fail = (message, code = "XOXE_3D_INVALID_CONFIG") => {
  const error = new Error(message);
  error.name = "XOXE3DError";
  error.code = code;
  throw error;
};
const finite = (value, fallback, min, max, label) => {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isFinite(number) || number < min || number > max) fail(label + " must be between " + min + " and " + max + ".");
  return number;
};
const triple = (value, fallback, label) => {
  if (value === undefined) return [...fallback];
  const parts = String(value).split(",").map(Number);
  if (parts.length !== 3 || parts.some(number => !Number.isFinite(number) || Math.abs(number) > 10000)) fail(label + " must contain three finite comma-separated numbers.");
  return parts;
};
const colorPattern = /^(?:#[0-9a-f]{3}|#[0-9a-f]{6}|#[0-9a-f]{8}|[a-z]{1,24})$/i;

function readAttributes(source) {
  const result = Object.create(null);
  for (const match of source.matchAll(/([a-z][a-z0-9_-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s/>]+))/gi)) {
    result[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4];
  }
  return result;
}

function normalizeMesh(attrs, section, index) {
  const text = attrs.text ?? attrs.value;
  if (!text || !attrs.font) fail("A 3D mesh needs non-empty text/value and a font alias.", "XOXE_3D_MISSING_FONT_OR_TEXT");
  if (text.length > 2000) fail("3D text is limited to 2000 characters.", "XOXE_3D_TEXT_TOO_LONG");
  const material = (attrs.material || "standard").toLowerCase();
  if (!MATERIAL_NAMES.has(material)) fail("Unsupported PBR material: " + material, "XOXE_3D_UNSUPPORTED_MATERIAL");
  const color = attrs.color || "#08ffc8";
  if (!colorPattern.test(color)) fail("Invalid 3D material color.", "XOXE_3D_INVALID_COLOR");
  const depth = finite(attrs.depth, 0.24, 0.001, 100, "depth");
  const size = finite(attrs.size, 1, 0.001, 1000, "size");
  const bevel = finite(attrs.bevel, 0.025, 0, 10, "bevel");
  const bevelSegments = Math.round(finite(attrs["bevel-segments"], 3, 1, 12, "bevel-segments"));
  const curveSegments = Math.round(finite(attrs["curve-segments"], 8, 1, 32, "curve-segments"));
  const steps = Math.round(finite(attrs.steps, 1, 1, 16, "steps"));
  const roughness = finite(attrs.roughness, MATERIAL_PRESETS[material].roughness, 0, 1, "roughness");
  const metalness = finite(attrs.metalness, MATERIAL_PRESETS[material].metalness, 0, 1, "metalness");
  const position = triple(attrs.position, [0, 0, 0], "position");
  const rotation = triple(attrs.rotation, [0, 0, 0], "rotation");
  const scale = triple(attrs.scale, [1, 1, 1], "scale");
  if (scale.some(number => number === 0 || Math.abs(number) > 100)) fail("3D scale components must be non-zero and within ±100.");
  return {
    id: attrs.id || "xoxe-mesh-" + index,
    section,
    text,
    font: attrs.font,
    size,
    depth,
    bevel,
    bevelSegments,
    curveSegments,
    steps,
    material,
    color,
    roughness,
    metalness,
    position,
    rotation,
    scale,
    castShadow: attrs["cast-shadow"] !== "false",
    receiveShadow: attrs["receive-shadow"] !== "false"
  };
}

/** Parse declarative <mesh /> nodes into validated, renderer-independent 3D descriptors. */
export function parseXOXE3D(source, options = {}) {
  if (typeof source !== "string") throw new TypeError("XOXE source must be a string.");
  const section = options.section ?? "cxp";
  const blocks = [...source.matchAll(/<xoxe\b[^>]*>([\s\S]*?)<\/xoxe\s*>/gi)].map(match => match[1]);
  const meshes = [];
  for (const block of blocks) {
    const owner = block.match(/^\s*section\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s\r\n]+))/im);
    if ((owner?.[1] ?? owner?.[2] ?? owner?.[3]) !== section) continue;
    for (const match of block.matchAll(/<mesh\b([^>]*)\/\s*>/gi)) meshes.push(normalizeMesh(readAttributes(match[1]), section, meshes.length));
  }
  const ids = new Set();
  for (const mesh of meshes) {
    if (ids.has(mesh.id)) fail("Duplicate 3D mesh id: " + mesh.id, "XOXE_3D_DUPLICATE_ID");
    ids.add(mesh.id);
  }
  return meshes;
}

/** Build real extruded text geometry and a physically based material using an injected Three.js namespace. */
export function createXOXE3D(THREE, font, descriptor, options = {}) {
  if (!THREE || typeof THREE.Group !== "function" || typeof THREE.ExtrudeGeometry !== "function" ||
      typeof THREE.Mesh !== "function" || typeof THREE.MeshPhysicalMaterial !== "function") {
    fail("A compatible Three.js namespace with ExtrudeGeometry and MeshPhysicalMaterial is required.", "XOXE_3D_THREE_REQUIRED");
  }
  if (!font || typeof font.generateShapes !== "function") fail("A loaded Three.js Font is required.", "XOXE_3D_FONT_REQUIRED");
  if (!descriptor || typeof descriptor.text !== "string") fail("A validated XOXE 3D descriptor is required.");
  const shapes = font.generateShapes(descriptor.text, descriptor.size);
  if (!Array.isArray(shapes) || !shapes.length) fail("The selected font produced no glyph shapes.", "XOXE_3D_EMPTY_GLYPHS");
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: descriptor.depth,
    bevelEnabled: descriptor.bevel > 0,
    bevelSegments: descriptor.bevelSegments,
    steps: descriptor.steps,
    bevelSize: descriptor.bevel,
    bevelThickness: descriptor.bevel,
    curveSegments: descriptor.curveSegments
  });
  geometry.computeVertexNormals?.();
  geometry.computeBoundingBox?.();
  if (geometry.boundingBox && typeof geometry.translate === "function") {
    const box = geometry.boundingBox;
    geometry.translate(
      -(box.min.x + box.max.x) / 2,
      -(box.min.y + box.max.y) / 2,
      -(box.min.z + box.max.z) / 2
    );
  }
  const preset = MATERIAL_PRESETS[descriptor.material] || MATERIAL_PRESETS.standard;
  const materialOptions = {
    ...preset,
    color: descriptor.color,
    roughness: descriptor.roughness,
    metalness: descriptor.metalness,
    side: THREE.DoubleSide
  };
  if (options.materialMaps && typeof options.materialMaps === "object") {
    for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "displacementMap", "envMap"]) {
      if (options.materialMaps[key] !== undefined) materialOptions[key] = options.materialMaps[key];
    }
  }
  const material = new THREE.MeshPhysicalMaterial(materialOptions);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = descriptor.id;
  mesh.castShadow = descriptor.castShadow;
  mesh.receiveShadow = descriptor.receiveShadow;
  const group = new THREE.Group();
  group.name = descriptor.id;
  group.position.set(...descriptor.position);
  group.rotation.set(...descriptor.rotation.map(value => value * Math.PI / 180));
  group.scale.set(...descriptor.scale);
  group.add(mesh);
  group.userData = { ...(group.userData || {}), xoxe: { ...descriptor }, materialModel: "physically-based-rendering" };
  return group;
}

/** Mount one XOXE mesh in a lit WebGL scene. The caller supplies Three.js and a loaded font. */
export function mountXOXE3D(container, THREE, font, descriptor, options = {}) {
  if (!container || typeof container.appendChild !== "function") fail("A DOM container is required.", "XOXE_3D_CONTAINER_REQUIRED");
  if (typeof THREE?.WebGLRenderer !== "function" || typeof THREE?.PerspectiveCamera !== "function" ||
      typeof THREE?.Scene !== "function" || typeof THREE?.AmbientLight !== "function" ||
      typeof THREE?.DirectionalLight !== "function") {
    fail("Three.js WebGLRenderer, Scene, PerspectiveCamera and light classes are required.", "XOXE_3D_THREE_REQUIRED");
  }
  const width = Math.max(1, container.clientWidth || options.width || 640);
  const height = Math.max(1, container.clientHeight || options.height || 360);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(options.background || "#101820");
  const camera = new THREE.PerspectiveCamera(options.fov || 38, width / height, 0.01, 2000);
  camera.position.set(0, 0, options.cameraDistance || 4.2);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xffffff, options.ambientIntensity ?? 1.15));
  const key = new THREE.DirectionalLight(0xffffff, options.keyIntensity ?? 3.2);
  key.position.set(-3, 5, 6);
  key.castShadow = true;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x75dfff, options.rimIntensity ?? 1.4);
  rim.position.set(4, -2, -4);
  scene.add(rim);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: options.alpha ?? false });
  renderer.setPixelRatio(Math.min(options.maxPixelRatio || 2, container.ownerDocument?.defaultView?.devicePixelRatio || 1));
  renderer.setSize(width, height);
  if (renderer.shadowMap) renderer.shadowMap.enabled = true;
  const object = createXOXE3D(THREE, font, descriptor, options);
  scene.add(object);
  container.appendChild(renderer.domElement);
  const render = () => renderer.render(scene, camera);
  render();
  const view = container.ownerDocument?.defaultView;
  const resize = () => {
    const nextWidth = Math.max(1, container.clientWidth || width);
    const nextHeight = Math.max(1, container.clientHeight || height);
    camera.aspect = nextWidth / nextHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(nextWidth, nextHeight);
    render();
  };
  view?.addEventListener?.("resize", resize);
  const ResizeObserverClass = view?.ResizeObserver;
  const observer = ResizeObserverClass ? new ResizeObserverClass(resize) : null;
  observer?.observe(container);
  let disposed = false;
  return {
    scene, camera, renderer, object, render,
    dispose() {
      if (disposed) return;
      disposed = true;
      observer?.disconnect();
      view?.removeEventListener?.("resize", resize);
      object.traverse?.(child => {
        child.geometry?.dispose?.();
        if (Array.isArray(child.material)) child.material.forEach(material => material.dispose?.());
        else child.material?.dispose?.();
      });
      renderer.dispose?.();
      renderer.domElement?.remove?.();
    }
  };
}

export const XOXE3DMaterialPresets = MATERIAL_PRESETS;
