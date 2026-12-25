"use client";

/* eslint-disable react-hooks/immutability -- three.js objects are moved in place on every frame, outside React */

import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type ComponentRef, type Ref, type RefObject, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { type Group, MathUtils, NeutralToneMapping, type Object3D, Vector3 } from "three";
import { anchorFor, type LoadedModel } from "./load-model";
import type { Hotspot, Light, SceneControls } from "./types";

const FIELD_OF_VIEW = 32;
/** Neutral tone mapping keeps the brand colours true. */
const GRAPHICS = { antialias: true, alpha: true, toneMapping: NeutralToneMapping };
const START = new Vector3(-0.72, 0.55, 1).normalize();
const TOP_LIMIT = Math.PI * 0.12;
const FLOOR_LIMIT = Math.PI * 0.49;

type Glow = { color: string; power: number };
const LIGHTING: Record<Light, { key: Glow; fill: Glow; rim: Glow; sun: number; shadow: number }> = {
  studio: { key: { color: "#ffffff", power: 3 }, fill: { color: "#dbe9fb", power: 1.6 }, rim: { color: "#ffffff", power: 2 }, sun: 1.4, shadow: 0.35 },
  workshop: { key: { color: "#ffe2b0", power: 3.2 }, fill: { color: "#ffd9a0", power: 1 }, rim: { color: "#bcd4f2", power: 1.4 }, sun: 1.1, shadow: 0.45 },
  stage: { key: { color: "#cfe3ff", power: 1.6 }, fill: { color: "#2f7fd6", power: 1.4 }, rim: { color: "#fab505", power: 5 }, sun: 0.5, shadow: 0.7 },
};

function Lighting({ light }: { light: Light }) {
  const { key, fill, rim, sun } = LIGHTING[light];
  return (
    <>
      <directionalLight position={[4, 7, 5]} intensity={sun} color={key.color} />
      {/* Drawn lamps instead of a photo of a room, which would have to be downloaded. */}
      <Environment key={light} resolution={128} frames={1}>
        <Lightformer position={[0, 5, 1]} rotation-x={Math.PI / 2} scale={[9, 6, 1]} color={key.color} intensity={key.power} />
        <Lightformer position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 4, 1]} color={fill.color} intensity={fill.power} />
        <Lightformer position={[5, 2, -5]} rotation-y={-Math.PI / 4} scale={[7, 3, 1]} color={rim.color} intensity={rim.power} />
      </Environment>
    </>
  );
}

/** Keeps each hotspot button above its place on the machine. */
function Markers({ anchors, buttons }: { anchors: (Object3D | undefined)[]; buttons: RefObject<(HTMLButtonElement | null)[]> }) {
  const point = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    anchors.forEach((anchor, i) => {
      const button = buttons.current[i];
      if (!anchor || !button) return;
      anchor.getWorldPosition(point).project(camera);
      const x = MathUtils.clamp((point.x + 1) / 2, 0.04, 0.96) * size.width;
      const y = MathUtils.clamp((1 - point.y) / 2, 0.06, 0.94) * size.height;
      button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      button.style.visibility = "visible";
    });
  });
  return null;
}

/** The machine, with its parts spread out by "explode" (0 to 1). */
function Machine({ model, explode }: { model: LoadedModel; explode: number }) {
  const group = useRef<Group>(null);
  const now = useRef(0);
  const target = useMemo(() => new Vector3(), []);
  useFrame((_, delta) => {
    now.current = MathUtils.damp(now.current, explode, 7, delta);
    for (const { object, home, explode: way } of model.parts) object.position.copy(target.copy(way).multiplyScalar(now.current).add(home));
    group.current?.scale.setScalar(1 - 0.24 * now.current);
  });
  return (
    <group ref={group}>
      <primitive object={model.scene} />
    </group>
  );
}

interface RigProps {
  model: LoadedModel;
  turning: boolean;
  wheel: boolean;
  onTouch: () => void;
  ref?: Ref<SceneControls>;
}

