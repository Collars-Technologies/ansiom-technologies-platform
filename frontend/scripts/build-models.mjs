/**
 * Draws the three illustrative machines and saves them as .glb files in public/models.
 * Run "npm run models" after a change here. These are simplified drawings, not CAD data.
 *
 * Units are metres, Y is up, the floor is at 0. Each top-level group is one machine part:
 * BED, GANTRY, SPINDLE or CONTROLLER. Its "explode" value says where it goes in the exploded view,
 * and an empty "hotspot" object marks the place of its button.
 */
import { mkdir, writeFile } from "node:fs/promises";
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// The exporter was written for browsers and needs this one missing class.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend?.();
    });
  }
};

const paint = (name, color, roughness, metalness = 0, extra = {}) =>
  Object.assign(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }), { name });

const M = {
  blue: paint("blue", "#0b5cad", 0.38, 0.15),
  light: paint("light", "#dfe6ef", 0.45, 0.1),
  steel: paint("steel", "#b9c3cf", 0.28, 0.85),
  dark: paint("dark", "#2a3444", 0.5, 0.3),
  gold: paint("gold", "#fab505", 0.35, 0.3),
  stone: paint("stone", "#d9c6a4", 0.85),
  carved: paint("carved", "#b08f5c", 0.9),
  blade: paint("blade", "#cfd6de", 0.18, 1),
  sheet: paint("sheet", "#aab4c0", 0.3, 0.9),
  screen: paint("screen", "#06152b", 0.2, 0, { emissive: new THREE.Color("#0b5cad"), emissiveIntensity: 0.6 }),
  beam: paint("beam", "#ffd35c", 0.4, 0, { emissive: new THREE.Color("#ffb300"), emissiveIntensity: 2 }),
};

/** Collects shapes and joins those of one colour, so that a part costs only a few draw calls. */
class Part {
  shapes = new Map();

  constructor(name, explode, hotspot) {
    Object.assign(this, { name, explode, hotspot });
  }

  add(material, geometry, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
    const placed = geometry.index ? geometry.toNonIndexed() : geometry;
    placed.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    placed.deleteAttribute("uv");
    this.shapes.set(material, [...(this.shapes.get(material) ?? []), placed]);
    return this;
  }

  /** A block with softened edges. The position is the middle of its underside. */
  box(material, [w, h, d], [x, y, z], turn) {
    const radius = Math.min(0.018, w / 4, h / 4, d / 4);
    return this.add(material, new RoundedBoxGeometry(w, h, d, 1, radius), [x, y + h / 2, z], turn);
  }

  /** A plain block, for small things where soft edges would not be seen. */
  bar(material, [w, h, d], [x, y, z], turn) {
    return this.add(material, new THREE.BoxGeometry(w, h, d), [x, y + h / 2, z], turn);
  }

  /** A round part. The position is its middle. */
  tube(material, [top, bottom, height], position, turn, sides = 28) {
    return this.add(material, new THREE.CylinderGeometry(top, bottom, height, sides), position, turn);
  }

  /** An energy chain: short links laid along a half circle between two straight runs. */
  chain([x, y, z], length, radius) {
    const links = [];
    const step = 0.055;
    for (let s = 0; s < length; s += step) links.push([s, 0, 0]);
    for (let a = 0; a <= Math.PI; a += step / radius) {
      links.push([length + Math.sin(a) * radius, radius - Math.cos(a) * radius, a]);
    }
    for (let s = length; s > length * 0.35; s -= step) links.push([s, radius * 2, 0]);
    for (const [dx, dy, angle] of links) this.bar(M.dark, [0.045, 0.035, 0.09], [x + dx, y + dy, z], [0, 0, angle]);
    return this;
  }

  build() {
    const group = new THREE.Group();
    group.name = this.name;
    group.userData.explode = this.explode;
    for (const [material, list] of this.shapes) {
      const mesh = new THREE.Mesh(mergeVertices(mergeGeometries(list)), material);
      mesh.name = `${this.name}-${material.name}`;
      group.add(mesh);
    }
    const mark = new THREE.Object3D();
    mark.name = `hotspot-${this.name}`;
    mark.position.set(...this.hotspot);
    group.add(mark);
    return group;
  }
}

const HALF = Math.PI / 2;

