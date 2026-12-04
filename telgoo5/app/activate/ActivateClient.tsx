"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import {
  Button,
  ChoiceGroup,
  DataList,
  Icon,
  Note,
  PageHead,
  Panel,
  Ref,
  Sample,
  Segmented,
  Spread,
  Status,
  Tag,
  TestValue,
  TextField,
} from "@/components/ui";
import { DrawGroup, DrawPath, Illo, SignalRings, StepRail, useInView } from "@/components/viz";
import { CardFields, SampleQr, validateCard, type CardErrors } from "@/components/self-service";
import { PLANS, PLAN_BY_ID, type PlanId } from "@/lib/data/plans";
import { TEST_IMEIS, checkImei, type DeviceCheck } from "@/lib/data/devices";
import { addDays, date, digits, money, money2, phone, phoneInput, uid } from "@/lib/format";
import {
  addPayment,
  assignNumber,
  blankUsage,
  findAccountByEmail,
  update,
  updateAccount,
  updateLine,
  useAccount,
  useDemo,
  useHydrated,
  type Account,
  type Line,
  type Payment,
  type PaymentMethod,
  type SimType,
} from "@/lib/store";
import { TEST } from "@/lib/test-values";
import { emailError, iccidError, imeiError, required } from "@/lib/validate";
import {
  DECLINE_MESSAGE,
  EMPTY_CARD,
  MAX_LINES,
  TEST_EID,
  areaCodeError,
  areaCodeForZip,
  cardBrand,
  cardDeclines,
  eidError,
  firstName,
  freeTestIccid,
  freeTestPort,
  iccidInUse,
  methodLabel,
  newLineMonthly,
  numberInUse,
  transferPinError,
  withTax,
  type CardDraft,
} from "@/lib/self-service";
import s from "./activate.module.css";

type StepId = "what" | "sim" | "phone" | "plan" | "number" | "review";

const STEP_LABEL: Record<StepId, string> = {
  what: "SIM type",
  sim: "SIM details",
  phone: "Phone check",
  plan: "Plan",
  number: "Number",
  review: "Review",
};

const DEMO_PASSWORD = "telgoo5demo";

interface PortDraft {
  number: string;
  carrier: string;
  account: string;
  pin: string;
}

