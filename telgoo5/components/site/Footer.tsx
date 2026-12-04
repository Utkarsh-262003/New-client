"use client";
import Link from "next/link";
import { useState } from "react";
import { resetDemo } from "@/lib/store";
import { Strands } from "@/components/viz";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import s from "./site.module.css";

const GROUPS = [
  {
    title: "Shop",
    links: [
      { href: "/plans", label: "Plans" },
      { href: "/phones", label: "Phones" },
      { href: "/bring-your-phone", label: "Bring your phone" },
      { href: "/coverage", label: "Coverage" },
      { href: "/cart", label: "Cart" },
    ],
  },
  {
    title: "Service",
    links: [
      { href: "/activate", label: "Activate" },
      { href: "/refill", label: "Refill & pay" },
      { href: "/account", label: "My account" },
      { href: "/support", label: "Help & FAQ" },
      { href: "/stores", label: "Store locator" },
    ],
  },
  {
    title: "Programs",
    links: [
      { href: "/lifeline", label: "Lifeline" },
      { href: "/agents", label: "Agent portal" },
    ],
  },
];

export function Footer() {
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);

  return (
    <footer className={s.footer}>
      <Strands className={s.footerStrands} count={4} height={110} />
      <div className="page">
        <div className={s.footerMast}>
          <Logo size="lg" href={null} />
          <p className={s.colophon}>
            Prepaid 5G phone service. No contract, no credit check, and no small print — every condition is written
            in plain English, right next to the thing it applies to.
          </p>
        </div>

        <div className={s.footerGrid}>
          {GROUPS.map((g) => (
            <nav key={g.title} aria-label={g.title} className={s.footerGroup}>
              <h2 className={s.footerHeading}>{g.title}</h2>
              <ul>
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className={s.footerDemo}>
            <h2 className={s.footerHeading}>This demo</h2>
            <p>
              Everything runs in your browser. Orders, accounts and payments are saved to this device only — no card is
              ever charged.
            </p>
            <div className={s.footerActions}>
              {confirming ? (
                <span className={s.confirmRow} role="group" aria-label="Confirm reset">
                  <span>Erase all demo data?</span>
                  <button
                    type="button"
                    className={s.footerBtnDanger}
                    onClick={() => {
                      resetDemo();
                      setConfirming(false);
                      setDone(true);
                      window.setTimeout(() => setDone(false), 2400);
                    }}
                  >
                    Erase
                  </button>
                  <button type="button" className={s.footerBtn} onClick={() => setConfirming(false)}>
                    Keep
                  </button>
                </span>
              ) : (
                <button type="button" className={s.footerBtn} onClick={() => setConfirming(true)}>
                  Reset demo data
                </button>
              )}
              <ThemeToggle withLabel />
            </div>
            <p className={s.footerStatus} role="status">
              {done ? "Demo data reset. The sample account is back." : ""}
            </p>
          </div>
        </div>

        <p className={s.footerBase}>
          <span>Telgoo5 — demonstration site.</span>
          <span>Plans, prices, coverage and devices shown are sample data, not an offer.</span>
        </p>
      </div>
    </footer>
  );
}
