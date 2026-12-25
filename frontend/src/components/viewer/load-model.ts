import { Box3, type BufferGeometry, type Material, Mesh, Object3D, Sphere, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export interface MovingPart {
  object: Object3D;
  home: Vector3;
  /** Where the part goes in the fully exploded view, from its home. */
  explode: Vector3;
}

export interface LoadedModel {
  scene: Object3D;
  parts: MovingPart[];
  centre: Vector3;
  radius: number;
  dispose(): void;
}

/** Downloads with progress from 0 to 1. The last tenth is the time to unpack. */
export async function loadModel(url: string, onProgress: (part: number) => void, signal: AbortSignal): Promise<LoadedModel> {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw new Error(`The model answered ${response.status}`);
  const total = Number(response.headers.get("content-length")) || 1_000_000;
  const chunks: BlobPart[] = [];
  let received = 0;
  const reader = response.body.getReader();
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    chunks.push(next.value);
    received += next.value.length;
    onProgress(Math.min(0.9, (received / total) * 0.9));
  }
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(await new Blob(chunks).arrayBuffer(), "");
  onProgress(1);
  return describe(scene);
}

function describe(scene: Object3D): LoadedModel {
  const box = new Box3().setFromObject(scene);
  const centre = box.getCenter(new Vector3());
  const { radius } = box.getBoundingSphere(new Sphere());
  // Many CAD exports wrap everything in one or two empty groups.
  let root = scene;
  while (root.children.length === 1 && !(root.children[0] instanceof Mesh)) root = root.children[0]!;
  const bodies = root.children.filter((child) => !new Box3().setFromObject(child).isEmpty());
  const parts = bodies.length < 2 ? [] : bodies.map((object) => ({ object, home: object.position.clone(), explode: direction(object, centre, radius) }));
  return {
    scene,
    parts,
    centre,
    radius,
    dispose: () =>
      scene.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        (object.geometry as BufferGeometry).dispose();
        for (const material of [object.material as Material | Material[]].flat()) material.dispose();
      }),
  };
}

/** Our drawings say where each part goes. In other models, parts move away from the middle. */
function direction(object: Object3D, centre: Vector3, radius: number): Vector3 {
  const given: unknown = object.userData.explode;
  if (Array.isArray(given) && given.length === 3) return new Vector3().fromArray(given.map(Number));
  const away = new Box3().setFromObject(object).getCenter(new Vector3()).sub(centre);
  return away.lengthSq() < 1e-6 ? new Vector3() : away.setLength(radius * 0.5);
}

/** The place of a hotspot: our own mark, or a new one attached to the nearest part so that both move together. */
export function anchorFor(model: LoadedModel, part: string, at?: [number, number, number]): Object3D | undefined {
  if (!at) return model.scene.getObjectByName(`hotspot-${part}`);
  const place = new Vector3(...at);
  let nearest: Object3D = model.scene;
  let best = Infinity;
  for (const { object } of model.parts) {
    const distance = new Box3().setFromObject(object).distanceToPoint(place);
    if (distance < best) [best, nearest] = [distance, object];
  }
  const mark = new Object3D();
  mark.position.copy(nearest.worldToLocal(place));
  nearest.add(mark);
  return mark;
}
