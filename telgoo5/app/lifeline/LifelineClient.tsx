"use client";
import { useState } from "react";
import { Accordion, Button, Note, PageHead, Panel, Ref, Sample, SectionHead, Spread } from "@/components/ui";
import { Illo } from "@/components/viz";
import { useHydrated } from "@/lib/store";
import { money } from "@/lib/format";
import { MAX_HOUSEHOLD, sampleThreshold } from "@/lib/programs/lifeline";
import { EligibilityChecker, type CheckerAnswers } from "@/components/programs/lifeline/EligibilityChecker";
import { LifelineWizard } from "@/components/programs/lifeline/LifelineWizard";
import { StatusLookup } from "@/components/programs/lifeline/StatusLookup";
import { patchDraft } from "@/components/programs/lifeline/draft";
import s from "@/components/programs/lifeline/lifeline.module.css";

const INCLUDES = [
  { t: "Unlimited talk & text", d: "Nationwide, on 5G and 4G LTE." },
  { t: "4.5 GB of data a month", d: "Then slower speeds until your renewal date. Never cut off." },
  { t: "Keep your number", d: "Bring it from any carrier, or get a new one." },
  { t: "Free SIM or eSIM", d: "Use the phone you have. No contract, no credit check." },
];

const FAQ = [
  {
    q: "What counts as a household?",
    a: "Everyone who lives together and shares income and costs like rent, food and bills. Roommates who keep their money separate are separate households — each can get Lifeline.",
  },
  {
    q: "Can I keep my phone and number?",
    a: "Yes. Most unlocked phones work on Telgoo5. You can move your number from another carrier while you apply, or pick a new one.",
  },
  {
    q: "Do I have to renew?",
    a: "Yes, once a year — it's called recertifying. We remind you by text and email before it's due, and it takes a couple of minutes.",
  },
  {
    q: "What if I'm told I don't qualify?",
    a: "You'll get the reason in plain English. Often it's a missing document, which you can send and try again. You can also qualify a different way, by program instead of income.",
  },
  {
    q: "Can I switch to Telgoo5 if I already have Lifeline elsewhere?",
    a: "Yes. Your benefit moves with you — apply here and we handle the transfer. You can only have Lifeline with one company at a time.",
  },
];

