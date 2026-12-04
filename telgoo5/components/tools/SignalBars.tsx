"use client";
/** A five-bar signal glyph and a four-step strength meter. Pure SVG/CSS, token colours. */
import t from "./tools.module.css";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function SignalBars({
  bars,
  size = 40,
  className,
  label,
}: {
  bars: number;
  size?: number;
  className?: string;
  /** Accessible label. Omit when the number is already written next to it. */
  label?: string;
}) {
  const lit = Math.max(0, Math.min(5, Math.round(bars)));
  return (
    <svg
      viewBox="0 0 50 40"
      width={size}
      height={size * 0.8}
      className={cx(t.bars, className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const h = 8 + i * 7.5;
        return (
          <rect
            key={i}
            x={i * 10 + 1}
            y={40 - h}
            width="7"
            height={h}
            rx="2.5"
            className={i < lit ? t.barOn : t.barOff}
            style={{ transitionDelay: `${i * 60}ms` }}
          />
        );
      })}
    </svg>
  );
}

/** Four short segments, `level` 0–4 lit. Decorative; write the label next to it. */
export function StrengthMeter({ level, className }: { level: number; className?: string }) {
  return (
    <span className={cx(t.meter, className)} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={cx(t.meterSeg, i < level && t.meterOn)} style={{ transitionDelay: `${i * 70}ms` }} />
      ))}
    </span>
  );
}
