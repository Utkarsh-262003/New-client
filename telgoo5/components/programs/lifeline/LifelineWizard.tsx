"use client";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  Button,
  Checkbox,
  ChoiceGroup,
  DataList,
  Panel,
  Sample,
  Segmented,
  SelectField,
  Status,
  Stepper,
  Tag,
  TestValue,
  TextField,
} from "@/components/ui";
import { StepRail } from "@/components/viz";
import { getState, update, useDemo, type LifelineApp } from "@/lib/store";
import { dateLongFmt, digits, money, phone as fmtPhone, phoneInput, plural, reference, uid } from "@/lib/format";
import {
  CONSENTS,
  MAX_HOUSEHOLD,
  PROGRAM_LABEL,
  STATE_NAME,
  STEPS,
  US_STATES,
  checkEligibility,
  dobInput,
  fileSize,
  parseIncome,
  testStepPatch,
  validateStep,
  type LifelineDraft,
  type StepErrors,
} from "@/lib/programs/lifeline";
import { TEST } from "@/lib/test-values";
import { DocUpload, filesToMeta, sampleFiles } from "./DocUpload";
import { LifelineConfirmation } from "./LifelineConfirmation";
import { QualifyFields } from "./QualifyFields";
import { patchDraft, readDraft, useLifelineDraft, withoutDraft } from "./draft";
import s from "./lifeline.module.css";

const STEP_TITLES = ["About you", "Where you live", "Your household", "How you qualify", "Documents", "Consent and signature", "Review and submit"];
const STEP_DECKS = [
  "Use your legal name, as it appears on your ID. We only ask for the last 4 digits of your Social Security number.",
  "Lifeline is tied to the address where you live. A temporary address is fine.",
  "Lifeline is one benefit per household. These questions make sure that's true for you.",
  "Pick the way that fits. You only need one.",
  "A photo of each is fine. If you don't have them handy, you can send them later.",
  "Read each statement and tick it, then sign by typing your name.",
  "Check everything once more. You can edit any section before you submit.",
];

