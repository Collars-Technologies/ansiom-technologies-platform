import type { PartName } from "@/lib/models";

export interface Hotspot {
  part: PartName;
  title: string;
  text: string;
  /** A fact from the catalogue, such as the spindle power. */
  value?: string;
  /** Place in metres, for uploaded models. Drawn models carry their own marks. */
  at?: [number, number, number];
}

export const LIGHTS = ["studio", "workshop", "stage"] as const;
export type Light = (typeof LIGHTS)[number];

/** What the buttons around the picture can do with the camera. */
export interface SceneControls {
  turn(degrees: number): void;
  zoom(factor: number): void;
  reset(): void;
}
