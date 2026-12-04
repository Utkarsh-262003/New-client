"use client";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { DrawGroup, DrawPath, useInView } from "@/components/viz";
import type { DayPoint } from "@/lib/programs/agents";
import s from "./agents.module.css";

const dayFmt = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const longFmt = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" });

function niceMax(v: number): number {
  if (v <= 4) return 4;
  const step = v <= 10 ? 2 : v <= 20 ? 5 : 10;
  return Math.ceil(v / step) * step;
}

/** Bar path with a 4px rounded top and a square base. */
function barPath(x: number, y: number, w: number, base: number): string {
  const h = base - y;
  const r = Math.min(4, w / 2, h);
  return `M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${base}Z`;
}

/**
 * The portal's signature moment: the last 7 days of sales and Lifeline
 * enrollments, drawn from real local state. The baseline draws in, then bars
 * rise one by one (transform only).
 */
export function ActivityChart({ days }: { days: DayPoint[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  const { ref, seen } = useInView<HTMLDivElement>({ threshold: 0.25 });

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = 220;
  const pad = { l: 28, r: 8, t: 26, b: 30 };
  const plotW = width - pad.l - pad.r;
  const base = H - pad.b;
  const plotH = base - pad.t;
  const max = niceMax(Math.max(...days.map((d) => d.total)));
  const band = plotW / days.length;
  const barW = Math.min(24, band * 0.5);
  const y = (v: number) => base - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const peak = Math.max(...days.map((d) => d.total));
  const peakIdx = peak > 0 ? days.findIndex((d) => d.total === peak) : -1;
  const empty = peak === 0;
  const week = days.reduce((a, d) => a + d.total, 0);

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setActive((cur) => {
        const c = cur ?? days.length - 1;
        return Math.max(0, Math.min(days.length - 1, c + (e.key === "ArrowRight" ? 1 : -1)));
      });
    } else if (e.key === "Escape") setActive(null);
  };

  const tip = active !== null ? days[active] : null;
  const tipX = active !== null ? pad.l + band * active + band / 2 : 0;

  return (
    <div ref={ref} className={s.chart}>
      <div ref={wrap} className={s.chartPlot}>
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          className={s.chartSvg}
          role="img"
          aria-label={`Sales and Lifeline enrollments, last 7 days: ${week} in total. Use left and right arrow keys to read each day.`}
          tabIndex={0}
          onKeyDown={onKey}
          onFocus={() => setActive((a) => a ?? days.length - 1)}
          onBlur={() => setActive(null)}
          onMouseLeave={() => setActive(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              {t > 0 ? <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className={s.grid} /> : null}
              <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className={s.axisText}>
                {t}
              </text>
            </g>
          ))}
          <g className={seen ? s.seen : undefined}>
            <DrawGroup seen={seen}>
              <DrawPath d={`M${pad.l} ${base}H${width - pad.r}`} duration={0.9} width={1.5} />
            </DrawGroup>
            {days.map((d, i) => {
              const cx = pad.l + band * i + band / 2;
              const today = i === days.length - 1;
              return (
                <g key={i}>
                  {d.total > 0 ? (
                    <path
                      d={barPath(cx - barW / 2, y(d.total), barW, base)}
                      className={s.bar}
                      data-today={today || undefined}
                      data-active={active === i || undefined}
                      style={{ "--d": `${0.35 + i * 0.07}s` } as CSSProperties}
                    />
                  ) : (
                    <circle cx={cx} cy={base} r={2.5} className={s.zeroDot} />
                  )}
                  {d.total > 0 && (today || i === peakIdx) ? (
                    <text x={cx} y={y(d.total) - 8} textAnchor="middle" className={s.capText}>
                      {d.total}
                    </text>
                  ) : null}
                  <text x={cx} y={H - 8} textAnchor="middle" className={s.dayText} data-today={today || undefined}>
                    {today ? "Today" : dayFmt.format(d.date)}
                  </text>
                  <rect
                    x={pad.l + band * i}
                    y={pad.t - 10}
                    width={band}
                    height={base - pad.t + 10}
                    fill="transparent"
                    onMouseEnter={() => setActive(i)}
                    aria-hidden
                  />
                </g>
              );
            })}
          </g>
        </svg>
        {tip ? (
          <div
            className={s.tip}
            style={{ left: Math.max(70, Math.min(width - 70, tipX)), top: Math.max(0, y(tip.total) - 64) }}
            role="status"
          >
            <strong>{longFmt.format(tip.date)}</strong>
            <span className="tnum">
              {tip.sales} {tip.sales === 1 ? "sale" : "sales"} · {tip.lifeline} Lifeline
            </span>
          </div>
        ) : null}
        {empty ? (
          <p className={s.chartEmpty}>
            Nothing yet this week. Your sales and Lifeline enrollments show up here as soon as you make them.
          </p>
        ) : null}
      </div>
      <div className="visually-hidden">
      <table>
        <caption>Sales and Lifeline enrollments per day, last 7 days</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Sales</th>
            <th scope="col">Lifeline</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d, i) => (
            <tr key={i}>
              <th scope="row">{longFmt.format(d.date)}</th>
              <td>{d.sales}</td>
              <td>{d.lifeline}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
