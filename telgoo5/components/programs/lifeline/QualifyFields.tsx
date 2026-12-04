"use client";
import { Checkbox, Segmented, Stepper, TextField } from "@/components/ui";
import { money } from "@/lib/format";
import { MAX_HOUSEHOLD, PROGRAMS, incomeInput, sampleThreshold, type QualifyBy } from "@/lib/programs/lifeline";
import s from "./lifeline.module.css";

export interface QualifyValue {
  by: QualifyBy;
  programs: string[];
  householdSize: number;
  income: string;
}

/**
 * "Qualify by program OR by income" — the same fields power the instant
 * checker and step 4 of the application, so both always agree.
 */
export function QualifyFields({
  value,
  onChange,
  state,
  errors,
  sizeEditable = true,
  idPrefix,
}: {
  value: QualifyValue;
  onChange: (patch: Partial<QualifyValue>) => void;
  state: string;
  errors?: { programs?: string; income?: string };
  /** In the application, household size is set on the Household step. */
  sizeEditable?: boolean;
  idPrefix: string;
}) {
  const threshold = sampleThreshold(value.householdSize, state);
  const toggle = (id: string, on: boolean) =>
    onChange({ programs: on ? [...value.programs.filter((p) => p !== id), id] : value.programs.filter((p) => p !== id) });

  return (
    <div className={s.qualify}>
      <div className={s.qualifyBy}>
        <p className={s.fieldLabel} id={`${idPrefix}-by`}>
          How does your household qualify?
        </p>
        <Segmented
          label="How does your household qualify?"
          value={value.by}
          onChange={(by) => onChange({ by })}
          options={[
            { value: "program", label: "Through a program" },
            { value: "income", label: "By income" },
          ]}
        />
      </div>

      {value.by === "program" ? (
        <fieldset className={s.programSet} aria-describedby={errors?.programs ? `${idPrefix}-programs-err` : undefined}>
          <legend className={s.fieldLabel}>Does anyone in your household take part in any of these?</legend>
          <div className={s.programGrid}>
            {PROGRAMS.map((p) => (
              <Checkbox key={p.id} checked={value.programs.includes(p.id)} onChange={(on) => toggle(p.id, on)} title={p.label} desc={p.desc} />
            ))}
          </div>
          {errors?.programs ? (
            <p className={s.fieldError} id={`${idPrefix}-programs-err`} role="alert">
              {errors.programs}
            </p>
          ) : null}
        </fieldset>
      ) : (
        <div className={s.incomeGrid}>
          <div className={s.sizeField}>
            <p className={s.fieldLabel} id={`${idPrefix}-size`}>
              People in your household
            </p>
            {sizeEditable ? (
              <Stepper label="People in household" value={value.householdSize} min={1} max={MAX_HOUSEHOLD} onChange={(n) => onChange({ householdSize: n })} />
            ) : (
              <p className={s.sizeFixed}>
                <span className="tnum">{value.householdSize}</span> {value.householdSize === 1 ? "person" : "people"}
              </p>
            )}
            <p className={s.fieldHint}>Count yourself, plus anyone you share income and costs with.</p>
          </div>
          <TextField
            id={`${idPrefix}-income`}
            label="Total household income per year, before taxes"
            inputMode="numeric"
            autoComplete="off"
            placeholder="e.g. 28,500"
            value={value.income}
            onChange={(e) => onChange({ income: incomeInput(e.target.value) })}
            error={errors?.income}
            hint={
              <>
                Sample limit for {value.householdSize} {value.householdSize === 1 ? "person" : "people"}:{" "}
                <strong className="tnum">{money(threshold)}</strong> a year
              </>
            }
          />
        </div>
      )}
    </div>
  );
}