interface Result {
  accountId: string;
  lineId: string;
  number: string;
  planId: PlanId;
  sim: SimType;
  renewsOn: string;
  newAccount: boolean;
  email: string;
  payment?: Payment;
  ported: boolean;
  fromOrder: boolean;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Groups digits for readability while typing: 8901 2600 0000 0042 13 */
function groupDigits(v: string, max: number) {
  return digits(v)
    .slice(0, max)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

/** Reads ?line= — must sit inside <Suspense>. */
function LineFromQuery({ onLine }: { onLine: (id: string) => void }) {
  const params = useSearchParams();
  const id = params.get("line");
  const done = useRef(false);
  useEffect(() => {
    if (id && !done.current) {
      done.current = true;
      onLine(id);
    }
  }, [id, onLine]);
  return null;
}

export function ActivateClient() {
  const hydrated = useHydrated();
  const account = useAccount();
  const demo = useDemo();

  const [step, setStep] = useState<StepId | "done">("what");
  const [what, setWhat] = useState<string>(""); // "psim" | "esim" | "line:<id>"
  const [iccid, setIccid] = useState("");
  const [eid, setEid] = useState("");
  const [imei, setImei] = useState("");
  const [check, setCheck] = useState<DeviceCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const [planId, setPlanId] = useState<PlanId>("plus");
  const [numberMode, setNumberMode] = useState<"new" | "port">("new");
  const [zip, setZip] = useState<string>(TEST.zip);
  const [areaCode, setAreaCode] = useState("512");
  const [areaTouched, setAreaTouched] = useState(false);
  const [port, setPort] = useState<PortDraft>({ number: "", carrier: "", account: "", pin: "" });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [payWith, setPayWith] = useState<string>("");
  const [card, setCard] = useState<CardDraft>(EMPTY_CARD);
  const [cardErrs, setCardErrs] = useState<CardErrors>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [declined, setDeclined] = useState(false);
  const [activating, setActivating] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const prevStep = useRef<string>("what");

  const pendingLines = useMemo(() => (hydrated && account ? account.lines.filter((l) => l.status === "pending") : []), [hydrated, account]);
  const pendingId = what.startsWith("line:") ? what.slice(5) : null;
  const atLineCap = Boolean(hydrated && account && account.lines.length >= MAX_LINES);
  const pendingLine = pendingId && account ? (account.lines.find((l) => l.id === pendingId) ?? null) : null;
  const sim: SimType | null = pendingLine ? pendingLine.sim : what === "psim" || what === "esim" ? what : null;

  const steps: StepId[] = pendingLine ? ["what", "sim", "phone", "review"] : ["what", "sim", "phone", "plan", "number", "review"];
  const stepIndex = step === "done" ? steps.length : steps.indexOf(step);

  /* Focus the new step's heading and keep the flow in view. */
  useEffect(() => {
    if (prevStep.current === step) return;
    prevStep.current = step;
    headingRef.current?.focus({ preventScroll: true });
    const top = topRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [step]);

  /* Default the payment choice to the saved card once the account is known. */
  useEffect(() => {
    if (!payWith && account?.methods.length) setPayWith(account.methods[0].id);
  }, [account, payWith]);

  const onQueryLine = useMemo(
    () => (id: string) => {
      setWhat(`line:${id}`);
    },
    [],
  );

  /* If ?line= points at a line that is pending, prefill its IMEI. */
  useEffect(() => {
    if (pendingLine?.imei && !imei) setImei(groupDigits(pendingLine.imei, 15));
  }, [pendingLine, imei]);

  function go(to: StepId | "done") {
    setErrs({});
    setStep(to);
  }

  function next() {
    const i = steps.indexOf(step as StepId);
    go(steps[i + 1] ?? "review");
  }

  function back() {
    const i = steps.indexOf(step as StepId);
    go(steps[Math.max(0, i - 1)]);
  }

  /* ---------------------------------------------------------------- Step validation */

  function submitWhat(e: FormEvent) {
    e.preventDefault();
    if (!what) return setErrs({ what: "Choose what you're activating." });
    if (what.startsWith("line:") && !pendingLine) return setErrs({ what: "That line isn't waiting for activation any more." });
    if (!what.startsWith("line:") && atLineCap) return setErrs({ what: `Accounts hold up to ${MAX_LINES} lines, and yours is full. Activate a waiting SIM from your order instead, or use a different account.` });
    next();
  }

  function submitSim(e: FormEvent) {
    e.preventDefault();
    if (sim === "psim") {
      const err = iccidError(iccid) ?? (iccidInUse(iccid) ? "That SIM card is already active on another line. Use a different SIM." : null);
      if (err) return setErrs({ iccid: err });
    } else {
      const err = eidError(eid);
      if (err) return setErrs({ eid: err });
    }
    next();
  }

  async function runCheck(): Promise<DeviceCheck | null> {
    const err = imeiError(imei);
    if (err) {
      setErrs({ imei: err });
      setCheck(null);
      return null;
    }
    setErrs({});
    setChecking(true);
    await wait(650);
    const c = checkImei(imei);
    setCheck(c);
    setChecking(false);
    return c;
  }

  async function submitPhone(e: FormEvent) {
    e.preventDefault();
    const c = check && check.imei === digits(imei) ? check : await runCheck();
    if (!c) return;
    if (c.status === "incompatible") return setErrs({ phone: "This phone can't connect to our network, so we can't activate it. Try another phone." });
    if (sim === "esim" && !c.esim) return setErrs({ phone: "This phone doesn't support eSIM. Use a physical SIM card instead." });
    next();
  }

  function submitPlan(e: FormEvent) {
    e.preventDefault();
    next();
  }

  function submitNumber(e: FormEvent) {
    e.preventDefault();
    if (numberMode === "new") {
      const err = areaCodeError(areaCode);
      if (err) return setErrs({ areaCode: err });
    } else {
      const n: Record<string, string> = {};
      const pe = port.number ? (digits(port.number).length !== 10 ? "Phone numbers have 10 digits, area code first." : null) : "Enter the number you're bringing.";
      if (pe) n.portNumber = pe;
      else if (numberInUse(port.number)) n.portNumber = "That number is already on Telgoo5. Use a different number.";
      const ce = required(port.carrier, "Your current carrier");
      if (ce) n.carrier = ce;
      if (!/^[A-Za-z0-9-]{4,20}$/.test(port.account.trim())) n.account = "Account numbers are 4 to 20 letters or digits.";
      const pin = transferPinError(port.pin);
      if (pin) n.pin = pin;
      if (Object.keys(n).length) return setErrs(n);
    }
    next();
  }

  /* ---------------------------------------------------------------- Pricing */
  const monthly = newLineMonthly(account, planId);
  const due = withTax(monthly);
  const savedMethod: PaymentMethod | undefined = account?.methods.find((m) => m.id === payWith);
  const useNewCard = !pendingLine && (!account || !account.methods.length || payWith === "new");

  async function activate(e: FormEvent) {
    e.preventDefault();
    const n: Record<string, string> = {};
    if (!account) {
      const ne = required(name, "Your name");
      if (ne) n.name = ne;
      const ee = emailError(email) ?? (findAccountByEmail(email) ? "exists" : null);
      if (ee) n.email = ee;
    }
    let ce: CardErrors = {};
    if (useNewCard) ce = validateCard(card);
    setCardErrs(ce);
    setErrs(n);
    setDeclined(false);
    if (Object.keys(n).length || Object.keys(ce).length) return;

    setActivating(true);
    await wait(1200);
    if (useNewCard && cardDeclines(card.number)) {
      setActivating(false);
      setDeclined(true);
      return;
    }

    const now = new Date().toISOString();
    const deviceName = check && check.brand !== "Unlisted" ? check.model : (check?.model ?? undefined);

    /* Activating a line that came from an order: it's already paid for. */
    if (pendingLine && account) {
      updateLine(account.id, pendingLine.id, {
        status: "active",
        iccid: pendingLine.sim === "psim" ? digits(iccid) : pendingLine.iccid,
        imei: digits(imei),
        deviceName: pendingLine.deviceName ?? deviceName,
        activatedAt: now,
      });
      setResult({
        accountId: account.id,
        lineId: pendingLine.id,
        number: pendingLine.number,
        planId: pendingLine.planId,
        sim: pendingLine.sim,
        renewsOn: pendingLine.renewsOn,
        newAccount: false,
        email: account.email,
        ported: false,
        fromOrder: true,
      });
      setActivating(false);
      go("done");
      return;
    }

    const number = numberMode === "port" ? digits(port.number) : assignNumber(areaCode);
    const renewsOn = addDays(now, 30);
    const newMethod: PaymentMethod | null = useNewCard
      ? { id: uid(), brand: cardBrand(card.number), last4: digits(card.number).slice(-4), expiry: card.expiry }
      : null;
    const method = newMethod ? methodLabel(newMethod) : savedMethod ? methodLabel(savedMethod) : "Card";
    const line: Line = {
      id: uid(),
      number,
      nickname: account ? `Line ${account.lines.length + 1}` : firstName(name.trim()) || "Line 1",
      planId,
      status: "active",
      sim: sim ?? "esim",
      iccid: sim === "psim" ? digits(iccid) : undefined,
      imei: digits(imei),
      deviceName,
      addons: [],
      usage: blankUsage(),
      activatedAt: now,
      renewsOn,
    };

    let acctId: string;
    let newAccount = false;
    let acctEmail: string;
    if (account) {
      acctId = account.id;
      acctEmail = account.email;
      updateAccount(account.id, (a) => ({
        ...a,
        lines: [...a.lines, line],
        methods: newMethod && !a.methods.some((m) => m.last4 === newMethod.last4) ? [...a.methods, newMethod] : a.methods,
      }));
    } else {
      const created: Account = {
        id: uid(),
        name: name.trim(),
        email: email.trim(),
        password: DEMO_PASSWORD,
        zip: zip || TEST.zip,
        createdAt: now,
        autopay: false,
        credit: 0,
        lines: [line],
        payments: [],
        methods: newMethod ? [newMethod] : [],
      };
      acctId = created.id;
      acctEmail = created.email;
      newAccount = true;
      update((st) => ({ ...st, accounts: [...st.accounts, created], session: { ...st.session, accountId: created.id } }));
    }
    const payment = addPayment(acctId, {
      kind: "order",
      amount: due.total,
      description: `Activation · ${PLAN_BY_ID[planId].name}, first 30 days`,
      lineNumbers: [number],
      method,
    });

    setResult({
      accountId: acctId,
      lineId: line.id,
      number,
      planId,
      sim: line.sim,
      renewsOn,
      newAccount,
      email: acctEmail,
      payment,
      ported: numberMode === "port",
      fromOrder: false,
    });
    setActivating(false);
    go("done");
  }

  function restart() {
    setWhat("");
    setIccid("");
    setEid("");
    setImei("");
    setCheck(null);
    setPort({ number: "", carrier: "", account: "", pin: "" });
    setCard(EMPTY_CARD);
    setResult(null);
    setNumberMode("new");
    go("what");
  }

  /* ---------------------------------------------------------------- Pieces */

  const head = (title: ReactNode, deck?: ReactNode) => (
    <div className={s.stepHead}>
      <p className={s.stepCount}>
        Step {stepIndex + 1} of {steps.length}
      </p>
      <h2 ref={headingRef} tabIndex={-1} className={s.stepTitle}>
        {title}
      </h2>
      {deck ? <p className={s.stepDeck}>{deck}</p> : null}
    </div>
  );

  const nav = (primary: ReactNode, opts: { hideBack?: boolean } = {}) => (
    <div className={s.actions}>
      {opts.hideBack ? <span /> : (
        <Button variant="quiet" iconLeft="arrowLeft" onClick={back} disabled={activating}>
          Back
        </Button>
      )}
      {primary}
    </div>
  );

  const order = pendingLine ? demo.orders.find((o) => o.lines.some((l) => l.assignedNumber === pendingLine.number)) : undefined;

  const checkTone = check
    ? check.status === "compatible"
      ? "success"
      : check.status === "partial"
        ? "info"
        : check.status === "locked"
          ? "warn"
          : "error"
    : "info";

  return (
    <>
      <Suspense fallback={null}>
        <LineFromQuery onLine={onQueryLine} />
      </Suspense>
      <PageHead
        kicker="Activate"
        title={
          <>
            Turn it on in <span className="hl">five minutes.</span>
          </>
        }
        deck="A SIM card or an eSIM, a quick phone check, a plan and a number. We'll tell you exactly what happens at each step."
        art={<Illo name="sim" className={s.headArt} />}
      />

      <div className={`page ${s.body}`}>
        <Spread
          margin={
            <>
              <Note n={1}>The SIM number (ICCID) is printed on the SIM card and on the plastic card it came in. It starts with 89.</Note>
              <Note n={2}>Dial *#06# to see your IMEI. We only use it to check the phone works on our network.</Note>
              <Note n={3}>
                Keeping your number? Don&apos;t cancel your old service first — moving the number cancels it for you. Your old carrier gives
                you the account number and transfer PIN.
              </Note>
              <Note n={4}>Sample prices. The first 30 days are charged when you activate, then the line renews every 30 days.</Note>
              <Note>Every field has a test value, so you can click straight through. The card ending 0002 always declines.</Note>
            </>
          }
        >
          <div ref={topRef} className={s.flow}>
            <StepRail steps={steps.map((id) => STEP_LABEL[id])} current={stepIndex} label="Activation progress" />

            {/* ---------------------------------------------- What */}
            {step === "what" ? (
              <Panel as="form" className={s.stepPanel} onSubmit={submitWhat} noValidate>
                {head("What are you activating?", "Pick the kind of SIM. Not sure? If your phone came with a little card in the box from us, it's a SIM card.")}
                {!hydrated ? (
                  <div className={s.placeholder} aria-hidden />
                ) : (
                  <ChoiceGroup<string>
                    legend="SIM type"
                    name="activate-what"
                    value={what}
                    onChange={(v) => {
                      setWhat(v);
                      setErrs({});
                      setCheck(null);
                    }}
                    options={[
                      ...pendingLines.map((l) => ({
                        value: `line:${l.id}`,
                        title: (
                          <>
                            {phone(l.number)} <span className={s.muted}>· {PLAN_BY_ID[l.planId].name}</span>
                          </>
                        ),
                        desc: `${l.sim === "psim" ? "SIM card" : "eSIM"} from your order${l.deviceName ? ` · ${l.deviceName}` : ""}. Already paid — just activate.`,
                        aside: <Tag tone="accent">From your order</Tag>,
                      })),
                      {
                        value: "psim",
                        title: "A physical SIM card",
                        desc: "A small card that goes in your phone's SIM tray. Its number starts with 89.",
                        aside: <Icon name="sim" size={24} />,
                      },
                      {
                        value: "esim",
                        title: "An eSIM",
                        desc: "Nothing to insert. You'll scan a QR code at the end to download it.",
                        aside: <Icon name="qr" size={24} />,
                      },
                    ]}
                  />
                )}
                {hydrated && pendingLines.length ? (
                  <p className={s.hint}>
                    <Icon name="info" size={16} /> Lines waiting from your order are listed first.
                  </p>
                ) : null}
                {atLineCap ? (
                  <Status tone="warn">Accounts hold up to {MAX_LINES} lines, and yours is full, so only SIMs from your order can be activated here.</Status>
                ) : null}
                {hydrated && !account ? (
                  <Status>
                    Already with Telgoo5? <Link href="/account?next=/activate">Sign in</Link> to add this line to your account or to activate a SIM
                    from your order. New here? Carry on — we&apos;ll set up your account on the last step.
                  </Status>
                ) : null}
                {errs.what ? <Status tone="error">{errs.what}</Status> : null}
                {nav(
                  <Button type="submit" icon="arrowRight">
                    Continue
                  </Button>,
                  { hideBack: true },
                )}
              </Panel>
            ) : null}

            {/* ---------------------------------------------- SIM details */}
            {step === "sim" ? (
              <Panel as="form" className={s.stepPanel} onSubmit={submitSim} noValidate>
                {sim === "psim" ? (
                  <>
                    {head(
                      <>
                        Enter the SIM number
                        <Ref n={1} />
                      </>,
                      "It's the 19 or 20 digit number printed on the SIM card. Spaces don't matter.",
                    )}
                    <TextField
                      label="SIM number (ICCID)"
                      mono
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="8901 2600 0000 0042 13"
                      value={iccid}
                      onChange={(e) => {
                        setIccid(groupDigits(e.target.value, 20));
                        setErrs({});
                      }}
                      error={errs.iccid}
                      action={<TestValue onUse={() => setIccid(groupDigits(freeTestIccid(), 20))} />}
                    />
                    {pendingLine ? <Status>This SIM will be linked to {phone(pendingLine.number)} from your order.</Status> : null}
                  </>
                ) : (
                  <>
                    {head("Get ready for your eSIM", "You don't need to type anything here. Your eSIM is delivered as a QR code on the last step.")}
                    <TextField
                      label="Phone's EID"
                      optional
                      mono
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="32 digits, starts with 89"
                      value={eid}
                      onChange={(e) => {
                        setEid(groupDigits(e.target.value, 32));
                        setErrs({});
                      }}
                      error={errs.eid}
                      hint="Settings › General › About on iPhone, or Settings › About phone on Android. Helps support if the download stalls."
                      action={<TestValue onUse={() => setEid(groupDigits(TEST_EID, 32))} />}
                    />
                    <Status>
                      <strong>How the QR works:</strong> open this page on another screen (or print it), then on the phone go to Settings › Mobile
                      data › Add eSIM and scan. Keep the phone on Wi‑Fi while it downloads.
                    </Status>
                  </>
                )}
                {nav(
                  <Button type="submit" icon="arrowRight">
                    Continue
                  </Button>,
                )}
              </Panel>
            ) : null}

            {/* ---------------------------------------------- Phone check */}
            {step === "phone" ? (
              <Panel as="form" className={s.stepPanel} onSubmit={submitPhone} noValidate>
                {head(
                  <>
                    Check the phone
                    <Ref n={2} />
                  </>,
                  "Enter the phone's IMEI so we can confirm it works on our network before you activate.",
                )}
                <div className={s.imeiRow}>
                  <TextField
                    label="IMEI"
                    mono
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="15 digits — dial *#06#"
                    value={imei}
                    onChange={(e) => {
                      setImei(groupDigits(e.target.value, 15));
                      setCheck(null);
                      setErrs({});
                    }}
                    error={errs.imei}
                    className={s.imeiField}
                  />
                  <Button variant="secondary" onClick={() => void runCheck()} loading={checking} className={s.checkBtn}>
                    Check phone
                  </Button>
                </div>
                <div className={s.testValues} role="group" aria-label="Test IMEIs">
                  <span className={s.testLabel}>Test phones:</span>
                  {TEST_IMEIS.map((t) => (
                    <TestValue
                      key={t.imei}
                      label={t.label}
                      onUse={() => {
                        setImei(groupDigits(t.imei, 15));
                        setCheck(null);
                        setErrs({});
                      }}
                    />
                  ))}
                </div>
                <div aria-live="polite">
                  {check ? (
                    <Status tone={checkTone as "success" | "info" | "warn" | "error"}>
                      <p className={s.checkHead}>
                        <strong>{check.headline}</strong> <span className={s.muted}>{check.brand !== "Unlisted" ? `${check.brand} ${check.model}` : check.model}</span>
                      </p>
                      <p>{check.detail}</p>
                      <ul className={s.checkFacts}>
                        <li data-ok={check.fiveG}>{check.fiveG ? "5G" : "No 5G"}</li>
                        <li data-ok={check.esim}>{check.esim ? "eSIM" : "No eSIM"}</li>
                        <li data-ok={check.wifiCalling}>{check.wifiCalling ? "Wi‑Fi calling" : "No Wi‑Fi calling"}</li>
                      </ul>
                      {check.status === "locked" ? <p className={s.checkNext}>You can activate now; the phone connects once it&apos;s unlocked.</p> : null}
                    </Status>
                  ) : null}
                </div>
                {errs.phone ? (
                  <Status tone="error">
                    {errs.phone}
                    {sim === "esim" && check && !check.esim && check.status !== "incompatible" ? (
                      <>
                        {" "}
                        <button
                          type="button"
                          className={s.inlineLink}
                          onClick={() => {
                            setWhat("psim");
                            go("sim");
                          }}
                        >
                          Switch to a SIM card
                        </button>
                      </>
                    ) : null}
                  </Status>
                ) : null}
                {nav(
                  <Button type="submit" icon="arrowRight" disabled={checking || check?.status === "incompatible"}>
                    Continue
                  </Button>,
                )}
              </Panel>
            ) : null}

            {/* ---------------------------------------------- Plan */}
            {step === "plan" ? (
              <Panel as="form" className={s.stepPanel} onSubmit={submitPlan} noValidate>
                {head(
                  "Pick a plan for this line",
                  account && account.lines.length
                    ? `Priced alongside the ${account.lines.length} line${account.lines.length === 1 ? "" : "s"} already on your account${account.autopay ? ", with your autopay credit" : ""}.`
                    : "Change it any time from your account. No contract, no credit check.",
                )}
                <ChoiceGroup<PlanId>
                  legend={
                    <span className={s.legendRow}>
                      Plans <Sample>Sample prices</Sample>
                    </span>
                  }
                  name="activate-plan"
                  value={planId}
                  onChange={setPlanId}
                  options={PLANS.map((p) => ({
                    value: p.id,
                    title: (
                      <>
                        {p.name} <span className={s.muted}>· {p.data}</span>
                      </>
                    ),
                    desc: p.forWho,
                    aside: (
                      <span className="tnum">
                        {money(newLineMonthly(account, p.id))}
                        <span className={s.per}>/mo</span>
                      </span>
                    ),
                  }))}
                />
                <p className={s.hint}>
                  <Icon name="info" size={16} /> {PLAN_BY_ID[planId].notes[0]}
                </p>
                {nav(
                  <Button type="submit" icon="arrowRight">
                    Continue
                  </Button>,
                )}
              </Panel>
            ) : null}

            {/* ---------------------------------------------- Number */}
            {step === "number" ? (
              <Panel as="form" className={s.stepPanel} onSubmit={submitNumber} noValidate>
                {head("New number, or keep yours?")}
                <Segmented<"new" | "port">
                  label="Phone number"
                  value={numberMode}
                  onChange={(v) => {
                    setNumberMode(v);
                    setErrs({});
                  }}
                  options={[
                    { value: "new", label: "Get a new number" },
                    { value: "port", label: "Keep my number" },
                  ]}
                />
                {numberMode === "new" ? (
                  <div className={s.twoCol}>
                    <TextField
                      label="ZIP code"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      maxLength={5}
                      value={zip}
                      onChange={(e) => {
                        const z = digits(e.target.value).slice(0, 5);
                        setZip(z);
                        const hit = areaCodeForZip(z);
                        if (hit && !areaTouched) setAreaCode(hit.areaCode);
                      }}
                      hint={areaCodeForZip(zip) ? `Suggests ${areaCodeForZip(zip)!.areaCode} · ${areaCodeForZip(zip)!.place}` : "We'll suggest a local area code."}
                    />
                    <TextField
                      label="Area code"
                      inputMode="numeric"
                      maxLength={3}
                      value={areaCode}
                      onChange={(e) => {
                        setAreaCode(digits(e.target.value).slice(0, 3));
                        setAreaTouched(true);
                        setErrs({});
                      }}
                      error={errs.areaCode}
                      hint="Your new number will start with this."
                    />
                  </div>
                ) : (
                  <>
                    <p className={s.stepDeck}>
                      Moving a number usually takes a few minutes, sometimes up to a day. Your old service keeps working until it moves.
                      <Ref n={3} />
                    </p>
                    <div className={s.twoCol}>
                      <TextField
                        label="Number to keep"
                        type="tel"
                        inputMode="tel"
                        placeholder="(312) 555-0123"
                        value={port.number}
                        onChange={(e) => setPort({ ...port, number: phoneInput(e.target.value) })}
                        error={errs.portNumber}
                        action={
                          <TestValue
                            onUse={() => {
                              const t = freeTestPort();
                              setPort({ number: phoneInput(t.number), carrier: t.carrier, account: t.account, pin: t.pin });
                              setErrs({});
                            }}
                          />
                        }
                      />
                      <TextField
                        label="Current carrier"
                        placeholder="Who you're with now"
                        value={port.carrier}
                        onChange={(e) => setPort({ ...port, carrier: e.target.value })}
                        error={errs.carrier}
                      />
                      <TextField
                        label="Account number with them"
                        autoComplete="off"
                        value={port.account}
                        onChange={(e) => setPort({ ...port, account: e.target.value.slice(0, 20) })}
                        error={errs.account}
                        hint="On your bill or in their app."
                      />
                      <TextField
                        label="Transfer PIN"
                        inputMode="numeric"
                        autoComplete="off"
                        value={port.pin}
                        onChange={(e) => setPort({ ...port, pin: digits(e.target.value).slice(0, 10) })}
                        error={errs.pin}
                        hint="Ask your carrier for a number transfer PIN."
                      />
                    </div>
                  </>
                )}
                {nav(
                  <Button type="submit" icon="arrowRight">
                    Review
                  </Button>,
                )}
              </Panel>
            ) : null}

            {/* ---------------------------------------------- Review */}
            {step === "review" ? (
              <Panel as="form" className={s.stepPanel} onSubmit={activate} noValidate>
                {head(
                  pendingLine ? "Ready to activate" : "Check everything, then activate",
                  pendingLine ? "This line was paid for with your order, so there's nothing to pay." : undefined,
                )}
                <DataList
                  rows={[
                    {
                      label: "Activating",
                      value: (
                        <EditValue onEdit={() => go("sim")}>
                          {sim === "psim" ? `SIM card ••••${digits(iccid).slice(-4)}` : eid ? `eSIM · EID ••••${digits(eid).slice(-4)}` : "eSIM"}
                        </EditValue>
                      ),
                    },
                    {
                      label: "Phone",
                      value: <EditValue onEdit={() => go("phone")}>{check ? (check.brand !== "Unlisted" ? `${check.brand} ${check.model}` : check.model) : `IMEI ••••${digits(imei).slice(-4)}`}</EditValue>,
                    },
                    ...(pendingLine
                      ? [
                          { label: "Number", value: phone(pendingLine.number) },
                          { label: "Plan", value: PLAN_BY_ID[pendingLine.planId].name },
                          ...(order ? [{ label: "Order", value: order.ref }] : []),
                        ]
                      : [
                          { label: "Plan", value: <EditValue onEdit={() => go("plan")}>{`${PLAN_BY_ID[planId].name} · ${PLAN_BY_ID[planId].data}`}</EditValue> },
                          {
                            label: "Number",
                            value: (
                              <EditValue onEdit={() => go("number")}>
                                {numberMode === "new" ? `New ${areaCode} number` : `Keep ${phone(port.number)}`}
                              </EditValue>
                            ),
                          },
                          { label: "Then", value: <span className="tnum">{money2(monthly)}/mo, every 30 days</span> },
                          { label: "First 30 days", value: <span className="tnum">{money2(due.subtotal)}</span> },
                          { label: "Est. taxes & fees", value: <span className="tnum">{money2(due.tax)}</span> },
                          {
                            label: (
                              <>
                                Due today
                                <Ref n={4} />
                              </>
                            ),
                            value: <span className="tnum">{money2(due.total)}</span>,
                            tone: "total" as const,
                          },
                        ]),
                  ]}
                />

                {!account ? (
                  <fieldset className={s.group}>
                    <legend className={s.groupTitle}>Your account</legend>
                    <div className={s.twoCol}>
                      <TextField
                        label="Full name"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        error={errs.name}
                        action={
                          <TestValue
                            onUse={() => {
                              setName(`${TEST.person.first} ${TEST.person.last}`);
                              let em: string = TEST.person.email;
                              for (let i = 2; findAccountByEmail(em) && i < 50; i++) em = TEST.person.email.replace("@", `+${i}@`);
                              setEmail(em);
                              setErrs({});
                            }}
                          />
                        }
                      />
                      <TextField
                        label="Email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        error={errs.email && errs.email !== "exists" ? errs.email : null}
                        hint="Receipts and renewal reminders go here."
                      />
                    </div>
                    {errs.email === "exists" ? (
                      <Status tone="error">
                        There&apos;s already an account with this email. <Link href="/account?next=/activate">Sign in</Link> to add the line to it,
                        or use another email.
                      </Status>
                    ) : null}
                    <p className={s.hint}>
                      <Icon name="lock" size={16} /> We&apos;ll create your account with the demo password <strong className="tnum">{DEMO_PASSWORD}</strong> and
                      sign you in.
                    </p>
                  </fieldset>
                ) : null}

                {!pendingLine ? (
                  <fieldset className={s.group}>
                    <legend className={s.groupTitle}>Payment</legend>
                    {account && account.methods.length ? (
                      <ChoiceGroup<string>
                        legend={<span className="visually-hidden">Pay with</span>}
                        name="activate-pay"
                        value={payWith}
                        onChange={(v) => {
                          setPayWith(v);
                          setDeclined(false);
                        }}
                        options={[
                          ...account.methods.map((m, i) => ({
                            value: m.id,
                            title: methodLabel(m),
                            desc: `Expires ${m.expiry}${i === 0 ? " · default" : ""}`,
                            aside: <Icon name="card" size={22} />,
                          })),
                          { value: "new", title: "Use a new card", aside: <Icon name="plus" size={22} /> },
                        ]}
                      />
                    ) : null}
                    {useNewCard ? (
                      <CardFields
                        idPrefix="activate-card"
                        value={card}
                        onChange={(c) => {
                          setCard(c);
                          setDeclined(false);
                        }}
                        errors={cardErrs}
                        disabled={activating}
                      />
                    ) : null}
                  </fieldset>
                ) : null}

                {declined ? <Status tone="error">{DECLINE_MESSAGE}</Status> : null}

                {nav(
                  <Button type="submit" variant="accent" size="lg" loading={activating} icon={activating ? undefined : "bolt"}>
                    {activating ? "Activating…" : pendingLine ? "Activate line" : `Activate & pay ${money2(due.total)}`}
                  </Button>,
                )}
              </Panel>
            ) : null}

            {/* ---------------------------------------------- Done: the signature moment */}
            {step === "done" && result ? <Success result={result} onRestart={restart} headingRef={headingRef} /> : null}
          </div>
        </Spread>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ Review helper */

function EditValue({ children, onEdit }: { children: ReactNode; onEdit: () => void }) {
  return (
    <span className={s.editValue}>
      <span>{children}</span>
      <button type="button" className={s.inlineLink} onClick={onEdit}>
        Edit
      </button>
    </span>
  );
}

/* ------------------------------------------------------------------ Success */

function Success({
  result,
  onRestart,
  headingRef,
}: {
  result: Result;
  onRestart: () => void;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const { ref, seen } = useInView<HTMLDivElement>({ threshold: 0.2 });
  const plan = PLAN_BY_ID[result.planId];
  const formatted = phone(result.number);
  return (
    <Panel raised className={s.success}>
      <div className={s.successTop}>
        <div ref={ref} className={s.moment} aria-hidden>
          <SignalRings className={s.momentRings} core={false} />
          <svg viewBox="0 0 120 120" className={s.momentSvg}>
            <circle cx="60" cy="60" r="38" className={s.momentDisc} />
            <DrawGroup seen={seen}>
              <DrawPath d="M60 22a38 38 0 1 1 0 76a38 38 0 1 1 0-76" duration={1.1} width={3} />
              <DrawPath d="M44 61l11 11 22-24" accent delay={0.7} duration={0.6} width={6} />
            </DrawGroup>
          </svg>
        </div>
        <div className={s.successCopy}>
          <p className="kicker">{result.ported ? "Number on its way" : "You're live"}</p>
          <h2 ref={headingRef} tabIndex={-1} className={s.successTitle}>
            {result.newAccount ? "Welcome to Telgoo5." : result.fromOrder ? "Your line is on." : "New line activated."}
          </h2>
          <p className={s.newNumber}>
            <span className="visually-hidden">Your number is {formatted}</span>
            {formatted.split("").map((c, i) => (
              <span key={i} aria-hidden className={s.digit} style={{ "--i": i } as CSSProperties}>
                {c === " " ? " " : c}
              </span>
            ))}
          </p>
          <p className={s.successDeck} role="status">
            {result.ported
              ? `We're moving ${formatted} over now. It usually takes a few minutes; your old phone keeps working until it does.`
              : `${plan.name} plan, ${plan.data} data. Renews on ${date(result.renewsOn)}.`}
          </p>
        </div>
      </div>

      {result.newAccount ? (
        <Status tone="success">
          We created your account and signed you in: <strong>{result.email}</strong>, password <strong className="tnum">{DEMO_PASSWORD}</strong>. You can
          change it in a real account; here it stays the demo password.
        </Status>
      ) : null}

      <div className={s.successBody}>
        {result.sim === "esim" ? (
          <>
            <SampleQr seed={result.number} size={176} className={s.qr} />
            <div className={s.howto}>
              <h3 className={s.howtoTitle}>Install your eSIM</h3>
              <ol className={s.steps}>
                <li>Connect the phone to Wi‑Fi.</li>
                <li>
                  Open <strong>Settings › Mobile data › Add eSIM</strong> (iPhone) or <strong>Settings › Network › SIMs › Add eSIM</strong>{" "}
                  (Android).
                </li>
                <li>Scan the QR code. Name the line &ldquo;Telgoo5&rdquo; and set it as the main line.</li>
                <li>Restart the phone. The 5G icon shows up within a minute.</li>
              </ol>
              <p className={s.hint}>
                <Icon name="info" size={16} /> This QR is a sample pattern for the demo — a real one would come from the network.
              </p>
            </div>
          </>
        ) : (
          <>
            <span className={s.simIcon} aria-hidden>
              <Icon name="sim" size={44} />
            </span>
            <div className={s.howto}>
              <h3 className={s.howtoTitle}>Insert your SIM and restart</h3>
              <ol className={s.steps}>
                <li>Turn the phone off.</li>
                <li>Open the SIM tray with the pin tool, put the Telgoo5 SIM in, and close it.</li>
                <li>Turn the phone back on. You should see 5G or LTE within a couple of minutes.</li>
                <li>Make a test call. If nothing connects after 10 minutes, restart once more.</li>
              </ol>
            </div>
          </>
        )}
      </div>

      {result.payment ? (
        <DataList
          rows={[
            { label: "Reference", value: result.payment.ref },
            { label: "Paid with", value: result.payment.method },
            {
              label: (
                <>
                  Charged today <Sample>Sample</Sample>
                </>
              ),
              value: <span className="tnum">{money2(result.payment.amount)}</span>,
            },
          ]}
        />
      ) : null}

      <div className={s.successActions}>
        <Button href="/account" icon="arrowRight">
          Go to my account
        </Button>
        <Button href={`/refill?number=${result.number}`} variant="secondary">
          Refill or add data
        </Button>
        <Button variant="quiet" onClick={onRestart}>
          Activate another
        </Button>
      </div>
    </Panel>
  );
}
