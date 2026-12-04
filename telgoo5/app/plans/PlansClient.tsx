"use client";
import { Suspense, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AnimatedNumber,
  Button,
  DataList,
  Dialog,
  Icon,
  IconButton,
  Note,
  PageHead,
  Panel,
  Ref,
  Sample,
  SectionHead,
  Segmented,
  Spread,
  Status,
  Switch,
  Tag,
} from "@/components/ui";
import { AddonChips, LineBadge, LineNetwork, PlanTiles, TermControl, termLabel } from "@/components/shop";
import { ADDONS, AUTOPAY_CREDIT, MULTI_LINE_DISCOUNT, PLANS, PLAN_BY_ID, SAMPLE_TAX_RATE, TERMS, type AddonId, type PlanId, type Term } from "@/lib/data/plans";
import { money, money2, plural } from "@/lib/format";
import { perLinePrice, quote } from "@/lib/pricing";
import { MAX_LINES, PLAN_FACTS, USAGE_OPTIONS, USAGE_PICK, isPlanId, isTerm, sanitizeAddons, type Usage } from "@/lib/shop";
import { cartAdd, cartClear, cartSetAutopay, cartSetTerm, newCartLine, useCart, useHydrated } from "@/lib/store";
import s from "./plans.module.css";

interface BLine {
  id: string;
  planId: PlanId;
  addons: AddonId[];
}

interface Init {
  lines: BLine[];
  term: Term;
  autopay: boolean;
}

const DEFAULT_INIT: Init = { lines: [{ id: "init-0", planId: "plus", addons: [] }], term: 1, autopay: true };

function parseInit(sp: URLSearchParams | null): Init {
  if (!sp) return DEFAULT_INIT;
  const n = Math.min(MAX_LINES, Math.max(1, Number.parseInt(sp.get("lines") ?? "1", 10) || 1));
  const plan = sp.get("plan");
  const planId: PlanId = isPlanId(plan) ? plan : "plus";
  const t = Number(sp.get("term"));
  const term: Term = isTerm(t) ? t : 1;
  const autopay = sp.get("autopay") !== "0";
  return { lines: Array.from({ length: n }, (_, i) => ({ id: `init-${i}`, planId, addons: [] })), term, autopay };
}

export function PlansClient() {
  return (
    <Suspense fallback={<Plans initial={DEFAULT_INIT} />}>
      <WithParams />
    </Suspense>
  );
}

function WithParams() {
  const sp = useSearchParams();
  const init = useMemo(() => parseInit(sp), [sp]);
  return <Plans initial={init} />;
}

/* ------------------------------------------------------------------ */

