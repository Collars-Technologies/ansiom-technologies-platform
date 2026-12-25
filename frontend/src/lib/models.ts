import type { StaticImageData } from "next/image";
import bridgeSaw from "../../public/models/bridge-saw.webp";
import router from "../../public/models/double-head-router.webp";
import fiberLaser from "../../public/models/fiber-laser.webp";
import type { MachineDetail } from "./api";

export const PARTS = ["SPINDLE", "BED", "GANTRY", "CONTROLLER"] as const;
export type PartName = (typeof PARTS)[number];

/** The drawn models made by scripts/build-models.mjs. An imported picture gets a new address when it changes. */
const POSTERS = { "double-head-router": router, "bridge-saw": bridgeSaw, "fiber-laser": fiberLaser };
export type DrawnModel = keyof typeof POSTERS;

/**
 * Machines that a drawn model really resembles. The others get a 3D view once a real model is
 * uploaded: a router drawing on a lathe page would mislead buyers.
 */
const DRAWN: Record<string, DrawnModel> = {
  "double-head-stone-engraving-cnc": "double-head-router",
  "double-head-stone-profiling-cnc": "double-head-router",
  "5-axis-stone-bridge-saw": "bridge-saw",
  "atl-3015-fiber-laser-cutting-machine": "fiber-laser",
};

export interface ModelChoice {
  url: string;
  /** Null when the model is a real one from the admin panel. */
  drawn: DrawnModel | null;
  poster: StaticImageData | string | null;
}

/** An uploaded .glb always wins over the drawing. */
export function chooseModel(machine: MachineDetail): ModelChoice | null {
  const uploaded = machine.media.find((item) => item.role === "MODEL_3D");
  if (uploaded) return { url: uploaded.url, drawn: null, poster: machine.card.image?.url ?? null };
  const drawn = DRAWN[machine.card.slug];
  if (!drawn) return null;
  return { url: `/models/${drawn}.glb`, drawn, poster: POSTERS[drawn] };
}

/** The catalogue names these specs differently from machine to machine. */
const SPEC_LABELS: Record<PartName, string[]> = {
  SPINDLE: ["Spindles", "Spindle", "Main Spindle", "Fiber Laser Cutting Head"],
  BED: ["Table", "Working Table", "Worktable Size"],
  GANTRY: ["Linear Guides", "Linear Guide"],
  CONTROLLER: ["Control System"],
};

export const partSpec = (part: PartName, machine: Pick<MachineDetail, "specs">): string | undefined =>
  machine.specs.find((spec) => SPEC_LABELS[part].includes(spec.label))?.value;
