"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Accordion,
  AnimatedNumber,
  Button,
  Icon,
  Note,
  Ref,
  Sample,
  Segmented,
  Stepper,
  Switch,
  TestValue,
  type IconName,
} from "@/components/ui";
import { DrawGroup, DrawPath, Illo, PacketPath, useInView } from "@/components/viz";
import { checkCoverage, STRENGTH_LABEL, TEST_ZIPS, type CoverageResult } from "@/lib/data/coverage";
import { checkImei, TEST_IMEIS, type DeviceCheck } from "@/lib/data/devices";
import { FAQS } from "@/lib/data/faq";
import { AUTOPAY_CREDIT, MULTI_LINE_DISCOUNT, PLANS, PLAN_BY_ID, type PlanId } from "@/lib/data/plans";
import { money } from "@/lib/format";
import { perLinePrice, quote } from "@/lib/pricing";
import { cartAdd, cartSetAutopay, cartSetTerm, newCartLine, useCart } from "@/lib/store";
import { imeiError, zipError } from "@/lib/validate";
import { LineOrbit } from "./LineOrbit";
import s from "./home.module.css";

export function HomeClient() {
  const [lines, setLines] = useState(2);
  const [planId, setPlanId] = useState<PlanId>("plus");
  const [autopay, setAutopay] = useState(true);

  return (
    <>
      <Hero lines={lines} setLines={setLines} planId={planId} setPlanId={setPlanId} autopay={autopay} setAutopay={setAutopay} />
      <QuickChecks />
      <PlanTiles lines={lines} />
      <SwitchSteps />
      <LifelineBand />
      <ServiceIndex />
      <HomeFaq />
    </>
  );
}

/* ================================================================== Hero */