/** A free-standing control desk with screen, keys and stop button, facing +Z. */
function desk(part, x, z) {
  part
    .box(M.light, [0.55, 1.0, 0.42], [x, 0, z])
    .box(M.blue, [0.57, 0.08, 0.44], [x, 0.04, z])
    .box(M.dark, [0.6, 0.46, 0.09], [x, 1.04, z - 0.08], [-0.2, 0, 0])
    .bar(M.screen, [0.5, 0.34, 0.01], [x, 1.1, z - 0.028], [-0.2, 0, 0])
    .box(M.dark, [0.5, 0.03, 0.2], [x, 1.0, z + 0.09])
    .tube(M.gold, [0.035, 0.035, 0.04], [x + 0.2, 1.05, z + 0.12])
    .bar(M.steel, [0.16, 0.02, 0.02], [x, 0.6, z + 0.21]);
  for (let i = 0; i < 8; i++) part.bar(M.steel, [0.035, 0.012, 0.035], [x - 0.2 + i * 0.045, 1.03, z + 0.09]);
  return part;
}

/** A carved flower: ring, eight petals and a raised centre. */
function flower(part, x, y, z, size) {
  part.add(M.carved, new THREE.TorusGeometry(size, size * 0.06, 6, 36), [x, y, z], [HALF, 0, 0]);
  part.tube(M.carved, [size * 0.14, size * 0.18, 0.02], [x, y + 0.004, z]);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const petal = new THREE.SphereGeometry(1, 12, 8).scale(size * 0.3, 0.014, size * 0.13);
    part.add(M.carved, petal, [x + Math.cos(a) * size * 0.58, y, z + Math.sin(a) * size * 0.58], [0, -a, 0]);
  }
}

function router() {
  const bed = new Part("BED", [0, 0, 0], [-1.2, 0.86, 1.0]);
  bed.box(M.light, [3.6, 0.34, 2.3], [0, 0.22, 0]).box(M.blue, [3.62, 0.1, 2.32], [0, 0.3, 0]);
  for (const x of [-1.5, -0.5, 0.5, 1.5]) for (const z of [-0.95, 0.95]) bed.box(M.dark, [0.24, 0.22, 0.24], [x, 0, z]);
  for (let i = 0; i < 9; i++) bed.bar(M.steel, [3.4, 0.05, 0.15], [0, 0.56, -0.8 + i * 0.2]);
  bed.box(M.stone, [2.7, 0.11, 1.5], [0, 0.61, 0]);
  for (let i = 0; i < 4; i++) for (const z of [-0.36, 0.36]) flower(bed, -0.99 + i * 0.66, 0.722, z, 0.26);

  const gantry = new Part("GANTRY", [0, 0.75, 0], [-0.16, 1.72, 0.85]);
  for (const z of [-1.08, 1.08]) {
    bed.bar(M.steel, [3.5, 0.05, 0.05], [0, 0.57, z]);
    gantry
      .box(M.blue, [0.62, 0.14, 0.16], [0.1, 0.62, z])
      .box(M.blue, [0.36, 0.9, 0.14], [0.1, 0.72, z])
      .box(M.dark, [0.16, 0.24, 0.16], [0.42, 0.62, z]);
  }
  gantry
    .box(M.blue, [0.34, 0.4, 2.32], [0.1, 1.4, 0])
    .bar(M.steel, [0.04, 0.045, 2.1], [-0.09, 1.46, 0])
    .bar(M.steel, [0.04, 0.045, 2.1], [-0.09, 1.68, 0])
    .box(M.gold, [0.345, 0.04, 2.325], [0.1, 1.8, 0]);

  const spindle = new Part("SPINDLE", [-0.95, 0.75, 0], [-0.42, 1.36, 0.36]);
  for (const z of [-0.36, 0.36]) {
    spindle
      .box(M.light, [0.08, 0.72, 0.34], [-0.15, 1.14, z])
      .box(M.dark, [0.18, 0.2, 0.2], [-0.24, 1.82, z])
      .box(M.light, [0.12, 0.16, 0.26], [-0.24, 1.34, z])
      .tube(M.steel, [0.085, 0.085, 0.46], [-0.31, 1.26, z])
      .tube(M.dark, [0.09, 0.09, 0.07], [-0.31, 1.5, z])
      .tube(M.dark, [0.06, 0.035, 0.08], [-0.31, 0.99, z])
      .tube(M.gold, [0.014, 0.008, 0.2], [-0.31, 0.85, z], undefined, 12);
  }

  const controller = desk(new Part("CONTROLLER", [0.5, 0, 1.0], [1.35, 1.35, 1.75]), 1.35, 1.7);
  bed.chain([-1.5, 0.3, -1.26], 1.2, 0.12);
  return [bed, gantry, spindle, controller];
}

