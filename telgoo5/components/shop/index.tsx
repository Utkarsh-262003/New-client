"use client";
/**
 * Shop building blocks shared by /plans, /cart, /checkout and the confirmation page.
 * Built on the kit in components/ui — these only add shop-specific layouts.
 */
import { useId, type ReactNode } from "react";
import { Icon, Segmented, Switch } from "@/components/ui";
import { ADDONS, PLANS, TERMS, type AddonId, type PlanId, type Term } from "@/lib/data/plans";
import { AUTOPAY_CREDIT } from "@/lib/data/plans";
import { money } from "@/lib/format";
import { addonBlocked, toggleAddon } from "@/lib/shop";
import s from "./shop.module.css";

export { LineNetwork, type NetLine } from "./LineNetwork";
export { SampleQr, ConfirmMark } from "./Visuals";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ PlanTiles */

/** Four plan tiles as a native radio group (arrow keys move between plans). */
export function PlanTiles({
  legend,
  name,
  value,
  onChange,
  hideLegend,
}: {
  legend: ReactNode;
  name: string;
  value: PlanId;
  onChange: (id: PlanId) => void;
  hideLegend?: boolean;
}) {
  return (
    <fieldset className={s.fieldset}>
      <legend className={cx(s.legend, hideLegend && "visually-hidden")}>{legend}</legend>
      <div className={s.tilesWrap}>
        <div className={s.tiles}>
          {PLANS.map((p) => (
            <label key={p.id} className={s.tile}>
              <input
                type="radio"
                name={name}
                value={p.id}
                checked={value === p.id}
                onChange={() => onChange(p.id)}
                className={s.tileInput}
              />
              <span className={s.tileTop}>
                <span className={s.tileName}>{p.name}</span>
                <span className={s.tileCheck} aria-hidden>
                  <Icon name="check" size={12} strokeWidth={3} />
                </span>
              </span>
              <span className={cx(s.tilePrice, "tnum")}>
                {money(p.price)}
                <span className={s.tilePer}>/mo</span>
              </span>
              <span className={s.tileMeta}>
                {p.data} data
                <span className={s.tileMetaSep} aria-hidden>
                  ·
                </span>
                {p.hotspotGb ? `${p.hotspot} hotspot` : "No hotspot"}
              </span>
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  );
}

/* ------------------------------------------------------------------ AddonChips */

/** Add-on toggles as checkbox chips. Hotspot is disabled (with the reason shown) on Lite. */
export function AddonChips({
  planId,
  value,
  onChange,
  legend = "Add-ons",
  hideLegend,
}: {
  planId: PlanId;
  value: AddonId[];
  onChange: (next: AddonId[]) => void;
  legend?: ReactNode;
  hideLegend?: boolean;
}) {
  const uid = useId();
  return (
    <fieldset className={s.fieldset}>
      <legend className={cx(s.legend, hideLegend && "visually-hidden")}>{legend}</legend>
      <div className={s.chips}>
        {ADDONS.map((a) => {
          const blocked = addonBlocked(a.id, planId);
          const checked = value.includes(a.id) && !blocked;
          const descId = `${uid}-${a.id}`;
          return (
            <label key={a.id} className={s.chip} data-disabled={blocked ? true : undefined}>
              <input
                type="checkbox"
                className={s.chipInput}
                checked={checked}
                disabled={Boolean(blocked)}
                onChange={(e) => onChange(toggleAddon(value, a.id, e.target.checked))}
                aria-describedby={blocked ? descId : undefined}
              />
              <span className={s.chipMark} aria-hidden>
                <Icon name="check" size={11} strokeWidth={3} />
              </span>
              <span className={s.chipName}>{a.name}</span>
              <span className={cx(s.chipPrice, "tnum")}>
                {blocked ? (
                  <span id={descId}>Not on Lite</span>
                ) : a.kind === "recurring" ? (
                  `+${money(a.price)}/mo`
                ) : (
                  `${money(a.price)} once`
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ------------------------------------------------------------------ TermControl */

export function termLabel(term: Term): string {
  return TERMS.find((t) => t.months === term)?.label ?? "Monthly";
}

/** Prepay term chips + autopay switch, with the reason autopay is off for prepaid terms. */
export function TermControl({
  term,
  autopay,
  onTerm,
  onAutopay,
  lineCount,
}: {
  term: Term;
  autopay: boolean;
  onTerm: (t: Term) => void;
  onAutopay: (v: boolean) => void;
  lineCount: number;
}) {
  const monthly = term === 1;
  return (
    <div className={s.termControl}>
      <div className={s.termGroup}>
        <p className={s.legend} id="term-label">
          How often you pay
        </p>
        <Segmented<Term>
          label="How often you pay"
          value={term}
          onChange={onTerm}
          options={TERMS.map((t) => ({
            value: t.months,
            label: t.label,
            sub: t.discount ? `Save ${Math.round(t.discount * 100)}%` : "No commitment",
          }))}
        />
      </div>
      <div className={s.autopay}>
        <Switch
          label="Autopay"
          checked={monthly && autopay}
          onChange={onAutopay}
          disabled={!monthly}
          hint={
            monthly
              ? `${money(AUTOPAY_CREDIT)} off each line every month${lineCount > 1 ? ` (${money(AUTOPAY_CREDIT * lineCount)} for ${lineCount} lines)` : ""}. Renews from your card on file.`
              : `Not available on a ${termLabel(term).toLowerCase()} term: you pay once, up front, and the prepay discount replaces the autopay credit.`
          }
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Small bits */

/** A small round line badge: the same mark as the nodes in the plan builder's network. */
export function LineBadge({ n, muted }: { n: number; muted?: boolean }) {
  return (
    <span className={cx(s.lineBadge, muted && s.lineBadgeMuted, "tnum")} aria-hidden>
      {n}
    </span>
  );
}
