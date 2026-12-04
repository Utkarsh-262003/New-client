"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  AnimatedNumber,
  Button,
  Checkbox,
  DataList,
  PageHead,
  Panel,
  Sample,
  SelectField,
  Status,
  TestValue,
  TextField,
} from "@/components/ui";
import { Illo, StepRail } from "@/components/viz";
import { LineBadge, termLabel } from "@/components/shop";
import { ADDON_BY_ID, PLAN_BY_ID, SAMPLE_TAX_RATE } from "@/lib/data/plans";
import { cardInput, digits, expiryInput, maskCard, money2, phone, phoneInput, plural } from "@/lib/format";
import { US_STATES, needsShipping, portIssues } from "@/lib/shop";
import {
  cardDeclines,
  cartTotals,
  findAccountByEmail,
  getExt,
  placeOrder,
  setExt,
  useAccount,
  useCart,
  useHydrated,
  type Cart,
} from "@/lib/store";
import { TEST } from "@/lib/test-values";
import { cardError, collect, cvcError, emailError, expiryError, phoneError, required, zipError } from "@/lib/validate";
import s from "./checkout.module.css";

type StepId = "contact" | "shipping" | "account" | "payment" | "review";
const STEPS: { id: StepId; label: string }[] = [
  { id: "contact", label: "Contact" },
  { id: "shipping", label: "Shipping" },
  { id: "account", label: "Account" },
  { id: "payment", label: "Payment" },
  { id: "review", label: "Review" },
];

interface Draft {
  name: string;
  email: string;
  phone: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  zip: string;
}

interface CardState {
  number: string;
  expiry: string;
  cvc: string;
  name: string;
  zip: string;
}

const EMPTY_DRAFT: Draft = { name: "", email: "", phone: "", address1: "", address2: "", city: "", state: "", zip: "" };
const EMPTY_CARD: CardState = { number: "", expiry: "", cvc: "", name: "", zip: "" };
const DRAFT_KEY = "checkout:draft";