function Hero({
  lines,
  setLines,
  planId,
  setPlanId,
  autopay,
  setAutopay,
}: {
  lines: number;
  setLines: (n: number) => void;
  planId: PlanId;
  setPlanId: (p: PlanId) => void;
  autopay: boolean;
  setAutopay: (v: boolean) => void;
}) {
  const router = useRouter();
  const cart = useCart();
  const plan = PLAN_BY_ID[planId];
  const q = useMemo(() => quote({ lines: Array.from({ length: lines }, () => ({ planId })), autopay }), [lines, planId, autopay]);
  const perLineDiscount = plan.multiLineEligible && lines > 1 ? MULTI_LINE_DISCOUNT[lines] : 0;
  const room = 5 - cart.lines.length;

  const addToCart = () => {
    const n = Math.min(lines, Math.max(0, room));
    if (n <= 0) {
      router.push("/cart");
      return;
    }
    cartAdd(Array.from({ length: n }, () => newCartLine(planId)));
    cartSetTerm(1);
    cartSetAutopay(autopay);
    router.push("/cart");
  };

  return (
    <section className={s.hero} aria-labelledby="hero-title">
      <div className={`page ${s.heroGrid}`}>
        <div className={s.heroCopy}>
          <p className="kicker">Prepaid 5G · No contract · Keep your number</p>
          <h1 id="hero-title" className={s.heroTitle}>
            Prepaid 5G, minus the{" "}
            <span className={s.swipe}>
              <span>small print.</span>
            </span>
          </h1>
          <p className={s.heroDeck}>
            Pick a plan for each line, keep your phone and your number, and see the whole monthly total before you type a
            card number. Every condition is written in plain English, right where it applies.
            <Ref n={1} />
          </p>
          <div className={s.heroCtas}>
            <Button href="/plans" size="lg" icon="arrowRight">
              See all plans
            </Button>
            <Button href="/bring-your-phone" size="lg" variant="secondary">
              Will my phone work?
            </Button>
          </div>
          <ul className={s.promises}>
            {["eSIM in minutes", "Wi‑Fi calling on every plan", "Mix plans per line"].map((p) => (
              <li key={p}>
                <span className={s.promiseTick} aria-hidden>
                  <Icon name="check" size={14} strokeWidth={2.5} />
                </span>
                {p}
              </li>
            ))}
          </ul>
          <div className={s.heroNote}>
            <Note n={1}>
              Prices on this site are sample prices for a demo. Taxes and fees are estimated at checkout, never added later.
            </Note>
          </div>
        </div>

        <div className={s.builder} aria-labelledby="builder-title">
          <div className={s.builderHead}>
            <h2 id="builder-title" className={s.builderTitle}>
              Build your bill
            </h2>
            <Sample>Sample pricing</Sample>
          </div>

          <LineOrbit lines={lines} planLabel={plan.name} />

          <div className={s.builderRow}>
            <span className={s.builderLabel}>Lines</span>
            <Stepper label="Lines" value={lines} min={1} max={5} onChange={setLines} />
          </div>

          <Segmented
            label="Plan for every line"
            value={planId}
            onChange={setPlanId}
            className={s.planChips}
            options={PLANS.map((p) => ({ value: p.id, label: `${p.name} ${money(p.price)}` }))}
          />

          <div className={s.autopayRow}>
            <Switch label="Autopay" hint={`$${AUTOPAY_CREDIT} off each line, every month`} checked={autopay} onChange={setAutopay} />
          </div>

          <div className={s.total}>
            <div>
              <p className={s.totalCaption}>
                {lines} × {plan.name}
                {perLineDiscount ? ` · −${money(perLineDiscount)} each for ${lines} lines` : ""}
                {autopay ? ` · −${money(AUTOPAY_CREDIT)} autopay` : ""}
              </p>
              <p className={s.totalValue}>
                <AnimatedNumber value={q.monthly} format={(n) => money(Math.round(n))} />
                <span className={s.totalPer}>/mo</span>
              </p>
              {q.savingsMonthly > 0 ? (
                <p className={s.totalSave}>
                  You save {money(q.savingsMonthly)} a month vs. list price
                </p>
              ) : (
                <p className={s.totalSave}>Add a line to unlock multi-line savings</p>
              )}
            </div>
            <Button variant="accent" size="lg" onClick={addToCart} icon="arrowRight" className={s.addBtn}>
              {room <= 0 ? "View cart" : `Add ${Math.min(lines, room)} to cart`}
            </Button>
          </div>
          <Link href={`/plans?lines=${lines}&plan=${planId}`} className={s.mixLink}>
            Mix different plans per line
            <Icon name="arrowRight" size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== Quick checks */

function QuickChecks() {
  return (
    <section className={`page ${s.checks}`} aria-labelledby="checks-title">
      <div className={s.sectionIntro}>
        <p className="kicker">Before you switch</p>
        <h2 id="checks-title" className={s.sectionTitle}>
          Two checks. <span className="hl">Thirty seconds.</span>
        </h2>
        <p className={s.sectionDeck}>Find out what signal looks like where you live and whether your phone is ready — no sign-up needed.</p>
      </div>
      <div className={s.checkGrid}>
        <ZipCheck />
        <ImeiCheck />
      </div>
    </section>
  );
}

function Bars({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 40 28" className={s.bars} aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={i * 8 + 1}
          y={24 - (i + 1) * 4.6}
          width="6"
          height={(i + 1) * 4.6 + 2}
          rx="2"
          className={i < n ? s.barOn : s.barOff}
          style={{ transitionDelay: `${i * 60}ms` }}
        />
      ))}
    </svg>
  );
}

