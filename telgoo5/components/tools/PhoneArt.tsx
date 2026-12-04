"use client";
/**
 * Line illustration of a phone pair: the back (camera layout varies by
 * `shape`) and the front (a drawn signal motif on the screen). The body takes
 * the selected colour swatch. Strokes draw in when scrolled into view.
 * Decorative — the tile next to it carries the words.
 */
import type { CSSProperties } from "react";
import { DrawGroup, DrawPath, useInView } from "@/components/viz";
import type { Phone } from "@/lib/data/phones";
import t from "./tools.module.css";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

function rr(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
}

function circ(x: number, y: number, r: number) {
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
}

function arc(x: number, y: number, r: number) {
  const k = Math.SQRT1_2 * r;
  return `M${(x - k).toFixed(2)} ${(y - k).toFixed(2)}A${r} ${r} 0 0 1 ${(x + k).toFixed(2)} ${(y - k).toFixed(2)}`;
}

function wave(x0: number, x1: number, y: number, amp: number, periods: number) {
  const step = (x1 - x0) / (periods * 2);
  let d = `M${x0} ${y}`;
  for (let i = 0; i < periods * 2; i++) {
    const sx = x0 + step * i;
    const dir = i % 2 === 0 ? -1 : 1;
    d += `Q${(sx + step / 2).toFixed(2)} ${y + dir * amp * 2} ${(sx + step).toFixed(2)} ${y}`;
  }
  return d;
}

const W = 74;
const H = 152;
const RADIUS: Record<Phone["shape"], number> = { rounded: 13, square: 16, pill: 18 };

function Lens({ x, y, r, delay }: { x: number; y: number; r: number; delay: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} className={cx(t.fill, t.lensFill)} />
      <DrawPath d={circ(x, y, r)} delay={delay} duration={0.7} width={1.6} />
      <circle cx={x} cy={y} r={r * 0.38} className={cx(t.fill, t.inkFill)} />
    </>
  );
}

function Camera({ shape, x, y }: { shape: Phone["shape"]; x: number; y: number }) {
  if (shape === "square") {
    return (
      <>
        <path d={rr(x + 7, y + 7, 33, 33, 10)} className={cx(t.fill, t.shade)} />
        <DrawPath d={rr(x + 7, y + 7, 33, 33, 10)} delay={0.45} duration={0.9} width={1.6} />
        <Lens x={x + 17} y={y + 17} r={6.2} delay={0.7} />
        <Lens x={x + 30} y={y + 30} r={6.2} delay={0.8} />
        <circle cx={x + 31} cy={y + 15.5} r={2} className={cx(t.fill, t.inkFill, t.soft)} />
      </>
    );
  }
  if (shape === "pill") {
    return (
      <>
        <path d={rr(x + 6, y + 21, W - 12, 18, 9)} className={cx(t.fill, t.shade)} />
        <DrawPath d={rr(x + 6, y + 21, W - 12, 18, 9)} delay={0.45} duration={0.9} width={1.6} />
        <Lens x={x + 18} y={y + 30} r={5.2} delay={0.7} />
        <Lens x={x + 32} y={y + 30} r={5.2} delay={0.8} />
        <circle cx={x + 58} cy={y + 30} r={2.2} className={cx(t.fill, t.inkFill, t.soft)} />
      </>
    );
  }
  return (
    <>
      <Lens x={x + 15} y={y + 16} r={5.6} delay={0.6} />
      <Lens x={x + 15} y={y + 31} r={5.6} delay={0.7} />
      <Lens x={x + 15} y={y + 46} r={5.6} delay={0.8} />
      <circle cx={x + 27} cy={y + 16} r={2} className={cx(t.fill, t.inkFill, t.soft)} />
    </>
  );
}

export function PhoneArt({ shape, color, className }: { shape: Phone["shape"]; color: string; className?: string }) {
  const { ref, seen } = useInView<HTMLDivElement>({ threshold: 0.25 });
  const r = RADIUS[shape];
  const bx = 55;
  const by = 26;
  const fx = 117;
  const fy = 20;
  const mid = fx + W / 2;
  const style = { "--swatch": color } as CSSProperties;

  return (
    <div ref={ref} className={cx(t.phoneArt, seen && t.artSeen, className)} style={style} aria-hidden>
      <svg viewBox="0 0 240 200" className={t.artSvg}>
        <ellipse cx="121" cy="186" rx="78" ry="5.5" className={t.plinth} />
        <DrawGroup seen={seen}>
          {/* Back */}
          <g data-part="back">
            <g transform={`rotate(-9 ${bx + W / 2} ${by + H / 2})`}>
              <path d={rr(bx, by, W, H, r)} className={cx(t.fill, t.body)} />
              <DrawPath d={rr(bx, by, W, H, r)} duration={1.3} />
              <DrawPath d={`M${bx - 1.5} ${by + 38}v16`} delay={0.9} duration={0.4} width={2.4} />
              <Camera shape={shape} x={bx} y={by} />
            </g>
          </g>
          {/* Front */}
          <g data-part="front" className={t.front}>
            <g transform={`rotate(4 ${mid} ${fy + H / 2})`}>
              <path d={rr(fx, fy, W, H, r)} className={cx(t.fill, t.body)} />
              <path d={rr(fx + 4, fy + 4, W - 8, H - 8, r - 3.5)} className={cx(t.fill, t.screen)} />
              <DrawPath d={rr(fx, fy, W, H, r)} delay={0.2} duration={1.3} />
              <DrawPath d={rr(fx + 4, fy + 4, W - 8, H - 8, r - 3.5)} delay={0.45} duration={1.2} width={1.2} className={t.faint} />
              <DrawPath d={`M${fx + W + 1.5} ${fy + 36}v12M${fx + W + 1.5} ${fy + 54}v20`} delay={1} duration={0.4} width={2.4} />
              {shape === "square" ? (
                <path d={rr(mid - 10, fy + 9, 20, 6, 3)} className={cx(t.fill, t.inkFill)} />
              ) : (
                <circle cx={mid} cy={fy + 12} r={2.6} className={cx(t.fill, t.inkFill)} />
              )}
              {/* Signal motif */}
              {[9, 17, 25].map((rad, i) => (
                <DrawPath key={rad} d={arc(mid, fy + 70, rad)} accent width={2.4} delay={0.85 + i * 0.14} duration={0.7} />
              ))}
              <circle cx={mid} cy={fy + 70} r={3.4} className={cx(t.fill, t.accentFill)} />
              <DrawPath d={wave(fx + 11, fx + W - 11, fy + 104, 2.6, 3)} accent width={2} delay={1.15} duration={1} />
              <DrawPath d={wave(fx + 11, fx + W - 11, fy + 117, 1.6, 4)} width={1.4} delay={1.3} duration={1} className={t.faint} />
              <DrawPath d={`M${mid - 11} ${fy + H - 10}h22`} width={2} delay={1.4} duration={0.4} className={t.faint} />
            </g>
          </g>
        </DrawGroup>
      </svg>
    </div>
  );
}
