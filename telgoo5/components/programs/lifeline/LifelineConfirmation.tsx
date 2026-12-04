"use client";
import { useState, type RefObject } from "react";
import { Button, DataList, Icon, Panel, Sample, Tag } from "@/components/ui";
import { Illo, SignalRings } from "@/components/viz";
import type { LifelineApp } from "@/lib/store";
import { date, money } from "@/lib/format";
import { nextSteps } from "@/lib/programs/lifeline";
import s from "./lifeline.module.css";

export function statusLabel(st: LifelineApp["status"]): string {
  return st === "approved" ? "Approved" : st === "needs-documents" ? "Needs documents" : "Submitted";
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** The page's one signature moment: rings breathe behind a shield that draws itself in. */
export function LifelineConfirmation({
  app,
  headingRef,
  onNew,
  onCheckStatus,
}: {
  app: LifelineApp;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onNew: () => void;
  onCheckStatus: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const steps = nextSteps(app.status);
  return (
    <Panel tone="card" raised className={s.confirm}>
      <div className={s.confirmArt} aria-hidden>
        <SignalRings className={s.confirmRings} core={false} />
        <Illo name="shield" className={s.confirmShield} />
      </div>

      <div className={s.confirmMain}>
        <p className="kicker">Application sent</p>
        <h3 className={s.confirmTitle} ref={headingRef} tabIndex={-1}>
          Thank you, <span className="hl">{app.first}</span>. You&rsquo;re in the queue.
        </h3>
        <div className={s.refRow}>
          <div>
            <p className={s.refLabel}>Your reference</p>
            <p className={`${s.refValue} tnum`}>{app.ref}</p>
          </div>
          <Button
            variant="quiet"
            size="sm"
            iconLeft={copied ? "check" : "copy"}
            onClick={async () => {
              setCopied(await copyText(app.ref));
              window.setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
          <span className="visually-hidden" aria-live="polite">
            {copied ? "Reference copied" : ""}
          </span>
        </div>
        <DataList
          rows={[
            { label: "Status", value: <Tag tone={app.status === "needs-documents" ? "warn" : "accent"} dot>{statusLabel(app.status)}</Tag> },
            { label: "Submitted", value: date(app.createdAt) },
            {
              label: "Qualifying by",
              value: app.qualifyBy === "program" ? app.program : `Income · ${money(app.annualIncome ?? 0)} a year`,
            },
            { label: "Confirmation sent to", value: app.email },
            ...(app.agentId ? [{ label: "Entered by", value: `Agent ${app.agentId}` }] : []),
          ]}
        />
      </div>

      <div className={s.confirmNext}>
        <h4 className={s.nextTitle}>
          What happens next <Sample>Sample timings</Sample>
        </h4>
        <ol className={s.timeline}>
          {steps.map((st, i) => (
            <li key={st.title} className={s.tlItem} data-done={i === 0 || undefined}>
              <span className={s.tlDot} aria-hidden>
                {i === 0 ? <Icon name="check" size={14} strokeWidth={2.5} /> : null}
              </span>
              <span className={s.tlBody}>
                <span className={s.tlTitle}>
                  {st.title} <span className={s.tlWhen}>{st.when}</span>
                </span>
                <span className={s.tlDesc}>{st.desc}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className={s.confirmActions}>
          <Button variant="primary" icon="arrowRight" onClick={onCheckStatus}>
            Check status
          </Button>
          <Button variant="secondary" onClick={onNew}>
            Start another application
          </Button>
        </div>
      </div>
    </Panel>
  );
}
