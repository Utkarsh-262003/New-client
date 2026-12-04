"use client";
import { useMemo, type CSSProperties } from "react";
import { DrawGroup, DrawPath, useInView, useMotionOK } from "@/components/viz";
import { sampleQr } from "@/lib/shop";
import s from "./shop.module.css";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Decorative QR-style pattern, deterministic per seed. Encodes nothing. */
export function SampleQr({ seed, size = 156 }: { seed: string; size?: number }) {
  const { d, n } = useMemo(() => {
    const m = sampleQr(seed, 25);
    const q = 2;
    let path = "";
    const mid = Math.floor(m.length / 2);
    m.forEach((row, r) =>
      row.forEach((on, c) => {
        // keep the centre clear for the 5 mark
        if (Math.abs(r - mid) <= 2 && Math.abs(c - mid) <= 2) return;
        if (on) path += `M${c + q} ${r + q}h1v1h-1z`;
      }),
    );
    return { d: path, n: m.length + q * 2 };
  }, [seed]);
  const c = n / 2;
  return (
    <figure className={s.qr} style={{ width: size }}>
      <svg viewBox={`0 0 ${n} ${n}`} className={s.qrSvg} role="img" aria-label="Sample eSIM QR code. Decorative, not scannable.">
        <rect width={n} height={n} rx={2} className={s.qrBg} />
        <path d={d} className={s.qrInk} shapeRendering="crispEdges" />
        <rect x={c - 2.2} y={c - 2.2} width={4.4} height={4.4} rx={1.1} className={s.qrMark} />
        <text x={c} y={c + 0.15} textAnchor="middle" dominantBaseline="central" className={s.qrMarkText}>
          5
        </text>
      </svg>
      <figcaption className={s.qrCaption}>Sample QR — not scannable</figcaption>
    </figure>
  );
}

/** Confirmation signature: rings breathe out while a check draws itself in. */
export function ConfirmMark() {
  const motion = useMotionOK();
  const { ref, seen, visible } = useInView<HTMLDivElement>({ threshold: 0.2 });
  return (
    <div ref={ref} className={cx(s.confirm, motion && visible && s.confirmOn)} aria-hidden>
      <svg viewBox="0 0 220 220" className={s.confirmSvg}>
        <circle cx="110" cy="110" r="70" className={s.confirmRing} opacity="0.55" />
        <circle cx="110" cy="110" r="88" className={s.confirmRing} opacity="0.32" />
        <circle cx="110" cy="110" r="106" className={s.confirmRing} opacity="0.16" />
        <circle cx="110" cy="110" r="106" className={s.confirmPulse} />
        <circle cx="110" cy="110" r="106" className={s.confirmPulse} style={{ animationDelay: "1.8s" }} />
        <circle cx="110" cy="110" r="50" className={cx(s.confirmDisc, seen && s.confirmDiscIn)} />
        <DrawGroup seen={seen}>
          <DrawPath d="M110 52a58 58 0 1 1 0 116a58 58 0 1 1 0-116" accent width={2.5} duration={1.2} />
          <g className={s.confirmCheck} style={{ "--x": 0 } as CSSProperties}>
            <DrawPath d="M88 111l15 15 30-32" width={7} duration={0.7} delay={0.55} />
          </g>
        </DrawGroup>
      </svg>
    </div>
  );
}
