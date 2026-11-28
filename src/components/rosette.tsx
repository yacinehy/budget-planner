/**
 * Rosace guillochée, le motif de sécurité des billets et des chèques.
 * Les tracés sont calculés une seule fois au chargement du module.
 */

const TAU = Math.PI * 2;
const STEPS = 480;

function polarPath(r: (t: number) => number): string {
  let d = "";
  for (let i = 0; i <= STEPS; i++) {
    const t = (i / STEPS) * TAU;
    const radius = r(t);
    const x = (radius * Math.cos(t)).toFixed(2);
    const y = (radius * Math.sin(t)).toFixed(2);
    d += `${i === 0 ? "M" : "L"}${x} ${y}`;
  }
  return `${d}Z`;
}

/** Bande tressée : cercles modulés par une sinusoïde, déphasés les uns des autres. */
function band(count: number, radius: number, amplitude: number, lobes: number): string[] {
  return Array.from({ length: count }, (_, k) => {
    const phase = (k / count) * TAU;
    return polarPath((t) => radius + amplitude * Math.sin(lobes * t + phase));
  });
}

/** Épitrochoïde : la fleur centrale. */
function epitrochoid(R: number, r: number, d: number, turns: number): string {
  const steps = STEPS * turns;
  let path = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * TAU * turns;
    const x = (R + r) * Math.cos(t) - d * Math.cos(((R + r) / r) * t);
    const y = (R + r) * Math.sin(t) - d * Math.sin(((R + r) / r) * t);
    path += `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return path;
}

const OUTER = band(28, 86, 7, 14);
const MIDDLE = band(20, 60, 6, 10);
const INNER = epitrochoid(21, 3, 15, 3);

export function Rosette({ rotation, className }: { rotation: number; className?: string }) {
  return (
    <svg
      viewBox="-100 -100 200 200"
      className={`rosette ${className ?? ""}`}
      style={{ transform: `rotate(${rotation}deg)` }}
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke">
        <g strokeWidth="0.32" strokeOpacity="0.55">
          {OUTER.map((d, i) => (
            <path key={`o${i}`} d={d} />
          ))}
        </g>
        <g strokeWidth="0.3" strokeOpacity="0.4">
          {MIDDLE.map((d, i) => (
            <path key={`m${i}`} d={d} />
          ))}
        </g>
        <path d={INNER} strokeWidth="0.3" strokeOpacity="0.45" />
        <circle r="97" strokeWidth="0.5" strokeOpacity="0.5" />
        <circle r="95.5" strokeWidth="0.25" strokeOpacity="0.4" />
      </g>
    </svg>
  );
}