/** Camera with limits: never below the floor, never inside the machine, never lost in the distance. */
function Rig({ model, turning, wheel, onTouch, ref }: RigProps) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const goal = useRef<{ angle?: number; distance?: number }>({});
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const aspect = useThree((state) => state.size.width / state.size.height);
  const centre = useMemo(() => new Vector3(model.centre.x, model.centre.y * 0.92, model.centre.z), [model]);
  // On a narrow stage the width decides how far away the camera must be.
  const far = (model.radius / Math.sin(MathUtils.degToRad(FIELD_OF_VIEW / 2))) * Math.max(1, 1.28 / aspect) * 0.76;
  const nearest = model.radius * 1.15;
  const farthest = far * 1.5;

  useEffect(() => {
    camera.position.copy(centre).addScaledVector(START, far);
    camera.lookAt(centre);
    controls.current?.update();
  }, [camera, centre, far]);

  // Up and down swipes keep scrolling the page. Sideways swipes turn the machine.
  useEffect(() => {
    canvas.style.touchAction = "pan-y";
  }, [canvas, wheel, turning]);

  useImperativeHandle(ref, () => ({
    turn: (degrees) => {
      const from = goal.current.angle ?? controls.current?.getAzimuthalAngle() ?? 0;
      goal.current.angle = from + MathUtils.degToRad(degrees);
    },
    zoom: (factor) => {
      const from = goal.current.distance ?? camera.position.distanceTo(centre);
      goal.current.distance = MathUtils.clamp(from * factor, nearest, farthest);
    },
    reset: () => {
      goal.current = {};
      camera.position.copy(centre).addScaledVector(START, far);
      controls.current?.update();
    },
  }));

  useFrame((_, delta) => {
    const { angle, distance } = goal.current;
    const orbit = controls.current;
    if (!orbit || (angle === undefined && distance === undefined)) return;
    if (angle !== undefined) {
      const current = orbit.getAzimuthalAngle();
      // Always the short way round.
      const rest = MathUtils.euclideanModulo(angle - current + Math.PI, Math.PI * 2) - Math.PI;
      camera.position.sub(centre).applyAxisAngle(camera.up, rest * (1 - Math.exp(-9 * delta))).add(centre);
      if (Math.abs(rest) < 0.004) goal.current.angle = undefined;
    }
    if (distance !== undefined) {
      const current = camera.position.distanceTo(centre);
      camera.position.sub(centre).setLength(MathUtils.damp(current, distance, 9, delta)).add(centre);
      if (Math.abs(current - distance) < 0.01) goal.current.distance = undefined;
    }
    orbit.update();
  });

  return (
    <OrbitControls
      ref={controls}
      target={centre}
      enablePan={false}
      enableZoom={wheel}
      minDistance={nearest}
      maxDistance={farthest}
      minPolarAngle={TOP_LIMIT}
      maxPolarAngle={FLOOR_LIMIT}
      autoRotate={turning}
      autoRotateSpeed={0.9}
      onStart={() => {
        goal.current = {};
        onTouch();
      }}
    />
  );
}

/** True while any part of the element is on screen, so that drawing can stop when nobody looks. */
export function useOnScreen(element: RefObject<HTMLElement | null>): boolean {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setSeen(Boolean(entry?.isIntersecting)));
    if (element.current) watcher.observe(element.current);
    return () => watcher.disconnect();
  }, [element]);
  return seen;
}

interface Props {
  model: LoadedModel;
  light: Light;
  explode: number;
  turning: boolean;
  hotspots: Hotspot[];
  picked: number | null;
  onPick: (index: number | null) => void;
  onTouch: () => void;
  onLost: () => void;
  ref?: Ref<SceneControls>;
}

