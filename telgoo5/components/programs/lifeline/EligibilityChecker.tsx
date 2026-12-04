"use client";
import { useState } from "react";
import { Button, Icon, Panel, Sample, SelectField, TestValue } from "@/components/ui";
import { money } from "@/lib/format";
import { STATE_NAME, US_STATES, checkEligibility, sampleStateNote, type QualifyBy } from "@/lib/programs/lifeline";
import { QualifyFields, type QualifyValue } from "./QualifyFields";
import s from "./lifeline.module.css";

export interface CheckerAnswers extends QualifyValue {
  state: string;
}

/** Instant eligibility check. No submit: the result updates as you answer. */
export function EligibilityChecker({ onApply }: { onApply: (a: CheckerAnswers) => void }) {
  const [a, setA] = useState<CheckerAnswers>({ by: "program", programs: [], householdSize: 1, income: "", state: "" });
  const patch = (p: Partial<CheckerAnswers>) => setA((cur) => ({ ...cur, ...p }));
  const result = checkEligibility({ ...a });
  const stateNote = a.by === "income" ? sampleStateNote(a.state) : null;

  return (
    <div className={s.checker}>
      <Panel tone="card" className={s.checkerInputs}>
        <div className={s.checkerTop}>
          <SelectField
            id="chk-state"
            label="Where do you live?"
            value={a.state}
            onChange={(e) => patch({ state: e.target.value })}
            placeholder="Choose a state"
            options={US_STATES}
            action={
              <span className={s.testRow}>
                <TestValue label="Use test answers" onUse={() => setA({ by: "program", programs: ["snap"], householdSize: 3, income: "", state: "TX" })} />
                <TestValue
                  label="Try an over-limit income"
                  onUse={() => setA({ by: "income", programs: [], householdSize: 2, income: "58,000", state: "TX" })}
                />
              </span>
            }
          />
        </div>
        <QualifyFields idPrefix="chk" value={a} onChange={patch} state={a.state} />
      </Panel>

      <Panel tone="mint" className={s.checkerResult} aria-live="polite" aria-atomic="true">
        <ResultCard
          answers={a}
          kind={result.kind}
          message={result.message}
          threshold={"threshold" in result ? result.threshold : undefined}
          onApply={() => onApply(a)}
          onSwitch={(by) => patch({ by })}
        />
        {stateNote ? <p className={s.resultFoot}>{stateNote}</p> : null}
      </Panel>
    </div>
  );
}

function ResultCard({
  answers,
  kind,
  message,
  threshold,
  onApply,
  onSwitch,
}: {
  answers: CheckerAnswers;
  kind: "incomplete" | "likely" | "unlikely";
  message: string;
  threshold?: number;
  onApply: () => void;
  onSwitch: (by: QualifyBy) => void;
}) {
  if (kind === "incomplete") {
    return (
      <div className={s.result} data-kind="incomplete">
        <span className={s.resultIcon} aria-hidden>
          <Icon name="question" size={22} />
        </span>
        <p className={s.resultKicker}>Your result</p>
        <p className={s.resultTitle}>Answer two quick questions</p>
        <p className={s.resultBody}>{message}</p>
      </div>
    );
  }
  if (kind === "likely") {
    return (
      <div className={s.result} data-kind="likely">
        <span className={s.resultIcon} aria-hidden>
          <Icon name="check" size={22} strokeWidth={2.25} />
        </span>
        <p className={s.resultKicker}>Your result · {STATE_NAME[answers.state]}</p>
        <p className={s.resultTitle}>You&rsquo;re likely eligible</p>
        <p className={s.resultBody}>
          {message}
          {threshold ? (
            <>
              {" "}
              Sample limit: <strong className="tnum">{money(threshold)}</strong> a year. <Sample />
            </>
          ) : null}
        </p>
        <p className={s.resultNext}>
          <strong>Next step:</strong> apply now. The National Verifier makes the final decision, usually within a few days.
        </p>
        <Button variant="accent" icon="arrowRight" onClick={onApply}>
          Apply with these answers
        </Button>
      </div>
    );
  }
  return (
    <div className={s.result} data-kind="unlikely">
      <span className={s.resultIcon} aria-hidden>
        <Icon name="alert" size={22} />
      </span>
      <p className={s.resultKicker}>Your result · {STATE_NAME[answers.state]}</p>
      <p className={s.resultTitle}>Probably not, by income</p>
      <p className={s.resultBody}>
        {message}
        {threshold ? (
          <>
            {" "}
            Sample limit: <strong className="tnum">{money(threshold)}</strong> a year. <Sample />
          </>
        ) : null}
      </p>
      <p className={s.resultNext}>
        <strong>Next step:</strong> if anyone in your household gets SNAP, Medicaid, SSI or another listed program, you can qualify that way
        instead — income doesn&rsquo;t matter then.
      </p>
      <div className={s.resultActions}>
        <Button variant="secondary" size="sm" onClick={() => onSwitch("program")}>
          Check by program
        </Button>
        <Button variant="link" onClick={onApply}>
          Apply anyway
        </Button>
      </div>
    </div>
  );
}
