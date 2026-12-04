"use client";
import { Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AnimatedNumber,
  Button,
  Checkbox,
  ChoiceGroup,
  Icon,
  Note,
  PageHead,
  Panel,
  Ref,
  Sample,
  Segmented,
  Spread,
  Status,
  TestValue,
  TextField,
} from "@/components/ui";
import { Illo, StepRail } from "@/components/viz";
import { CardFields, LineStatusTag, ReceiptRows, validateCard, type CardErrors } from "@/components/self-service";
import { ADDONS, PLANS, PLAN_BY_ID, type AddonId, type PlanId } from "@/lib/data/plans";
import { quote } from "@/lib/pricing";
import { date, digits, money, money2, phone, phoneInput } from "@/lib/format";
import { addPayment, findLineByNumber, updateAccount, updateLine, useDemo, type Account, type Line, type Payment, type PaymentKind } from "@/lib/store";
import { TEST } from "@/lib/test-values";
import { phoneError } from "@/lib/validate";
import {
  DECLINE_MESSAGE,
  EMPTY_CARD,
  EXT,
  addTopup,
  cardBrand,
  cardDeclines,
  daysLeft,
  extendRenewal,
  maskName,
  patchExtMap,
  withTax,
  type CardDraft,
} from "@/lib/self-service";
import s from "./refill.module.css";

type Choice = "renew" | "change" | "addons" | "credit";
type CreditPick = "10" | "20" | "50" | "other";

const STEPS = ["Your number", "What to pay", "Payment", "Receipt"];

interface Item {
  label: string;
  amount: number;
}

interface ReceiptState {
  payment: Payment;
  subtotal: number;
  tax: number;
  newRenewsOn?: string;
  email: string;
  autopay: boolean;
  lineNumber: string;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Reads ?number= — must sit inside <Suspense>. */
function NumberFromQuery({ onNumber }: { onNumber: (n: string) => void }) {
  const params = useSearchParams();
  const n = params.get("number");
  const done = useRef(false);
  useEffect(() => {
    if (n && !done.current) {
      done.current = true;
      onNumber(n);
    }
  }, [n, onNumber]);
  return null;
}

/** Itemised monthly price for one line, priced with the rest of its account, without autopay credit. */
function lineItems(account: Account, line: Line, planId: PlanId): Item[] {
  const q = quote({
    lines: account.lines.map((l) => ({ planId: l.id === line.id ? planId : l.planId, addons: l.id === line.id && planId === "lite" ? l.addons.filter((a) => a !== "hotspot10") : l.addons })),
    autopay: false,
  });
  const ql = q.lines[account.lines.findIndex((l) => l.id === line.id)];
  const items: Item[] = [{ label: `${PLAN_BY_ID[planId].name} plan · 30 days`, amount: ql.base }];
  if (ql.multiLine) items.push({ label: `Multi-line discount (${q.lineCount} lines)`, amount: ql.multiLine });
  for (const id of line.addons) {
    const a = ADDONS.find((x) => x.id === id);
    if (!a || a.kind !== "recurring") continue;
    if (id === "hotspot10" && planId === "lite") continue;
    items.push({ label: a.name, amount: a.price });
  }
  return items;
}

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return email;
  return `${user.slice(0, 1)}•••@${domain}`;
}