function ZipCheck() {
  const [zip, setZip] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<CoverageResult | null>(null);
  const run = (z = zip) => {
    const e = zipError(z);
    setError(e);
    if (e) {
      setRes(null);
      return;
    }
    setRes(checkCoverage(z));
  };
  return (
    <form
      className={s.check}
      onSubmit={(e) => {
        e.preventDefault();
        run();
      }}
      noValidate
    >
      <div className={s.checkHead}>
        <span className={s.checkIcon} aria-hidden>
          <Icon name="signal" size={22} />
        </span>
        <div>
          <h3 className={s.checkTitle}>Coverage by ZIP</h3>
          <p className={s.checkSub}>5G, LTE and indoor estimate</p>
        </div>
      </div>
      <label htmlFor="home-zip" className="visually-hidden">
        ZIP code
      </label>
      <div className={s.inline}>
        <input
          id="home-zip"
          className={s.inlineInput}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="ZIP code"
          maxLength={5}
          value={zip}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "home-zip-err" : undefined}
          onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))}
        />
        <Button type="submit">Check</Button>
      </div>
      <div className={s.testRow}>
        {TEST_ZIPS.map((t) => (
          <TestValue
            key={t.zip}
            label={`${t.zip} · ${t.label}`}
            onUse={() => {
              setZip(t.zip);
              run(t.zip);
            }}
          />
        ))}
      </div>
      <div role="status" aria-live="polite" className={s.checkResult}>
        {error ? (
          <p className={s.checkError} id="home-zip-err">
            <Icon name="alert" size={16} /> {error}
          </p>
        ) : res ? (
          <div className={s.resultCard} key={res.zip}>
            <Bars n={res.bars} />
            <div className={s.resultText}>
              <p className={s.resultHead}>{res.summary}</p>
              <p className={s.resultMeta}>
                {res.place} · 5G {STRENGTH_LABEL[res.fiveG].toLowerCase()} · Indoors {STRENGTH_LABEL[res.indoor].toLowerCase()}
              </p>
            </div>
            <Link href={`/coverage?zip=${res.zip}`} className={s.resultLink}>
              Full report <Icon name="arrowRight" size={16} />
            </Link>
          </div>
        ) : (
          <p className={s.checkIdle}>Results are sample estimates for this demo.</p>
        )}
      </div>
    </form>
  );
}

function ImeiCheck() {
  const [imei, setImei] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<DeviceCheck | null>(null);
  const run = (v = imei) => {
    const e = imeiError(v);
    setError(e);
    if (e) {
      setRes(null);
      return;
    }
    setRes(checkImei(v));
  };
  const tone = res?.status === "compatible" ? "ok" : res?.status === "incompatible" ? "fail" : "warn";
  return (
    <form
      className={s.check}
      onSubmit={(e) => {
        e.preventDefault();
        run();
      }}
      noValidate
    >
      <div className={s.checkHead}>
        <span className={s.checkIcon} aria-hidden>
          <Icon name="phone" size={22} />
        </span>
        <div>
          <h3 className={s.checkTitle}>Will my phone work?</h3>
          <p className={s.checkSub}>Dial *#06# to see your IMEI</p>
        </div>
      </div>
      <label htmlFor="home-imei" className="visually-hidden">
        IMEI number
      </label>
      <div className={s.inline}>
        <input
          id="home-imei"
          className={`${s.inlineInput} tnum`}
          inputMode="numeric"
          placeholder="15-digit IMEI"
          maxLength={15}
          value={imei}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "home-imei-err" : undefined}
          onChange={(e) => setImei(e.target.value.replace(/\D/g, "").slice(0, 15))}
        />
        <Button type="submit">Check</Button>
      </div>
      <div className={s.testRow}>
        {TEST_IMEIS.slice(0, 3).map((t) => (
          <TestValue
            key={t.imei}
            label={t.label}
            onUse={() => {
              setImei(t.imei);
              run(t.imei);
            }}
          />
        ))}
      </div>
      <div role="status" aria-live="polite" className={s.checkResult}>
        {error ? (
          <p className={s.checkError} id="home-imei-err">
            <Icon name="alert" size={16} /> {error}
          </p>
        ) : res ? (
          <div className={s.resultCard} key={res.imei}>
            <span className={`${s.resultMark} ${s[`mark_${tone}`]}`} aria-hidden>
              <Icon name={tone === "ok" ? "check" : tone === "fail" ? "x" : "alert"} size={18} strokeWidth={2.5} />
            </span>
            <div className={s.resultText}>
              <p className={s.resultHead}>{res.headline}</p>
              <p className={s.resultMeta}>
                {res.brand === "Unlisted" ? res.model : `${res.brand} ${res.model}`}
                {res.esim ? " · eSIM ready" : ""}
                {res.fiveG ? " · 5G" : ""}
              </p>
            </div>
            <Link href={`/bring-your-phone?imei=${res.imei}`} className={s.resultLink}>
              Details <Icon name="arrowRight" size={16} />
            </Link>
          </div>
        ) : (
          <p className={s.checkIdle}>Compatibility results are sample data.</p>
        )}
      </div>
    </form>
  );
}

