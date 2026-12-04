/**
 * Static line-drawn step diagrams for the setup guides. Decorative (aria-hidden):
 * the step text carries the meaning. Ink lines + one accent detail per diagram.
 */
import type { DiagramName } from "@/lib/help/guides";
import s from "./guides.module.css";

function Phone() {
  return (
    <>
      <rect className={s.dLine} x="52" y="8" width="56" height="104" rx="10" />
      <path className={s.dFaint} d="M74 15h12" />
    </>
  );
}

const ART: Record<DiagramName, React.ReactNode> = {
  wifi: (
    <>
      <Phone />
      <path className={s.dFaint} d="M60 30h40" />
      <path className={s.dAccent} d="M62 62a25 25 0 0 1 36 0M67 68a17 17 0 0 1 26 0M72.5 74a9 9 0 0 1 15 0" />
      <circle className={s.dDot} cx="80" cy="80" r="2.6" />
      <path className={s.dFaint} d="M66 94h28M70 101h20" />
    </>
  ),
  settings: (
    <>
      <Phone />
      {[30, 44, 72, 86, 100].map((y) => (
        <g key={y}>
          <circle className={s.dFaint} cx="63" cy={y} r="2.6" />
          <path className={s.dFaint} d={`M70 ${y}h22`} />
        </g>
      ))}
      <rect className={s.dAccent} x="57" y="51" width="46" height="14" rx="5" />
      <circle className={s.dAccent} cx="63" cy="58" r="2.6" />
      <path className={s.dAccent} d="M70 58h18M95 55l3 3-3 3" />
    </>
  ),
  qr: (
    <>
      <Phone />
      <path className={s.dAccent} d="M62 42v-8h8M90 34h8v8M62 62v8h8M98 62v8h-8" />
      <path className={s.dLine} d="M68 40h7v7h-7zM85 40h7v7h-7zM68 57h7v7h-7zM85 57h3v3h-3zM89 61h3v3h-3z" />
      <path className={s.dAccent} d="M58 52h44" />
      <path className={s.dFaint} d="M66 88h28M70 96h20" />
    </>
  ),
  check: (
    <>
      <Phone />
      <circle className={s.dAccent} cx="80" cy="52" r="16" />
      <path className={s.dAccent} d="M72.5 52.5l5 5 10-10.5" />
      <path className={s.dFaint} d="M66 82h28M70 90h20" />
      <rect className={s.dLine} x="64" y="97" width="32" height="8" rx="4" />
    </>
  ),
  toggle: (
    <>
      <Phone />
      {[34, 74, 94].map((y) => (
        <g key={y}>
          <path className={s.dFaint} d={`M60 ${y}h20`} />
          <rect className={s.dFaint} x="86" y={y - 4} width="14" height="8" rx="4" />
          <circle className={s.dFaint} cx="90" cy={y} r="2" />
        </g>
      ))}
      <path className={s.dAccent} d="M60 54h20" />
      <rect className={s.dAccent} x="86" y="50" width="14" height="8" rx="4" />
      <circle className={s.dDot} cx="96" cy="54" r="2.4" />
    </>
  ),
  address: (
    <>
      <Phone />
      <path className={s.dAccent} d="M80 56s-10-9-10-16a10 10 0 0 1 20 0c0 7-10 16-10 16Z" />
      <circle className={s.dAccent} cx="80" cy="39.5" r="3.5" />
      <rect className={s.dLine} x="60" y="66" width="40" height="10" rx="3" />
      <rect className={s.dLine} x="60" y="81" width="40" height="10" rx="3" />
      <path className={s.dFaint} d="M68 100h24" />
    </>
  ),
  statusbar: (
    <>
      <Phone />
      <rect className={s.dAccent} x="56" y="20" width="48" height="12" rx="5" />
      <path className={s.dAccent} d="M61 27.5a6 6 0 0 1 8 0M63 30a3 3 0 0 1 4 0M73 26h20" />
      <circle className={s.dLine} cx="80" cy="60" r="9" />
      <path className={s.dFaint} d="M68 78h24M72 85h16" />
      <circle className={s.dDot} cx="80" cy="99" r="4" />
    </>
  ),
  form: (
    <>
      <Phone />
      <path className={s.dFaint} d="M60 29h14M60 53h18M60 77h12" />
      <rect className={s.dLine} x="58" y="32" width="44" height="11" rx="3" />
      <rect className={s.dAccent} x="58" y="56" width="44" height="11" rx="3" />
      <path className={s.dAccent} d="M63 59v5M67 61.5h20" />
      <rect className={s.dLine} x="58" y="80" width="44" height="11" rx="3" />
      <path className={s.dFaint} d="M66 101h28" />
    </>
  ),
  restart: (
    <>
      <Phone />
      <g transform="translate(62 36) scale(1.5)">
        <path className={s.dAccent} vectorEffect="non-scaling-stroke" d="M19.5 12A7.5 7.5 0 1 1 17 6.4M19.5 4v4h-4" />
      </g>
      <path className={s.dFaint} d="M66 86h28M70 94h20" />
    </>
  ),
  pin: (
    <>
      <Phone />
      {[61, 71, 81, 91].map((x, i) => (
        <g key={x}>
          <rect className={s.dAccent} x={x} y="24" width="8" height="10" rx="2" />
          {i < 3 ? <circle className={s.dDot} cx={x + 4} cy="29" r="1.6" /> : null}
        </g>
      ))}
      {[54, 68, 82].map((y) =>
        [68, 80, 92].map((x) => <circle key={`${x}-${y}`} className={s.dFaint} cx={x} cy={y} r="3.4" />),
      )}
      <circle className={s.dFaint} cx="80" cy="96" r="3.4" />
    </>
  ),
  signal: (
    <>
      <Phone />
      <path className={s.dAccentBold} d="M66 70v-6M74 70v-12M82 70v-18M90 70v-24" />
      <path className={s.dFaint} d="M60 84h40M64 92h32" />
      <rect className={s.dLine} x="64" y="26" width="32" height="8" rx="4" />
    </>
  ),
  swap: (
    <>
      <rect className={s.dLine} x="18" y="22" width="40" height="76" rx="8" />
      <rect className={s.dLine} x="102" y="22" width="40" height="76" rx="8" />
      <path className={s.dFaint} d="M30 29h16M114 29h16M26 76h24M110 76h24" />
      <path className={s.dFaint} d="M26 44h24" />
      <path className={s.dAccent} d="M110 44h24" />
      <path className={s.dAccent} d="M66 52h28M88 46l6 6-6 6M94 70H66M72 64l-6 6 6 6" />
    </>
  ),
};

export function StepDiagram({ name }: { name: DiagramName }) {
  return (
    <svg viewBox="0 0 160 120" className={s.diagram} aria-hidden focusable="false">
      {ART[name]}
    </svg>
  );
}