export function LifelineClient() {
  const hydrated = useHydrated();
  const [notice, setNotice] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<{ ref: string; email: string; n: number } | null>(null);

  const jump = (id: string) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const applyFromChecker = (a: CheckerAnswers) => {
    patchDraft({
      qualifyBy: a.by,
      programs: a.programs,
      householdSize: a.householdSize,
      income: a.income,
      ...(a.state ? { state: a.state } : {}),
    });
    setNotice("Your checker answers are filled in on the Qualify step.");
    jump("apply");
  };

  return (
    <>
      <PageHead
        kicker="Lifeline · federal benefit program"
        title={
          <>
            Phone service that <span className="hl">costs nothing</span>, if you qualify.
          </>
        }
        deck="Lifeline is a federal program that helps households with lower incomes pay for phone or internet service. With Telgoo5, approved customers get a full plan with no monthly bill."
        art={<Illo name="shield" />}
      >
        <div className={s.headActions}>
          <Button href="#check" variant="primary" icon="arrowRight">
            Check if you qualify
          </Button>
          <Button href="#apply" variant="secondary">
            Apply now
          </Button>
          <Button href="#status" variant="link">
            Check application status
          </Button>
        </div>
      </PageHead>

      <section className={`page ${s.section}`} aria-labelledby="ll-what">
        <Spread
          margin={
            <>
              <Note n={1}>One Lifeline benefit per household — not per person. A household is everyone who lives together and shares money.</Note>
              <Note n={2}>
                Program rules on this page are summarized for the demo. Real eligibility is checked by the National Verifier, run by USAC (the
                Universal Service Administrative Company) — not by Telgoo5.
              </Note>
              <Note n={3}>The plan and allowances shown are sample data for this demo, not an offer.</Note>
            </>
          }
        >
          <div className={s.whatGrid}>
            <Panel tone="mint" className={s.offer}>
              <p className="kicker">Telgoo5 Lifeline</p>
              <p className={s.offerPrice}>
                <span className="tnum">$0</span>
                <span className={s.offerPer}>/mo</span>
                <Ref n={3} />
              </p>
              <p className={s.offerSub}>
                Free monthly service for approved households. <Sample />
              </p>
              <ul className={s.includes}>
                {INCLUDES.map((i) => (
                  <li key={i.t}>
                    <span className={s.incDot} aria-hidden />
                    <span>
                      <strong>{i.t}</strong>
                      <span className={s.incDesc}>{i.d}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>

            <div className={s.how}>
              <SectionHead
                as="h2"
                id="ll-what"
                kicker="How it works"
                title={
                  <>
                    Two ways in. <span className="hl">One</span> benefit per home.
                    <Ref n={1} />
                  </>
                }
                deck="You can qualify because someone in your household takes part in a government program, or because your household income is under the limit."
              />
              <ol className={s.howSteps}>
                <li>
                  <span className={s.howNum}>1</span>
                  <span>
                    <strong>Check in a minute.</strong> Answer two questions below — no sign-up.
                  </span>
                </li>
                <li>
                  <span className={s.howNum}>2</span>
                  <span>
                    <strong>Apply in about 10 minutes.</strong> Your progress saves as you go.
                  </span>
                </li>
                <li>
                  <span className={s.howNum}>3</span>
                  <span>
                    <strong>Get verified.</strong> The National Verifier confirms you qualify
                    <Ref n={2} />, then your service starts.
                  </span>
                </li>
              </ol>
            </div>
          </div>
        </Spread>
      </section>

      <section id="check" className={`page ${s.section}`} aria-labelledby="ll-check">
        <SectionHead
          id="ll-check"
          kicker="Eligibility check"
          title={
            <>
              Do you <span className="hl">qualify</span>?
            </>
          }
          deck="Your result updates as you answer. Nothing is saved or sent."
        />
        <Spread
          className={s.sectionBody}
          marginTitle="Sample thresholds for this demo"
          margin={
            <>
              <table className={s.thresholds}>
                <caption className="visually-hidden">Sample yearly income limits by household size, for this demo only</caption>
                <thead>
                  <tr>
                    <th scope="col">Household</th>
                    <th scope="col">Sample limit / yr</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: MAX_HOUSEHOLD }, (_, i) => i + 1).map((n) => (
                    <tr key={n}>
                      <td className="tnum">{n === 1 ? "1 person" : `${n} people`}</td>
                      <td className="tnum">{money(sampleThreshold(n))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Note n={4}>
                These figures are made up for the demo. Real limits are set federally from the poverty guidelines, change every year, and the National
                Verifier always uses the current ones.
              </Note>
              <Note n={5}>Qualifying through a program is usually quicker — income doesn&rsquo;t matter then.</Note>
            </>
          }
        >
          <EligibilityChecker onApply={applyFromChecker} />
        </Spread>
      </section>

      <section id="apply" className={`page ${s.section}`} aria-labelledby="ll-apply">
        <SectionHead
          id="ll-apply"
          kicker="Application"
          title={
            <>
              Apply in about <span className="hl">10 minutes</span>.
            </>
          }
          deck="Seven short steps. Your progress is saved on this device, so you can stop and come back."
        />
        <Spread
          className={s.sectionBody}
          marginTitle="What you'll need"
          margin={
            <>
              <Note n={6}>Your date of birth and the last 4 digits of your Social Security number (or a Tribal ID number).</Note>
              <Note n={7}>Proof you qualify — like a SNAP letter or last year&rsquo;s tax return — and a photo ID. A phone photo is fine.</Note>
              <Note n={8}>No documents to hand? Submit anyway and send them later. Your application waits for up to 45 days. (Sample timing.)</Note>
              <Note n={9}>Applying is free. Nobody from Telgoo5 will ever ask you to pay to get Lifeline.</Note>
            </>
          }
        >
          {hydrated ? (
            <LifelineWizard notice={notice} onCheckStatus={(ref, email) => {
              setPrefill((p) => ({ ref, email, n: (p?.n ?? 0) + 1 }));
              jump("status");
            }} />
          ) : (
            <Panel tone="card" raised className={s.wizardSkeleton} aria-busy="true">
              <p className={s.fieldHint}>Loading your saved progress…</p>
            </Panel>
          )}
        </Spread>
      </section>

      <section id="status" className={`page ${s.section}`} aria-labelledby="ll-status">
        <SectionHead
          id="ll-status"
          kicker="Already applied?"
          title={
            <>
              Check your <span className="hl">status</span>.
            </>
          }
          deck="Use the reference from your confirmation and the email you applied with."
        />
        <div className={s.sectionBody}>
          <StatusLookup prefill={prefill} />
        </div>
      </section>

      <section className={`page ${s.section} ${s.lastSection}`} aria-labelledby="ll-faq">
        <SectionHead id="ll-faq" kicker="Questions" title="Lifeline, in plain English" />
        <div className={s.sectionBody}>
          <Accordion items={FAQ} />
        </div>
      </section>
    </>
  );
}
