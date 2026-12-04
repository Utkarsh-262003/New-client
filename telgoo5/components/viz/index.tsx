"use client";
/**
 * Telgoo5 SVG motion kit. Import from "@/components/viz".
 *
 * Rules (see DESIGN.md):
 *  - ONE signature SVG moment per page, built from these pieces.
 *  - Single-hue green line work. No glows, blurs, orbs or multi-hue gradients.
 *  - Loops pause offscreen and never run under reduced motion.
 */
import { useId, useRef, type CSSProperties, type ReactNode } from "react";
import { useInView, useMotionOK, useSvgPause } from "./motion";
import v from "./viz.module.css";

export { useInView, useMotionOK, useSvgPause } from "./motion";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ SignalRings */

/**
 * Concentric rings that breathe outward from a core, with slow dotted orbits.
 * Decorative: always aria-hidden. Use as page-head art or behind a widget.
 */
export function SignalRings({
  className,
  core = true,
  style,
}: {
  className?: string;
  core?: boolean;
  style?: CSSProperties;
}) {
  const motion = useMotionOK();
  const { ref, visible } = useInView<HTMLDivElement>({ threshold: 0 });
  return (
    <div ref={ref} className={cx(v.rings, motion && visible && v.on, className)} style={style} aria-hidden>
      <svg viewBox="0 0 200 200" className={v.svg}>
        <circle className={v.ringStatic} cx="100" cy="100" r="34" opacity="0.5" />
        <circle className={v.ringStatic} cx="100" cy="100" r="60" opacity="0.32" />
        <circle className={v.ringStatic} cx="100" cy="100" r="86" opacity="0.18" />
        <circle className={v.orbit} cx="100" cy="100" r="47" />
        <circle className={cx(v.orbit, v.orbitReverse)} cx="100" cy="100" r="73" />
        {[0, 1, 2].map((i) => (
          <circle key={i} className={v.ringPulse} cx="100" cy="100" r="96" style={{ animationDelay: `${i * 1.4}s` }} />
        ))}
        {core ? <circle className={v.core} cx="100" cy="100" r="9" /> : null}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ Strands */

/**
 * Horizontal signal strands with packets flowing along them. A band, not a
 * background texture: place it once, e.g. under a hero or in a footer band.
 */
export function Strands({ className, count = 4, height = 120 }: { className?: string; count?: number; height?: number }) {
  const motion = useMotionOK();
  const svgRef = useRef<SVGSVGElement>(null);
  const { ref, visible } = useInView<HTMLDivElement>({ threshold: 0 });
  useSvgPause(svgRef, visible);
  const w = 1200;
  const paths = Array.from({ length: count }, (_, i) => {
    const mid = height / 2;
    const amp = 10 + i * 7;
    const phase = i * 90;
    let d = `M -20 ${mid}`;
    for (let x = 0; x <= w + 40; x += 150) {
      const y1 = mid + Math.sin((x + phase) / 140) * amp;
      d += ` S ${x + 75} ${y1 + (i % 2 ? amp : -amp)} ${x + 150} ${mid + Math.sin((x + 150 + phase) / 140) * amp}`;
    }
    return d;
  });
  return (
    <div ref={ref} className={cx(v.rings, motion && visible && v.on, className)} aria-hidden>
      <svg ref={svgRef} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className={v.svg} style={{ height }}>
        {paths.map((d, i) => (
          <g key={i} opacity={0.75 - i * 0.12}>
            <path className={v.strand} d={d} opacity={0.35} />
            <path className={cx(v.strand, v.strandFlow)} d={d} style={{ animationDuration: `${3 + i * 0.7}s` }} />
          </g>
        ))}
        {motion
          ? paths.slice(0, 3).map((d, i) => <PacketPath key={i} d={d} dur={6 + i * 2.2} delay={i * 1.3} r={3.2} />)
          : null}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ DrawPath / PacketPath */

/**
 * A path that draws itself once its parent gets the `seen` class (use
 * <DrawGroup seen={seen}>). Static and fully drawn without JS.
 */
export function DrawPath({
  d,
  delay = 0,
  duration = 1.4,
  className,
  accent,
  width = 2,
}: {
  d: string;
  delay?: number;
  duration?: number;
  className?: string;
  accent?: boolean;
  width?: number;
}) {
  return (
    <path
      d={d}
      pathLength={1}
      className={cx(v.draw, accent ? v.illoAccent : v.illoLine, className)}
      strokeWidth={width}
      style={{ "--draw-delay": `${delay}s`, "--draw-dur": `${duration}s`, strokeWidth: width } as CSSProperties}
    />
  );
}

export function DrawGroup({ seen, children }: { seen: boolean; children: ReactNode }) {
  return <g className={seen ? v.seen : undefined}>{children}</g>;
}

/** A dot that travels along `d`. Renders nothing under reduced motion. Must be inside an <svg>. */
export function PacketPath({ d, dur = 4, delay = 0, r = 3 }: { d: string; dur?: number; delay?: number; r?: number }) {
  const motion = useMotionOK();
  if (!motion) return null;
  return (
    <circle r={r} className={v.core} style={{ color: "var(--accent)" }} opacity={0}>
      <animateMotion dur={`${dur}s`} begin={`${delay}s`} repeatCount="indefinite" path={d} rotate="auto" />
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.85;1" dur={`${dur}s`} begin={`${delay}s`} repeatCount="indefinite" />
    </circle>
  );
}

/* ------------------------------------------------------------------ Radar (coverage) */

export interface Blip {
  /** degrees, 0 = up, clockwise */
  angle: number;
  /** 0..1 from centre */
  dist: number;
}

/**
 * Coverage radar. `scanning` spins the sweep; `blips` are sample cell sites
 * that pop in one by one. `strength` 0–5 lights up that many rings.
 */
export function Radar({
  scanning,
  blips = [],
  strength = 0,
  className,
  label,
}: {
  scanning: boolean;
  blips?: Blip[];
  strength?: number;
  className?: string;
  label?: string;
}) {
  const motion = useMotionOK();
  const svgRef = useRef<SVGSVGElement>(null);
  const { ref, visible } = useInView<HTMLDivElement>({ threshold: 0 });
  useSvgPause(svgRef, visible);
  const gid = useId().replace(/:/g, "");
  const rings = [22, 44, 66, 88];
  return (
    <div
      ref={ref}
      className={cx(v.radar, motion && visible && v.on, scanning && v.radarActive, className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg ref={svgRef} viewBox="0 0 200 200" className={v.svg}>
        <defs>
          <linearGradient id={`sw-${gid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="currentColor" stopOpacity="0" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0.28" />
          </linearGradient>
        </defs>
        <line className={v.radarGrid} x1="100" y1="6" x2="100" y2="194" />
        <line className={v.radarGrid} x1="6" y1="100" x2="194" y2="100" />
        {rings.map((r, i) => (
          <circle
            key={r}
            className={v.radarRing}
            cx="100"
            cy="100"
            r={r}
            style={{ opacity: strength > 0 ? (i < Math.ceil((strength / 5) * 4) ? 0.85 : 0.18) : 0.4 }}
          />
        ))}
        <g className={v.sweep}>
          <path d="M100 100 L100 12 A88 88 0 0 1 176.2 56 Z" fill={`url(#sw-${gid})`} />
          <line className={v.sweepEdge} x1="100" y1="100" x2="100" y2="12" />
        </g>
        {blips.map((b, i) => {
          const rad = ((b.angle - 90) * Math.PI) / 180;
          const x = 100 + Math.cos(rad) * b.dist * 88;
          const y = 100 + Math.sin(rad) * b.dist * 88;
          const style = { "--blip-delay": `${0.15 + i * 0.18}s` } as CSSProperties;
          return (
            <g key={`${b.angle}-${b.dist}-${i}`}>
              <circle className={v.blipHalo} cx={x} cy={y} r="10" style={style} />
              <circle className={v.blip} cx={x} cy={y} r="5" style={style} />
            </g>
          );
        })}
        <circle className={v.radarCore} cx="100" cy="100" r="5" />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ ScanPhone (IMEI) */

export type ScanState = "idle" | "scanning" | "ok" | "warn" | "fail";

/** Line-drawn phone that a beam scans while checking, then shows a result mark. */
export function ScanPhone({ state, className }: { state: ScanState; className?: string }) {
  const motion = useMotionOK();
  return (
    <div className={cx(v.scan, motion && v.on, state === "scanning" && v.scanning, className)} aria-hidden>
      <svg viewBox="0 0 120 200" className={v.svg}>
        <rect className={v.phoneBody} x="20" y="14" width="80" height="172" rx="16" />
        <path className={v.phoneDetail} d="M50 26h20M54 172h12" />
        <path className={v.phoneDetail} d="M34 52h52M34 64h40M34 76h46M34 88h30" />
        <path className={v.phoneDetail} d="M34 112h52M34 124h36" />
        <g className={v.scanBeam}>
          <rect className={v.beamGlow} x="22" y="24" width="76" height="14" rx="4" />
          <line className={v.beamLine} x1="18" y1="38" x2="102" y2="38" />
        </g>
        {state === "ok" || state === "warn" || state === "fail" ? (
          <g className={v.resultBadge} key={state}>
            <circle cx="60" cy="100" r="26" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
            {state === "ok" ? (
              <path className={cx(v.resultMark, v.resultOk)} d="M48 101l8 8 16-17" />
            ) : state === "warn" ? (
              <path className={cx(v.resultMark, v.resultWarn)} d="M60 88v15M60 112v1" />
            ) : (
              <path className={cx(v.resultMark, v.resultFail)} d="M50 90l20 20M70 90l-20 20" />
            )}
          </g>
        ) : null}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ RingMeter (usage) */

export function RingMeter({
  value,
  max,
  unlimited,
  size = 120,
  stroke = 10,
  label,
  sub,
  ariaLabel,
}: {
  value: number;
  max: number;
  unlimited?: boolean;
  size?: number;
  stroke?: number;
  label: ReactNode;
  sub?: ReactNode;
  ariaLabel: string;
}) {
  const { ref, seen } = useInView<HTMLDivElement>({ threshold: 0.3 });
  const ratio = unlimited ? 1 : Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const r = 50 - stroke / 2 - 1;
  const tone = !unlimited && ratio >= 0.95 ? v.danger : !unlimited && ratio >= 0.8 ? v.warn : undefined;
  return (
    <div ref={ref} className={v.meter} style={{ width: size, height: size }} role="img" aria-label={ariaLabel}>
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <circle className={v.meterTrack} cx="50" cy="50" r={r} strokeWidth={stroke} />
        <circle
          className={cx(v.meterValue, tone, unlimited && v.meterUnlimited, !seen && !unlimited && v.meterPending)}
          cx="50"
          cy="50"
          r={r}
          strokeWidth={stroke}
          pathLength={1}
          strokeDasharray={unlimited ? undefined : 1}
          strokeDashoffset={unlimited ? 0 : 1 - ratio}
        />
      </svg>
      <span className={v.meterLabel}>
        <span className={v.meterValueText} style={{ fontSize: size * 0.2 }}>
          {label}
        </span>
        {sub ? <span className={v.meterSub}>{sub}</span> : null}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ StepRail (multi-step flows) */

export function StepRail({ steps, current, label = "Progress" }: { steps: string[]; current: number; label?: string }) {
  return (
    <ol className={v.rail} aria-label={label}>
      {steps.map((s, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li key={s} className={v.railStep} data-state={state} aria-current={state === "current" ? "step" : undefined}>
            <span className={v.railTrack} aria-hidden>
              <span className={v.railFill} />
            </span>
            <span className={v.railDot} aria-hidden>
              {state === "done" ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4.5 12.5l4.5 4.5L19.5 6.5" />
                </svg>
              ) : (
                i + 1
              )}
            </span>
            <span className={v.railLabel}>
              <span className="visually-hidden">{state === "done" ? "Completed: " : state === "current" ? "Current: " : ""}</span>
              {s}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ Illo (line illustrations that draw in) */

export type IlloName = "sim" | "esim" | "phone" | "store" | "shield" | "chat" | "receipt" | "tower" | "badge" | "swap";

const ILLOS: Record<IlloName, { lines: string[]; accent: string[]; dots?: [number, number][] }> = {
  sim: {
    lines: ["M42 18h44l22 22v70a6 6 0 0 1-6 6H42a6 6 0 0 1-6-6V24a6 6 0 0 1 6-6Z"],
    accent: ["M52 56h36v40H52z", "M70 56v40M52 69h36M52 83h36"],
    dots: [[96, 30]],
  },
  esim: {
    lines: ["M38 14h52a8 8 0 0 1 8 8v84a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8Z", "M56 24h16"],
    accent: ["M44 40h14v14H44zM70 40h14v14H70zM44 66h14v14H44z", "M70 66h6v6h-6zM78 74h6v6h-6zM70 80h6"],
    dots: [[64, 98]],
  },
  phone: {
    lines: ["M42 10h44a8 8 0 0 1 8 8v92a8 8 0 0 1-8 8H42a8 8 0 0 1-8-8V18a8 8 0 0 1 8-8Z", "M56 20h16M58 108h12"],
    accent: ["M50 52a20 20 0 0 1 28 0", "M44 44a30 30 0 0 1 40 0", "M57 60a10 10 0 0 1 14 0"],
    dots: [[64, 68]],
  },
  store: {
    lines: ["M20 50l8-26h72l8 26", "M24 50v58h80V50", "M54 108V80h20v28"],
    accent: ["M20 50c0 7 6 12 13.5 12S47 57 47 50c0 7 6 12 13.5 12S74 57 74 50c0 7 6 12 13.5 12S108 57 108 50"],
    dots: [[94, 86]],
  },
  shield: {
    lines: ["M64 12l40 16v30c0 26-17 46-40 58-23-12-40-32-40-58V28z"],
    accent: ["M46 64l12 12 24-26"],
  },
  chat: {
    lines: ["M18 26h72a8 8 0 0 1 8 8v40a8 8 0 0 1-8 8H48L28 98V82H18a8 8 0 0 1-8-8V34a8 8 0 0 1 8-8Z"],
    accent: ["M32 48h50M32 62h34"],
    dots: [[104, 30], [112, 22]],
  },
  receipt: {
    lines: ["M32 12h64v104l-8-6-8 6-8-6-8 6-8-6-8 6-8-6-8 6z"],
    accent: ["M44 34h40M44 48h28M44 62h34", "M44 86h40"],
  },
  tower: {
    lines: ["M64 46L44 116M64 46l20 70M50 92h28M47 104h34"],
    accent: ["M50 32a20 20 0 0 1 28 0", "M40 22a34 34 0 0 1 48 0"],
    dots: [[64, 44]],
  },
  badge: {
    lines: ["M30 22h68a6 6 0 0 1 6 6v76a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6Z", "M54 14h20v16H54z"],
    accent: ["M64 66a12 12 0 1 0 0-24 12 12 0 0 0 0 24Z", "M42 92c4-10 12-14 22-14s18 4 22 14"],
  },
  swap: {
    lines: ["M24 44h72", "M80 28l16 16-16 16", "M104 84H32", "M48 68L32 84l16 16"],
    accent: ["M24 44h36", "M104 84H72"],
  },
};

/** A line illustration that draws itself when scrolled into view. Decorative. */
export function Illo({ name, className, size }: { name: IlloName; className?: string; size?: number }) {
  const { ref, seen } = useInView<HTMLDivElement>({ threshold: 0.3 });
  const def = ILLOS[name];
  return (
    <div ref={ref} className={cx(v.illo, className)} style={size ? { width: size } : undefined} aria-hidden>
      <svg viewBox="0 0 128 128" className={v.svg}>
        <circle cx="64" cy="64" r="60" className={v.illoFill} opacity="0.55" />
        <g className={seen ? v.seen : undefined}>
          {def.lines.map((d, i) => (
            <DrawPath key={`l${i}`} d={d} delay={i * 0.15} duration={1.3} />
          ))}
          {def.accent.map((d, i) => (
            <DrawPath key={`a${i}`} d={d} delay={0.5 + i * 0.18} duration={1} accent width={2.5} />
          ))}
          {def.dots?.map(([x, y], i) => (
            <circle key={`d${i}`} cx={x} cy={y} r="4" className={cx(v.illoDot, v.fadeIn)} style={{ "--draw-delay": `${1.1 + i * 0.15}s` } as CSSProperties} />
          ))}
        </g>
      </svg>
    </div>
  );
}