export function CheckoutClient() {
  const hydrated = useHydrated();
  const cart = useCart();
  const account = useAccount();
  const router = useRouter();

  const [step, setStep] = useState<StepId>("contact");
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [card, setCard] = useState<CardState>(EMPTY_CARD);
  const [agree, setAgree] = useState(false);
  const [tried, setTried] = useState<Partial<Record<StepId, boolean>>>({});
  const [placing, setPlacing] = useState(false);
  const [declined, setDeclined] = useState<string | null>(null);
  const [placed, setPlaced] = useState(false);
  const loaded = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);

  // Load the saved draft (no card data or password is ever saved) and prefill from the signed-in account.
  useEffect(() => {
    if (!hydrated || loaded.current) return;
    loaded.current = true;
    const saved = getExt<Partial<Draft> | null>(DRAFT_KEY, null);
    const base: Draft = { ...EMPTY_DRAFT, ...(saved ?? {}) };
    if (account) {
      base.name = base.name || account.name;
      base.email = base.email || account.email;
      base.phone = base.phone || (account.lines[0] ? phoneInput(account.lines[0].number) : "");
      base.zip = base.zip || account.zip;
    }
    setDraft(base);
  }, [hydrated, account]);

  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  if (!hydrated) {
    return (
      <>
        <PageHead kicker="Checkout" title="Checkout" art={null} />
        <div className={`page ${s.loading}`} aria-busy="true">
          <div className={s.skeleton} />
        </div>
      </>
    );
  }

  if (placed) {
    return (
      <>
        <PageHead kicker="Checkout" title={<>Order <span className="hl">placed</span></>} art={null} />
        <div className="page">
          <Panel tone="mint" className={s.placed}>
            <p role="status">Taking you to your confirmation…</p>
          </Panel>
        </div>
      </>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <>
        <PageHead kicker="Checkout" title={<>Nothing to <span className="hl">check out</span></>} art={null} />
        <div className="page">
          <Panel tone="mint" className={s.empty}>
            <Illo name="receipt" className={s.emptyIllo} />
            <div className={s.emptyText}>
              <h2 className={s.h2}>Your cart is empty.</h2>
              <p>Build your plan first — you&rsquo;ll see the full total, line by line, before you get here.</p>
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

  const ship = needsShipping(cart);
  const existing = !account && !emailError(draft.email) ? findAccountByEmail(draft.email) : undefined;
  const needed = (id: StepId) => (id === "shipping" ? ship : id === "account" ? !account && !existing : true);
  const idx = STEPS.findIndex((x) => x.id === step);
  const incomplete = cart.lines.map((l, i) => ({ n: i + 1, bad: portIssues(l).length > 0 })).filter((x) => x.bad);

  const setD = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const setC = (patch: Partial<CardState>) => {
    setCard((c) => ({ ...c, ...patch }));
    if (patch.number !== undefined) setDeclined(null);
  };

  /* --------------------------------------------------------------- validation */
  const errors: Record<StepId, Record<string, string | undefined>> = {
    contact: collect({
      name: draft.name.trim().length < 2 ? "Enter your full name." : null,
      email: emailError(draft.email),
      phone: phoneError(draft.phone),
    }),
    shipping: collect({
      address1: required(draft.address1, "Street address"),
      city: required(draft.city, "City"),
      state: draft.state ? null : "Choose a state.",
      zip: zipError(draft.zip),
    }),
    account: collect({
      password: password.length < 8 ? "Use at least 8 characters." : null,
      confirm: confirm !== password ? "The passwords don't match." : null,
    }),
    payment: collect({
      number: cardError(card.number),
      expiry: expiryError(card.expiry),
      cvc: cvcError(card.cvc),
      name: required(card.name, "Name on card"),
      zip: zipError(card.zip),
    }),
    review: collect({ agree: agree ? null : "Tick the box to agree to the sample terms." }),
  };
  const err = (id: StepId, field: string) => (tried[id] ? errors[id][field] ?? null : null);
  const stepOk = (id: StepId) => Object.keys(errors[id]).length === 0;

  const go = (id: StepId) => setStep(id);
  const nextFrom = (from: number) => STEPS.slice(from + 1).find((x) => needed(x.id))?.id ?? "review";
  const prevFrom = (from: number) => [...STEPS.slice(0, from)].reverse().find((x) => needed(x.id))?.id ?? "contact";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!stepOk(step)) {
      setTried((t) => ({ ...t, [step]: true }));
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`.${s.form} [aria-invalid="true"]`)?.focus());
      return;
    }
    if (step === "review") {
      void place();
      return;
    }
    if (step === "contact" || step === "shipping") {
      const { name, email, phone: ph, address1, address2, city, state, zip } = draft;
      setExt(DRAFT_KEY, { name, email, phone: ph, address1, address2, city, state, zip });
    }
    go(nextFrom(idx));
  };

  const place = async () => {
    if (incomplete.length > 0) return;
    setDeclined(null);
    setPlacing(true);
    await new Promise((r) => setTimeout(r, 900));
    if (cardDeclines(card.number)) {
      setPlacing(false);
      setDeclined(card.number);
      requestAnimationFrame(() => document.getElementById("decline")?.focus());
      return;
    }
    setPlaced(true);
    const order = placeOrder({
      contact: { name: draft.name.trim(), email: draft.email.trim(), phone: digits(draft.phone) },
      shipping: ship
        ? { address1: draft.address1.trim(), address2: draft.address2.trim() || undefined, city: draft.city.trim(), state: draft.state, zip: draft.zip.trim() }
        : undefined,
      password: !account && !existing ? password : undefined,
      card: { number: card.number, expiry: card.expiry, name: card.name.trim() },
    });
    setExt(DRAFT_KEY, null);
    router.push(`/checkout/confirmation?ref=${encodeURIComponent(order.ref)}`);
  };

  /* --------------------------------------------------------------- test fills */
  const fillContact = () => setD({ name: `${TEST.person.first} ${TEST.person.last}`, email: TEST.person.email, phone: phoneInput(TEST.person.phone) });
  const fillShipping = () =>
    setD({ address1: TEST.person.address1, address2: "", city: TEST.person.city, state: TEST.person.state, zip: TEST.person.zip });
  const fillAccount = () => {
    setPassword(TEST.login.password);
    setConfirm(TEST.login.password);
  };
  const fillCard = (number: string = TEST.card.number) =>
    setC({ number: cardInput(number), expiry: TEST.card.expiry, cvc: TEST.card.cvc, name: TEST.card.name, zip: TEST.card.zip });

  const totals = cartTotals(cart);
  const stepLabel = STEPS[idx].label;

  return (
    <div className={s.root}>
      <PageHead
        kicker="Checkout"
        title={
          <>
            Almost <span className="hl">connected</span>
          </>
        }
        deck={`${plural(cart.lines.length, "line")}, ${termLabel(cart.term).toLowerCase()}. This is a demo: no card is charged and nothing ships.`}
        art={null}
      />
      <div className={`page ${s.layout}`}>
        <Panel tone="card" className={s.flow}>
          <StepRail steps={STEPS.map((x) => x.label)} current={idx} label="Checkout progress" />

          {incomplete.length > 0 ? (
            <Status tone="error">
              {incomplete.length === 1 ? `Line ${incomplete[0].n} needs` : `Lines ${incomplete.map((x) => x.n).join(", ")} need`} number transfer details before you can
              place the order. <Link href="/cart">Finish them in your cart</Link>.
            </Status>
          ) : null}

          <form className={s.form} onSubmit={submit} noValidate aria-labelledby="step-title">
            <div className={s.stepHead}>
              <h2 id="step-title" ref={headingRef} tabIndex={-1} className={s.stepTitle}>
                <span className={s.stepNum}>Step {idx + 1} of 5</span>
                {step === "contact"
                  ? "How can we reach you?"
                  : step === "shipping"
                    ? "Where should we send it?"
                    : step === "account"
                      ? "Create your account"
                      : step === "payment"
                        ? "Payment"
                        : "Review and place order"}
              </h2>
              {step === "contact" ? <TestValue label="Fill all with test data" onUse={fillContact} /> : null}
              {step === "shipping" ? <TestValue label="Fill all with test data" onUse={fillShipping} /> : null}
              {step === "account" ? <TestValue label="Fill all with test data" onUse={fillAccount} /> : null}
              {step === "payment" ? <TestValue label="Fill all with test data" onUse={() => fillCard()} /> : null}
              {step === "review" ? <TestValue label="Tick the terms" onUse={() => setAgree(true)} /> : null}
            </div>

            {/* ---------------- Contact */}
            {step === "contact" ? (
              <div className={s.fields}>
                {account ? (
                  <Status tone="success">
                    Signed in as <strong>{account.name}</strong>. Adding {plural(cart.lines.length, "line")} to your account — no new password needed.
                  </Status>
                ) : null}
                <TextField label="Full name" autoComplete="name" value={draft.name} onChange={(e) => setD({ name: e.target.value })} error={err("contact", "name")} />
                <div className={s.two}>
                  <TextField
                    label="Email"
                    type="email"
                    autoComplete="email"
                    value={draft.email}
                    onChange={(e) => setD({ email: e.target.value })}
                    error={err("contact", "email")}
                    hint="Your receipt and eSIM codes go here."
                  />
                  <TextField
                    label="Contact phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    value={draft.phone}
                    onChange={(e) => setD({ phone: phoneInput(e.target.value) })}
                    error={err("contact", "phone")}
                    hint="A number that works today, in case we need you."
                  />
                </div>
                {existing ? (
                  <Status tone="info">
                    There&rsquo;s already a Telgoo5 account for {draft.email.trim()}. Your new lines will be added to it, so we&rsquo;ll skip creating a password.{" "}
                    <Link href="/account">Sign in instead</Link>
                  </Status>
                ) : null}
                {!ship ? (
                  <Status tone="info">
                    <strong>Nothing to ship</strong> — your eSIMs activate instantly. We&rsquo;ll skip the shipping step.
                  </Status>
                ) : null}
              </div>
            ) : null}

            {/* ---------------- Shipping */}
            {step === "shipping" ? (
              <div className={s.fields}>
                <p className={s.help}>
                  {cart.lines.filter((l) => l.sim === "psim").length > 0 ? "SIM cards" : "Your phone"} ship free and arrive in 2–3 business days <Sample />
                </p>
                <TextField label="Street address" autoComplete="address-line1" value={draft.address1} onChange={(e) => setD({ address1: e.target.value })} error={err("shipping", "address1")} />
                <TextField label="Apartment, suite, unit" optional autoComplete="address-line2" value={draft.address2} onChange={(e) => setD({ address2: e.target.value })} />
                <div className={s.three}>
                  <TextField label="City" autoComplete="address-level2" value={draft.city} onChange={(e) => setD({ city: e.target.value })} error={err("shipping", "city")} />
                  <SelectField
                    label="State"
                    autoComplete="address-level1"
                    placeholder="Choose"
                    options={US_STATES.map(([v, l]) => ({ value: v, label: l }))}
                    value={draft.state}
                    onChange={(e) => setD({ state: e.target.value })}
                    error={err("shipping", "state")}
                  />
                  <TextField
                    label="ZIP code"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={5}
                    value={draft.zip}
                    onChange={(e) => setD({ zip: digits(e.target.value).slice(0, 5) })}
                    error={err("shipping", "zip")}
                  />
                </div>
              </div>
            ) : null}

            {/* ---------------- Account */}
            {step === "account" ? (
              <div className={s.fields}>
                <p className={s.help}>
                  You&rsquo;ll sign in with <strong>{draft.email || "your email"}</strong> to see usage, refill and manage lines.
                </p>
                <div className={s.two}>
                  <TextField
                    label="Create a password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={err("account", "password")}
                    hint="At least 8 characters."
                  />
                  <TextField
                    label="Confirm password"
                    type="password"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    error={err("account", "confirm")}
                  />
                </div>
              </div>
            ) : null}

            {/* ---------------- Payment */}
            {step === "payment" ? (
              <div className={s.fields}>
                {declined && digits(declined) === digits(card.number) ? (
                  <Status tone="error">That card was declined. Use a different card to continue.</Status>
                ) : null}
                <TextField
                  label="Card number"
                  mono
                  inputMode="numeric"
                  autoComplete="cc-number"
                  placeholder="1234 1234 1234 1234"
                  value={card.number}
                  onChange={(e) => setC({ number: cardInput(e.target.value) })}
                  error={err("payment", "number")}
                  action={
                    <span className={s.testPair}>
                      <TestValue label="Test card" onUse={() => fillCard()} />
                      <TestValue label="Try a declined card" onUse={() => fillCard(TEST.cardDeclined)} />
                    </span>
                  }
                />
                <div className={s.two}>
                  <TextField
                    label="Expiry"
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    placeholder="MM/YY"
                    value={card.expiry}
                    onChange={(e) => setC({ expiry: expiryInput(e.target.value) })}
                    error={err("payment", "expiry")}
                  />
                  <TextField
                    label="Security code"
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    maxLength={4}
                    value={card.cvc}
                    onChange={(e) => setC({ cvc: digits(e.target.value).slice(0, 4) })}
                    error={err("payment", "cvc")}
                    hint="3 or 4 digits on the back."
                  />
                </div>
                <div className={s.two}>
                  <TextField label="Name on card" autoComplete="cc-name" value={card.name} onChange={(e) => setC({ name: e.target.value })} error={err("payment", "name")} />
                  <TextField
                    label="Billing ZIP"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={5}
                    value={card.zip}
                    onChange={(e) => setC({ zip: digits(e.target.value).slice(0, 5) })}
                    error={err("payment", "zip")}
                  />
                </div>
                <p className={s.help}>
                  Demo only: card details stay in this browser tab and are never saved or sent. {cart.term === 1 && cart.autopay ? "Autopay will renew from this card each month." : ""}
                </p>
              </div>
            ) : null}

            {/* ---------------- Review */}
            {step === "review" ? (
              <div className={s.fields}>
                <ReviewBlock title="Lines" onEdit={() => router.push("/cart")} editLabel="Edit in cart">
                  <ul className={s.reviewLines}>
                    {cart.lines.map((l, i) => (
                      <li key={l.id} className={s.reviewLine}>
                        <LineBadge n={i + 1} />
                        <div>
                          <p className={s.reviewLineTitle}>
                            {PLAN_BY_ID[l.planId].name} · {l.sim === "esim" ? "eSIM" : "Physical SIM"}
                          </p>
                          <p className={s.help}>
                            {l.numberMode === "port" && l.port ? `Transferring ${phone(l.port.number)} from ${l.port.carrier}` : l.areaCode ? `New number, area code ${l.areaCode}` : "New number"}
                            {l.device ? ` · ${l.device.kind === "buy" ? l.device.name : l.device.model}` : ""}
                            {l.addons.length ? ` · ${l.addons.map((a) => ADDON_BY_ID[a].name).join(", ")}` : ""}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </ReviewBlock>
                <ReviewBlock title="Contact" onEdit={() => go("contact")}>
                  <p>
                    {draft.name} · {draft.email} · {phone(draft.phone)}
                  </p>
                </ReviewBlock>
                <ReviewBlock title="Shipping" onEdit={ship ? () => go("shipping") : undefined}>
                  {ship ? (
                    <p>
                      {draft.address1}
                      {draft.address2 ? `, ${draft.address2}` : ""}, {draft.city}, {draft.state} {draft.zip}
                    </p>
                  ) : (
                    <p>Nothing to ship — your eSIMs activate instantly.</p>
                  )}
                </ReviewBlock>
                <ReviewBlock title="Payment" onEdit={() => go("payment")}>
                  <p className="tnum">
                    Card {maskCard(card.number)} · expires {card.expiry}
                  </p>
                </ReviewBlock>

                {declined ? (
                  <div id="decline" tabIndex={-1} className={s.decline}>
                    <Status tone="error">
                      <p>
                        <strong>Your card was declined.</strong> The bank said no to card {maskCard(declined)} (this is the demo&rsquo;s test decline). No order was
                        placed and nothing was charged.
                      </p>
                      <p className={s.declineAction}>
                        <Button size="sm" variant="secondary" onClick={() => go("payment")}>
                          Use a different card
                        </Button>
                      </p>
                    </Status>
                  </div>
                ) : null}

                <Checkbox
                  checked={agree}
                  onChange={setAgree}
                  title="I agree to the sample terms"
                  desc="Plans renew at the end of each term. You can cancel any time; prepaid time isn't refunded. Demo text, not a contract."
                />
                {err("review", "agree") ? (
                  <p className={s.error} role="alert">
                    {err("review", "agree")}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className={s.nav}>
              {idx > 0 ? (
                <Button variant="quiet" iconLeft="arrowLeft" onClick={() => go(prevFrom(idx))} disabled={placing}>
                  Back
                </Button>
              ) : (
                <Button variant="quiet" iconLeft="arrowLeft" href="/cart">
                  Cart
                </Button>
              )}
              {step === "review" ? (
                <Button type="submit" variant="accent" size="lg" loading={placing} disabled={incomplete.length > 0}>
                  {placing ? "Placing order…" : `Place order · ${money2(totals.total)}`}
                </Button>
              ) : (
                <Button type="submit" icon="arrowRight">
                  {`Continue to ${STEPS.find((x) => x.id === nextFrom(idx))?.label.toLowerCase()}`}
                </Button>
              )}
            </div>
            <p className="visually-hidden" role="status" aria-live="polite">
              {placing ? "Placing your order." : `${stepLabel} step.`}
            </p>
          </form>
        </Panel>

        <aside className={s.side} aria-labelledby="co-summary">
          <Summary cart={cart} />
        </aside>
      </div>
    </div>
  );
}

function ReviewBlock({ title, onEdit, editLabel = "Edit", children }: { title: string; onEdit?: () => void; editLabel?: string; children: ReactNode }) {
  return (
    <section className={s.reviewBlock} aria-label={title}>
      <div className={s.reviewHead}>
        <h3 className={s.reviewTitle}>{title}</h3>
        {onEdit ? (
          <Button variant="link" onClick={onEdit}>
            {editLabel}
          </Button>
        ) : null}
      </div>
      <div className={s.reviewBody}>{children}</div>
    </section>
  );
}

function Summary({ cart }: { cart: Cart }) {
  const t = cartTotals(cart);
  const q = t.quote;
  return (
    <Panel tone="mint" className={s.summary}>
      <div className={s.summaryHead}>
        <h2 id="co-summary" className={s.h3}>
          Your order
        </h2>
        <Sample>Sample pricing</Sample>
      </div>
      <ul className={s.sumLines}>
        {cart.lines.map((l, i) => (
          <li key={l.id}>
            <span>
              Line {i + 1} · {PLAN_BY_ID[l.planId].name}
              <span className={s.sumSub}>{l.sim === "esim" ? "eSIM" : "Physical SIM"}</span>
            </span>
            <span className="tnum">{money2(q.lines[i]?.monthly ?? 0)}/mo</span>
          </li>
        ))}
      </ul>
      <DataList
        rows={[
          { label: "Per month", value: money2(q.monthly) },
          { label: cart.term === 1 ? "Plans, first month" : `Plans, ${cart.term} months`, value: money2(q.monthly * cart.term) },
          ...(q.addonsOnce > 0 ? [{ label: "One-time top-ups", value: money2(q.addonsOnce) }] : []),
          ...(t.devices > 0 ? [{ label: "Phones", value: money2(t.devices) }] : []),
          { label: `Est. tax & fees, ${Math.round(SAMPLE_TAX_RATE * 100)}%`, value: money2(t.tax) },
          { label: "Due today", value: <AnimatedNumber value={t.total} format={money2} />, tone: "total" },
        ]}
      />
      <Button href="/cart" variant="link">
        Edit cart
      </Button>
    </Panel>
  );
}
