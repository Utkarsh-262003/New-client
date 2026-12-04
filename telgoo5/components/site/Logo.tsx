import Link from "next/link";
import s from "./site.module.css";

/**
 * Wordmark: "telgoo" in Bricolage, the 5 in a rounded green square that sends
 * out a soft square ripple every few seconds (pre-paint gated; off under reduced motion).
 */
export function Logo({ size = "md", href = "/" }: { size?: "md" | "lg"; href?: string | null }) {
  const mark = (
    <span className={`${s.logo} ${size === "lg" ? s.logoLg : ""}`}>
      <span className={s.logoWord}>telgoo</span>
      <span className={s.logoMark} aria-hidden>
        <svg className={s.logoRings} viewBox="0 0 44 44" aria-hidden>
          <rect x="12" y="12" width="20" height="20" rx="6" />
          <rect x="12" y="12" width="20" height="20" rx="6" />
        </svg>
        <span className={s.logoFive}>5</span>
      </span>
      <span className="visually-hidden">5</span>
    </span>
  );
  if (href === null) return mark;
  return (
    <Link href={href} className={s.logoLink} aria-label="Telgoo5 home">
      {mark}
    </Link>
  );
}