export function LifelineWizard({
  onCheckStatus,
  notice,
}: {
  onCheckStatus: (ref: string, email: string) => void;
  notice?: string | null;
}) {
  const d = useLifelineDraft();
  const agentId = useDemo().session.agentId;
  const [errors, setErrors] = useState<StepErrors>({});
  const [fromReview, setFromReview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [doneId, setDoneId] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const step = Math.max(0, Math.min(STEPS.length - 1, d.step));

  const set = (p: Partial<LifelineDraft>) => {
    patchDraft(p);
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(p)) delete next[k];
      return next;
    });
  };

  // After a user-initiated step change: bring the step into view and move focus to its heading.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    top.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    heading.current?.focus({ preventScroll: true });
  }, [step, doneId]);

  const go = (n: number) => {
    moved.current = true;
    setErrors({});
    patchDraft({ step: n });
  };

  const next = () => {
    const e = validateStep(step, d);
    if (Object.keys(e).length) {
      setErrors(e);
      window.requestAnimationFrame(() => {
        const el = top.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error-anchor]');
        el?.focus();
        el?.scrollIntoView({ block: "center" });
      });
      return;
    }
    if (fromReview) {
      setFromReview(false);
      go(STEPS.length - 1);
    } else go(step + 1);
  };

  const edit = (n: number) => {
    setFromReview(true);
    go(n);
  };

  const submit = () => {
    // Re-check every step before submitting.
    for (let i = 0; i < STEPS.length - 1; i++) {
      if (Object.keys(validateStep(i, d)).length) {
        setFromReview(true);
        go(i);
        window.setTimeout(() => setErrors(validateStep(i, d)), 0);
        return;
      }
    }
    setSubmitting(true);
    window.setTimeout(() => {
      const st = getState();
      const cur = readDraft(st.ext);
      const income = parseIncome(cur.income);
      const docsMissing = cur.docsLater || cur.proofDocs.length === 0 || cur.idDocs.length === 0;
      const app: LifelineApp = {
        id: uid(),
        ref: reference("LL"),
        createdAt: new Date().toISOString(),
        status: docsMissing ? "needs-documents" : "submitted",
        first: cur.first.trim(),
        last: cur.last.trim(),
        email: cur.email.trim(),
        phone: digits(cur.phone),
        state: cur.state,
        zip: cur.zip.trim(),
        householdSize: cur.householdSize,
        qualifyBy: cur.qualifyBy,
        program: cur.qualifyBy === "program" ? cur.programs.map((p) => PROGRAM_LABEL[p] ?? p).join(", ") : undefined,
        annualIncome: cur.qualifyBy === "income" && income !== null ? income : undefined,
        agentId: st.session.agentId ?? undefined,
        extra: {
          dob: cur.dob,
          idType: cur.idType,
          idHint: cur.idType === "ssn" ? `SSN ending ${cur.ssn4}` : `Tribal ID ${cur.tribalId.trim()}`,
          address1: cur.address1.trim(),
          address2: cur.address2.trim(),
          city: cur.city.trim(),
          temporaryAddress: cur.temporary,
          otherLifelineAtAddress: cur.otherLifeline,
          householdWorksheet: cur.otherLifeline === "yes" || cur.otherLifeline === "unsure",
          proofDocs: cur.proofDocs.map((f) => `${f.name} (${fileSize(f.size)})`).join("; "),
          proofDocCount: cur.proofDocs.length,
          idDocs: cur.idDocs.map((f) => `${f.name} (${fileSize(f.size)})`).join("; "),
          idDocCount: cur.idDocs.length,
          consents: cur.consents.length,
          signature: cur.signature.trim(),
          signedAt: new Date().toISOString(),
        },
      };
      update((x) => ({ ...x, lifeline: [app, ...x.lifeline], ext: withoutDraft(x.ext) }));
      setSubmitting(false);
      setFromReview(false);
      moved.current = true;
      setDoneId(app.id);
    }, 1100);
  };

  if (doneId) {
    return (
      <div ref={top} className={s.wizardTop}>
        <ConfirmationSlot
          id={doneId}
          headingRef={heading}
          onNew={() => {
            moved.current = true;
            setDoneId(null);
          }}
          onCheckStatus={onCheckStatus}
        />
      </div>
    );
  }

  const fill = () => {
    const p = testStepPatch(step);
    if (step === 5) {
      const first = d.first || TEST.person.first;
      const last = d.last || TEST.person.last;
      set({ ...p, signature: `${first} ${last}`, first, last });
    } else set(p);
  };

  return (
    <div ref={top} className={s.wizardTop}>
      <Panel tone="card" raised className={s.wizard}>
        {agentId ? (
          <Status className={s.agentBanner}>
            <strong>Entering as agent {agentId}.</strong> This application will be credited to you in the agent portal.
          </Status>
        ) : null}
        {notice && step === 0 ? <Status tone="success">{notice}</Status> : null}

        <StepRail steps={[...STEPS]} current={step} label="Application progress" />

        <div className={s.stepHead}>
          <div className={s.stepHeadText}>
            <p className="kicker">
              Step {step + 1} of {STEPS.length}
            </p>
            <h3 className={s.stepTitle} ref={heading} tabIndex={-1}>
              {STEP_TITLES[step]}
            </h3>
            <p className={s.stepDeck}>{STEP_DECKS[step]}</p>
          </div>
          {step === 4 ? (
            <TestValue
              label="Attach sample documents"
              onUse={() => {
                const proof = filesToMeta(sampleFiles("proof", d.qualifyBy)).ok;
                const id = filesToMeta(sampleFiles("id", d.qualifyBy)).ok;
                set({ proofDocs: [...d.proofDocs, ...proof], idDocs: [...d.idDocs, ...id], docsLater: false });
              }}
            />
          ) : step < 6 ? (
            <TestValue label="Fill with test applicant" onUse={fill} />
          ) : null}
        </div>

        <div className={s.stepBody}>
          {step === 0 ? <StepAbout d={d} set={set} errors={errors} /> : null}
          {step === 1 ? <StepAddress d={d} set={set} errors={errors} /> : null}
          {step === 2 ? <StepHousehold d={d} set={set} errors={errors} /> : null}
          {step === 3 ? <StepQualify d={d} set={set} errors={errors} goHousehold={() => go(2)} /> : null}
          {step === 4 ? <StepDocs d={d} set={set} errors={errors} /> : null}
          {step === 5 ? <StepConsent d={d} set={set} errors={errors} /> : null}
          {step === 6 ? <StepReview d={d} edit={edit} /> : null}
        </div>

        <div className={s.stepFoot}>
          {step > 0 ? (
            <Button variant="quiet" iconLeft="arrowLeft" onClick={() => go(fromReview ? STEPS.length - 1 : step - 1)} disabled={submitting}>
              {fromReview ? "Back to review" : "Back"}
            </Button>
          ) : (
            <span className={s.savedNote}>Saved on this device as you go.</span>
          )}
          {step < STEPS.length - 1 ? (
            <Button variant="primary" icon="arrowRight" onClick={next}>
              {fromReview ? "Save and review" : "Continue"}
            </Button>
          ) : (
            <Button variant="accent" size="lg" icon="arrowRight" onClick={submit} loading={submitting}>
              {submitting ? "Sending…" : "Submit application"}
            </Button>
          )}
        </div>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ Steps */

interface StepProps {
  d: LifelineDraft;
  set: (p: Partial<LifelineDraft>) => void;
  errors: StepErrors;
}

function StepAbout({ d, set, errors }: StepProps) {
  return (
    <div className={s.formGrid}>
      <TextField id="ll-first" label="First name" autoComplete="given-name" value={d.first} onChange={(e) => set({ first: e.target.value })} error={errors.first} />
      <TextField id="ll-last" label="Last name" autoComplete="family-name" value={d.last} onChange={(e) => set({ last: e.target.value })} error={errors.last} />
      <TextField
        id="ll-dob"
        label="Date of birth"
        inputMode="numeric"
        autoComplete="bday"
        placeholder="MM/DD/YYYY"
        value={d.dob}
        onChange={(e) => set({ dob: dobInput(e.target.value) })}
        error={errors.dob}
        hint="You need to be 18 or older."
      />
      <div className={s.idField}>
        <Segmented
          label="ID number type"
          value={d.idType}
          onChange={(idType) => set({ idType })}
          options={[
            { value: "ssn", label: "Last 4 of SSN" },
            { value: "tribal", label: "Tribal ID" },
          ]}
        />
        {d.idType === "ssn" ? (
          <TextField
            id="ll-ssn4"
            label="Last 4 digits of your Social Security number"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            mono
            placeholder="••••"
            value={d.ssn4}
            onChange={(e) => set({ ssn4: digits(e.target.value).slice(0, 4) })}
            error={errors.ssn4}
          />
        ) : (
          <TextField
            id="ll-tribal"
            label="Tribal ID number"
            autoComplete="off"
            mono
            value={d.tribalId}
            onChange={(e) => set({ tribalId: e.target.value.slice(0, 20) })}
            error={errors.tribalId}
            hint="For people living on Tribal lands without an SSN."
          />
        )}
      </div>
      <TextField
        id="ll-email"
        label="Email"
        type="email"
        autoComplete="email"
        value={d.email}
        onChange={(e) => set({ email: e.target.value })}
        error={errors.email}
        hint="We'll send your reference number here."
      />
      <TextField
        id="ll-phone"
        label="Phone number"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        value={d.phone}
        onChange={(e) => set({ phone: phoneInput(e.target.value) })}
        error={errors.phone}
        hint="Any number we can reach you on today."
      />
    </div>
  );
}

function StepAddress({ d, set, errors }: StepProps) {
  return (
    <div className={s.formGrid}>
      <TextField
        id="ll-addr1"
        className={s.span2}
        label="Home address"
        autoComplete="address-line1"
        value={d.address1}
        onChange={(e) => set({ address1: e.target.value })}
        error={errors.address1}
        hint="Where you live — not a P.O. box."
      />
      <TextField
        id="ll-addr2"
        className={s.span2}
        label="Apartment, unit or lot"
        optional
        autoComplete="address-line2"
        value={d.address2}
        onChange={(e) => set({ address2: e.target.value })}
      />
      <TextField id="ll-city" label="City" autoComplete="address-level2" value={d.city} onChange={(e) => set({ city: e.target.value })} error={errors.city} />
      <div className={s.stateZip}>
        <SelectField
          id="ll-state"
          label="State"
          value={d.state}
          placeholder="Choose"
          options={US_STATES}
          onChange={(e) => set({ state: e.target.value })}
          error={errors.state}
        />
        <TextField
          id="ll-zip"
          label="ZIP code"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          value={d.zip}
          onChange={(e) => set({ zip: digits(e.target.value).slice(0, 5) })}
          error={errors.zip}
        />
      </div>
      <div className={s.span2}>
        <Checkbox
          checked={d.temporary}
          onChange={(temporary) => set({ temporary })}
          title="This is a temporary address"
          desc="For example, a shelter or somewhere you'll stay for a few months. That's fine — we'll check in regularly (every 90 days in this demo) to confirm you still live there."
        />
      </div>
    </div>
  );
}

function StepHousehold({ d, set, errors }: StepProps) {
  const worksheet = d.otherLifeline === "yes" || d.otherLifeline === "unsure";
  return (
    <div className={s.stack}>
      <div className={s.sizeRow}>
        <div>
          <p className={s.fieldLabel} id="ll-size-label">
            How many people are in your household?
          </p>
          <p className={s.fieldHint}>
            Count everyone who lives with you <strong>and</strong> shares income and costs — like rent, food and bills. A roommate who pays their own
            way is a separate household.
          </p>
        </div>
        <Stepper label="People in household" value={d.householdSize} min={1} max={MAX_HOUSEHOLD} onChange={(householdSize) => set({ householdSize })} />
      </div>

      <div>
        <ChoiceGroup
          legend="Does anyone else at this address get Lifeline?"
          name="ll-other"
          value={d.otherLifeline}
          onChange={(otherLifeline) => set({ otherLifeline, sharesExpenses: "" })}
          options={[
            { value: "no", title: "No", desc: "No one else here gets Lifeline from any company." },
            { value: "yes", title: "Yes", desc: "Someone else at this address already has Lifeline." },
            { value: "unsure", title: "I'm not sure", desc: "That's okay — answer one more question." },
          ]}
        />
        {errors.otherLifeline ? (
          <p className={s.fieldError} role="alert" data-error-anchor tabIndex={-1}>
            {errors.otherLifeline}
          </p>
        ) : null}
      </div>

      {worksheet ? (
        <div className={s.worksheet}>
          <p className="kicker">Household worksheet</p>
          <p className={s.worksheetLead}>
            Two households can share one address — like roommates, or adult relatives who keep their money separate. Lifeline allows one benefit per
            household, not per address.
          </p>
          <ChoiceGroup
            legend="Do you share money and household costs with the person who gets Lifeline?"
            name="ll-shares"
            value={d.sharesExpenses}
            onChange={(sharesExpenses) => set({ sharesExpenses })}
            options={[
              { value: "no", title: "No, we each pay our own way", desc: "Separate money for rent, food and bills." },
              { value: "yes", title: "Yes, we share", desc: "We pool income or split household costs." },
            ]}
          />
          {d.sharesExpenses === "no" ? (
            <Status tone="success">You count as a separate household. We&rsquo;ll attach this worksheet to your application so the National Verifier can see it.</Status>
          ) : d.sharesExpenses === "yes" ? (
            <Status tone="error">
              Then you&rsquo;re one household, and only one of you can get Lifeline. If the other person stops their benefit, you can apply then.
            </Status>
          ) : errors.sharesExpenses ? (
            <p className={s.fieldError} role="alert" data-error-anchor tabIndex={-1}>
              {errors.sharesExpenses}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function StepQualify({ d, set, errors, goHousehold }: StepProps & { goHousehold: () => void }) {
  const result = checkEligibility({ by: d.qualifyBy, programs: d.programs, householdSize: d.householdSize, income: d.income, state: d.state });
  return (
    <div className={s.stack}>
      <QualifyFields
        idPrefix="ll"
        sizeEditable={false}
        state={d.state}
        value={{ by: d.qualifyBy, programs: d.programs, householdSize: d.householdSize, income: d.income }}
        onChange={(p) => {
          const patch: Partial<LifelineDraft> = {};
          if (p.by) patch.qualifyBy = p.by;
          if (p.programs) patch.programs = p.programs;
          if (p.income !== undefined) patch.income = p.income;
          set(patch);
        }}
        errors={{ programs: errors.programs, income: errors.income }}
      />
      {d.qualifyBy === "income" ? (
        <p className={s.fieldHint}>
          Household size comes from the last step.{" "}
          <button type="button" className={s.inlineLink} onClick={goHousehold}>
            Change it
          </button>
        </p>
      ) : null}
      <div aria-live="polite">
        {result.kind === "likely" ? (
          <Status tone="success">
            <strong>Looks good.</strong> {result.message}
          </Status>
        ) : result.kind === "unlikely" ? (
          <Status tone="warn">
            <strong>Over the sample limit.</strong> You can still apply — the National Verifier makes the decision. If anyone in your household takes part in a
            listed program, qualifying that way is usually quicker.
          </Status>
        ) : null}
      </div>
      {errors.programs || errors.income ? <span data-error-anchor tabIndex={-1} /> : null}
    </div>
  );
}

function StepDocs({ d, set, errors }: StepProps) {
  const proofExamples =
    d.qualifyBy === "program"
      ? ["A benefit letter or award notice", "A program card with your name", "A statement from the agency"]
      : ["Last year's tax return", "3 recent pay stubs", "A Social Security or pension statement"];
  const add = (key: "proofDocs" | "idDocs") => (files: File[]) => {
    const { ok, errors: errs } = filesToMeta(files);
    if (ok.length) set({ [key]: [...d[key], ...ok], docsLater: false } as Partial<LifelineDraft>);
    return errs;
  };
  return (
    <div className={s.stack}>
      <div className={s.docGrid}>
        <DocUpload
          title={d.qualifyBy === "program" ? "Proof you take part in the program" : "Proof of household income"}
          hint="It should show your name (or your dependant's), and a date from the last 12 months."
          examples={proofExamples}
          files={d.proofDocs}
          onAdd={add("proofDocs")}
          onRemove={(id) => set({ proofDocs: d.proofDocs.filter((f) => f.id !== id) })}
          error={errors.proofDocs}
        />
        <DocUpload
          title="Photo ID"
          hint="Any current ID with your photo and name."
          examples={["Driver's license or state ID", "Passport", "Tribal ID card"]}
          files={d.idDocs}
          onAdd={add("idDocs")}
          onRemove={(id) => set({ idDocs: d.idDocs.filter((f) => f.id !== id) })}
          error={errors.idDocs}
        />
      </div>
      <Checkbox
        checked={d.docsLater}
        onChange={(docsLater) => set({ docsLater, proofDocs: d.proofDocs, idDocs: d.idDocs })}
        title="I'll send documents later"
        desc="You can still submit today. Your application waits as “Needs documents” until we get them."
      />
      {errors.proofDocs || errors.idDocs ? <span data-error-anchor tabIndex={-1} /> : null}
      <p className={s.privacy}>
        In this demo, files never leave your browser — we keep only their names and sizes.
      </p>
    </div>
  );
}

function StepConsent({ d, set, errors }: StepProps) {
  const toggle = (id: string, on: boolean) => set({ consents: on ? [...d.consents.filter((c) => c !== id), id] : d.consents.filter((c) => c !== id) });
  return (
    <div className={s.stack}>
      <fieldset className={s.consentSet}>
        <legend className={s.consentLegend}>
          <span>Please confirm each statement</span> <Sample>Sample wording for this demo</Sample>
        </legend>
        <div className={s.consentList}>
          {CONSENTS.map((c) => (
            <Checkbox key={c.id} checked={d.consents.includes(c.id)} onChange={(on) => toggle(c.id, on)} title={c.title} desc={c.desc} />
          ))}
        </div>
        {errors.consents ? (
          <p className={s.fieldError} role="alert" data-error-anchor tabIndex={-1}>
            {errors.consents}
          </p>
        ) : null}
      </fieldset>
      <div className={s.signRow}>
        <TextField
          id="ll-sign"
          label="Sign by typing your full name"
          autoComplete="off"
          className={s.signField}
          value={d.signature}
          onChange={(e) => set({ signature: e.target.value })}
          error={errors.signature}
          hint={d.first || d.last ? `Type it exactly as on step 1: ${d.first} ${d.last}`.trim() : "Type it exactly as on step 1."}
        />
        <p className={s.signDate}>
          <span className={s.fieldLabel}>Date</span>
          <span>{dateLongFmt(new Date())}</span>
        </p>
      </div>
    </div>
  );
}

function StepReview({ d, edit }: { d: LifelineDraft; edit: (n: number) => void }) {
  const income = parseIncome(d.income);
  const docsMissing = d.docsLater || !d.proofDocs.length || !d.idDocs.length;
  const section = (n: number, title: string, rows: { label: ReactNode; value: ReactNode }[]) => (
    <section className={s.reviewSection} aria-labelledby={`rv-${n}`}>
      <div className={s.reviewHead}>
        <h4 id={`rv-${n}`}>{title}</h4>
        <Button variant="link" onClick={() => edit(n)} aria-label={`Edit ${title.toLowerCase()}`}>
          Edit
        </Button>
      </div>
      <DataList rows={rows} />
    </section>
  );
  return (
    <div className={s.review}>
      {section(0, "About you", [
        { label: "Name", value: `${d.first} ${d.last}` },
        { label: "Date of birth", value: d.dob },
        { label: d.idType === "ssn" ? "SSN" : "Tribal ID", value: d.idType === "ssn" ? `Ending ${d.ssn4}` : d.tribalId },
        { label: "Email", value: d.email },
        { label: "Phone", value: fmtPhone(d.phone) },
      ])}
      {section(1, "Address", [
        { label: "Home", value: [d.address1, d.address2].filter(Boolean).join(", ") },
        { label: "City", value: `${d.city}, ${d.state} ${d.zip}` },
        { label: "Temporary", value: d.temporary ? "Yes — we'll check in regularly" : "No" },
      ])}
      {section(2, "Household", [
        { label: "People", value: d.householdSize },
        {
          label: "Lifeline at this address",
          value: d.otherLifeline === "no" ? "No one else" : d.otherLifeline === "yes" ? "Yes — separate household" : "Not sure — separate household",
        },
      ])}
      {section(
        3,
        "How you qualify",
        d.qualifyBy === "program"
          ? [{ label: "Program", value: d.programs.map((p) => PROGRAM_LABEL[p]).join(", ") }]
          : [
              { label: "By income", value: income !== null ? `${money(income)} a year` : "—" },
              { label: "State", value: STATE_NAME[d.state] ?? "—" },
            ],
      )}
      {section(4, "Documents", [
        { label: "Proof", value: d.proofDocs.length ? plural(d.proofDocs.length, "file") : "Sending later" },
        { label: "Photo ID", value: d.idDocs.length ? plural(d.idDocs.length, "file") : "Sending later" },
      ])}
      {section(5, "Consent", [
        { label: "Statements", value: `${d.consents.length} of ${CONSENTS.length} confirmed` },
        { label: "Signed", value: d.signature },
      ])}
      {docsMissing ? (
        <Status tone="warn">
          Documents aren&rsquo;t attached, so your application will be saved as <strong>Needs documents</strong>. You can send them later.
        </Status>
      ) : (
        <Status>
          Ready to send. You&rsquo;ll get a reference number straight away. <Tag>Free to apply</Tag>
        </Status>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Confirmation slot */


function ConfirmationSlot({
  id,
  headingRef,
  onNew,
  onCheckStatus,
}: {
  id: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onNew: () => void;
  onCheckStatus: (ref: string, email: string) => void;
}) {
  const app = useDemo().lifeline.find((a) => a.id === id);
  if (!app) {
    return (
      <Panel tone="mint">
        <p>That application is no longer on this device (the demo may have been reset).</p>
        <Button variant="primary" onClick={onNew}>
          Start a new application
        </Button>
      </Panel>
    );
  }
  return <LifelineConfirmation app={app} headingRef={headingRef} onNew={onNew} onCheckStatus={() => onCheckStatus(app.ref, app.email)} />;
}
