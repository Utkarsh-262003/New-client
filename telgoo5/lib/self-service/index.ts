/**
 * Helpers shared by /activate, /refill and /account.
 * All money figures come from lib/pricing (SAMPLE pricing).
 */
import { MAX_LINES, PLAN_BY_ID, SAMPLE_TAX_RATE, type PlanId } from "@/lib/data/plans";

export { MAX_LINES };
import { quote } from "@/lib/pricing";
import { addDays, daysBetween, digits } from "@/lib/format";
import { cardDeclines, getExt, getState, setExt, type Account, type Line, type PaymentMethod } from "@/lib/store";
import { TEST } from "@/lib/test-values";

const round2 = (n: number) => Math.round(n * 100) / 100;

/* ------------------------------------------------------------------ Pricing in an account's context */

/**
 * Monthly price for one line, priced together with the other lines on its
 * account (multi-line discount) and the account's autopay setting.
 */
export function lineMonthly(account: Account, lineId: string, opts: { planId?: PlanId; autopay?: boolean } = {}): number {
  return lineQuote(account, lineId, opts)?.line.monthly ?? 0;
}

/**
 * Quote line for one line on an account. The target goes first so quote()'s
 * MAX_LINES cap can never drop it; the others only set the line count.
 */
export function lineQuote(account: Account, lineId: string, opts: { planId?: PlanId; autopay?: boolean } = {}) {
  const target = account.lines.find((l) => l.id === lineId);
  if (!target) return null;
  const planId = opts.planId ?? target.planId;
  const addons = planId === "lite" ? target.addons.filter((a) => a !== "hotspot10") : target.addons;
  const others = account.lines.filter((l) => l.id !== lineId).map((l) => ({ planId: l.planId, addons: l.addons }));
  const q = quote({ lines: [{ planId, addons }, ...others], autopay: opts.autopay ?? account.autopay });
  return { line: q.lines[0], lineCount: q.lineCount };
}

/** Monthly totals for a whole account (sum of per-line prices, so more than 5 lines still add up). */
export function accountTotals(account: Account) {
  const sum = (autopay: boolean) => round2(account.lines.reduce((acc, l) => acc + lineMonthly(account, l.id, { autopay }), 0));
  const withAutopay = sum(true);
  const withoutAutopay = sum(false);
  return { monthly: account.autopay ? withAutopay : withoutAutopay, withAutopay, withoutAutopay, autopaySaving: round2(withoutAutopay - withAutopay) };
}

/** Monthly price for a brand-new line joining an account (or a brand-new account). */
export function newLineMonthly(account: Account | null, planId: PlanId): number {
  const lines = [{ planId }, ...(account?.lines ?? []).map((l) => ({ planId: l.planId, addons: l.addons }))];
  const q = quote({ lines, autopay: account?.autopay ?? false });
  return q.lines[0].monthly;
}

/** Subtotal + SAMPLE tax estimate, the way receipts on this site show it. */
export function withTax(subtotal: number) {
  const tax = round2(subtotal * SAMPLE_TAX_RATE);
  return { subtotal: round2(subtotal), tax, total: round2(subtotal + tax) };
}

/** Prorated share of a monthly difference for the days left in the cycle (simple /30 model). */
export function prorate(monthlyDiff: number, daysLeftInCycle: number): number {
  const d = Math.max(1, Math.min(30, daysLeftInCycle));
  return round2((monthlyDiff * d) / 30);
}

/* ------------------------------------------------------------------ Dates */

export function daysLeft(renewsOn: string, now = new Date()): number {
  return Math.max(0, daysBetween(now, renewsOn));
}

/** Paying a renewal adds 30 days to whichever is later: today or the current renewal date. */
export function extendRenewal(renewsOn: string, days = 30): string {
  const base = new Date(renewsOn).getTime() > Date.now() ? renewsOn : new Date().toISOString();
  return addDays(base, days);
}

export function nextRenewal(account: Account): string | null {
  const dates = account.lines.map((l) => l.renewsOn).sort();
  return dates[0] ?? null;
}

/* ------------------------------------------------------------------ People & cards */

/** "Dana Okafor" → "Dana O." — what refill shows without a sign-in. */
export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? "";
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

export function cardBrand(num: string): string {
  const d = digits(num);
  if (/^4/.test(d)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^3[47]/.test(d)) return "Amex";
  if (/^6/.test(d)) return "Discover";
  return "Card";
}

export function methodLabel(m: Pick<PaymentMethod, "brand" | "last4">): string {
  return `${m.brand} •••• ${m.last4}`;
}

export interface CardDraft {
  number: string;
  expiry: string;
  cvc: string;
  zip: string;
}

export const EMPTY_CARD: CardDraft = { number: "", expiry: "", cvc: "", zip: "" };

export const DECLINE_MESSAGE =
  "Your bank declined this card. Nothing was charged. Try another card — in this demo, the test card ending 4242 always goes through.";

export { cardDeclines };

/* ------------------------------------------------------------------ Numbers & SIMs */

