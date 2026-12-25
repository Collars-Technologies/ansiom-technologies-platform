import type { ReactNode } from "react";

/** Isometric view: x runs to the lower right, y to the lower left, z up. */
const COS = 0.866;
const at = (x: number, y: number, z: number) => `${((x - y) * COS).toFixed(1)},${((x + y) / 2 - z).toFixed(1)}`;

const PAINT = {
  grey: ["#eef2f8", "#cfd9e6", "#b4c2d4"],
  blue: ["#3f8ad0", "#0b5cad", "#094a8c"],
  stone: ["#f3ead9", "#dccbb0", "#c9b592"],
  dark: ["#5b6b80", "#394556", "#2a3444"],
  gold: ["#ffd35c", "#fab505", "#d99a00"],
} as const;

type Box = { at: [x: number, y: number, z: number]; size: [w: number, d: number, h: number]; paint: keyof typeof PAINT };

/** A block with its three visible sides. */
function Block({ at: [x, y, z], size: [w, d, h], paint }: Box) {
  const [top, left, right] = PAINT[paint];
  const X = x + w;
  const Y = y + d;
  const Z = z + h;
  return (
    <>
      <polygon fill={left} points={[at(x, Y, z), at(X, Y, z), at(X, Y, Z), at(x, Y, Z)].join(" ")} />
      <polygon fill={right} points={[at(X, y, z), at(X, Y, z), at(X, Y, Z), at(X, y, Z)].join(" ")} />
      <polygon fill={top} points={[at(x, y, Z), at(X, y, Z), at(X, Y, Z), at(x, Y, Z)].join(" ")} />
    </>
  );
}

/** Draws flat artwork onto the horizontal plane at height z. */
const OnTop = ({ x, y, z, children }: { x: number; y: number; z: number; children: ReactNode }) => (
  <g transform={`matrix(${COS} .5 ${-COS} .5 ${(x - y) * COS} ${(x + y) / 2 - z})`}>{children}</g>
);

const PETALS = [0, 45, 90, 135, 180, 225, 270, 315];

const Flower = ({ cx, cy }: { cx: number; cy: number }) => (
  <g transform={`translate(${cx} ${cy})`} strokeWidth={2.4}>
    <circle r={25} className="toolpath" pathLength={1} />
    <circle r={6} className="toolpath" pathLength={1} />
    {PETALS.map((angle) => (
      <path key={angle} transform={`rotate(${angle})`} className="toolpath" pathLength={1} d="M6 0C11-8 18-7 23 0 18 7 11 8 6 0Z" />
    ))}
  </g>
);

const GANTRY = 150;

const Head = ({ y }: { y: number }) => (
  <>
    <Block at={[GANTRY + 34, y, 124]} size={[12, 30, 58]} paint="grey" />
    <Block at={[GANTRY + 38, y + 6, 84]} size={[18, 18, 70]} paint="dark" />
    <Block at={[GANTRY + 44, y + 12, 64]} size={[6, 6, 20]} paint="gold" />
  </>
);

/**
 * A simplified double head stone router, drawn in code. The parts carry names, so that the scroll
 * story can bring them in one by one. With "working" the gantry makes one pass and then rests.
 */
export function MachineIllustration({ working = false, className = "" }: { working?: boolean; className?: string }) {
  return (
    <svg viewBox="-205 -125 560 400" aria-hidden="true" overflow="visible" className={`${className} ${working ? "machine-working" : ""}`}>
      <polygon fill="#e6ecf4" points={[at(-14, -30, 0), at(400, -30, 0), at(400, 222, 0), at(-14, 222, 0)].join(" ")} />
      <g data-part="frame">
        <Block at={[0, 0, 0]} size={[320, 190, 40]} paint="grey" />
        <OnTop x={0} y={0} z={40}>
          {[30, 60, 90, 120, 150].map((y) => (
            <path key={y} d={`M6 ${y}H314`} stroke="#b4c2d4" strokeWidth={2} />
          ))}
        </OnTop>
        <Block at={[28, 22, 40]} size={[264, 146, 14]} paint="stone" />
      </g>
      <g data-part="control">
        <OnTop x={28} y={22} z={54}>
          <path className="toolpath" pathLength={1} strokeWidth={2} d="M10 10H254V136H10Z" />
          {[44, 102, 162, 220].map((cx) => [42, 104].map((cy) => <Flower key={`${cx}-${cy}`} cx={cx} cy={cy} />))}
        </OnTop>
      </g>
      <g data-part="motion">
        <Block at={[0, 2, 40]} size={[320, 10, 10]} paint="dark" />
        <g className="machine-gantry">
          <Block at={[GANTRY, -6, 50]} size={[34, 18, 84]} paint="blue" />
          <Block at={[GANTRY, -6, 134]} size={[34, 202, 36]} paint="blue" />
        </g>
        <Block at={[0, 178, 40]} size={[320, 10, 10]} paint="dark" />
        <g className="machine-gantry">
          <Block at={[GANTRY, 178, 50]} size={[34, 18, 84]} paint="blue" />
        </g>
      </g>
      <g data-part="spindles">
        <g className="machine-gantry">
          <g className="machine-head">
            <Head y={38} />
            <Head y={100} />
          </g>
        </g>
      </g>
      <g data-part="control">
        <Block at={[348, 40, 0]} size={[34, 44, 92]} paint="grey" />
        <polygon fill="#070e1d" points={[at(382, 46, 52), at(382, 78, 52), at(382, 78, 82), at(382, 46, 82)].join(" ")} />
        <polyline
          className="toolpath"
          pathLength={1}
          strokeWidth={2}
          points={[at(382, 74, 60), at(382, 66, 60), at(382, 62, 74), at(382, 56, 64), at(382, 50, 72)].join(" ")}
        />
        <circle cx={(382 - 54) * COS} cy={(382 + 54) / 2 - 40} r={3} fill="#fab505" />
      </g>
    </svg>
  );
}