/* ================================================================== Plans */

function PlanTiles({ lines }: { lines: number }) {
  return (
    <section className={`page ${s.plans}`} aria-labelledby="plans-title">
      <div className={s.plansHead}>
        <div className={s.sectionIntro}>
          <p className="kicker">The plans</p>
          <h2 id="plans-title" className={s.sectionTitle}>
            Four plans. <span className="hl">Mix them per line.</span>
          </h2>
        </div>
        <p className={s.plansPer}>
          Prices per line with <strong className="tnum">{lines}</strong> {lines === 1 ? "line" : "lines"} and autopay. <Sample />
        </p>
      </div>
      <ul className={s.planGrid}>
        {PLANS.map((p) => {
          const per = perLinePrice(p.id, lines, true);
          return (
            <li key={p.id} className={`${s.plan} ${p.highlight ? s.planHi : ""}`}>
              <div className={s.planTop}>
                <h3 className={s.planName}>{p.name}</h3>
                {p.highlight ? <span className={s.planFlag}>Most balanced</span> : null}
              </div>
              <p className={s.planPrice}>
                <AnimatedNumber value={per} format={(n) => money(Math.round(n))} />
                <span>/line</span>
              </p>
              <p className={s.planData}>{p.data} {p.dataGb === Infinity ? "data" : "high-speed"}</p>
              <p className={s.planFor}>{p.forWho}</p>
              <ul className={s.planIncl}>
                {p.includes.slice(1, 4).map((inc) => (
                  <li key={inc}>
                    <Icon name="check" size={14} strokeWidth={2.25} /> {inc}
                  </li>
                ))}
              </ul>
              <Link href={`/plans?plan=${p.id}&lines=${lines}`} className={s.planLink}>
                Choose {p.name}
                <Icon name="arrowRight" size={16} />
              </Link>
            </li>
          );
        })}
      </ul>
      <div className={s.planNotes}>
        <Note>Lite is already our lowest price, so it skips the multi-line discount — but it still counts toward your number of lines.</Note>
        <Note>Unlimited never stops. After 60 GB in a month it may slow down when the network is busy.</Note>
        <Note>Pay 3, 6 or 12 months up front to save 5–15% instead of autopay.</Note>
      </div>
    </section>
  );
}

/* ================================================================== Switch steps */

const STEPS: { title: string; body: string; icon: IconName; href: string; cta: string }[] = [
  { title: "Check", body: "Your ZIP and your phone, in under a minute.", icon: "search", href: "/coverage", cta: "Check coverage" },
  { title: "Choose", body: "A plan per line. Keep your number — we move it for you.", icon: "sliders", href: "/plans", cta: "Build a plan" },
  { title: "Connect", body: "eSIM turns on in minutes. A SIM card ships free.", icon: "bolt", href: "/activate", cta: "Activate" },
];

