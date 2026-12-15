import { Profile } from "@/lib/survey";

// Parametric illustration of a data center seen from the nearest house.
// Every visual change maps to exactly one conjoint attribute.

const DIST: Record<string, { s: number; base: number }> = {
  quarter_mile: { s: 1, base: 206 },
  one_mile: { s: 0.62, base: 182 },
  two_miles: { s: 0.54, base: 174 },
  five_miles: { s: 0.4, base: 164 },
  three_miles: { s: 0.48, base: 168 },
  ten_miles: { s: 0.3, base: 158 },
};
const SIZE: Record<string, { w: number; h: number }> = {
  very_large: { w: 380, h: 64 },
  medium: { w: 210, h: 54 },
  small: { w: 90, h: 44 },
};

function Tree({ x, y, r, dark = false }: { x: number; y: number; r: number; dark?: boolean }) {
  return (
    <g>
      <rect x={x - r * 0.12} y={y - r * 0.6} width={r * 0.24} height={r * 0.7} fill="#5b4632" />
      <circle cx={x} cy={y - r * 1.1} r={r} fill={dark ? "#2f5a3a" : "#3f7a4b"} />
      <circle cx={x - r * 0.55} cy={y - r * 0.8} r={r * 0.7} fill={dark ? "#2a5034" : "#386e43"} />
      <circle cx={x + r * 0.55} cy={y - r * 0.8} r={r * 0.7} fill={dark ? "#2a5034" : "#386e43"} />
    </g>
  );
}

