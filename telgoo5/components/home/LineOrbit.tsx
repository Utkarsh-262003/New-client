"use client";
/**
 * The home page's signature moment: every line you add becomes a phone that
 * orbits the Telgoo5 core, with data packets travelling along its tether.
 * Positions are written straight to the DOM in one rAF loop (no React
 * re-render per frame). Static layout on the server and under reduced motion.
 */
import { useEffect, useRef } from "react";
import { useInView, useMotionOK } from "@/components/viz";
import s from "./home.module.css";

const W = 420;
const H = 214;
const CX = W / 2;
const CY = 104;
const RX = 176;
const RY = 74;
const SPEED = (Math.PI * 2) / 26; // one lap ≈ 26s

function place(angle: number) {
  const x = CX + Math.cos(angle) * RX;
  const y = CY + Math.sin(angle) * RY;
  const depth = (Math.sin(angle) + 1) / 2; // 0 back … 1 front
  return { x, y, scale: 0.82 + depth * 0.42, opacity: 0.5 + depth * 0.5, front: depth > 0.5 };
}

/** Ellipse as a path centred on the core (for animateMotion). */
function ellipsePath(rx: number, ry: number) {
  return `M ${CX - rx} ${CY} a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0`;
}

function startAngle(i: number, n: number) {
  return -Math.PI / 2 + Math.PI * 0.15 + (i / n) * Math.PI * 2;
}

export function LineOrbit({ lines, planLabel }: { lines: number; planLabel: string }) {
  const motion = useMotionOK();
  const { ref, visible } = useInView<HTMLDivElement>({ threshold: 0 });
  const nodeRefs = useRef<(SVGGElement | null)[]>([]);
  const tetherRefs = useRef<(SVGLineElement | null)[]>([]);
  const packetRefs = useRef<(SVGCircleElement | null)[]>([]);
  const t0 = useRef<number | null>(null);

  useEffect(() => {
    if (!motion || !visible) return;
    let raf = 0;
    const tick = (now: number) => {
      if (t0.current === null) t0.current = now;
      const t = (now - t0.current) / 1000;
      for (let i = 0; i < lines; i++) {
        const a = startAngle(i, lines) + t * SPEED;
        const p = place(a);
        const node = nodeRefs.current[i];
        const tether = tetherRefs.current[i];
        const packet = packetRefs.current[i];
        if (node) {
          node.setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${p.scale.toFixed(3)})`);
          node.style.opacity = p.opacity.toFixed(3);
        }
        if (tether) {
          tether.setAttribute("x2", p.x.toFixed(2));
          tether.setAttribute("y2", p.y.toFixed(2));
          tether.style.opacity = (0.25 + p.opacity * 0.45).toFixed(3);
        }
        if (packet) {
          const f = (t * 0.55 + i * 0.37) % 1;
          // out to the phone on even lines, back to the core on odd ones
          const k = i % 2 === 0 ? f : 1 - f;
          packet.setAttribute("cx", (CX + (p.x - CX) * k).toFixed(2));
          packet.setAttribute("cy", (CY + (p.y - CY) * k).toFixed(2));
          packet.style.opacity = (Math.sin(f * Math.PI) * p.opacity).toFixed(3);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [motion, visible, lines]);

  const nodes = Array.from({ length: lines }, (_, i) => place(startAngle(i, lines)));

  return (
    <div ref={ref} className={`${s.orbit} ${motion && visible ? s.orbitOn : ""}`} role="img" aria-label={`${lines} ${lines === 1 ? "line" : "lines"} on ${planLabel}, shown orbiting the Telgoo5 network`}>
      <svg viewBox={`0 0 ${W} ${H}`} className={s.orbitSvg} aria-hidden>
        {/* orbit track, back half then front half for depth */}
        <ellipse className={s.orbitTrack} cx={CX} cy={CY} rx={RX} ry={RY} />
        <ellipse className={s.orbitTrackInner} cx={CX} cy={CY} rx={RX * 0.62} ry={RY * 0.62} />
        <ellipse className={s.orbitCross} cx={CX} cy={CY} rx={RX * 0.86} ry={RY * 0.42} transform={`rotate(-14 ${CX} ${CY})`} />
        <ellipse className={s.orbitCross} cx={CX} cy={CY} rx={RX * 0.86} ry={RY * 0.42} transform={`rotate(14 ${CX} ${CY})`} />
        {/* two sparks chasing round the cross orbits */}
        {motion && visible ? (
          <>
            <g transform={`rotate(-14 ${CX} ${CY})`}>
              <circle className={s.spark} r="2.5">
                <animateMotion dur="9s" repeatCount="indefinite" path={ellipsePath(RX * 0.86, RY * 0.42)} />
              </circle>
            </g>
            <g transform={`rotate(14 ${CX} ${CY})`}>
              <circle className={s.spark} r="2.5">
                <animateMotion dur="12s" begin="-4s" repeatCount="indefinite" path={ellipsePath(RX * 0.86, RY * 0.42)} />
              </circle>
            </g>
          </>
        ) : null}

        {/* tethers + packets */}
        {nodes.map((p, i) => (
          <g key={`t-${lines}-${i}`}>
            <line
              ref={(el) => {
                tetherRefs.current[i] = el;
              }}
              className={s.tether}
              x1={CX}
              y1={CY}
              x2={p.x}
              y2={p.y}
            />
            <circle
              ref={(el) => {
                packetRefs.current[i] = el;
              }}
              className={s.packet}
              r="3"
              cx={CX}
              cy={CY}
              style={{ opacity: 0 }}
            />
          </g>
        ))}

        {/* core: the 5, with breathing rings */}
        <g className={s.coreRings}>
          {[0, 1, 2].map((i) => (
            <rect key={i} className={s.coreRing} x={CX - 26} y={CY - 26} width="52" height="52" rx="15" style={{ animationDelay: `${i * 1.3}s` }} />
          ))}
        </g>
        <rect className={s.coreBox} x={CX - 26} y={CY - 26} width="52" height="52" rx="15" />
        <text className={s.coreText} x={CX} y={CY + 11} textAnchor="middle">
          5
        </text>

        {/* phones */}
        {nodes.map((p, i) => (
          <g
            key={`n-${lines}-${i}`}
            ref={(el) => {
              nodeRefs.current[i] = el;
            }}
            transform={`translate(${p.x} ${p.y}) scale(${p.scale})`}
            style={{ opacity: p.opacity }}
          >
            <g className={s.nodeIn} style={{ animationDelay: `${i * 70}ms` }}>
              <rect className={s.phone} x="-13" y="-21" width="26" height="42" rx="7" />
              <rect className={s.phoneScreen} x="-9" y="-15" width="18" height="27" rx="3" />
              <text className={s.phoneNum} x="0" y="3.5" textAnchor="middle">
                {i + 1}
              </text>
              <line className={s.phoneSpeaker} x1="-3" y1="-18" x2="3" y2="-18" />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
