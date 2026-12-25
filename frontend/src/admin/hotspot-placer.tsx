"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { type LoadedModel, loadModel } from "@/components/viewer/load-model";
import { messageOf } from "./client";

type Place = [number, number, number];
const round = (value: number) => Math.round(value * 1000) / 1000;
/** A mouse that moved further than this was turning the model, not clicking. */
const STILL_PIXELS = 4;

/** Click on the machine to put the hotspot there. The number fields do the same without a mouse. */
export default function HotspotPlacer({ url, at, onPlace }: { url: string; at: Place; onPlace: (place: Place) => void }) {
  const [model, setModel] = useState<LoadedModel | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const control = new AbortController();
    let loaded: LoadedModel | undefined;
    loadModel(url, () => {}, control.signal).then(
      (result) => {
        loaded = result;
        if (control.signal.aborted) result.dispose();
        else setModel(result);
      },
      (problem: unknown) => !control.signal.aborted && setError(messageOf(problem)),
    );
    return () => {
      control.abort();
      loaded?.dispose();
    };
  }, [url]);

  if (error) return <p role="alert" className="mt-3 font-semibold text-danger">The model did not load. {error}</p>;
  if (!model) return <p role="status" className="mt-3">Loading the model…</p>;
  const { centre, radius } = model;
  return (
    <div data-placer="" className="mt-3 h-96 w-[min(44rem,78vw)] cursor-crosshair rounded-xl bg-surface">
      <Canvas camera={{ fov: 35, near: radius / 100, far: radius * 20, position: [centre.x - radius * 1.6, centre.y + radius * 1.2, centre.z + radius * 2.4] }}>
        <ambientLight intensity={1.6} />
        <directionalLight position={[4, 8, 6]} intensity={2.5} />
        <primitive
          object={model.scene}
          onClick={(e: { delta: number; point: { x: number; y: number; z: number }; stopPropagation: () => void }) => {
            e.stopPropagation();
            if (e.delta < STILL_PIXELS) onPlace([round(e.point.x), round(e.point.y), round(e.point.z)]);
          }}
        />
        <mesh position={at}>
          <sphereGeometry args={[radius * 0.03]} />
          <meshBasicMaterial color="#fab505" depthTest={false} transparent />
        </mesh>
        <OrbitControls target={[centre.x, centre.y, centre.z]} />
      </Canvas>
    </div>
  );
}
