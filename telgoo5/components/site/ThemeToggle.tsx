"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import s from "./site.module.css";

type Theme = "light" | "dark";
const KEY = "telgoo5-theme";

/** Inline script for <head>: sets data-theme (no flash) and data-motion="on" (unless reduced motion) before first paint. */
export const themeScript = `(function(){var d=document.documentElement;try{var t=localStorage.getItem('${KEY}');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}d.setAttribute('data-theme',t);if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){d.setAttribute('data-motion','on')}}catch(e){d.setAttribute('data-theme','light')}})();`;

export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme((document.documentElement.getAttribute("data-theme") as Theme) || "light");
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (localStorage.getItem(KEY)) return; // user picked one; respect it
      const next: Theme = mq.matches ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      setTheme(next);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(KEY, next);
    } catch {}
    setTheme(next);
  };

  const isDark = theme === "dark";
  const label = isDark ? "Switch to day edition (light theme)" : "Switch to night edition (dark theme)";
  return (
    <button type="button" className={s.themeToggle} onClick={toggle} aria-label={label} title={label} data-theme-state={theme ?? "unknown"}>
      <span className={s.themeIcons} aria-hidden>
        <Icon name="sun" size={18} className={s.themeSun} />
        <Icon name="moon" size={18} className={s.themeMoon} />
      </span>
      {withLabel ? <span>{isDark ? "Night edition" : "Day edition"}</span> : null}
    </button>
  );
}