function bridgeSaw() {
  const bed = new Part("BED", [0, 0, 0], [-1.1, 0.95, 0.7]);
  bed.box(M.dark, [2.9, 0.5, 1.8], [0, 0.08, 0]).box(M.light, [3.2, 0.14, 2.0], [0, 0.6, 0]);
  for (let i = 0; i < 11; i++) bed.bar(M.steel, [3.1, 0.02, 0.05], [0, 0.74, -0.9 + i * 0.18]);
  bed.box(M.stone, [2.6, 0.05, 1.4], [0, 0.76, 0]);
  for (const z of [-0.32, 0.32]) bed.bar(M.carved, [2.6, 0.004, 0.008], [0, 0.809, z]);
  for (const x of [-0.75, 0.55]) bed.bar(M.carved, [0.008, 0.004, 1.4], [x, 0.809, 0]);

  const gantry = new Part("GANTRY", [0, 0.8, 0], [-1.4, 2.12, 0.1]);
  for (const x of [-2.0, 2.0]) {
    gantry
      .box(M.light, [0.3, 1.5, 2.7], [x, 0, 0])
      .box(M.blue, [0.32, 0.16, 2.72], [x, 1.34, 0])
      .bar(M.steel, [0.06, 0.06, 2.6], [x, 1.5, 0])
      .box(M.dark, [0.34, 0.2, 0.7], [x, 1.55, -0.1]);
  }
  gantry
    .box(M.blue, [4.1, 0.46, 0.4], [0, 1.66, -0.1])
    .bar(M.steel, [3.7, 0.05, 0.04], [0, 1.72, 0.12])
    .bar(M.steel, [3.7, 0.05, 0.04], [0, 1.98, 0.12])
    .box(M.gold, [4.11, 0.04, 0.41], [0, 2.1, -0.1]);

  // The head turns and tilts, which is what makes a bridge saw a 5-axis machine.
  const spindle = new Part("SPINDLE", [0, 0.35, 1.15], [0.35, 1.55, 0.42]);
  spindle
    .box(M.light, [0.5, 0.62, 0.12], [0.1, 1.6, 0.2])
    .box(M.light, [0.28, 1.0, 0.24], [0.1, 1.42, 0.36])
    .tube(M.dark, [0.15, 0.15, 0.12], [0.1, 1.38, 0.36])
    .box(M.blue, [0.14, 0.34, 0.26], [-0.02, 1.04, 0.36])
    .tube(M.steel, [0.11, 0.11, 0.42], [0.22, 1.12, 0.36], [0, 0, HALF])
    .tube(M.blade, [0.3, 0.3, 0.012], [-0.14, 1.12, 0.36], [0, 0, HALF], 64)
    .tube(M.gold, [0.305, 0.305, 0.007], [-0.14, 1.12, 0.36], [0, 0, HALF], 64)
    .tube(M.dark, [0.07, 0.07, 0.04], [-0.16, 1.12, 0.36], [0, 0, HALF]);
  const guard = new THREE.CylinderGeometry(0.33, 0.33, 0.07, 40, 1, false, 0, Math.PI);
  spindle.add(M.blue, guard, [-0.14, 1.14, 0.36], [HALF, 0, HALF]);

  const controller = desk(new Part("CONTROLLER", [0.4, 0, 0.9], [1.35, 1.35, 1.9]), 1.35, 1.85);
  return [bed, gantry, spindle, controller];
}