/** SAMPLE ZIP → area code lookup for new numbers. Falls back to 512. */
const ZIP_AREA: [string, string, string][] = [
  ["787", "512", "Austin, TX"],
  ["786", "512", "Austin, TX"],
  ["770", "713", "Houston, TX"],
  ["752", "214", "Dallas, TX"],
  ["782", "210", "San Antonio, TX"],
  ["100", "212", "New York, NY"],
  ["112", "718", "Brooklyn, NY"],
  ["606", "312", "Chicago, IL"],
  ["900", "213", "Los Angeles, CA"],
  ["941", "415", "San Francisco, CA"],
  ["331", "305", "Miami, FL"],
  ["303", "404", "Atlanta, GA"],
  ["981", "206", "Seattle, WA"],
  ["802", "303", "Denver, CO"],
  ["850", "602", "Phoenix, AZ"],
];

export function areaCodeForZip(zip: string): { areaCode: string; place: string } | null {
  const z = digits(zip);
  if (z.length < 3) return null;
  const hit = ZIP_AREA.find(([p]) => z.startsWith(p));
  return hit ? { areaCode: hit[1], place: hit[2] } : { areaCode: "512", place: "nearest available" };
}

export function areaCodeError(v: string): string | null {
  if (!v.trim()) return "Enter a 3-digit area code.";
  return /^[2-9]\d{2}$/.test(v.trim()) ? null : "Area codes are 3 digits and don't start with 0 or 1.";
}

export function numberInUse(num: string): boolean {
  const d = digits(num).slice(-10);
  return getState().accounts.some((a) => a.lines.some((l) => l.number === d));
}

/** A test ICCID no line is using yet (so the demo never gets stuck). */
export function freeTestIccid(): string {
  const used = new Set(getState().accounts.flatMap((a) => a.lines.map((l) => l.iccid)));
  return TEST.iccids.find((i) => !used.has(i)) ?? TEST.iccids[Math.floor(Math.random() * TEST.iccids.length)];
}

export function iccidInUse(iccid: string): boolean {
  const d = digits(iccid);
  return getState().accounts.some((a) => a.lines.some((l) => l.iccid === d && l.status !== "pending"));
}

/** TEST.port, nudged to a number that isn't already on Telgoo5. */
export function freeTestPort() {
  const base = TEST.port.number.slice(0, 8);
  const start = Number(TEST.port.number.slice(8));
  for (let i = 0; i < 100; i++) {
    const n = base + String((start + i) % 100).padStart(2, "0");
    if (!numberInUse(n)) return { ...TEST.port, number: n };
  }
  return { ...TEST.port };
}

export function eidError(v: string): string | null {
  const d = digits(v);
  if (!d) return null; // optional
  if (d.length !== 32) return `An EID has 32 digits — this one has ${d.length}.`;
  if (!d.startsWith("89")) return "EIDs start with 89.";
  return null;
}

export const TEST_EID = "89049032004008882600012345678901";

export function transferPinError(v: string): string | null {
  return /^\d{4,10}$/.test(v.trim()) ? null : "Transfer PINs are 4 to 10 digits.";
}

export function sixDigitPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/* ------------------------------------------------------------------ Extra persisted state (ext) */

export const EXT = {
  /** Data top-ups bought this cycle: { [lineId]: { gb, cycle } } where cycle = renewsOn at purchase. */
  topups: "self-service:topups",
  /** Scheduled downgrades: { [lineId]: { planId, at } }. */
  pendingPlan: "self-service:pendingPlan",
  /** Why a line was suspended: { [lineId]: { reason, at } }. */
  suspended: "self-service:suspended",
  /** Transfer PIN expiry: { [lineId]: iso }. */
  pinExpiry: "self-service:pinExpiry",
} as const;

export type TopupMap = Record<string, { gb: number; cycle: string }>;
export type PendingPlanMap = Record<string, { planId: PlanId; at: string }>;
export type SuspendMap = Record<string, { reason: "lost" | "stolen"; at: string }>;
export type PinExpiryMap = Record<string, string>;

export function readExt<T>(ext: Record<string, unknown>, key: string, fallback: T): T {
  return (ext[key] as T) ?? fallback;
}

export function addTopup(line: Line, gb = 2): void {
  const map = getExt<TopupMap>(EXT.topups, {});
  const cur = map[line.id];
  const base = cur && cur.cycle === line.renewsOn ? cur.gb : 0;
  setExt<TopupMap>(EXT.topups, { ...map, [line.id]: { gb: base + gb, cycle: line.renewsOn } });
}

export function topupFor(ext: Record<string, unknown>, line: Line): number {
  const t = readExt<TopupMap>(ext, EXT.topups, {})[line.id];
  return t && t.cycle === line.renewsOn ? t.gb : 0;
}

export function patchExtMap<T>(key: string, id: string, value: T | null): void {
  const map = { ...getExt<Record<string, T>>(key, {}) };
  if (value === null) delete map[id];
  else map[id] = value;
  setExt(key, map);
}

/* ------------------------------------------------------------------ Allowances */

export function dataAllowance(line: Line, ext: Record<string, unknown>): number {
  const plan = PLAN_BY_ID[line.planId];
  return plan.dataGb + topupFor(ext, line);
}

export function hotspotAllowance(line: Line): number {
  const plan = PLAN_BY_ID[line.planId];
  if (plan.hotspotGb === 0) return 0;
  return plan.hotspotGb + (line.addons.includes("hotspot10") ? 10 : 0);
}

export const PRIORITY_GB = 60;
