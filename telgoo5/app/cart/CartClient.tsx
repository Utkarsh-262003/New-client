"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  AnimatedNumber,
  Button,
  DataList,
  IconButton,
  PageHead,
  Panel,
  Sample,
  Segmented,
  SelectField,
  Status,
  Tag,
  TestValue,
  TextField,
} from "@/components/ui";
import { Illo } from "@/components/viz";
import { AddonChips, LineBadge, TermControl, termLabel } from "@/components/shop";
import { PLANS, PLAN_BY_ID, SAMPLE_TAX_RATE, type PlanId } from "@/lib/data/plans";
import { digits, money, money2, phoneInput, plural } from "@/lib/format";
import { CARRIERS, MAX_LINES, areaCodeError, portIssues, sanitizeAddons, type LineIssue } from "@/lib/shop";
import {
  cartClear,
  cartRemoveLine,
  cartSetAutopay,
  cartSetTerm,
  cartTotals,
  cartUpdateLine,
  useCart,
  useHydrated,
  type CartLine,
  type PortIn,
  type SimType,
} from "@/lib/store";
import { TEST } from "@/lib/test-values";
import s from "./cart.module.css";

export function CartClient() {
  const cart = useCart();
  const hydrated = useHydrated();
  const router = useRouter();
  const [attempted, setAttempted] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [confirmClear, setConfirmClear] = useState(false);

  if (!hydrated) {
    return (
      <>
        <PageHead kicker="Cart" title="Your cart" art={null} />
        <div className={`page ${s.loading}`} aria-busy="true">
          <div className={s.skeleton} />
          <div className={s.skeleton} />
        </div>
      </>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <>
        <PageHead kicker="Cart" title={<>Your cart is <span className="hl">empty</span></>} art={null} />
        <div className="page">
          <Panel tone="mint" className={s.empty}>
            <Illo name="sim" className={s.emptyIllo} />
            <div className={s.emptyText}>
              <h2 className={s.h2}>Nothing here yet.</h2>
              <p>Build a plan line by line and see the full monthly total before you add anything, or start with a phone.</p>
              <div className={s.actions}>
                <Button href="/plans" icon="arrowRight">
                  Build a plan
                </Button>
                <Button href="/phones" variant="secondary">
                  Browse phones
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      </>
    );
  }

  const totals = cartTotals(cart);
  const q = totals.quote;
  const issues = cart.lines.map((l) => portIssues(l));
  const incomplete = cart.lines.map((l, i) => ({ line: l, n: i + 1, issues: issues[i] })).filter((x) => x.issues.length > 0);

  const touch = (key: string) => setTouched((t) => (t[key] ? t : { ...t, [key]: true }));
  const errFor = (line: CartLine, idx: number, field: LineIssue["field"]) => {
    if (!attempted && !touched[`${line.id}:${field}`]) return null;
    return issues[idx].find((x) => x.field === field)?.message ?? null;
  };

  const checkout = () => {
    if (incomplete.length > 0) {
      setAttempted(true);
      requestAnimationFrame(() => document.getElementById("cart-issues")?.focus());
      return;
    }
    router.push("/checkout");
  };

  return (
    <div className={s.root}>
      <PageHead
        kicker="Cart"
        title={
          <>
            Set up each <span className="hl">line</span>
          </>
        }
        deck="Choose the SIM type, keep or get a number, and add a phone if you need one. Your total updates as you go."
      />
      <div className={`page ${s.layout}`}>
        <div className={s.main}>
          <ol className={s.lineList}>
            {cart.lines.map((line, i) => (
              <li key={line.id} id={`line-${line.id}`} className={s.lineItem}>
                <LineCard
                  line={line}
                  n={i + 1}
                  monthly={q.lines[i]?.monthly ?? 0}
                  canRemove
                  err={(f) => errFor(line, i, f)}
                  touch={(f) => touch(`${line.id}:${f}`)}
                />
              </li>
            ))}
          </ol>
          <div className={s.belowList}>
            {cart.lines.length < MAX_LINES ? (
              <Button href="/plans" variant="quiet" iconLeft="plus">
                Add another line
              </Button>
            ) : (
              <p className={s.muted}>Your cart has the most lines one order can hold ({MAX_LINES}).</p>
            )}
            {confirmClear ? (
              <span className={s.confirmRow} role="group" aria-label="Confirm empty cart">
                <span className={s.muted}>Remove every line?</span>
                <Button size="sm" variant="danger" onClick={() => cartClear()}>
                  Empty cart
                </Button>
                <Button size="sm" variant="quiet" onClick={() => setConfirmClear(false)}>
                  Keep
                </Button>
              </span>
            ) : (
              <Button variant="link" onClick={() => setConfirmClear(true)}>
                Empty cart
              </Button>
            )}
          </div>
        </div>

        <aside className={s.side} aria-labelledby="cart-summary-title">
          <Panel tone="card" raised className={s.summary}>
            <div className={s.summaryHead}>
              <h2 id="cart-summary-title" className={s.h3}>
                Order summary
              </h2>
              <Sample>Sample pricing</Sample>
            </div>
            <TermControl term={cart.term} autopay={cart.autopay} onTerm={cartSetTerm} onAutopay={cartSetAutopay} lineCount={cart.lines.length} />
            <DataList
              className={s.totals}
              rows={[
                {
                  label: `Per month, ${plural(cart.lines.length, "line")}`,
                  value: <AnimatedNumber value={q.monthly} format={money2} />,
                },
                ...(q.savingsMonthly > 0 ? [{ label: "Discounts included", value: `−${money2(q.savingsMonthly)}/mo`, tone: "credit" as const }] : []),
                { label: cart.term === 1 ? "Plans, first month" : `Plans, ${cart.term} months up front`, value: money2(q.monthly * cart.term) },
                ...(q.addonsOnce > 0 ? [{ label: "One-time top-ups", value: money2(q.addonsOnce) }] : []),
                ...(totals.devices > 0 ? [{ label: "Phones", value: money2(totals.devices) }] : []),
                {
                  label: (
                    <>
                      Est. tax &amp; fees, {Math.round(SAMPLE_TAX_RATE * 100)}% <Sample>Sample</Sample>
                    </>
                  ),
                  value: money2(totals.tax),
                },
                { label: "Total due today", value: <AnimatedNumber value={totals.total} format={money2} />, tone: "total" },
              ]}
            />
            {attempted && incomplete.length > 0 ? (
              <div id="cart-issues" tabIndex={-1} className={s.issues}>
                <Status tone="error">
                  <p>
                    <strong>{incomplete.length === 1 ? "One line needs" : `${incomplete.length} lines need`} a few more details before checkout:</strong>
                  </p>
                  <ul className={s.issueList}>
                    {incomplete.map((x) => (
                      <li key={x.line.id}>
                        <a href={`#line-${x.line.id}`}>Line {x.n}</a>: {x.issues.map((iss) => iss.message).join(" ")}
                      </li>
                    ))}
                  </ul>
                </Status>
              </div>
            ) : null}
            <Button variant="accent" size="lg" block icon="arrowRight" onClick={checkout}>
              Checkout
            </Button>
            <p className={s.fine}>
              {termLabel(cart.term)}
              {cart.term === 1 && cart.autopay ? " with autopay" : ""}. Nothing is charged in this demo.
            </p>
          </Panel>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Line card */

function LineCard({
  line,
  n,
  monthly,
  canRemove,
  err,
  touch,
}: {
  line: CartLine;
  n: number;
  monthly: number;
  canRemove: boolean;
  err: (f: LineIssue["field"]) => string | null;
  touch: (f: LineIssue["field"]) => void;
}) {
  const plan = PLAN_BY_ID[line.planId];
  const port: PortIn = { number: "", carrier: "", account: "", pin: "", ...(line.port ?? {}) };
  const setPort = (patch: Partial<PortIn>) => cartUpdateLine(line.id, { port: { ...port, ...patch } });
  const id = (f: string) => `${line.id}-${f}`;

  return (
    <Panel tone="card" as="article" className={s.card} aria-labelledby={id("title")}>
      <div className={s.cardHead}>
        <LineBadge n={n} />
        <div className={s.cardTitleWrap}>
          <h2 id={id("title")} className={s.cardTitle}>
            Line {n} · {plan.name}
          </h2>
          <p className={s.cardSub}>
            {line.sim === "esim" ? "eSIM" : "Physical SIM"} · {line.numberMode === "port" ? "Keeping a number" : "New number"}
          </p>
        </div>
        <p className={s.cardPrice}>
          <AnimatedNumber value={monthly} format={money} />
          <span className={s.per}>/mo</span>
        </p>
        {canRemove ? <IconButton icon="trash" label={`Remove line ${n}`} onClick={() => cartRemoveLine(line.id)} /> : null}
      </div>

      <Row label="Plan" desc={`${plan.data} data · ${plan.hotspotGb ? `${plan.hotspot} hotspot` : "no hotspot"}`}>
        <Segmented<PlanId>
          label={`Plan for line ${n}`}
          value={line.planId}
          onChange={(planId) => cartUpdateLine(line.id, { planId, addons: sanitizeAddons(planId, line.addons) })}
          options={PLANS.map((p) => ({ value: p.id, label: p.name, sub: `${money(p.price)}/mo` }))}
        />
      </Row>

      <Row label="SIM" desc={line.sim === "esim" ? "Instant, no waiting for the mail." : "Ships free in 2–3 days (sample)."}>
        <Segmented<SimType>
          label={`SIM type for line ${n}`}
          value={line.sim}
          onChange={(sim) => cartUpdateLine(line.id, { sim })}
          options={[
            { value: "esim", label: "eSIM" },
            { value: "psim", label: "Physical SIM" },
          ]}
        />
        <p className={s.help}>
          {line.sim === "esim" ? (
            <>
              eSIM needs a phone that supports it; most from 2019 on do. It installs in minutes from a QR code after checkout.{" "}
              <Link href="/bring-your-phone">Check your phone</Link>
            </>
          ) : (
            <>A SIM card works in any unlocked phone. Once it arrives, turn it on at <Link href="/activate">Activate</Link>.</>
          )}
        </p>
      </Row>

      <Row label="Number" desc={line.numberMode === "port" ? "Bring your number from another carrier." : "We'll assign a new number."}>
        <Segmented<"new" | "port">
          label={`Phone number for line ${n}`}
          value={line.numberMode}
          onChange={(numberMode) => cartUpdateLine(line.id, { numberMode })}
          options={[
            { value: "new", label: "New number" },
            { value: "port", label: "Transfer my number" },
          ]}
        />
        {line.numberMode === "new" ? (
          <TextField
            className={s.areaCode}
            label="Preferred area code"
            optional
            inputMode="numeric"
            maxLength={3}
            placeholder="512"
            value={line.areaCode ?? ""}
            onChange={(e) => cartUpdateLine(line.id, { areaCode: digits(e.target.value).slice(0, 3) })}
            onBlur={() => touch("areaCode")}
            error={err("areaCode") ?? ((line.areaCode ?? "").length === 3 ? areaCodeError(line.areaCode) : null)}
            hint="Three digits. Leave it blank and we'll pick one for you."
          />
        ) : (
          <div className={s.port}>
            <div className={s.portHead}>
              <p className={s.help}>Find these on your current carrier&rsquo;s app or bill. Keep that service on until the transfer finishes.</p>
              <TestValue label="Use test transfer" onUse={() => cartUpdateLine(line.id, { port: { ...TEST.port, number: phoneInput(TEST.port.number) } })} />
            </div>
            <div className={s.portGrid}>
              <TextField
                id={id("port-number")}
                label="Number to transfer"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="(312) 555-0123"
                value={port.number}
                onChange={(e) => setPort({ number: phoneInput(e.target.value) })}
                onBlur={() => touch("number")}
                error={err("number")}
              />
              <SelectField
                id={id("port-carrier")}
                label="Current carrier"
                placeholder="Choose a carrier"
                options={CARRIERS.map((c) => ({ value: c, label: c }))}
                value={port.carrier}
                onChange={(e) => {
                  setPort({ carrier: e.target.value });
                  touch("carrier");
                }}
                error={err("carrier")}
              />
              <TextField
                id={id("port-account")}
                label="Account number"
                inputMode="numeric"
                autoComplete="off"
                mono
                value={port.account}
                onChange={(e) => setPort({ account: digits(e.target.value).slice(0, 20) })}
                onBlur={() => touch("account")}
                error={err("account")}
              />
              <TextField
                id={id("port-pin")}
                label="Transfer PIN"
                inputMode="numeric"
                autoComplete="off"
                mono
                maxLength={10}
                value={port.pin}
                onChange={(e) => setPort({ pin: digits(e.target.value).slice(0, 10) })}
                onBlur={() => touch("pin")}
                error={err("pin")}
                hint="Ask your carrier for a number transfer PIN. It isn't your voicemail PIN."
              />
            </div>
          </div>
        )}
      </Row>

      <Row label="Phone" desc={line.device ? "Included with this line." : "Use the phone you have, or buy one."}>
        {line.device?.kind === "buy" ? (
          <div className={s.device}>
            <div>
              <p className={s.deviceName}>{line.device.name}</p>
              <p className={s.help}>
                {line.device.color ? `${line.device.color} · ` : ""}
                <span className="tnum">{money2(line.device.price)}</span>, paid today <Sample />
              </p>
            </div>
            <Button size="sm" variant="quiet" onClick={() => cartUpdateLine(line.id, { device: undefined })}>
              Remove phone
            </Button>
          </div>
        ) : line.device?.kind === "byop" ? (
          <div className={s.device}>
            <div>
              <p className={s.deviceName}>
                {line.device.model} <Tag tone="accent">Checked</Tag>
              </p>
              <p className={`${s.help} tnum`}>IMEI ending {line.device.imei.slice(-4)} · bring your own phone</p>
            </div>
            <Button size="sm" variant="quiet" onClick={() => cartUpdateLine(line.id, { device: undefined })}>
              Remove
            </Button>
          </div>
        ) : (
          <div className={s.deviceNone}>
            <p className={s.help}>Keeping your current phone? Make sure it&rsquo;s unlocked and works on our network.</p>
            <div className={s.actions}>
              <Button size="sm" variant="secondary" href="/bring-your-phone" iconLeft="phone">
                Check my phone
              </Button>
              <Button size="sm" variant="quiet" href="/phones">
                Shop phones
              </Button>
            </div>
          </div>
        )}
      </Row>

      <Row label="Add-ons" desc="Optional, per line.">
        <AddonChips legend={`Add-ons for line ${n}`} hideLegend planId={line.planId} value={line.addons} onChange={(addons) => cartUpdateLine(line.id, { addons })} />
      </Row>
    </Panel>
  );
}

function Row({ label, desc, children }: { label: string; desc?: string; children: ReactNode }) {
  return (
    <div className={s.row}>
      <div className={s.rowLabel}>
        <h3 className={s.rowTitle}>{label}</h3>
        {desc ? <p className={s.rowDesc}>{desc}</p> : null}
      </div>
      <div className={s.rowBody}>{children}</div>
    </div>
  );
}