function fiberLaser() {
  const bed = new Part("BED", [0, 0, 0], [-1.4, 0.95, 0.6]);
  bed
    .box(M.light, [3.8, 0.62, 2.2], [0, 0.12, 0])
    .box(M.blue, [3.82, 0.12, 2.22], [0, 0.34, 0])
    .box(M.light, [3.8, 0.12, 0.26], [0, 0.72, -0.97])
    .box(M.light, [3.8, 0.12, 0.26], [0, 0.72, 0.97]);
  for (const x of [-1.6, 0, 1.6]) for (const z of [-0.9, 0.9]) bed.box(M.dark, [0.2, 0.12, 0.2], [x, 0, z]);
  for (let i = 0; i < 34; i++) bed.bar(M.dark, [0.012, 0.08, 1.64], [-1.65 + i * 0.1, 0.74, 0]);

  // One sheet of steel with cut shapes: bracket holes and slots.
  const sheet = new THREE.Shape([
    [-1.5, -0.72],
    [1.5, -0.72],
    [1.5, 0.72],
    [-1.5, 0.72],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  for (let i = 0; i < 6; i++) {
    for (const y of [-0.36, 0.36]) {
      if (i > 3 && y > 0) continue; // Not cut yet.
      const x = -1.25 + i * 0.5;
      sheet.holes.push(new THREE.Path().absarc(x, y, 0.15, 0, Math.PI * 2, true));
      sheet.holes.push(
        new THREE.Path([
          [x + 0.2, y - 0.2],
          [x + 0.2, y + 0.2],
          [x + 0.25, y + 0.2],
          [x + 0.25, y - 0.2],
        ].map(([a, b]) => new THREE.Vector2(a, b))),
      );
    }
  }
  bed.add(M.sheet, new THREE.ExtrudeGeometry(sheet, { depth: 0.012, bevelEnabled: false, curveSegments: 20 }), [0, 0.835, 0], [-HALF, 0, 0]);

  const gantry = new Part("GANTRY", [0, 0.7, 0], [0.75, 1.34, -0.7]);
  for (const z of [-0.97, 0.97]) {
    gantry.bar(M.steel, [3.6, 0.04, 0.05], [0, 0.84, z]).box(M.dark, [0.5, 0.2, 0.22], [0.75, 0.88, z]);
  }
  gantry
    .box(M.blue, [0.3, 0.26, 2.3], [0.75, 1.04, 0])
    .bar(M.steel, [0.03, 0.03, 2.1], [0.59, 1.08, 0])
    .bar(M.steel, [0.03, 0.03, 2.1], [0.59, 1.22, 0])
    .box(M.gold, [0.305, 0.03, 2.305], [0.75, 1.29, 0]);
  gantry.chain([-1.3, 0.62, -1.18], 1.7, 0.13);

  const spindle = new Part("SPINDLE", [-0.75, 0.55, 0], [0.4, 1.3, 0.36]);
  spindle
    .box(M.light, [0.16, 0.5, 0.26], [0.5, 1.02, 0.36])
    .box(M.dark, [0.13, 0.16, 0.16], [0.48, 1.52, 0.36])
    .tube(M.steel, [0.05, 0.05, 0.24], [0.38, 1.16, 0.36])
    .tube(M.dark, [0.055, 0.055, 0.05], [0.38, 1.3, 0.36])
    .tube(M.gold, [0.05, 0.016, 0.1], [0.38, 0.99, 0.36])
    .tube(M.beam, [0.004, 0.004, 0.1], [0.38, 0.895, 0.36], undefined, 8);

  const controller = desk(new Part("CONTROLLER", [0.5, 0, 0.9], [1.35, 1.35, 1.75]), 1.35, 1.7);
  controller
    .box(M.light, [0.7, 1.3, 0.6], [2.35, 0, -0.7])
    .box(M.blue, [0.72, 0.1, 0.62], [2.35, 1.12, -0.7])
    .bar(M.dark, [0.01, 0.5, 0.4], [2.705, 0.3, -0.7]);
  return [bed, gantry, spindle, controller];
}

const triangles = (scene) => {
  let count = 0;
  scene.traverse((o) => (count += o.isMesh ? (o.geometry.index ?? o.geometry.attributes.position).count / 3 : 0));
  return count;
};

const folder = new URL("../public/models/", import.meta.url);
await mkdir(folder, { recursive: true });
for (const [name, draw] of Object.entries({ "double-head-router": router, "bridge-saw": bridgeSaw, "fiber-laser": fiberLaser })) {
  const scene = new THREE.Scene();
  scene.name = name;
  scene.add(...draw().map((part) => part.build()));
  const data = await new GLTFExporter().parseAsync(scene, { binary: true });
  await writeFile(new URL(`${name}.glb`, folder), Buffer.from(data));
  console.log(`${name}.glb  ${Math.round(data.byteLength / 1024)} KB  ${triangles(scene)} triangles`);
}
