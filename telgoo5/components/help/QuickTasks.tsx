import Link from "next/link";
import { Icon, SectionHead, type IconName } from "@/components/ui";
import s from "./tasks.module.css";

const TASKS: { href: string; title: string; desc: string; icon: IconName }[] = [
  { href: "/refill", title: "Refill", desc: "Pay for a line without signing in.", icon: "card" },
  { href: "/activate", title: "Activate", desc: "Turn on a new SIM card or eSIM.", icon: "sim" },
  { href: "/coverage", title: "Check coverage", desc: "See 5G and LTE for any ZIP code.", icon: "signal" },
  { href: "/bring-your-phone", title: "Check my phone", desc: "Find out if your phone works before you switch.", icon: "phone" },
  { href: "/lifeline", title: "Track Lifeline", desc: "Apply, or see where your application is.", icon: "shield" },
  { href: "/account", title: "My account", desc: "Usage, plan changes, autopay, a lost phone.", icon: "user" },
  { href: "/stores", title: "Store locator", desc: "Find a store or retailer near you.", icon: "store" },
  { href: "#contact", title: "Talk to us", desc: "Message, chat or call a person.", icon: "chat" },
];

const ON_PAGE = [
  { href: "#faq", label: "Questions" },
  { href: "#guides", label: "Setup guides" },
  { href: "#network-status", label: "Network status" },
  { href: "#contact", label: "Contact" },
];

export function QuickTasks() {
  return (
    <div className={s.wrap}>
      <div className={s.head}>
        <SectionHead
          kicker="Quick tasks"
          id="quick-tasks-title"
          title={
            <>
              Do it yourself, <span className="hl">right now</span>
            </>
          }
        />
        <nav aria-label="On this page" className={s.onPage}>
          <span className={s.onPageLabel}>On this page</span>
          <ul>
            {ON_PAGE.map((l) => (
              <li key={l.href}>
                <a href={l.href}>{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <ul className={s.grid}>
        {TASKS.map((t) => {
          const inner = (
            <>
              <span className={s.icon} aria-hidden>
                <Icon name={t.icon} size={20} />
              </span>
              <span className={s.text}>
                <span className={s.title}>{t.title}</span>
                <span className={s.desc}>{t.desc}</span>
              </span>
              <Icon name="arrowRight" size={20} className={s.arrow} />
            </>
          );
          return (
            <li key={t.href}>
              {t.href.startsWith("#") ? (
                <a href={t.href} className={s.task}>
                  {inner}
                </a>
              ) : (
                <Link href={t.href} className={s.task}>
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
