"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useAccount, useCart, useDemo, useHydrated } from "@/lib/store";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import s from "./site.module.css";

export const PRIMARY_NAV = [
  { href: "/plans", label: "Plans" },
  { href: "/coverage", label: "Coverage" },
  { href: "/bring-your-phone", label: "Bring your phone" },
  { href: "/phones", label: "Phones" },
  { href: "/lifeline", label: "Lifeline" },
  { href: "/support", label: "Help" },
];

export const UTILITY_NAV = [
  { href: "/refill", label: "Refill" },
  { href: "/activate", label: "Activate" },
  { href: "/stores", label: "Stores" },
  { href: "/agents", label: "Agents" },
];

const MENU_DESCRIPTIONS: Record<string, string> = {
  "/plans": "Four plans, mix them per line",
  "/coverage": "Check a ZIP code",
  "/bring-your-phone": "IMEI compatibility check",
  "/phones": "Phones we sell",
  "/lifeline": "Free or discounted service",
  "/support": "FAQ, guides, contact",
  "/refill": "Pay without signing in",
  "/activate": "Turn on a SIM or eSIM",
  "/stores": "Find a retailer",
  "/agents": "Agent portal",
};

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Header() {
  const pathname = usePathname() ?? "/";
  const cart = useCart();
  const account = useAccount();
  const agentId = useDemo().session.agentId;
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const count = hydrated ? cart.lines.length : 0;

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = sheet.current?.querySelector<HTMLElement>("a,button");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuBtn.current?.focus();
      }
      if (e.key === "Tab" && sheet.current) {
        const items = Array.from(sheet.current.querySelectorAll<HTMLElement>("a,button"));
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <div className={s.utility}>
        <div className={`page ${s.utilityInner}`}>
          <p className={s.edition}>
            <span className={s.editionDot} aria-hidden />
            Sample edition — prices, coverage and accounts on this site are demo data.
          </p>
          <nav aria-label="Quick links" className={s.utilityNav}>
            {UTILITY_NAV.map((l) => (
              <Link key={l.href} href={l.href} aria-current={isActive(pathname, l.href) ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
            {hydrated && agentId ? (
              <Link href="/agents" className={s.agentPill}>
                Agent {agentId}
              </Link>
            ) : null}
          </nav>
        </div>
      </div>

      <header className={s.header}>
        <div className={`page ${s.headerInner}`}>
          <Logo />
          <nav aria-label="Main" className={s.mainNav}>
            {PRIMARY_NAV.map((l) => (
              <Link key={l.href} href={l.href} className={s.navLink} aria-current={isActive(pathname, l.href) ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className={s.headerActions}>
            <ThemeToggle />
            <Link href="/account" className={s.accountLink} aria-current={isActive(pathname, "/account") ? "page" : undefined}>
              <Icon name="user" size={18} />
              <span>{hydrated && account ? account.name.split(" ")[0] : "Sign in"}</span>
            </Link>
            <Link href="/cart" className={s.cartLink} aria-label={`Cart, ${count} ${count === 1 ? "line" : "lines"}`}>
              <Icon name="bag" size={20} />
              <span className={s.cartCount} data-empty={count === 0}>
                {count}
              </span>
            </Link>
            <button
              ref={menuBtn}
              type="button"
              className={s.menuBtn}
              aria-expanded={open}
              aria-controls="site-menu"
              onClick={() => setOpen((o) => !o)}
            >
              <Icon name={open ? "x" : "menu"} size={20} />
              <span>{open ? "Close" : "Menu"}</span>
            </button>
          </div>
        </div>
      </header>

      <div id="site-menu" ref={sheet} className={s.sheet} data-open={open} hidden={!open} role="dialog" aria-modal="true" aria-label="Site menu">
        <div className={`page ${s.sheetInner}`}>
          <nav aria-label="All sections">
            <ul className={s.sheetList}>
              {[...PRIMARY_NAV, ...UTILITY_NAV].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={s.sheetLink} aria-current={isActive(pathname, l.href) ? "page" : undefined}>
                    <span className={s.sheetLabel}>{l.label}</span>
                    <span className={s.sheetDesc}>{MENU_DESCRIPTIONS[l.href]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className={s.sheetFoot}>
            <Link href="/account" className={s.sheetAccount}>
              <Icon name="user" size={18} />
              {hydrated && account ? `Signed in as ${account.name.split(" ")[0]}` : "Sign in to your account"}
            </Link>
            <ThemeToggle withLabel />
          </div>
        </div>
      </div>
    </>
  );
}