export default function Scene({ model, light, explode, turning, hotspots, picked, onPick, onTouch, onLost, ref }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const onScreen = useOnScreen(frame);
  // The wheel zooms only after a click into the picture. Before that it scrolls the page.
  const [wheel, setWheel] = useState(false);
  // Numbers that move are hard to hit, so the machine rests while someone points at it.
  const [held, setHeld] = useState(false);
  const anchors = useMemo(() => hotspots.map((spot) => anchorFor(model, spot.part, spot.at)), [model, hotspots]);

  return (
    <div
      ref={frame}
      data-lenis-prevent-wheel={wheel ? "" : undefined}
      onPointerDown={(e) => e.pointerType === "mouse" && setWheel(true)}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => {
        setWheel(false);
        setHeld(false);
      }}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="absolute inset-0 cursor-grab overflow-hidden active:cursor-grabbing"
    >
      <Canvas
        aria-hidden="true"
        // Off screen it draws only once after a change, which also puts the numbers in their places.
        frameloop={onScreen ? "always" : "demand"}
        dpr={[1, 1.75]}
        camera={{ fov: FIELD_OF_VIEW, near: 0.1, far: model.radius * 20 }}
        gl={GRAPHICS}
        onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", onLost)}
      >
        <Lighting light={light} />
        <Machine model={model} explode={explode} />
        <ContactShadows key={light} frames={1} scale={model.radius * 4} far={1.5} blur={2.2} resolution={512} opacity={LIGHTING[light].shadow} />
        <Rig ref={ref} model={model} turning={turning && !held && onScreen} wheel={wheel} onTouch={onTouch} />
        <Markers anchors={anchors} buttons={buttons} />
      </Canvas>
      {hotspots.map((spot, i) =>
        anchors[i] ? (
          <button
            key={spot.part + i}
            ref={(element) => {
              buttons.current[i] = element;
            }}
            type="button"
            aria-label={spot.title}
            aria-pressed={picked === i}
            onClick={() => onPick(picked === i ? null : i)}
            data-hotspot=""
            // Shown with the first picture. Before that, all numbers would lie in one corner.
            className="invisible absolute top-0 left-0 grid size-11 place-items-center rounded-full"
          >
            <span
              className={`grid size-7 place-items-center rounded-full border-2 border-white text-sm font-bold shadow-raised ${
                picked === i ? "bg-gold-500 text-ink" : "bg-blue-700 text-white"
              }`}
            >
              {i + 1}
            </span>
          </button>
        ) : null,
      )}
    </div>
  );
}

/** The quiet version for the home page: the machine works, floats a little and follows the cursor. */
export function HeroScene({ model, onLost }: { model: LoadedModel; onLost: () => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const onScreen = useOnScreen(frame);
  return (
    <div ref={frame} className="absolute inset-0">
      <Canvas
        aria-hidden="true"
        frameloop={onScreen ? "always" : "never"}
        dpr={[1, 1.5]}
        camera={{ fov: FIELD_OF_VIEW, near: 0.1, far: model.radius * 20 }}
        gl={GRAPHICS}
        onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", onLost)}
      >
        <Lighting light="studio" />
        <Floating model={model} />
      </Canvas>
    </div>
  );
}

function Floating({ model }: { model: LoadedModel }) {
  const group = useRef<Group>(null);
  const cursor = useRef({ x: 0, y: 0 });
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    const distance = (model.radius / Math.sin(MathUtils.degToRad(FIELD_OF_VIEW / 2))) * 0.72;
    camera.position.copy(model.centre).addScaledVector(START, distance);
    camera.lookAt(model.centre);
    const follow = (e: PointerEvent) => {
      cursor.current = { x: e.clientX / window.innerWidth - 0.5, y: e.clientY / window.innerHeight - 0.5 };
    };
    window.addEventListener("pointermove", follow, { passive: true });
    return () => window.removeEventListener("pointermove", follow);
  }, [camera, model]);

  useFrame(({ clock }, delta) => {
    const time = clock.elapsedTime;
    const body = group.current;
    if (!body) return;
    body.rotation.y = MathUtils.damp(body.rotation.y, cursor.current.x * 0.7, 3, delta);
    body.rotation.x = MathUtils.damp(body.rotation.x, cursor.current.y * 0.18, 3, delta);
    body.position.y = Math.sin(time * 0.9) * 0.04;
    const travel = Math.sin(time * 0.45) * 0.8;
    for (const { object, home } of model.parts) {
      if (object.name === "GANTRY" || object.name === "SPINDLE") object.position.x = home.x + travel;
    }
  });

  return (
    <group ref={group}>
      <primitive object={model.scene} />
    </group>
  );
}