function Plans({ initial }: { initial: Init }) {
  const router = useRouter();
  const cart = useCart();
  const hydrated = useHydrated();
  const [lines, setLines] = useState<BLine[]>(initial.lines);
  const [term, setTerm] = useState<Term>(initial.term);
  const [autopay, setAutopay] = useState(initial.autopay);
  const [announce, setAnnounce] = useState("");
  const [dialog, setDialog] = useState(false);
  const [usage, setUsage] = useState<Usage>("heavy");
  const [tableAutopay, setTableAutopay] = useState(false);
  const counter = useRef(initial.lines.length);
  const addBtn = useRef<HTMLButtonElement>(null);
  const builderRef = useRef<HTMLElement>(null);

  const q = useMemo(() => quote({ lines, term, autopay }), [lines, term, autopay]);
  const effectiveAutopay = term === 1 && autopay;
  const eligible = q.lines.filter((l) => l.multiLine < 0).length;
  const perLineOff = MULTI_LINE_DISCOUNT[Math.min(lines.length, MAX_LINES)] ?? 0;
  const termRate = TERMS.find((t) => t.months === term)?.discount ?? 0;
  const inCart = hydrated ? cart.lines.length : 0;
  const roomInCart = MAX_LINES - inCart;

  const setLine = (id: string, patch: Partial<BLine>) =>
    setLines((ls) =>
      ls.map((l) => {
        if (l.id !== id) return l;
        const next = { ...l, ...patch };
        return { ...next, addons: sanitizeAddons(next.planId, next.addons) };
      }),
    );

  const addLine = (planId: PlanId = "plus") => {
    if (lines.length >= MAX_LINES) return;
    counter.current += 1;
    const id = `line-${counter.current}`;
    setLines((ls) => [...ls, { id, planId, addons: [] }]);
    setAnnounce(`Line ${lines.length + 1} added on ${PLAN_BY_ID[planId].name}. ${lines.length + 1} of ${MAX_LINES} lines.`);
  };

  const removeLine = (id: string) => {
    const idx = lines.findIndex((l) => l.id === id);
    setLines((ls) => ls.filter((l) => l.id !== id));
    setAnnounce(`Line ${idx + 1} removed. ${lines.length - 1} of ${MAX_LINES} lines.`);
    requestAnimationFrame(() => addBtn.current?.focus());
  };

  const setAll = (planId: PlanId) => {
    setLines((ls) => ls.map((l) => ({ ...l, planId, addons: sanitizeAddons(planId, l.addons) })));
    setAnnounce(`${lines.length === 1 ? "Your line is" : `All ${lines.length} lines are`} now on ${PLAN_BY_ID[planId].name}.`);
    builderRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const commit = (mode: "add" | "replace") => {
    const fresh = lines.map((l) => newCartLine(l.planId, { addons: sanitizeAddons(l.planId, l.addons) }));
    if (mode === "replace") cartClear();
    cartAdd(fresh);
    cartSetTerm(term);
    if (term === 1) cartSetAutopay(autopay);
    setDialog(false);
    router.push("/cart");
  };

  const onAddToCart = () => {
    if (inCart > 0) setDialog(true);
    else commit("add");
  };

  const netLines = lines.map((l, i) => ({
    id: l.id,
    title: PLAN_BY_ID[l.planId].name,
    sub: `Line ${i + 1} · ${money(q.lines[i]?.monthly ?? 0)}/mo`,
  }));
  const netLabel = `${lines.length} of ${MAX_LINES} lines: ${lines.map((l, i) => `Line ${i + 1} on ${PLAN_BY_ID[l.planId].name}`).join(", ")}.`;

  const pick = USAGE_PICK[usage];
  const pickPlan = PLAN_BY_ID[pick.planId];

  const summaryRows = [
    ...q.lines.map((l, i) => ({ label: `Line ${i + 1} · ${l.planName}`, value: money(l.base) })),
    ...(q.addonsMonthly > 0 ? [{ label: "Monthly add-ons", value: `+${money(q.addonsMonthly)}` }] : []),
    ...(q.multiLineTotal < 0
      ? [
          {
            label: (
              <>
                Multi-line
                <Ref n={5} />, {plural(eligible, "line")} × {money(perLineOff)}
              </>
            ),
            value: `−${money(-q.multiLineTotal)}`,
            tone: "credit" as const,
          },
        ]
      : []),
    ...(q.autopayTotal < 0 ? [{ label: `Autopay credit, ${plural(lines.length, "line")}`, value: `−${money(-q.autopayTotal)}`, tone: "credit" as const }] : []),
    ...(q.termDiscountMonthly < 0
      ? [
          {
            label: (
              <>
                {termLabel(term)} prepay, {Math.round(termRate * 100)}% off plans
                <Ref n={6} />
              </>
            ),
            value: `−${money2(-q.termDiscountMonthly)}`,
            tone: "credit" as const,
          },
        ]
      : []),
  ];

  return (
    <div className={s.root}>
      <PageHead
        kicker="Plans"
        title={
          <>
            A plan for every line. <span className="hl">One honest bill.</span>
          </>
        }
        deck="Mix plans across up to five lines, add only the extras you want, and watch the monthly total change as you go. Every discount and estimate is shown right here, before checkout."
      />

      {/* ------------------------------------------------------------ Builder */}
      <section ref={builderRef} className={`page ${s.builderSection}`} aria-labelledby="builder-title" id="builder">
        <p className="visually-hidden" role="status" aria-live="polite">
          {announce}
        </p>
        <div className={s.builder}>
          <div className={s.builderMain}>
            <Panel tone="mint" className={s.networkPanel}>
              <div className={s.networkHead}>
                <div>
                  <p className="kicker">Build your bill</p>
                  <h2 id="builder-title" className={s.h2}>
                    Your lines
                  </h2>
                </div>
                <p className={s.networkMeta}>
                  <span className="tnum">{lines.length}</span> of {MAX_LINES} lines
                  {lines.length > 1 ? (
                    <>
                      <span aria-hidden> · </span>
                      <span>{money(perLineOff)} off each eligible line</span>
                    </>
                  ) : (
                    <>
                      <span aria-hidden> · </span>
                      <span>add a line to save {money(MULTI_LINE_DISCOUNT[2])} each</span>
                    </>
                  )}
                </p>
              </div>
              <LineNetwork lines={netLines} max={MAX_LINES} label={netLabel} />
            </Panel>

            <ol className={s.lineList}>
              {lines.map((l, i) => {
                const ql = q.lines[i];
                const plan = PLAN_BY_ID[l.planId];
                return (
                  <li key={l.id}>
                    <Panel tone="card" as="article" className={s.lineCard} aria-labelledby={`${l.id}-title`}>
                      <div className={s.lineHead}>
                        <LineBadge n={i + 1} />
                        <div className={s.lineTitleWrap}>
                          <h3 id={`${l.id}-title`} className={s.lineTitle}>
                            Line {i + 1}
                          </h3>
                          <p className={s.lineSub}>{plan.forWho}</p>
                        </div>
                        <p className={s.linePrice}>
                          <AnimatedNumber value={ql?.monthly ?? plan.price} format={money} className={s.linePriceNum} />
                          <span className={s.per}>/mo</span>
                        </p>
                        <IconButton
                          icon="trash"
                          label={`Remove line ${i + 1}`}
                          onClick={() => removeLine(l.id)}
                          disabled={lines.length === 1}
                          className={s.removeBtn}
                        />
                      </div>
                      <PlanTiles legend={`Plan for line ${i + 1}`} name={`plan-${l.id}`} value={l.planId} onChange={(planId) => setLine(l.id, { planId })} />
                      <AddonChips
                        legend={
                          <>
                            Add-ons for line {i + 1}{" "}
                            <a href="#addons" className={s.legendLink}>
                              What these are
                            </a>
                          </>
                        }
                        planId={l.planId}
                        value={l.addons}
                        onChange={(addons) => setLine(l.id, { addons })}
                      />
                      {ql && (ql.multiLine < 0 || ql.autopay < 0) ? (
                        <p className={s.lineNote}>
                          {money(ql.base)} plan
                          {ql.multiLine < 0 ? ` − ${money(-ql.multiLine)} multi-line` : ""}
                          {ql.autopay < 0 ? ` − ${money(-ql.autopay)} autopay` : ""}
                          {ql.addonsMonthly > 0 ? ` + ${money(ql.addonsMonthly)} add-ons` : ""}
                          {ql.addonsOnce > 0 ? `. Top-up ${money(ql.addonsOnce)} is charged once.` : "."}
                        </p>
                      ) : l.planId === "lite" && lines.length > 1 ? (
                        <p className={s.lineNote}>Lite counts toward your line total but doesn&rsquo;t get the multi-line discount itself.</p>
                      ) : ql && ql.addonsOnce > 0 ? (
                        <p className={s.lineNote}>The 2 GB top-up ({money(ql.addonsOnce)}) is charged once, today.</p>
                      ) : null}
                    </Panel>
                  </li>
                );
              })}
            </ol>

            <button ref={addBtn} type="button" className={s.addLine} onClick={() => addLine()} disabled={lines.length >= MAX_LINES}>
              <span className={s.addIcon} aria-hidden>
                <Icon name="plus" size={20} />
              </span>
              <span className={s.addText}>
                <span className={s.addTitle}>{lines.length >= MAX_LINES ? "Five lines is the most per account" : "Add a line"}</span>
                <span className={s.addSub}>
                  {lines.length >= MAX_LINES
                    ? "Remove a line to change the mix."
                    : `Line ${lines.length + 1} of ${MAX_LINES} · with ${lines.length + 1} lines, eligible lines save ${money(MULTI_LINE_DISCOUNT[lines.length + 1])} each`}
                </span>
              </span>
            </button>

            <Panel tone="card" className={s.termPanel} aria-labelledby="term-title">
              <h3 id="term-title" className={s.h3}>
                Term &amp; autopay
              </h3>
              <TermControl term={term} autopay={autopay} onTerm={setTerm} onAutopay={setAutopay} lineCount={lines.length} />
            </Panel>
          </div>

          {/* ------------------------------------------------------------ Summary */}
          <aside className={s.summaryCol} aria-labelledby="summary-title">
            <Panel tone="card" raised className={s.summary}>
              <div className={s.summaryHead}>
                <h2 id="summary-title" className={s.h3}>
                  Your bill
                </h2>
                <Sample>Sample pricing</Sample>
              </div>
              <DataList rows={summaryRows} className={s.summaryList} />
              <div className={s.total}>
                <p className={s.totalLabel}>
                  Per month
                  <span className={s.totalSub}>
                    {plural(lines.length, "line")} · {termLabel(term).toLowerCase()}
                    {effectiveAutopay ? " · autopay" : ""}
                  </span>
                </p>
                <p className={s.totalValue}>
                  <AnimatedNumber value={q.monthly} format={money2} />
                </p>
              </div>
              {q.savingsMonthly > 0 ? (
                <p className={s.savings}>
                  <Icon name="check" size={16} />
                  Discounts take {money2(q.savingsMonthly)} off every month.
                </p>
              ) : null}
              <div className={s.dueBox}>
                <DataList
                  rows={[
                    { label: term === 1 ? "First month" : `${term} months up front`, value: money2(q.monthly * term) },
                    ...(q.addonsOnce > 0 ? [{ label: "One-time top-ups", value: money2(q.addonsOnce) }] : []),
                    {
                      label: (
                        <>
                          Est. tax &amp; fees
                          <Ref n={7} />, {Math.round(SAMPLE_TAX_RATE * 100)}%
                        </>
                      ),
                      value: money2(q.taxEstimate),
                    },
                    { label: "Due today", value: <AnimatedNumber value={q.dueTodayWithTax} format={money2} />, tone: "total" },
                  ]}
                />
              </div>
              <Button variant="accent" size="lg" block icon="arrowRight" onClick={onAddToCart}>
                {lines.length === 1 ? "Add 1 line to cart" : `Add ${lines.length} lines to cart`}
              </Button>
              <p className={s.fine}>
                {inCart > 0 ? `Your cart already has ${plural(inCart, "line")} — you'll choose to add or replace. ` : ""}
                Nothing is charged until checkout. SIM type and number are chosen in the cart.
              </p>
            </Panel>
          </aside>
        </div>
      </section>

      <Dialog open={dialog} onClose={() => setDialog(false)} title={`Your cart already has ${plural(inCart, "line")}`}>
        <p className={s.dialogText}>
          You can add these {plural(lines.length, "line")} to what&rsquo;s there, or start the cart over with just these. Either way the cart
          switches to <strong>{termLabel(term).toLowerCase()}</strong>
          {term === 1 ? (autopay ? " with autopay" : " without autopay") : ""}, and the multi-line discount is worked out on the whole cart.
        </p>
        {inCart + lines.length > MAX_LINES ? (
          <Status tone="warn">
            Adding would make {inCart + lines.length} lines. The most per order is {MAX_LINES}, so you have room for {plural(Math.max(0, roomInCart), "more line")}.
          </Status>
        ) : null}
        <div className={s.dialogActions}>
          <Button variant="primary" onClick={() => commit("replace")}>
            Replace cart
          </Button>
          <Button variant="secondary" onClick={() => commit("add")} disabled={inCart + lines.length > MAX_LINES}>
            Add to cart ({inCart + lines.length} lines)
          </Button>
          <Button variant="quiet" onClick={() => setDialog(false)}>
            Cancel
          </Button>
        </div>
      </Dialog>

      {/* ------------------------------------------------------------ Which plan fits */}
      <section className={`page ${s.section}`} aria-labelledby="fit-title">
        <Panel tone="mint" className={s.fit}>
          <div className={s.fitAsk}>
            <SectionHead kicker="Not sure?" title="Which plan fits?" deck="Pick the sentence that sounds most like how you use your phone." id="fit-title" />
            <Segmented<Usage> label="How you use your phone" value={usage} onChange={setUsage} options={USAGE_OPTIONS} />
          </div>
          <div className={s.fitAnswer} aria-live="polite">
            <p className={s.fitKicker}>We&rsquo;d suggest</p>
            <p className={s.fitPlan}>
              {pickPlan.name}
              <span className={s.fitPrice}>
                {money(pickPlan.price)}
                <span className={s.per}>/mo per line</span>
              </span>
            </p>
            <p className={s.fitReason}>{pick.reason}</p>
            <div className={s.fitActions}>
              <Button variant="primary" onClick={() => setAll(pick.planId)} icon="arrowRight">
                {lines.length === 1 ? `Use ${pickPlan.name} for my line` : `Use ${pickPlan.name} on all ${lines.length} lines`}
              </Button>
              {lines.length < MAX_LINES ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    addLine(pick.planId);
                    builderRef.current?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  Add a {pickPlan.name} line
                </Button>
              ) : null}
            </div>
          </div>
        </Panel>
      </section>

      {/* ------------------------------------------------------------ Compare */}
      <section className={`page ${s.section}`} aria-labelledby="compare-title" id="compare">
        <SectionHead
          kicker="Side by side"
          title={
            <>
              Compare the <span className="hl">four plans</span>
            </>
          }
          deck="Every plan has unlimited talk and text, 5G where available, and Wi‑Fi calling. Here is everything that differs."
          id="compare-title"
        />
        <Spread
          className={s.compareSpread}
          margin={
            <>
              {PLANS.map((p, i) => (
                <Note n={i + 1} key={p.id}>
                  <strong>{p.name}:</strong> {p.notes.join(" ")}
                </Note>
              ))}
              <Note n={5}>
                Multi-line discount, per Daily, Plus or Unlimited line: {money(MULTI_LINE_DISCOUNT[2])} off with 2 lines, {money(MULTI_LINE_DISCOUNT[3])} with 3,{" "}
                {money(MULTI_LINE_DISCOUNT[4])} with 4, {money(MULTI_LINE_DISCOUNT[5])} with 5. Lite lines count toward the total but aren&rsquo;t discounted.
              </Note>
              <Note n={6}>
                {TERMS.filter((x) => x.months > 1).map((x) => x.months).join(", ").replace(/, (\d+)$/, " and $1")}-month terms are paid once, up front, and take{" "}
                {TERMS.filter((x) => x.discount > 0).map((x) => `${Math.round(x.discount * 100)}%`).join(", ").replace(/, ([^,]+)$/, " or $1")} off plan prices (not add-ons). The{" "}
                {money(AUTOPAY_CREDIT)} autopay credit is for monthly plans only.
              </Note>
              <Note n={7}>Prices exclude taxes and fees. We estimate them at {Math.round(SAMPLE_TAX_RATE * 100)}% (a sample rate) and show the figure before you pay.</Note>
            </>
          }
        >
          <div className={s.compareTools}>
            <Switch label="Show prices with autopay" hint={`Monthly plans only, ${money(AUTOPAY_CREDIT)} off each line.`} checked={tableAutopay} onChange={setTableAutopay} />
            <Sample>Sample pricing</Sample>
          </div>
          <div className={s.tableScroll} role="region" aria-labelledby="compare-title" tabIndex={0}>
            <table className={s.table}>
              <caption className="visually-hidden">Plan comparison. Prices are sample data.</caption>
              <thead>
                <tr>
                  <th scope="col" className={s.rowHead}>
                    <span className="visually-hidden">Feature</span>
                  </th>
                  {PLANS.map((p) => (
                    <th key={p.id} scope="col" className={p.highlight ? s.hiCol : undefined}>
                      <span className={s.thName}>{p.name}</span>
                      <span className={`${s.thPrice} tnum`}>
                        {money(perLinePrice(p.id, 1, tableAutopay))}
                        <span className={s.per}>/mo</span>
                      </span>
                      {p.highlight ? <Tag tone="accent">Balanced pick</Tag> : <span className={s.tagSpacer} aria-hidden />}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <Row label="High-speed data" cells={PLANS.map((p, i) => <>{p.data}<Ref n={i + 1} /></>)} />
                <Row label="Hotspot" cells={PLANS.map((p) => p.hotspot)} />
                <Row label="Video quality" cells={PLANS.map((p) => PLAN_FACTS[p.id].video)} />
                <Row label="After your data" cells={PLANS.map((p) => PLAN_FACTS[p.id].afterCap)} />
                <Row label="Data rollover" cells={PLANS.map((p) => PLAN_FACTS[p.id].rollover)} />
                <Row label="Canada & Mexico" cells={PLANS.map((p) => PLAN_FACTS[p.id].canadaMexico)} />
                <Row label="Cost per GB" cells={PLANS.map((p) => (Number.isFinite(p.dataGb) ? `${money2(p.price / p.dataGb)}` : "—"))} />
                <Row
                  label={
                    <>
                      Multi-line discount<Ref n={5} />
                    </>
                  }
                  cells={PLANS.map((p) => PLAN_FACTS[p.id].multiLine)}
                />
                <tr className={s.groupRow}>
                  <th scope="rowgroup" colSpan={5}>
                    Price per line, by number of lines{tableAutopay ? ", with autopay" : ""}
                  </th>
                </tr>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Row key={n} label={plural(n, "line")} num cells={PLANS.map((p) => money(perLinePrice(p.id, n, tableAutopay)))} />
                ))}
                <tr className={s.actionRow}>
                  <th scope="row" className={s.rowHead}>
                    <span className="visually-hidden">Choose</span>
                  </th>
                  {PLANS.map((p) => (
                    <td key={p.id} className={p.highlight ? s.hiCol : undefined}>
                      <Button size="sm" variant={p.highlight ? "primary" : "secondary"} onClick={() => setAll(p.id)} aria-label={`Choose ${p.name} for ${lines.length === 1 ? "your line" : `all ${lines.length} lines`}`}>
                        Choose {p.name}
                      </Button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className={s.scrollHint} aria-hidden>
            <Icon name="arrowRight" size={14} /> Scroll the table sideways to see every plan
          </p>
        </Spread>
      </section>

      {/* ------------------------------------------------------------ Add-ons */}
      <section className={`page ${s.section} ${s.lastSection}`} aria-labelledby="addons-title" id="addons">
        <SectionHead kicker="Extras" title="Add-ons, explained" deck="Add them per line, only where you need them. Recurring add-ons renew with the plan; a top-up is a one-off." id="addons-title" />
        <Spread
          margin={
            <>
              <Note>Recurring add-ons renew with your plan each month. Turn any of them off from your account and they stop at the next renewal.</Note>
              <Note>A data top-up lasts until your plan renews. It doesn&rsquo;t roll over.</Note>
              <Note>Hotspot +10 GB needs a plan that already has hotspot, so it isn&rsquo;t available on Lite.</Note>
            </>
          }
        >
          <ul className={s.addonList}>
            {ADDONS.map((a) => (
              <li key={a.id} className={s.addonItem}>
                <span className={s.addonIcon} aria-hidden>
                  <Icon name={a.id === "intl" ? "globe" : a.id === "roam" ? "pin" : a.id === "hotspot10" ? "wifi" : "bolt"} size={22} />
                </span>
                <div className={s.addonBody}>
                  <h3 className={s.addonName}>{a.name}</h3>
                  <p className={s.addonBlurb}>{a.blurb}</p>
                  <p className={s.addonWorks}>{a.id === "hotspot10" ? "Daily, Plus and Unlimited" : "Any plan"}</p>
                </div>
                <p className={s.addonPrice}>
                  <span className="tnum">{money(a.price)}</span>
                  <span className={s.addonKind}>{a.kind === "recurring" ? "per month" : "one time"}</span>
                </p>
              </li>
            ))}
          </ul>
        </Spread>
      </section>
    </div>
  );
}

function Row({ label, cells, num }: { label: ReactNode; cells: ReactNode[]; num?: boolean }) {
  return (
    <tr>
      <th scope="row" className={s.rowHead}>
        {label}
      </th>
      {cells.map((c, i) => (
        <td key={i} className={`${PLANS[i].highlight ? s.hiCol : ""} ${num ? "tnum" : ""}`}>
          {c}
        </td>
      ))}
    </tr>
  );
}
