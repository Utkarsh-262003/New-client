"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatedNumber, Button, Icon, IconButton, Panel, Sample, SectionHead, Status, Switch, Tag, TextField } from "@/components/ui";
import { Stat, paymentKindLabel } from "@/components/self-service";
import { quote } from "@/lib/pricing";
import { date, dateShortFmt, money, money2, plural } from "@/lib/format";
import { findAccountByEmail, logout, updateAccount, useDemo, type Account } from "@/lib/store";
import { emailError, required, zipError } from "@/lib/validate";
import { accountQuote, daysLeft, firstName, methodLabel, nextRenewal } from "@/lib/self-service";
import { AccountDialogs } from "./AccountDialogs";
import { LinePanel } from "./LinePanel";
import s from "./account.module.css";

export type DialogKind = "plan" | "addons" | "topup" | "suspend" | "pin" | "qr" | "addCard" | "receipt";
export interface DialogState {
  kind: DialogKind;
  lineId?: string;
  paymentId?: string;
}

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "lines", label: "Lines" },
  { id: "billing", label: "Billing" },
  { id: "orders", label: "Orders" },
  { id: "profile", label: "Profile" },
] as const;

export function Dashboard({ account }: { account: Account }) {
  const demo = useDemo();
  const [dlg, setDlg] = useState<DialogState | null>(null);
  const [active, setActive] = useState<string>("overview");

  /* Scroll-spy for the sticky sub-nav. */
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = SECTIONS.map((x) => document.getElementById(x.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const q = accountQuote(account);
  const quoteLines = account.lines.map((l) => ({ planId: l.planId, addons: l.addons }));
  const qNoAutopay = quote({ lines: quoteLines, autopay: false });
  const qWithAutopay = quote({ lines: quoteLines, autopay: true });
  const renew = nextRenewal(account);
  const activeCount = account.lines.filter((l) => l.status === "active").length;
  const pendingCount = account.lines.filter((l) => l.status === "pending").length;
  const suspendedCount = account.lines.filter((l) => l.status === "suspended").length;
  const payNumber = (account.lines.find((l) => l.status === "active") ?? account.lines[0])?.number;
  const orders = demo.orders.filter((o) => o.accountId === account.id);
  const open = (kind: DialogKind, lineId?: string, paymentId?: string) => setDlg({ kind, lineId, paymentId });

  const lineSummary = [
    plural(account.lines.length, "line"),
    pendingCount ? `${pendingCount} waiting to activate` : null,
    suspendedCount ? `${suspendedCount} suspended` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className={s.dash}>
      <header className={`page ${s.hero}`}>
        <p className="kicker">Your account</p>
        <h1 className={s.heroTitle}>
          Hi, <span className="hl">{firstName(account.name)}</span>.
        </h1>
        <p className={s.heroDeck}>
          {lineSummary}
          {renew ? ` · next renewal ${date(renew)}` : ""} · autopay {account.autopay ? "on" : "off"}
        </p>
      </header>

      <nav className={s.subnav} aria-label="Account sections">
        <ul className={`page ${s.subnavList}`}>
          {SECTIONS.map((x) => (
            <li key={x.id}>
              <a href={`#${x.id}`} className={s.subnavLink} aria-current={active === x.id ? "true" : undefined} onClick={() => setActive(x.id)}>
                {x.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className={`page ${s.sections}`}>
        {/* ------------------------------------------------ Overview */}
        <section id="overview" className={s.section} aria-labelledby="overview-title">
          <h2 id="overview-title" className="visually-hidden">
            Overview
          </h2>
          <Panel tone="mint" className={s.overview}>
            <div className={s.stats}>
              <Stat
                label="Monthly total"
                value={
                  <>
                    <AnimatedNumber value={q.monthly} format={money} />
                    <span className={s.per}>/mo</span>
                  </>
                }
                sub={
                  <>
                    {account.autopay
                      ? `Includes ${money(-q.autopayTotal)} autopay credit`
                      : `${money(qNoAutopay.monthly - qWithAutopay.monthly)} less with autopay`}{" "}
                    <Sample>Sample</Sample>
                  </>
                }
              />
              <Stat label="Next renewal" value={renew ? dateShortFmt(renew) : "—"} sub={renew ? `${plural(daysLeft(renew), "day")} from today` : undefined} />
              <Stat label="Lines" value={account.lines.length} sub={`${activeCount} active${pendingCount ? `, ${pendingCount} to activate` : ""}${suspendedCount ? `, ${suspendedCount} suspended` : ""}`} />
              <Stat
                label="Autopay"
                value={account.autopay ? "On" : "Off"}
                sub={account.methods[0] ? `${account.autopay ? "Charges" : "Default card"} ${methodLabel(account.methods[0])}` : "No card saved"}
              />
            </div>
            {account.credit > 0 ? (
              <p className={s.credit}>
                <Icon name="check" size={16} /> {money2(account.credit)} account credit — used first at your next renewal.
              </p>
            ) : null}
            <div className={s.quick}>
              {payNumber ? (
                <Button href={`/refill?number=${payNumber}`} icon="arrowRight">
                  Make a payment
                </Button>
              ) : null}
              <Button href="/activate" variant="secondary">
                Activate a SIM
              </Button>
              <Button href="/plans" variant="quiet" iconLeft="plus">
                Add a line
              </Button>
            </div>
          </Panel>
        </section>

        {/* ------------------------------------------------ Lines */}
        <section id="lines" className={s.section} aria-labelledby="lines-title">
          <div className={s.sectionTop}>
            <SectionHead id="lines-title" title="Your lines" deck="Usage resets on each line's renewal date. Rings fill as you use your allowance." />
            <Sample>Sample usage</Sample>
          </div>
          <div className={s.lines}>
            {account.lines.length ? (
              account.lines.map((l) => <LinePanel key={l.id} account={account} line={l} ext={demo.ext} open={open} />)
            ) : (
              <Panel tone="mint" className={s.empty}>
                <p>No lines on this account yet.</p>
                <Button href="/activate" icon="arrowRight">
                  Activate a SIM
                </Button>
              </Panel>
            )}
          </div>
        </section>

        {/* ------------------------------------------------ Billing */}
        <Billing account={account} open={open} payNumber={payNumber} />

        {/* ------------------------------------------------ Orders */}
        <section id="orders" className={s.section} aria-labelledby="orders-title">
          <SectionHead id="orders-title" title="Orders" />
          {orders.length ? (
            <Panel className={s.orders}>
              <ul className={s.orderList}>
                {orders.map((o) => {
                  const stage = o.status === "placed" ? 0 : o.status === "shipped" ? 1 : 2;
                  const waiting = account.lines.filter((l) => l.status === "pending" && o.lines.some((ol) => ol.assignedNumber === l.number));
                  return (
                    <li key={o.id} className={s.order}>
                      <div className={s.orderMain}>
                        <p className={s.orderRef}>{o.ref}</p>
                        <p className={s.orderMeta}>
                          {date(o.createdAt)} · {plural(o.lines.length, "line")} · <span className="tnum">{money2(o.totals.total)}</span>
                        </p>
                      </div>
                      <ol className={s.track} aria-label={`Order status: ${o.status}`}>
                        {["Placed", "Shipped", "Delivered"].map((t, i) => (
                          <li key={t} data-done={i <= stage}>
                            {t}
                          </li>
                        ))}
                      </ol>
                      {waiting.length ? (
                        <Button href={`/activate?line=${waiting[0].id}`} size="sm" variant="accent">
                          Activate SIM
                        </Button>
                      ) : (
                        <Tag tone={stage === 2 ? "accent" : undefined}>{o.status === "placed" ? "Placed" : o.status === "shipped" ? "Shipped" : "Delivered"}</Tag>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : (
            <Panel tone="mint" className={s.empty}>
              <p>No online orders on this account yet. Lines and phones you buy on this site show up here with their delivery status.</p>
              <Button href="/plans" variant="secondary">
                Browse plans
              </Button>
            </Panel>
          )}
        </section>

        {/* ------------------------------------------------ Profile */}
        <Profile account={account} />
      </div>

      <AccountDialogs account={account} dlg={dlg} setDlg={setDlg} ext={demo.ext} />
    </div>
  );
}

/* ------------------------------------------------------------------ Billing */

function Billing({ account, open, payNumber }: { account: Account; open: (k: DialogKind, l?: string, p?: string) => void; payNumber?: string }) {
  const [note, setNote] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const lines = account.lines.map((l) => ({ planId: l.planId, addons: l.addons }));
  const withAp = quote({ lines, autopay: true }).monthly;
  const without = quote({ lines, autopay: false }).monthly;

  function toggleAutopay(v: boolean) {
    if (v && !account.methods.length) {
      setNote({ tone: "error", text: "Add a card first — autopay needs one to charge." });
      return;
    }
    updateAccount(account.id, (a) => ({ ...a, autopay: v }));
    setNote({
      tone: v ? "success" : "info",
      text: v
        ? `Autopay is on. We'll charge ${methodLabel(account.methods[0])} on each renewal date, and you save ${money(without - withAp)} a month.`
        : "Autopay is off. Renew each month with a refill to keep your lines on.",
    });
  }

  function makeDefault(id: string) {
    updateAccount(account.id, (a) => {
      const m = a.methods.find((x) => x.id === id);
      return m ? { ...a, methods: [m, ...a.methods.filter((x) => x.id !== id)] } : a;
    });
    const m = account.methods.find((x) => x.id === id);
    if (m) setNote({ tone: "success", text: `${methodLabel(m)} is now your default card.` });
  }

  function remove(id: string) {
    const m = account.methods.find((x) => x.id === id);
    if (!m) return;
    if (account.methods.length === 1 && account.autopay) {
      setNote({ tone: "error", text: "Autopay needs a card on file. Add another card or turn autopay off first." });
      return;
    }
    updateAccount(account.id, (a) => ({ ...a, methods: a.methods.filter((x) => x.id !== id) }));
    setNote({ tone: "info", text: `Removed ${methodLabel(m)}.` });
  }

  return (
    <section id="billing" className={s.section} aria-labelledby="billing-title">
      <SectionHead id="billing-title" title="Billing" />
      <div className={s.billingGrid}>
        <Panel tone="mint" className={s.autopay}>
          <Switch
            label="Autopay"
            hint={`Saves $2 per line each month. Charges your default card on each renewal date.`}
            checked={account.autopay}
            onChange={toggleAutopay}
          />
          <div className={s.autopayCompare}>
            <div>
              <p className={s.compareLabel}>With autopay</p>
              <p className={s.compareValue} data-on={account.autopay}>
                {money(withAp)}
                <span className={s.per}>/mo</span>
              </p>
            </div>
            <div>
              <p className={s.compareLabel}>Without</p>
              <p className={s.compareValue} data-on={!account.autopay}>
                {money(without)}
                <span className={s.per}>/mo</span>
              </p>
            </div>
          </div>
          <p className={s.small}>
            Sample prices. The credit is applied per line, so it grows with your account. Turn it off any time.
          </p>
          {payNumber ? (
            <Button href={`/refill?number=${payNumber}`} variant="primary" icon="arrowRight">
              Make a payment
            </Button>
          ) : null}
        </Panel>

        <Panel className={s.methods}>
          <div className={s.panelHead}>
            <h3 className={s.panelTitle}>Payment methods</h3>
            <Button size="sm" variant="quiet" iconLeft="plus" onClick={() => open("addCard")}>
              Add card
            </Button>
          </div>
          {account.methods.length ? (
            <ul className={s.methodList}>
              {account.methods.map((m, i) => (
                <li key={m.id} className={s.method}>
                  <span className={s.cardChip} aria-hidden>
                    <Icon name="card" size={20} />
                  </span>
                  <span className={s.methodText}>
                    <span className={s.methodName}>{methodLabel(m)}</span>
                    <span className={s.methodSub}>Expires {m.expiry}</span>
                  </span>
                  <span className={s.methodActions}>
                    {i === 0 ? (
                      <Tag tone="accent">Default</Tag>
                    ) : (
                      <Button size="sm" variant="link" onClick={() => makeDefault(m.id)}>
                        Make default
                      </Button>
                    )}
                    <IconButton icon="trash" label={`Remove ${methodLabel(m)}`} onClick={() => remove(m.id)} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={s.small}>No cards saved. Add one to use autopay and one-tap add-ons.</p>
          )}
        </Panel>
      </div>
      <div aria-live="polite">{note ? <Status tone={note.tone}>{note.text}</Status> : null}</div>

      <Panel className={s.history}>
        <div className={s.panelHead}>
          <h3 className={s.panelTitle}>Payment history</h3>
          <Sample>Sample amounts</Sample>
        </div>
        {account.payments.length ? (
          <table className={s.table}>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Description</th>
                <th scope="col">Paid with</th>
                <th scope="col" className={s.num}>
                  Amount
                </th>
                <th scope="col">
                  <span className="visually-hidden">Receipt</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {account.payments.map((p) => (
                <tr key={p.id}>
                  <td data-label="Date" className={s.date}>
                    {date(p.date)}
                  </td>
                  <td data-label="Description">
                    <span className={s.desc}>{p.description}</span>
                    <span className={s.ref}>
                      {paymentKindLabel(p.kind)} · {p.ref}
                    </span>
                  </td>
                  <td data-label="Paid with" className={s.methodCell}>
                    {p.method}
                  </td>
                  <td data-label="Amount" className={`${s.num} tnum`}>
                    {money2(p.amount)}
                  </td>
                  <td className={s.receiptCell}>
                    <Button size="sm" variant="link" onClick={() => open("receipt", undefined, p.id)} aria-label={`View receipt ${p.ref}`}>
                      View receipt
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className={s.small}>No payments yet.</p>
        )}
      </Panel>
    </section>
  );
}

/* ------------------------------------------------------------------ Profile */

function Profile({ account }: { account: Account }) {
  const [name, setName] = useState(account.name);
  const [email, setEmail] = useState(account.email);
  const [zip, setZip] = useState(account.zip);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const lastId = useRef(account.id);

  useEffect(() => {
    if (lastId.current !== account.id) {
      lastId.current = account.id;
      setName(account.name);
      setEmail(account.email);
      setZip(account.zip);
    }
  }, [account]);

  function save(e: FormEvent) {
    e.preventDefault();
    const n: Record<string, string> = {};
    const ne = required(name, "Your name");
    if (ne) n.name = ne;
    const other = findAccountByEmail(email);
    const ee = emailError(email) ?? (other && other.id !== account.id ? "Another account already uses this email." : null);
    if (ee) n.email = ee;
    const ze = zipError(zip);
    if (ze) n.zip = ze;
    setErrs(n);
    setSaved(false);
    if (Object.keys(n).length) return;
    updateAccount(account.id, (a) => ({ ...a, name: name.trim(), email: email.trim(), zip: zip.trim() }));
    setSaved(true);
  }

  return (
    <section id="profile" className={s.section} aria-labelledby="profile-title">
      <SectionHead id="profile-title" title="Profile" />
      <div className={s.profileGrid}>
        <Panel as="form" className={s.profileForm} onSubmit={save} noValidate>
          <div className={s.twoCol}>
            <TextField label="Name" autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} error={errs.name} />
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setSaved(false); }}
              error={errs.email}
              hint="You sign in with this."
            />
            <TextField
              label="ZIP code"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              value={zip}
              onChange={(e) => { setZip(e.target.value.replace(/\D/g, "").slice(0, 5)); setSaved(false); }}
              error={errs.zip}
              hint="Used for taxes and local numbers."
            />
          </div>
          <div className={s.profileActions}>
            <Button type="submit">Save changes</Button>
            <span aria-live="polite">{saved ? <Status tone="success">Saved.</Status> : null}</span>
          </div>
        </Panel>
        <Panel tone="mint" className={s.signout}>
          <p className={s.small}>
            Customer since {date(account.createdAt)}. Account data lives only in this browser — signing out keeps it here for next time.
          </p>
          <Button variant="secondary" iconLeft="logout" onClick={() => logout()}>
            Sign out
          </Button>
          <p className={s.small}>
            Looking for something else? <Link href="/support">Help &amp; FAQ</Link>
          </p>
        </Panel>
      </div>
    </section>
  );
}
