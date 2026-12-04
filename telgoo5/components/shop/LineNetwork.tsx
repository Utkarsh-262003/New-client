"use client";
/**
 * The plan builder's signature moment: each line is a node joining the
 * Telgoo5 network. A new line's link draws itself in, then its node pops on,
 * and packets travel out to every active line. Empty slots wait as dashed
 * outlines, so the five-line limit is visible at a glance.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { DrawGroup, DrawPath, PacketPath, useInView, useMotionOK, useSvgPause } from "@/components/viz";
import s from "./shop.module.css";

export interface NetLine {
  id: string;
  title: string;
  sub: string;
}

const ROW = 46;
const PAD = 8;

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** A link that draws in once after it mounts (a path mounted inside an already-seen group would not animate). */
function Link({ d, delay }: { d: string; delay: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setOn(true));
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, []);
  return (
    <DrawGroup seen={on}>
      <DrawPath d={d} accent width={2.25} duration={0.9} delay={delay} />
    </DrawGroup>
  );
}

export function LineNetwork({ lines, max = 5, label }: { lines: NetLine[]; max?: number; label: string }) {
  const { ref, visible } = useInView<HTMLDivElement>({ threshold: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const motion = useMotionOK();
  const [w, setW] = useState(560);
  useSvgPause(svgRef, visible);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(220, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  const h = max * ROW + PAD * 2;
  const hubY = h / 2;
  const narrow = w < 420;
  const HUB_X = narrow ? 42 : 72;
  const half = narrow ? 18 : 24;
  const ring = HUB_X - 2;
  const nodeX = Math.round(narrow ? w - 122 : Math.max(w * 0.45, w - 190));
  const y = (i: number) => PAD + ROW * i + ROW / 2;
  const x0 = HUB_X + half;
  const x1 = nodeX - 17;
  const pathFor = (i: number) => {
    const k = (x1 - x0) * 0.5;
    return `M ${x0} ${hubY} C ${x0 + k} ${hubY}, ${x1 - k} ${y(i)}, ${x1} ${y(i)}`;
  };

  // Stagger only the links present on first paint (e.g. ?lines=3); later additions draw immediately.
  const firstIds = useRef<Set<string> | null>(null);
  if (firstIds.current === null) firstIds.current = new Set(lines.map((l) => l.id));

  return (
    <div ref={ref} className={cx(s.net, motion && visible && s.netOn)} role="img" aria-label={label}>
      <svg ref={svgRef} className={s.netSvg} viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden>
        {/* hub rings */}
        <g className={s.netRings}>
          <circle cx={HUB_X} cy={hubY} r={Math.round(ring * 0.62)} opacity={0.5} />
          <circle cx={HUB_X} cy={hubY} r={Math.round(ring * 0.81)} opacity={0.3} />
          <circle cx={HUB_X} cy={hubY} r={ring} opacity={0.16} />
          <circle className={s.netPulse} cx={HUB_X} cy={hubY} r={ring} />
          <circle className={s.netPulse} cx={HUB_X} cy={hubY} r={ring} style={{ animationDelay: "1.8s" }} />
        </g>

        {/* empty slots */}
        {Array.from({ length: max }, (_, i) =>
          i < lines.length ? null : (
            <g key={`slot-${i}`} className={s.netSlot}>
              <path d={pathFor(i)} className={s.netSlotPath} />
              <circle cx={nodeX} cy={y(i)} r={15} className={s.netSlotNode} />
              <path d={`M ${nodeX - 5} ${y(i)} h 10 M ${nodeX} ${y(i) - 5} v 10`} className={s.netSlotPlus} />
            </g>
          ),
        )}

        {/* active links */}
        {lines.map((l, i) => (
          <Link key={`${l.id}-${i}`} d={pathFor(i)} delay={firstIds.current?.has(l.id) ? i * 0.16 : 0} />
        ))}
        {motion
          ? lines.map((l, i) => <PacketPath key={`p-${l.id}-${i}-${w}`} d={pathFor(i)} dur={2.4 + i * 0.45} delay={0} r={3.5} />)
          : null}

        {/* nodes */}
        {lines.map((l, i) => (
          <g
            key={`n-${l.id}`}
            className={s.netNode}
            style={{ "--node-delay": `${firstIds.current?.has(l.id) ? 0.7 + i * 0.16 : 0.75}s` } as CSSProperties}
          >
            <circle cx={nodeX} cy={y(i)} r={16} className={s.netNodeDot} />
            <text x={nodeX} y={y(i)} className={s.netNodeNum} textAnchor="middle" dominantBaseline="central">
              {i + 1}
            </text>
          </g>
        ))}

        {/* hub */}
        <rect x={HUB_X - half} y={hubY - half} width={half * 2} height={half * 2} rx={half * 0.58} className={s.netHub} />
        <text x={HUB_X} y={hubY + 1} className={s.netHubText} style={{ fontSize: half * 1.15 }} textAnchor="middle" dominantBaseline="central">
          5
        </text>
      </svg>

      <ol className={s.netLabels} style={{ left: nodeX + 26, top: PAD }} aria-hidden>
        {Array.from({ length: max }, (_, i) => {
          const l = lines[i];
          return (
            <li key={i} className={cx(s.netLabel, !l && s.netLabelEmpty)} style={{ height: ROW }}>
              {l ? (
                <>
                  <span className={s.netLabelTitle}>{l.title}</span>
                  <span className={cx(s.netLabelSub, "tnum")}>{l.sub}</span>
                </>
              ) : (
                <span className={s.netLabelSub}>Open slot</span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
