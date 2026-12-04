"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Button, DataList, Panel, Sample, Status, Tag, TestValue, TextField } from "@/components/ui";
import { StepRail } from "@/components/viz";
import { update, useDemo, useHydrated } from "@/lib/store";
import { date } from "@/lib/format";
import { emailError } from "@/lib/validate";
import { statusLabel } from "./LifelineConfirmation";
import s from "./lifeline.module.css";

/** Look up an application by reference + email, straight from demo state. */
export function StatusLookup({ prefill }: { prefill?: { ref: string; email: string; n: number } | null }) {
  const demo = useDemo();
  const hydrated = useHydrated();
  const [ref, setRef] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ ref?: string; email?: string }>({});
  const [foundId, setFoundId] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const latest = hydrated ? demo.lifeline[0] : undefined;

  // Live from state, so "Simulate approval" shows immediately.
  const app = foundId ? demo.lifeline.find((a) => a.id === foundId) : undefined;

  const lookup = (r: string, e: string) => {
    const errs: { ref?: string; email?: string } = {};
    if (!/^LL-[A-Z0-9]{4}-[A-Z0-9]{2}$/i.test(r.trim())) errs.ref = "References look like LL-7K3Q-92.";
    const em = emailError(e);
    if (em) errs.email = em;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const hit = demo.lifeline.find((a) => a.ref.toUpperCase() === r.trim().toUpperCase() && a.email.toLowerCase() === e.trim().toLowerCase());
    setFoundId(hit?.id ?? null);
    setNotFound(!hit);
  };

  useEffect(() => {
    if (!prefill) return;
    setRef(prefill.ref);
    setEmail(prefill.email);
    lookup(prefill.ref, prefill.email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill?.n]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    lookup(ref, email);
  };

  const setStatus = (status: "approved" | "submitted") => {
    if (!app) return;
    update((x) => ({ ...x, lifeline: x.lifeline.map((a) => (a.id === app.id ? { ...a, status } : a)) }));
  };

  const stage = !app ? 0 : app.status === "approved" ? 3 : app.status === "needs-documents" ? 0 : 1;

  return (
    <div className={s.statusGrid}>
      <Panel tone="mint" as="form" onSubmit={onSubmit} noValidate className={s.statusForm} aria-label="Check application status">
        <TextField
          id="st-ref"
          label="Reference number"
          mono
          autoComplete="off"
          placeholder="LL-XXXX-XX"
          value={ref}
          onChange={(e) => setRef(e.target.value.toUpperCase())}
          error={errors.ref}
          action={
            <TestValue
              label={latest ? "Use my latest application" : "Submit an application first"}
              disabled={!latest}
              onUse={() => {
                if (!latest) return;
                setRef(latest.ref);
                setEmail(latest.email);
                lookup(latest.ref, latest.email);
              }}
            />
          }
        />
        <TextField
          id="st-email"
          label="Email on the application"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <Button type="submit" variant="primary" icon="arrowRight">
          Check status
        </Button>
      </Panel>

      <Panel tone="card" className={s.statusResult} aria-live="polite">
        {app ? (
          <div className={s.stack}>
            <div className={s.statusHead}>
              <div>
                <p className="kicker">Application {app.ref}</p>
                <p className={s.statusName}>
                  {app.first} {app.last.slice(0, 1)}.
                </p>
              </div>
              <Tag tone={app.status === "approved" ? "solid" : app.status === "needs-documents" ? "warn" : "accent"} dot>
                {statusLabel(app.status)}
              </Tag>
            </div>
            <StepRail steps={["Received", "Checking", "Decision"]} current={stage} label="Application status" />
            {app.status === "approved" ? (
              <Status tone="success">
                <strong>Approved.</strong> Your Lifeline benefit is ready. Pick eSIM for same-day service, or we&rsquo;ll post a free SIM card.
              </Status>
            ) : app.status === "needs-documents" ? (
              <Status tone="warn">
                <strong>We need your documents.</strong> Send proof that you qualify and a photo ID so the National Verifier can check your application.
              </Status>
            ) : (
              <Status>
                <strong>Being checked.</strong> The National Verifier usually decides within a few business days. <Sample>Sample timing</Sample>
              </Status>
            )}
            <DataList
              rows={[
                { label: "Submitted", value: date(app.createdAt) },
                { label: "Qualifying by", value: app.qualifyBy === "program" ? (app.program ?? "Program") : "Income" },
                { label: "Household", value: `${app.householdSize} ${app.householdSize === 1 ? "person" : "people"}` },
                ...(app.agentId ? [{ label: "Entered by", value: `Agent ${app.agentId}` }] : []),
              ]}
            />
            <div className={s.demoControls}>
              <span className={s.demoLabel}>Demo controls</span>
              {app.status === "needs-documents" ? (
                <Button variant="quiet" size="sm" onClick={() => setStatus("submitted")}>
                  Simulate documents received
                </Button>
              ) : null}
              {app.status !== "approved" ? (
                <Button variant="accent" size="sm" icon="check" onClick={() => setStatus("approved")}>
                  Simulate approval
                </Button>
              ) : (
                <Button variant="primary" size="sm" href="/activate" icon="arrowRight">
                  Activate service
                </Button>
              )}
            </div>
          </div>
        ) : notFound ? (
          <Status tone="error">
            We couldn&rsquo;t find an application with that reference and email. Check both — the reference is in your confirmation email.
          </Status>
        ) : (
          <div className={s.statusEmpty}>
            <p className={s.statusName}>Your status shows here</p>
            <p className={s.fieldHint}>Enter the reference from your confirmation (it starts with LL) and the email you applied with.</p>
          </div>
        )}
      </Panel>
    </div>
  );
}