export default function DCPicture({ p, id }: { p: Profile; id: string }) {
  const d = DIST[p.distance] ?? DIST.one_mile;
  const sz = SIZE[p.size] ?? SIZE.medium;
  const w = sz.w * d.s;
  const h = sz.h * d.s;
  const cx = 400;
  const x = cx - w / 2;
  const y = d.base - h;
  const bright = p.lighting === "bright";
  const gid = `sky-${id}`;

  // Body of the building by design
  const body =
    p.design === "architect" ? (
      <g>
        <path d={`M${x} ${y + h * 0.25} L${x + w} ${y} L${x + w} ${y + h} L${x} ${y + h} Z`} fill="#c9d3d6" />
        <rect x={x} y={y + h * 0.45} width={w} height={h * 0.18} fill="#7fa3b3" opacity={0.9} />
        {Array.from({ length: Math.max(3, Math.round(w / 14)) }).map((_, i, arr) => (
          <rect key={i} x={x + (i * w) / arr.length} y={y + h * 0.3} width={Math.max(1, w / arr.length / 5)} height={h * 0.7} fill="#9fb0b5" />
        ))}
      </g>
    ) : (
      <g>
        <rect x={x} y={y} width={w} height={h} fill="#8d9296" />
        <rect x={x} y={y} width={w} height={Math.max(1.5, h * 0.08)} fill="#6f7478" />
        {Array.from({ length: Math.max(2, Math.round(w / 40)) }).map((_, i, arr) => (
          <rect key={i} x={x + ((i + 0.3) * w) / arr.length} y={y - h * 0.12} width={(w / arr.length) * 0.35} height={h * 0.12} fill="#767b7f" />
        ))}
        {Array.from({ length: Math.max(3, Math.round(w / 12)) }).map((_, i, arr) => (
          <rect key={`v${i}`} x={x + (i * w) / arr.length} y={y + h * 0.1} width={0.6} height={h * 0.9} fill="#7c8185" />
        ))}
      </g>
    );

  // Energy infrastructure beside the building
  const energy = (() => {
    const ex = x + w + 8 * d.s;
    const panels = (n: number) =>
      Array.from({ length: n }).map((_, i) => (
        <rect key={i} x={ex + (i % 4) * 16 * d.s} y={d.base - 6 * d.s - Math.floor(i / 4) * 7 * d.s} width={13 * d.s} height={5 * d.s} fill="#2c3e66" />
      ));
    const stack = (
      <g>
        <rect x={x - 26 * d.s} y={d.base - 30 * d.s} width={18 * d.s} height={30 * d.s} fill="#9a9a9a" />
        <rect x={x - 22 * d.s} y={d.base - 50 * d.s} width={5 * d.s} height={22 * d.s} fill="#7d7d7d" />
      </g>
    );
    const pylon = (px: number) => (
      <g stroke="#555" strokeWidth={1.2 * Math.max(d.s, 0.5)} fill="none">
        <path d={`M${px} ${d.base} L${px + 6 * d.s} ${d.base - 46 * d.s} L${px + 12 * d.s} ${d.base}`} />
        <path d={`M${px - 2 * d.s} ${d.base - 36 * d.s} L${px + 14 * d.s} ${d.base - 36 * d.s}`} />
      </g>
    );
    if (p.energy === "own") return <g>{panels(12)}{stack}</g>;
    if (p.energy === "grid_part") return <g>{panels(4)}{pylon(x - 30 * d.s)}<path d={`M${x - 24 * d.s} ${d.base - 36 * d.s} Q ${x - 80} ${d.base - 30} ${x - 160} ${d.base - 22}`} stroke="#555" strokeWidth={0.8} fill="none" /></g>;
    return (
      <g>
        {pylon(x - 30 * d.s)}
        {pylon(x - 30 * d.s - 120)}
        <path d={`M${x - 24 * d.s} ${d.base - 36 * d.s} Q ${x - 80} ${d.base - 26} ${x - 144 - 30 * d.s} ${d.base - 36 * d.s}`} stroke="#555" strokeWidth={0.8} fill="none" />
        <path d={`M${x - 144 - 30 * d.s} ${d.base - 36 * d.s} Q ${x - 220} ${d.base - 26} ${x - 300} ${d.base - 30}`} stroke="#555" strokeWidth={0.8} fill="none" />
      </g>
    );
  })();

  const lights = bright
    ? Array.from({ length: Math.max(3, Math.round(w / 30)) }).map((_, i, arr) => {
        const lx = x + ((i + 0.5) * w) / arr.length;
        return (
          <g key={i}>
            <circle cx={lx} cy={y - 4 * d.s} r={22 * Math.max(d.s, 0.45)} fill="url(#glow)" />
            <circle cx={lx} cy={y - 4 * d.s} r={2.2 * Math.max(d.s, 0.5)} fill="#fff6c8" />
          </g>
        );
      })
    : [0.2, 0.8].map((f, i) => <circle key={i} cx={x + f * w} cy={y + h * 0.3} r={1.2 * Math.max(d.s, 0.6)} fill="#ffe9a8" opacity={0.8} />);

  const noiseArcs = p.noise === "mile" ? 3 : p.noise === "quarter" ? 1 : 0;

  const landscapedTrees =
    p.design === "landscaped"
      ? Array.from({ length: Math.max(4, Math.round(w / (16 * d.s))) }).map((_, i, arr) => (
          <Tree key={i} x={x - 6 * d.s + ((i + 0.5) * (w + 12 * d.s)) / arr.length} y={d.base + 2} r={9 * d.s} />
        ))
      : null;

  const screen =
    p.visibility === "hidden"
      ? Array.from({ length: 22 }).map((_, i) => <Tree key={i} x={x - 30 * d.s + i * ((w + 60 * d.s) / 21)} y={d.base + 3} r={Math.max(h * 0.55, 8)} dark />)
      : null;

  const ridge =
    p.visibility === "drive_out" ? (
      <path d={`M0 ${d.base + 4} Q 200 ${y + h * 0.35} 400 ${y + h * 0.45} T 800 ${d.base}`} fill="#6c8f5a" opacity={0.95} />
    ) : null;

  return (
    <svg viewBox="0 0 600 260" className="pic" role="img" aria-label="Illustration of the proposed data center seen from the nearest home">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#7c8fb8" />
          <stop offset="0.7" stopColor="#e8c9a6" />
          <stop offset="1" stopColor="#f2dcc0" />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#fff3b0" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff3b0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="600" height="260" fill={`url(#${gid})`} />
      <rect y="150" width="600" height="110" fill="#8fae6f" />
      <path d="M0 152 Q 150 146 300 150 T 600 149 L600 156 L0 158 Z" fill="#7d9f63" />
      <g transform="translate(-100 0)">
        {energy}
      </g>
      <g transform="translate(-100 0)">
        {body}
        {lights}
        {landscapedTrees}
        {Array.from({ length: noiseArcs }).map((_, i) => (
          <path
            key={i}
            d={`M${x + w + 6 + i * 8} ${y + h * 0.2} q 6 ${h * 0.3} 0 ${h * 0.6}`}
            stroke="#3a3a3a"
            strokeWidth={1.4}
            fill="none"
            opacity={0.7 - i * 0.15}
          />
        ))}
      </g>
      {ridge}
      <g transform="translate(-100 0)">{screen}</g>
      {/* Foreground: the nearest home */}
      <path d="M0 260 L0 214 Q 160 206 330 230 L 380 260 Z" fill="#a7c184" />
      <path d="M210 260 Q 260 220 600 200 L600 214 Q 290 232 250 260 Z" fill="#9a9488" />
      <g>
        <rect x="22" y="182" width="104" height="70" fill="#f3efe6" />
        <path d="M14 186 L74 146 L134 186 Z" fill="#a0522d" />
        <rect x="64" y="214" width="20" height="38" fill="#6b4f3a" />
        <rect x="34" y="200" width="20" height="16" fill="#cfe2ec" stroke="#8a7f6e" />
        <rect x="96" y="200" width="20" height="16" fill="#cfe2ec" stroke="#8a7f6e" />
        {Array.from({ length: 12 }).map((_, i) => (
          <rect key={i} x={140 + i * 9} y="232" width="3" height="20" fill="#e8e1d3" />
        ))}
        <rect x="138" y="238" width="110" height="2.5" fill="#e8e1d3" />
      </g>
      <text x="590" y="252" textAnchor="end" fontSize="10" fill="#4a4a4a">
        View from the nearest home
      </text>
    </svg>
  );
}
