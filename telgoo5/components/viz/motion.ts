"use client";
/**
 * Motion gates for the SVG kit.
 *
 * CSS `prefers-reduced-motion` does NOT stop SMIL (<animate>, <animateMotion>)
 * or requestAnimationFrame loops, so every looping or SMIL animation must be
 * gated in JS with useMotionOK(). It is false on the server and on the first
 * client render, so the server HTML is always the static end state and there is
 * no hydration mismatch and no flash of motion for reduced-motion users.
 */
import { useEffect, useRef, useState, type RefObject } from "react";

export function useMotionOK(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setOk(!mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  return ok;
}

/**
 * Tracks whether an element is on screen.
 * - `seen` flips true once (use it to trigger draw-ins).
 * - `visible` follows the viewport (use it to pause loops offscreen).
 */
export function useInView<T extends Element>(
  options: { threshold?: number; rootMargin?: string } = {},
): { ref: RefObject<T | null>; seen: boolean; visible: boolean } {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  const [visible, setVisible] = useState(false);
  const { threshold = 0.2, rootMargin = "0px 0px -8% 0px" } = options;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting);
        if (entry.isIntersecting) setSeen(true);
      },
      { threshold, rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, rootMargin]);
  return { ref, seen, visible };
}

/** Pauses document-level SMIL when a component's SVG is offscreen. */
export function useSvgPause(svg: RefObject<SVGSVGElement | null>, running: boolean) {
  useEffect(() => {
    const el = svg.current;
    if (!el || typeof el.pauseAnimations !== "function") return;
    if (running) el.unpauseAnimations();
    else el.pauseAnimations();
  }, [svg, running]);
}
