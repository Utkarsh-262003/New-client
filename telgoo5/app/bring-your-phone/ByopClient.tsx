"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Button,
  Icon,
  Note,
  PageHead,
  Panel,
  Ref,
  Sample,
  SectionHead,
  Segmented,
  Spread,
  Status,
  Tag,
  TestValue,
  TextField,
} from "@/components/ui";
import { Illo, ScanPhone, type ScanState } from "@/components/viz";
import { QueryParam } from "@/components/tools/QueryParam";
import { checkImei, TEST_IMEIS, type Compatibility, type DeviceCheck } from "@/lib/data/devices";
import { PLAN_BY_ID, PLANS, type PlanId } from "@/lib/data/plans";
import { digits, money } from "@/lib/format";
import { cartAdd, newCartLine, useCart, useHydrated } from "@/lib/store";
import { imeiError } from "@/lib/validate";
import s from "./byop.module.css";

type Phase = "idle" | "scanning" | "done";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SCAN: Record<Compatibility, ScanState> = {
  compatible: "ok",
  partial: "warn",
  locked: "warn",
  incompatible: "fail",
};

const STATUS_TAG: Record<Compatibility, { tone: "accent" | "warn" | "danger"; text: string }> = {
  compatible: { tone: "accent", text: "Works with Telgoo5" },
  partial: { tone: "warn", text: "Works on 4G LTE" },
  locked: { tone: "warn", text: "Locked to another carrier" },
  incompatible: { tone: "danger", text: "Not compatible" },
};

type HowTo = "dial" | "iphone" | "android";

const HOW_TO: Record<HowTo, { title: string; steps: ReactNode[]; tip: string }> = {
  dial: {
    title: "Works on any phone",
    steps: [
      "Open the Phone app, the one you use to make calls.",
      <>
        Dial <kbd className={s.kbd}>*#06#</kbd> — most phones show the number without pressing call.
      </>,
      "Your IMEI appears on screen. It's 15 digits long.",
    ],
    tip: "Two numbers? Your phone takes two SIMs. Use IMEI 1.",
  },
  iphone: {
    title: "On an iPhone",
    steps: [
      <>
        Open <strong>Settings</strong> › <strong>General</strong> › <strong>About</strong>.
      </>,
      <>
        Scroll down to <strong>IMEI</strong>. If there are two, use the first.
      </>,
      "Press and hold the number to copy it, then paste it here.",
    ],
    tip: "It's also printed on the SIM tray of most iPhones.",
  },
  android: {
    title: "On an Android phone",
    steps: [
      <>
        Open <strong>Settings</strong> › <strong>About phone</strong>.
      </>,
      <>
        Look for <strong>IMEI</strong>. Some phones keep it under <strong>Status</strong> or <strong>SIM status</strong>.
      </>,
      "Write it down or long-press to copy, then paste it here.",
    ],
    tip: "Menu names vary by brand. Searching “IMEI” in Settings usually finds it.",
  },
};