export function RefillClient() {
  const demo = useDemo();
  const [step, setStep] = useState(0);
  const [num, setNum] = useState("");
  const [numErr, setNumErr] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [looking, setLooking] = useState(false);
  const [found, setFound] = useState<{ accountId: string; lineId: string } | null>(null);

  const [choice, setChoice] = useState<Choice>("renew");
  const [newPlan, setNewPlan] = useState<PlanId>("plus");
  const [addons, setAddons] = useState<AddonId[]>([]);
  const [creditPick, setCreditPick] = useState<CreditPick>("20");
  const [customCredit, setCustomCredit] = useState("");
  const [chooseErr, setChooseErr] = useState<string | null>(null);

  const [card, setCard] = useState<CardDraft>(EMPTY_CARD);
  const [cardErrs, setCardErrs] = useState<CardErrors>({});
  const [declined, setDeclined] = useState(false);
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptState | null>(null);
  const [emailed, setEmailed] = useState(false);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const prevStep = useRef(0);

  const account = found ? (demo.accounts.find((a) => a.id === found.accountId) ?? null) : null;
  const line = account && found ? (account.lines.find((l) => l.id === found.lineId) ?? null) : null;

  /* Move focus to the new step's heading, and bring the flow into view. */
  useEffect(() => {
    if (prevStep.current === step) return;
    prevStep.current = step;
    headingRef.current?.focus({ preventScroll: true });
    const top = topRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [step]);

  function lookup(raw: string): boolean {
    const err = phoneError(raw);
    setNumErr(err);
    setNotFound(false);
    if (err) return false;
    const hit = findLineByNumber(raw);
    if (!hit) {
      setNotFound(true);
      return false;
    }
    setFound({ accountId: hit.account.id, lineId: hit.line.id });
    setChoice("renew");
    const curPrice = PLAN_BY_ID[hit.line.planId].price;
    const higher = PLANS.find((p) => p.price > curPrice);
    const lower = [...PLANS].reverse().find((p) => p.price < curPrice);
    setNewPlan((higher ?? lower ?? PLANS[0]).id);
    setAddons([]);
    setChooseErr(null);
    setStep(1);
    return true;
  }

  async function onLookup(e: FormEvent) {
    e.preventDefault();
    setLooking(true);
    await wait(500);
    setLooking(false);
    lookup(num);
  }

  const onQueryNumber = useMemo(
    () => (n: string) => {
      setNum(phoneInput(n));
      lookup(n);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /* ---------------------------------------------------------------- What's being paid */
  const plan = line ? PLAN_BY_ID[line.planId] : null;
  const unlimited = plan ? !Number.isFinite(plan.dataGb) : false;

  const creditAmount = creditPick === "other" ? Number(digits(customCredit)) || 0 : Number(creditPick);

  const items: Item[] = useMemo(() => {
    if (!account || !line) return [];
    if (choice === "renew") return lineItems(account, line, line.planId);
    if (choice === "change") return lineItems(account, line, newPlan);
    if (choice === "addons")
      return addons.map((id) => {
        const a = ADDONS.find((x) => x.id === id)!;
        return { label: a.kind === "once" ? a.name : `${a.name} · first month`, amount: a.price };
      });
    return creditAmount > 0 ? [{ label: "Account credit", amount: creditAmount }] : [];
  }, [account, line, choice, newPlan, addons, creditAmount]);

  const subtotal = Math.round(items.reduce((acc, i) => acc + i.amount, 0) * 100) / 100;
  const totals = choice === "credit" ? { subtotal, tax: 0, total: subtotal } : withTax(subtotal);
  const newRenewsOn = line && (choice === "renew" || choice === "change") ? extendRenewal(line.renewsOn) : undefined;

  function validateChoice(): string | null {
    if (!line) return "Look up a number first.";
    if (choice === "change" && newPlan === line.planId) return "Pick a plan that's different from the current one.";
    if (choice === "addons" && addons.length === 0) return "Choose at least one add-on.";
    if (choice === "credit") {
      if (creditAmount < 5) return "Add at least $5 of credit.";
      if (creditAmount > 500) return "You can add up to $500 at a time.";
    }
    return null;
  }

  function toPayment() {
    const err = validateChoice();
    setChooseErr(err);
    if (err) return;
    setDeclined(false);
    setStep(2);
  }

  async function pay(e: FormEvent) {
    e.preventDefault();
    if (!account || !line || !plan) return;
    const errs = validateCard(card);
    setCardErrs(errs);
    setDeclined(false);
    if (Object.keys(errs).length) return;
    setPaying(true);
    await wait(1200);
    if (cardDeclines(card.number)) {
      setPaying(false);
      setDeclined(true);
      return;
    }
    const method = `${cardBrand(card.number)} •••• ${digits(card.number).slice(-4)}`;
    let kind: PaymentKind = "refill";
    let description = "";
    if (choice === "renew") {
      description = `Refill · ${plan.name} renewal · ${line.nickname}`;
      updateLine(account.id, line.id, { renewsOn: newRenewsOn! });
    } else if (choice === "change") {
      kind = "plan-change";
      description = `Plan change to ${PLAN_BY_ID[newPlan].name} + renewal · ${line.nickname}`;
      updateLine(account.id, line.id, {
        planId: newPlan,
        renewsOn: newRenewsOn!,
        addons: newPlan === "lite" ? line.addons.filter((a) => a !== "hotspot10") : line.addons,
      });
      patchExtMap(EXT.pendingPlan, line.id, null);
    } else if (choice === "addons") {
      kind = "addon";
      description = `${addons.map((id) => ADDONS.find((a) => a.id === id)!.name).join(" + ")} · ${line.nickname}`;
      const recurring = addons.filter((id) => id !== "data2");
      if (recurring.length) updateLine(account.id, line.id, { addons: Array.from(new Set([...line.addons, ...recurring])) });
      if (addons.includes("data2")) addTopup(line, 2);
    } else {
      description = "Account credit";
      updateAccount(account.id, (a) => ({ ...a, credit: Math.round((a.credit + creditAmount) * 100) / 100 }));
    }
    const payment = addPayment(account.id, { kind, amount: totals.total, description, lineNumbers: [line.number], method });
    setReceipt({
      payment,
      subtotal: totals.subtotal,
      tax: totals.tax,
      newRenewsOn,
      email: account.email,
      autopay: account.autopay,
      lineNumber: line.number,
    });
    setEmailed(false);
    setPaying(false);
    setStep(3);
  }

  function startOver() {
    setStep(0);
    setFound(null);
    setNum("");
    setCard(EMPTY_CARD);
    setCardErrs({});
    setReceipt(null);
    setDeclined(false);
    setNotFound(false);
  }

  /* ---------------------------------------------------------------- Pieces */

  const lineCard =
    account && line && plan ? (
      <Panel as="section" className={s.lineCard} aria-label="Line you are paying for">
        <div className={s.lineMain}>
          <p className={s.lineName}>
            <Icon name="user" size={16} /> {maskName(account.name)}
          </p>
          <p className={s.lineNumber}>{phone(line.number)}</p>
          <div className={s.lineTags}>
            <LineStatusTag status={line.status} />
            <span className={s.lineMeta}>{line.sim === "esim" ? "eSIM" : "SIM card"}</span>
          </div>
        </div>
        <dl className={s.lineFacts}>
          <div>
            <dt>Plan</dt>
            <dd>
              {plan.name} <span className={s.factSub}>{plan.data}</span>
            </dd>
          </div>
          <div>
            <dt>Renews on</dt>
            <dd>
              {date(line.renewsOn)} <span className={s.factSub}>{daysLeft(line.renewsOn)} days left</span>
            </dd>
          </div>
        </dl>
        {step < 3 ? (
          <Button variant="link" size="sm" className={s.changeNumber} onClick={startOver}>
            Not this number?
          </Button>
        ) : null}
      </Panel>
    ) : null;

  const summary = (
    <Panel as="aside" tone="mint" className={s.summary} aria-label="Order summary">
      <p className={s.summaryKicker}>
        Due today <Sample>Sample prices</Sample>
      </p>
      {items.length ? (
        <ul className={s.items}>
          {items.map((it, i) => (
            <li key={i}>
              <span>{it.label}</span>
              <span className="tnum">{it.amount < 0 ? `−${money2(-it.amount)}` : money2(it.amount)}</span>
            </li>
          ))}
          {choice !== "credit" ? (
            <li className={s.taxRow}>
              <span>
                Est. taxes &amp; fees
                <Ref n={4} />
              </span>
              <span className="tnum">{money2(totals.tax)}</span>
            </li>
          ) : null}
        </ul>
      ) : (
        <p className={s.summaryEmpty}>Choose something to pay for.</p>
      )}
      <p className={s.total} aria-live="polite">
        <AnimatedNumber value={totals.total} format={money2} />
      </p>
      {newRenewsOn ? (
        <p className={s.summaryNote}>
          <Icon name="calendar" size={16} />
          <span>
            Next renewal moves to {date(newRenewsOn)}
            <Ref n={2} />
          </span>
        </p>
      ) : choice === "credit" ? (
        <p className={s.summaryNote}>
          <Icon name="info" size={16} /> Credit is used first at the next renewal.
        </p>
      ) : (
        <p className={s.summaryNote}>
          <Icon name="bolt" size={16} /> Add-ons start as soon as you pay.
        </p>
      )}
    </Panel>
  );

  /* ---------------------------------------------------------------- Render */

  return (
    <>
      <Suspense fallback={null}>
        <NumberFromQuery onNumber={onQueryNumber} />
      </Suspense>
      <PageHead
        kicker="Refill"
        title={
          <>
            Pay for a line. <span className="hl">No sign-in.</span>
          </>
        }
        deck="Enter a Telgoo5 number, pick what to pay for, and you're done in about a minute. Paying for someone else? That works too."
        art={<Illo name="phone" className={s.headArt} />}
      />

      <div className={`page ${s.body}`}>
        <Spread
          margin={
            <>
              <Note n={1}>
                Anyone with the number can pay for it. To keep it private we only show the first name and last initial on the line.
              </Note>
              <Note n={2}>Paying early never loses days: we add 30 days to the current renewal date, not to today.</Note>
              <Note n={3}>
                The $2 autopay credit only applies to payments autopay makes, so a one-off refill is priced without it.
              </Note>
              <Note n={4}>All prices are sample prices. Taxes and fees are a flat 8% estimate for this demo.</Note>
              <Note>
                Demo values: number {phone(TEST.phone)}, card 4242 4242 4242 4242. The card ending 0002 always declines.
              </Note>
            </>
          }
        >
          <div ref={topRef} className={s.flow}>
            <StepRail steps={STEPS} current={step} label="Refill progress" />

            {/* ---------------------------------------------- Step 1: number */}
            {step === 0 ? (
              <Panel as="form" className={s.stepPanel} onSubmit={onLookup} noValidate>
                <div className={s.stepHead}>
                  <h2 ref={headingRef} tabIndex={-1} className={s.stepTitle}>
                    Which number are you paying for?
                  </h2>
                  <p className={s.stepDeck}>
                    The Telgoo5 number on the phone, area code first.
                    <Ref n={1} />
                  </p>
                </div>
                <div className={s.lookupRow}>
                  <TextField
                    label="Telgoo5 number"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="(512) 555-0142"
                    value={num}
                    onChange={(e) => {
                      setNum(phoneInput(e.target.value));
                      setNotFound(false);
                    }}
                    error={numErr}
                    className={s.lookupField}
                    action={<TestValue onUse={() => setNum(phoneInput(TEST.phone))} />}
                  />
                  <Button type="submit" size="lg" icon="arrowRight" loading={looking} className={s.lookupBtn}>
                    Find line
                  </Button>
                </div>
                {notFound ? (
                  <Status tone="error">
                    <strong>We couldn&apos;t find {phone(num)} on Telgoo5.</strong> Check the number, or try the demo line{" "}
                    <button type="button" className={s.inlineLink} onClick={() => setNum(phoneInput(TEST.phone))}>
                      {phone(TEST.phone)}
                    </button>
                    . New here? <Link href="/plans">See plans</Link>.
                  </Status>
                ) : null}
              </Panel>
            ) : null}

            {/* ---------------------------------------------- Step 2: choose */}
            {step === 1 && account && line && plan ? (
              <>
                {lineCard}
                {line.status === "suspended" ? (
                  <Status tone="warn">
                    This line is suspended. Paying keeps the number and adds time, but service stays off until the account holder restores it
                    in their account.
                  </Status>
                ) : line.status === "pending" ? (
                  <Status>This line hasn&apos;t been activated yet. You can still prepay; the time starts counting today.</Status>
                ) : null}
                <div className={s.split}>
                  <Panel className={s.stepPanel}>
                    <div className={s.stepHead}>
                      <h2 ref={headingRef} tabIndex={-1} className={s.stepTitle}>
                        What would you like to pay for?
                      </h2>
                      <p className={s.stepDeck}>
                        Prices are for this line, alongside the other lines on its account.
                        <Ref n={3} />
                      </p>
                    </div>
                    <ChoiceGroup<Choice>
                      legend="Choose one"
                      name="refill-choice"
                      value={choice}
                      onChange={(v) => {
                        setChoice(v);
                        setChooseErr(null);
                      }}
                      options={[
                        {
                          value: "renew",
                          title: `Renew ${plan.name}`,
                          desc: `Another 30 days of ${plan.data === "Unlimited" ? "unlimited data" : `${plan.data} data`}, same plan.`,
                          aside: money(lineItems(account, line, line.planId).reduce((a, i) => a + i.amount, 0)),
                        },
                        { value: "change", title: "Change plan & renew", desc: "Switch plans today and add 30 days." },
                        { value: "addons", title: "Add-ons & data top-up", desc: "Extra data, calling or travel, no renewal." },
                        { value: "credit", title: "Add account credit", desc: "Put money on the account for later." },
                      ]}
                    />

                    {choice === "change" ? (
                      <div className={s.sub}>
                        <Segmented<PlanId>
                          label="New plan"
                          value={newPlan}
                          onChange={(v) => {
                            setNewPlan(v);
                            setChooseErr(null);
                          }}
                          options={PLANS.map((p) => ({
                            value: p.id,
                            label: p.name,
                            sub: p.id === line.planId ? "Current" : `${money(lineItems(account, line, p.id).reduce((a, i) => a + i.amount, 0))}/mo`,
                            disabled: p.id === line.planId,
                          }))}
                        />
                        <p className={s.subNote}>
                          {PLAN_BY_ID[newPlan].name}: {PLAN_BY_ID[newPlan].data} data,{" "}
                          {PLAN_BY_ID[newPlan].hotspotGb ? `${PLAN_BY_ID[newPlan].hotspot} hotspot` : "no hotspot"}.{" "}
                          {PLAN_BY_ID[newPlan].forWho} Starts as soon as you pay.
                          {newPlan === "lite" && line.addons.includes("hotspot10") ? " Lite has no hotspot, so Hotspot +10 GB comes off." : ""}
                        </p>
                      </div>
                    ) : null}

                    {choice === "addons" ? (
                      <div className={s.sub} role="group" aria-label="Add-ons">
                        {ADDONS.map((a) => {
                          const onLine = a.kind === "recurring" && line.addons.includes(a.id);
                          const blocked = (a.id === "data2" && unlimited) || (a.id === "hotspot10" && plan.hotspotGb === 0);
                          return (
                            <Checkbox
                              key={a.id}
                              checked={addons.includes(a.id)}
                              disabled={onLine || blocked}
                              onChange={(v) => {
                                setAddons((cur) => (v ? [...cur, a.id] : cur.filter((x) => x !== a.id)));
                                setChooseErr(null);
                              }}
                              title={a.name}
                              desc={
                                onLine
                                  ? "Already on this line."
                                  : blocked
                                    ? a.id === "data2"
                                      ? "Unlimited doesn't need top-ups."
                                      : "Lite doesn't include hotspot."
                                    : a.blurb
                              }
                              aside={
                                <span className="tnum">
                                  {money(a.price)}
                                  {a.kind === "recurring" ? <span className={s.per}>/mo</span> : null}
                                </span>
                              }
                            />
                          );
                        })}
                        <p className={s.subNote}>Monthly add-ons renew with the plan. Remove them any time in your account.</p>
                      </div>
                    ) : null}

                    {choice === "credit" ? (
                      <div className={s.sub}>
                        <Segmented<CreditPick>
                          label="Credit amount"
                          value={creditPick}
                          onChange={(v) => {
                            setCreditPick(v);
                            setChooseErr(null);
                          }}
                          options={[
                            { value: "10", label: "$10" },
                            { value: "20", label: "$20" },
                            { value: "50", label: "$50" },
                            { value: "other", label: "Other" },
                          ]}
                        />
                        {creditPick === "other" ? (
                          <TextField
                            label="Amount in dollars"
                            inputMode="numeric"
                            placeholder="25"
                            value={customCredit}
                            onChange={(e) => setCustomCredit(digits(e.target.value).slice(0, 3))}
                            hint="Whole dollars, $5 to $500."
                            className={s.creditField}
                          />
                        ) : null}
                      </div>
                    ) : null}

                    {chooseErr ? <Status tone="error">{chooseErr}</Status> : null}

                    <div className={s.actions}>
                      <Button variant="quiet" iconLeft="arrowLeft" onClick={startOver}>
                        Back
                      </Button>
                      <Button icon="arrowRight" onClick={toPayment}>
                        Continue to payment
                      </Button>
                    </div>
                  </Panel>
                  {summary}
                </div>
              </>
            ) : null}

            {/* ---------------------------------------------- Step 3: pay */}
            {step === 2 && account && line && plan ? (
              <>
                {lineCard}
                <div className={s.split}>
                  <Panel as="form" className={s.stepPanel} onSubmit={pay} noValidate>
                    <div className={s.stepHead}>
                      <h2 ref={headingRef} tabIndex={-1} className={s.stepTitle}>
                        How would you like to pay?
                      </h2>
                      <p className={s.stepDeck}>
                        <Icon name="lock" size={16} className={s.inlineIcon} /> Card details stay in this browser. Nothing is sent anywhere — it&apos;s
                        a demo.
                      </p>
                    </div>
                    <CardFields idPrefix="refill-card" value={card} onChange={(c) => { setCard(c); setDeclined(false); }} errors={cardErrs} disabled={paying} />
                    {declined ? <Status tone="error">{DECLINE_MESSAGE}</Status> : null}
                    <div className={s.actions}>
                      <Button variant="quiet" iconLeft="arrowLeft" onClick={() => setStep(1)} disabled={paying}>
                        Back
                      </Button>
                      <Button type="submit" variant="accent" loading={paying} icon={paying ? undefined : "lock"}>
                        {paying ? "Paying…" : `Pay ${money2(totals.total)}`}
                      </Button>
                    </div>
                  </Panel>
                  {summary}
                </div>
              </>
            ) : null}

            {/* ---------------------------------------------- Step 4: receipt */}
            {step === 3 && receipt ? (
              <div className={s.receiptGrid}>
                <Panel raised className={s.receipt}>
                  <div className={s.receiptHead}>
                    <Illo name="receipt" className={s.receiptIllo} />
                    <div>
                      <p className="kicker">Payment received</p>
                      <h2 ref={headingRef} tabIndex={-1} className={s.receiptTitle}>
                        Thanks — <span className="hl">{money2(receipt.payment.amount)}</span> paid.
                      </h2>
                      <p className={s.stepDeck} role="status">
                        {receipt.newRenewsOn
                          ? `${phone(receipt.lineNumber)} is good until ${date(receipt.newRenewsOn)}.`
                          : receipt.payment.description === "Account credit"
                            ? "The credit is on the account and will be used at the next renewal."
                            : `Your add-ons are live on ${phone(receipt.lineNumber)}.`}
                      </p>
                    </div>
                  </div>
                  <ReceiptRows
                    payment={receipt.payment}
                    extra={[
                      ...(receipt.newRenewsOn ? [{ label: "New renewal date", value: date(receipt.newRenewsOn) }] : []),
                      { label: "Subtotal", value: <span className="tnum">{money2(receipt.subtotal)}</span> },
                      { label: "Est. taxes & fees", value: <span className="tnum">{money2(receipt.tax)}</span> },
                    ]}
                  />
                  <div className={s.actions}>
                    <Button variant="secondary" iconLeft="send" onClick={() => setEmailed(true)} disabled={emailed}>
                      {emailed ? "Receipt sent" : "Email receipt"}
                    </Button>
                    <Button variant="quiet" onClick={startOver}>
                      Pay for another number
                    </Button>
                  </div>
                  {emailed ? (
                    <Status tone="success">
                      Receipt sent to {maskEmail(receipt.email)}. (Demo: no email actually leaves this browser.)
                    </Status>
                  ) : null}
                </Panel>
                <Panel tone="mint" className={s.autopay}>
                  <Icon name="refresh" size={28} className={s.autopayIcon} />
                  {receipt.autopay ? (
                    <>
                      <h3 className={s.autopayTitle}>Autopay is on for this account</h3>
                      <p>The next renewal is charged automatically, with the $2 per line credit. Manage it any time.</p>
                    </>
                  ) : (
                    <>
                      <h3 className={s.autopayTitle}>
                        Turn on autopay — <span className="hl">save $2/line</span>
                      </h3>
                      <p>Every month, automatically. Turn it off whenever you like. <Sample>Sample credit</Sample></p>
                    </>
                  )}
                  <Button href="/account" variant="primary" icon="arrowRight">
                    {receipt.autopay ? "Go to account" : "Set up autopay"}
                  </Button>
                </Panel>
              </div>
            ) : null}
          </div>
        </Spread>
      </div>
    </>
  );
}