function SwitchSteps() {
  const { ref, seen } = useInView<HTMLDivElement>({ threshold: 0.35 });
  const path = "M 40 60 C 180 10, 300 110, 440 60 S 700 10, 840 60";
  return (
    <section className={s.steps} aria-labelledby="steps-title">
      <div className="page">
        <div className={s.sectionIntro}>
          <p className="kicker">Switching</p>
          <h2 id="steps-title" className={s.sectionTitle}>
            Done in <span className="hl">one sitting.</span>
          </h2>
        </div>
        <div ref={ref} className={s.stepsWrap}>
          <svg viewBox="0 0 880 120" className={s.stepsSvg} aria-hidden preserveAspectRatio="none">
            <DrawGroup seen={seen}>
              <DrawPath d={path} duration={1.8} accent width={2.5} />
            </DrawGroup>
            {seen ? <PacketPath d={path} dur={5} r={5} /> : null}
          </svg>
          <ol className={s.stepList}>
            {STEPS.map((st, i) => (
              <li key={st.title} className={s.step} style={{ ["--i" as string]: i }}>
                <span className={s.stepIcon} aria-hidden>
                  <Icon name={st.icon} size={22} />
                </span>
                <span className={s.stepNum}>Step {i + 1}</span>
                <h3 className={s.stepTitle}>{st.title}</h3>
                <p className={s.stepBody}>{st.body}</p>
                <Link href={st.href} className={s.stepLink}>
                  {st.cta} <Icon name="arrowRight" size={16} />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== Lifeline band */

function LifelineBand() {
  return (
    <section className="page" aria-labelledby="lifeline-title">
      <div className={s.lifeline}>
        <Illo name="shield" className={s.lifelineArt} />
        <div className={s.lifelineCopy}>
          <p className="kicker">Lifeline</p>
          <h2 id="lifeline-title" className={s.lifelineTitle}>
            Phone service for households that need a hand.
          </h2>
          <p className={s.lifelineBody}>
            If you get SNAP, Medicaid, SSI or a few other benefits — or your income qualifies — you may get monthly service at
            no cost through the federal Lifeline program. Check in a minute, apply in ten.
          </p>
        </div>
        <div className={s.lifelineCtas}>
          <Button href="/lifeline" variant="primary" icon="arrowRight">
            Check eligibility
          </Button>
          <Button href="/lifeline#status" variant="link">
            Track an application
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== Service index */

const SERVICES: { href: string; label: string; desc: string; icon: IconName }[] = [
  { href: "/refill", label: "Refill & pay", desc: "No sign-in needed — just your number", icon: "card" },
  { href: "/activate", label: "Activate a SIM", desc: "SIM card or eSIM, about five minutes", icon: "sim" },
  { href: "/account", label: "My account", desc: "Usage, plan changes, autopay, receipts", icon: "user" },
  { href: "/stores", label: "Find a store", desc: "Retailers near you that sell and refill", icon: "pin" },
  { href: "/support", label: "Help centre", desc: "Guides, FAQ and a real contact form", icon: "question" },
  { href: "/agents", label: "Agent portal", desc: "For Telgoo5 retail partners", icon: "store" },
];

function ServiceIndex() {
  return (
    <section className={`page ${s.services}`} aria-labelledby="services-title">
      <div className={s.sectionIntro}>
        <p className="kicker">Already with us?</p>
        <h2 id="services-title" className={s.sectionTitle}>
          Everything, one tap away.
        </h2>
      </div>
      <ul className={s.serviceList}>
        {SERVICES.map((sv) => (
          <li key={sv.href}>
            <Link href={sv.href} className={s.service}>
              <span className={s.serviceIcon} aria-hidden>
                <Icon name={sv.icon} size={20} />
              </span>
              <span className={s.serviceText}>
                <span className={s.serviceLabel}>{sv.label}</span>
                <span className={s.serviceDesc}>{sv.desc}</span>
              </span>
              <Icon name="arrowUpRight" size={20} className={s.serviceArrow} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ================================================================== FAQ */

const HOME_FAQ_IDS = ["keep-number", "contract", "multi-line", "data-runs-out", "byop", "esim"];

function HomeFaq() {
  const items = HOME_FAQ_IDS.map((id) => FAQS.find((f) => f.id === id)!).filter(Boolean);
  return (
    <section className={`page ${s.faq}`} aria-labelledby="faq-title">
      <div className={s.faqSide}>
        <p className="kicker">Questions</p>
        <h2 id="faq-title" className={s.sectionTitle}>
          Straight answers.
        </h2>
        <p className={s.sectionDeck}>Can&rsquo;t find it? The assistant knows plans, coverage, refills and more.</p>
        <div className={s.faqCtas}>
          <Button
            variant="accent"
            iconLeft="chat"
            onClick={() => window.dispatchEvent(new CustomEvent("telgoo5:open-chat", { detail: {} }))}
          >
            Ask the assistant
          </Button>
          <Button href="/support" variant="secondary">
            Help centre
          </Button>
        </div>
      </div>
      <Accordion
        className={s.faqList}
        items={items.map((f) => ({
          id: `home-faq-${f.id}`,
          q: f.q,
          a: (
            <>
              <p>{f.a}</p>
              {f.link ? (
                <p>
                  <Link href={f.link.href} className={s.faqLink}>
                    {f.link.label} <Icon name="arrowRight" size={14} />
                  </Link>
                </p>
              ) : null}
            </>
          ),
        }))}
      />
    </section>
  );
}