export function ByopClient() {
  const router = useRouter();
  const [imei, setImei] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<DeviceCheck | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [planId, setPlanId] = useState<PlanId>("plus");
  const [cartError, setCartError] = useState<string | null>(null);
  const [howTo, setHowTo] = useState<HowTo>("dial");
  const timer = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cart = useCart();
  const hydrated = useHydrated();

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const run = useCallback((raw: string, opts: { reveal?: boolean } = {}) => {
    const value = digits(raw).slice(0, 15);
    setImei(value);
    const err = imeiError(value);
    setError(err);
    if (err) return;
    if (timer.current) window.clearTimeout(timer.current);
    setResult(null);
    setChoosing(false);
    setCartError(null);
    setPhase("scanning");

    const stage = stageRef.current;
    if (opts.reveal && stage) {
      const top = stage.getBoundingClientRect().top;
      if (top > window.innerHeight * 0.55 || top < 0) {
        stage.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
      }
    }

    timer.current = window.setTimeout(
      () => {
        timer.current = null;
        setResult(checkImei(value));
        setPhase("done");
      },
      reducedMotion() ? 450 : 1300,
    );
  }, []);

  const onQuery = useCallback(
    (value: string | null) => {
      if (value !== null && value.trim()) run(value);
    },
    [run],
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(imei, { reveal: true });
  };

  const addToCart = () => {
    if (!result) return;
    if (cart.lines.length >= 5) {
      setCartError("Your cart already has 5 lines, the most one order can hold. Remove a line in your cart to add this phone.");
      return;
    }
    cartAdd([
      newCartLine(planId, {
        device: { kind: "byop", imei: result.imei, model: result.brand === "Unlisted" ? result.model : `${result.brand} ${result.model}` },
        sim: result.esim ? "esim" : "psim",
      }),
    ]);
    router.push("/cart");
  };

  const scanning = phase === "scanning";
  const scanState: ScanState = scanning ? "scanning" : result ? SCAN[result.status] : "idle";
  const plan = PLAN_BY_ID[planId];

  return (
    <>
      <QueryParam name="imei" onValue={onQuery} />
      <PageHead
        kicker="Bring your phone"
        title={
          <>
            Keep your phone. <span className="hl">Check it</span> in seconds.
          </>
        }
        deck="Enter your phone's IMEI and we'll tell you, in plain English, what works: 5G, eSIM, HD Voice and Wi‑Fi calling."
        art={<Illo name="phone" />}
      />

      <section className={`page ${s.tool}`} aria-labelledby="imei-title">
        <div className={s.toolGrid}>
          <Panel tone="mint" className={s.formPanel}>
            <div className={s.formHead}>
              <h2 id="imei-title" className={s.toolTitle}>
                Check your IMEI
              </h2>
              <Sample>Sample check</Sample>
            </div>
            <form className={s.form} onSubmit={submit} noValidate>
              <TextField
                label="IMEI number"
                name="imei"
                mono
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                placeholder="15 digits"
                maxLength={15}
                value={imei}
                error={error}
                hint={
                  <>
                    Dial <kbd className={s.kbd}>*#06#</kbd> to see it.{" "}
                    <a href="#find-imei" className={s.inlineLink}>
                      Other ways to find it
                    </a>
                  </>
                }
                onChange={(e) => {
                  setImei(digits(e.target.value).slice(0, 15));
                  if (error) setError(null);
                }}
              />
              <Button type="submit" size="lg" iconLeft="search" loading={scanning} className={s.checkBtn}>
                {scanning ? "Checking…" : "Check phone"}
              </Button>
            </form>
            <div className={s.tryRow}>
              <p className={s.tryLabel}>Try a test IMEI</p>
              <div className={s.chips}>
                {TEST_IMEIS.map((t) => (
                  <TestValue key={t.imei} label={t.label} onUse={() => run(t.imei, { reveal: true })} />
                ))}
              </div>
            </div>
            <p className={s.privacy}>
              <Icon name="lock" size={16} />
              Your IMEI only identifies the phone model. We don&apos;t store it unless you add the phone to your cart.
            </p>
          </Panel>

          <div ref={stageRef} className={s.stage} data-state={scanState}>
            <p className={s.stageStatus}>
              <span className={s.statusDot} aria-hidden />
              {scanning
                ? "Reading the model and network bands…"
                : result
                  ? result.brand === "Unlisted"
                    ? result.model
                    : `${result.brand} ${result.model}`
                  : "Waiting for an IMEI"}
            </p>
            <div className={s.scanWrap}>
              <ScanPhone state={scanState} />
            </div>
            <p className={s.stageFoot}>
              {result && !scanning ? STATUS_TAG[result.status].text : "Checks 5G bands, eSIM, HD Voice, Wi‑Fi calling and lock status."}
            </p>
          </div>
        </div>

        <div role="status" aria-live="polite" className={s.resultRegion}>
          {scanning ? <p className="visually-hidden">Checking IMEI {imei}…</p> : null}
          {result && phase === "done" ? (
            <Panel as="article" raised className={s.result} aria-labelledby="byop-result-title">
              <div className={s.resultHead}>
                <div className={s.resultMeta}>
                  <Tag tone={STATUS_TAG[result.status].tone} dot>
                    {STATUS_TAG[result.status].text}
                  </Tag>
                  <span className={s.model}>
                    {result.brand === "Unlisted" ? result.model : `${result.brand} · ${result.model}`}
                  </span>
                  <Sample />
                </div>
                <h2 id="byop-result-title" className={s.headline}>
                  {result.headline}
                </h2>
                <p className={s.detail}>{result.detail}</p>
              </div>

              <ul className={s.features} aria-label="What works">
                {[
                  { label: "5G", ok: result.fiveG, yes: "Supported", no: "4G LTE only" },
                  { label: "eSIM", ok: result.esim, yes: "Set up in minutes", no: "Uses a physical SIM" },
                  { label: "HD Voice (VoLTE)", ok: result.volte, yes: "Supported", no: "Not supported" },
                  { label: "Wi‑Fi calling", ok: result.wifiCalling, yes: "Supported", no: "Not supported" },
                ].map((f) => (
                  <li key={f.label} className={s.feature} data-ok={f.ok}>
                    <span className={s.featureMark} aria-hidden>
                      <Icon name={f.ok ? "check" : "x"} size={16} strokeWidth={2.25} />
                    </span>
                    <span className={s.featureText}>
                      <span className={s.featureLabel}>{f.label}</span>
                      <span className={s.featureSub}>
                        <span className="visually-hidden">{f.ok ? "Yes: " : "No: "}</span>
                        {f.ok ? f.yes : f.no}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>

              <p className={s.nextStep}>
                <span className={s.nextLabel}>Next step</span>
                {result.nextStep}
              </p>

              {result.status === "compatible" || result.status === "partial" ? (
                choosing ? (
                  <div className={s.choose}>
                    <div className={s.chooseHead}>
                      <h3 className={s.chooseTitle}>Choose a plan for this phone</h3>
                      <p className={s.chooseDeck}>
                        Prices are per line, per month, before autopay or multi-line savings. <Sample />
                      </p>
                    </div>
                    <Segmented
                      label="Plan"
                      value={planId}
                      onChange={setPlanId}
                      options={PLANS.map((p) => ({ value: p.id, label: p.name, sub: `${money(p.price)}/mo · ${p.data}` }))}
                    />
                    <p className={s.chooseSummary}>
                      <strong>{plan.name}</strong> · {plan.data} data · {result.esim ? "eSIM, ready in minutes" : "physical SIM, mailed free"} · keep your
                      phone
                    </p>
                    {cartError ? <Status tone="error">{cartError}</Status> : null}
                    <div className={s.ctas}>
                      <Button onClick={addToCart} icon="arrowRight" disabled={!hydrated}>
                        Add line to cart
                      </Button>
                      <Button variant="quiet" onClick={() => setChoosing(false)}>
                        Back
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className={s.ctas}>
                    <Button onClick={() => setChoosing(true)} icon="arrowRight">
                      Use this phone
                    </Button>
                    {result.status === "partial" ? (
                      <Button href="/phones" variant="secondary">
                        See 5G phones
                      </Button>
                    ) : null}
                  </div>
                )
              ) : null}

              {result.status === "locked" ? (
                <div className={s.unlock}>
                  <h3 className={s.chooseTitle}>How to get it unlocked</h3>
                  <ol className={s.steps}>
                    <li>
                      <strong>Finish paying off the phone.</strong> Carriers only unlock phones that are fully paid for.
                    </li>
                    <li>
                      <strong>Ask your current carrier to unlock it.</strong> Call them or use the unlock request on their website. Most finish within two
                      business days.
                    </li>
                    <li>
                      <strong>Restart it and check again.</strong> Unlocking doesn&apos;t change your IMEI, so the same number works here.
                    </li>
                  </ol>
                  <div className={s.ctas}>
                    <Button variant="secondary" iconLeft="refresh" onClick={() => run(result.imei)}>
                      Check again
                    </Button>
                    <Button href="/phones" variant="quiet">
                      Or shop unlocked phones
                    </Button>
                  </div>
                </div>
              ) : null}

              {result.status === "incompatible" ? (
                <div className={s.ctas}>
                  <Button href="/phones" icon="arrowRight">
                    Shop phones that work
                  </Button>
                  <Button href="/plans" variant="secondary">
                    See plans
                  </Button>
                </div>
              ) : null}
            </Panel>
          ) : null}
        </div>
      </section>

      <section id="find-imei" className={`page ${s.section}`} aria-labelledby="find-title">
        <SectionHead
          id="find-title"
          kicker="Your IMEI"
          title={
            <>
              Finding your IMEI <span className="hl">takes a minute</span>
            </>
          }
          deck="It's a 15-digit number that identifies your phone's model — like a serial number. Pick the way that suits you."
        />
        <Spread
          margin={
            <>
              <Note n={1}>Your IMEI isn&apos;t secret, but there&apos;s no need to post it publicly. It identifies the phone, not you.</Note>
              <Note n={2}>Phones with two SIM slots have two IMEIs. Either works for this check; we suggest IMEI 1.</Note>
            </>
          }
        >
          <Panel tone="mint" className={s.howPanel}>
            <Segmented
              label="Where to find your IMEI"
              value={howTo}
              onChange={setHowTo}
              options={[
                { value: "dial", label: "Dial *#06#" },
                { value: "iphone", label: "iPhone" },
                { value: "android", label: "Android" },
              ]}
            />
            <div className={s.howBody} key={howTo}>
              <h3 className={s.howTitle}>{HOW_TO[howTo].title}</h3>
              <ol className={s.howSteps}>
                {HOW_TO[howTo].steps.map((step, i) => (
                  <li key={i}>
                    <span className={s.stepNum} aria-hidden>
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <p className={s.howTip}>
                <Icon name="info" size={16} />
                <span>
                  {HOW_TO[howTo].tip}
                  {howTo === "dial" ? <Ref n={2} /> : null}
                </span>
              </p>
            </div>
          </Panel>
        </Spread>
      </section>

      <section className={`page ${s.section} ${s.lastSection}`} aria-labelledby="esim-title">
        <SectionHead
          id="esim-title"
          kicker="eSIM"
          title={
            <>
              eSIM: a SIM card <span className="hl">without the card</span>
            </>
          }
          deck="If your check says eSIM works, you can skip the mail and be up and running the same day."
        />
        <Spread
          margin={
            <>
              <Note n={3}>You need Wi‑Fi or another connection while the eSIM downloads. It takes a few minutes.</Note>
              <Note n={4}>Your old SIM keeps working until your number moves over, so you&apos;re never without service.</Note>
            </>
          }
        >
          <div className={s.rows}>
            <article className={s.row}>
              <div className={s.rowHead}>
                <span className={s.rowIcon} aria-hidden>
                  <Icon name="qr" size={20} />
                </span>
                <h3>How it works</h3>
              </div>
              <p className={s.rowBody}>
                An eSIM is a SIM built into your phone. After checkout you scan a QR code (or tap a link on the same phone) and your Telgoo5 line downloads.
                <Ref n={3} />
              </p>
            </article>
            <article className={s.row}>
              <div className={s.rowHead}>
                <span className={s.rowIcon} aria-hidden>
                  <Icon name="bolt" size={20} />
                </span>
                <h3>Why it&apos;s quicker</h3>
              </div>
              <p className={s.rowBody}>
                No card to wait for and nothing to lose. Keeping your number? The transfer starts as soon as the eSIM is installed.
                <Ref n={4} />
              </p>
            </article>
            <article className={s.row}>
              <div className={s.rowHead}>
                <span className={s.rowIcon} aria-hidden>
                  <Icon name="sim" size={20} />
                </span>
                <h3>No eSIM? No problem</h3>
              </div>
              <p className={s.rowBody}>
                Phones without eSIM get a physical SIM card in the mail, free. Pop it in when it arrives and activate it on the Activate page.
              </p>
            </article>
          </div>
        </Spread>
      </section>
    </>
  );
}
