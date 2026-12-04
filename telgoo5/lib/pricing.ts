/**
 * The one pricing engine. Home calculator, plans page, cart, checkout,
 * account plan changes and the chat assistant all call quote().
 * All figures are SAMPLE pricing.
 */
import {
  ADDON_BY_ID,
  AUTOPAY_CREDIT,
  MAX_LINES,
  MULTI_LINE_DISCOUNT,
  PLAN_BY_ID,
  SAMPLE_TAX_RATE,
  TERMS,
  type AddonId,
  type PlanId,
  type Term,
} from "./data/plans";

export interface QuoteLineInput {
  planId: PlanId;
  addons?: AddonId[];
}

export interface QuoteInput {
  lines: QuoteLineInput[];
  term?: Term;
  autopay?: boolean;
}

export interface QuoteLine {
  planId: PlanId;
  planName: string;
  base: number;
  multiLine: number; // negative or 0
  autopay: number; // negative or 0
  addonsMonthly: number;
  addonsOnce: number;
  /** Monthly for this line before the term discount. */
  monthly: number;
}

export interface Quote {
  lines: QuoteLine[];
  lineCount: number;
  term: Term;
  autopay: boolean;
  baseTotal: number;
  multiLineTotal: number; // negative or 0
  autopayTotal: number; // negative or 0
  addonsMonthly: number;
  addonsOnce: number;
  /** Plan cost per month after line + autopay discounts, before term discount. */
  planMonthly: number;
  termRate: number;
  termDiscountMonthly: number; // negative or 0
  /** Effective price per month including recurring add-ons. */
  monthly: number;
  /** What a card is charged today: monthly × term + one-time add-ons. */
  dueToday: number;
  /** Sample tax estimate on dueToday. */
  taxEstimate: number;
  dueTodayWithTax: number;
  /** Monthly saved vs. paying single-line, monthly, no autopay. */
  savingsMonthly: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function quote(input: QuoteInput): Quote {
  const term: Term = input.term ?? 1;
  const autopay = Boolean(input.autopay) && term === 1;
  const lineInputs = input.lines.slice(0, MAX_LINES);
  const lineCount = lineInputs.length;
  const perLineDiscount = MULTI_LINE_DISCOUNT[Math.min(lineCount, MAX_LINES)] ?? 0;
  const termRate = TERMS.find((t) => t.months === term)?.discount ?? 0;

  const lines: QuoteLine[] = lineInputs.map((l) => {
    const plan = PLAN_BY_ID[l.planId];
    const base = plan.price;
    const multiLine = plan.multiLineEligible && lineCount > 1 ? -perLineDiscount : 0;
    const ap = autopay ? -AUTOPAY_CREDIT : 0;
    let addonsMonthly = 0;
    let addonsOnce = 0;
    for (const id of l.addons ?? []) {
      const a = ADDON_BY_ID[id];
      if (!a) continue;
      if (a.kind === "recurring") addonsMonthly += a.price;
      else addonsOnce += a.price;
    }
    return {
      planId: plan.id,
      planName: plan.name,
      base,
      multiLine,
      autopay: ap,
      addonsMonthly,
      addonsOnce,
      monthly: base + multiLine + ap + addonsMonthly,
    };
  });

  const sum = (f: (l: QuoteLine) => number) => lines.reduce((acc, l) => acc + f(l), 0);
  const baseTotal = sum((l) => l.base);
  const multiLineTotal = sum((l) => l.multiLine);
  const autopayTotal = sum((l) => l.autopay);
  const addonsMonthly = sum((l) => l.addonsMonthly);
  const addonsOnce = sum((l) => l.addonsOnce);
  const planMonthly = baseTotal + multiLineTotal + autopayTotal;
  const termDiscountMonthly = -round2(planMonthly * termRate);
  const monthly = round2(planMonthly + termDiscountMonthly + addonsMonthly);
  const dueToday = round2(monthly * term + addonsOnce);
  const taxEstimate = round2(dueToday * SAMPLE_TAX_RATE);

  return {
    lines,
    lineCount,
    term,
    autopay,
    baseTotal,
    multiLineTotal,
    autopayTotal,
    addonsMonthly,
    addonsOnce,
    planMonthly,
    termRate,
    termDiscountMonthly,
    monthly,
    dueToday,
    taxEstimate,
    dueTodayWithTax: round2(dueToday + taxEstimate),
    savingsMonthly: round2(baseTotal + addonsMonthly - monthly),
  };
}

/** Price per line for N lines all on the same plan, monthly term. */
export function perLinePrice(planId: PlanId, lines: number, autopay = false): number {
  const q = quote({ lines: Array.from({ length: Math.max(1, lines) }, () => ({ planId })), autopay });
  return round2(q.monthly / q.lineCount);
}
