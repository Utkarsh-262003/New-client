/**
 * Shop helpers shared by /plans, /cart, /checkout and the confirmation page.
 * Pure functions only. Plan facts below are SAMPLE data derived from lib/data/plans.
 */
import { ADDONS, MAX_LINES, PLANS, PLAN_BY_ID, type AddonId, type PlanId, type Term } from "@/lib/data/plans";
import type { Cart, CartLine, PortIn } from "@/lib/store";
import { digits } from "@/lib/format";
import { phoneError } from "@/lib/validate";

export { MAX_LINES };

export const PLAN_IDS: PlanId[] = PLANS.map((p) => p.id);

export function isPlanId(v: unknown): v is PlanId {
  return typeof v === "string" && (PLAN_IDS as string[]).includes(v);
}

export function isTerm(v: unknown): v is Term {
  return v === 1 || v === 3 || v === 6 || v === 12;
}

/* ------------------------------------------------------------------ Add-on rules */

/** Why an add-on can't go on a plan, or null when it can. */
export function addonBlocked(addon: AddonId, planId: PlanId): string | null {
  if (addon === "hotspot10" && PLAN_BY_ID[planId].hotspotGb === 0) return "Lite has no hotspot to add to.";
  return null;
}

/** Drops add-ons that don't fit the plan (e.g. hotspot on Lite) and keeps catalogue order. */
export function sanitizeAddons(planId: PlanId, addons: AddonId[]): AddonId[] {
  return ADDONS.map((a) => a.id).filter((id) => addons.includes(id) && !addonBlocked(id, planId));
}

export function toggleAddon(addons: AddonId[], id: AddonId, on: boolean): AddonId[] {
  const next = on ? [...addons, id] : addons.filter((a) => a !== id);
  return ADDONS.map((a) => a.id).filter((a) => next.includes(a));
}

/* ------------------------------------------------------------------ Plan facts for the comparison */

export interface PlanFacts {
  video: string;
  afterCap: string;
  rollover: string;
  canadaMexico: string;
  multiLine: string;
  perGb: string;
}

export const PLAN_FACTS: Record<PlanId, PlanFacts> = {
  lite: {
    video: "SD · 480p",
    afterCap: "Data pauses",
    rollover: "—",
    canadaMexico: "—",
    multiLine: "Not discounted",
    perGb: "$3.33",
  },
  daily: {
    video: "SD · 480p",
    afterCap: "Slows to 256 kbps",
    rollover: "1 month, up to 12 GB",
    canadaMexico: "—",
    multiLine: "Discounted",
    perGb: "$1.67",
  },
  plus: {
    video: "HD · 1080p",
    afterCap: "Slows to 512 kbps",
    rollover: "1 month",
    canadaMexico: "—",
    multiLine: "Discounted",
    perGb: "$1.00",
  },
  unlimited: {
    video: "4K · 2160p",
    afterCap: "60 GB priority, then may slow in congestion",
    rollover: "Not needed",
    canadaMexico: "Talk, text & 5 GB",
    multiLine: "Discounted",
    perGb: "—",
  },
};

/* ------------------------------------------------------------------ Usage helper */

export type Usage = "wifi" | "some" | "heavy" | "internet";

export const USAGE_OPTIONS: { value: Usage; label: string }[] = [
  { value: "wifi", label: "Mostly Wi‑Fi" },
  { value: "some", label: "Some streaming" },
  { value: "heavy", label: "Heavy streaming" },
  { value: "internet", label: "Phone is my internet" },
];

export const USAGE_PICK: Record<Usage, { planId: PlanId; reason: string }> = {
  wifi: {
    planId: "lite",
    reason: "You're on Wi‑Fi at home and work, so 3 GB covers maps and messages in between. If you run out, a 2 GB top-up is $5.",
  },
  some: {
    planId: "daily",
    reason: "12 GB is roughly an hour of music and a few short videos a day on mobile data, and unused data rolls over once.",
  },
  heavy: {
    planId: "plus",
    reason: "30 GB with HD video handles daily video calls and an evening of streaming, plus 10 GB of hotspot for a laptop.",
  },
  internet: {
    planId: "unlimited",
    reason: "No cap to watch, 25 GB of hotspot for your laptop, and Canada & Mexico included for trips across the border.",
  },
};

/* ------------------------------------------------------------------ Cart line checks */

export interface LineIssue {
  field: "number" | "carrier" | "account" | "pin" | "areaCode";
  message: string;
}

export const CARRIERS = ["AT&T", "T-Mobile", "Verizon", "Other carrier"];

export function areaCodeError(v: string | undefined): string | null {
  const d = (v ?? "").trim();
  if (!d) return null; // optional
  if (!/^\d{3}$/.test(d)) return "An area code is 3 digits.";
  if (d[0] === "0" || d[0] === "1") return "US area codes start with 2–9.";
  return null;
}

export function portIssues(line: CartLine): LineIssue[] {
  if (line.numberMode !== "port") {
    const ac = areaCodeError(line.areaCode);
    return ac ? [{ field: "areaCode", message: ac }] : [];
  }
  const p: Partial<PortIn> = line.port ?? {};
  const out: LineIssue[] = [];
  const pe = phoneError(p.number ?? "");
  if (pe) out.push({ field: "number", message: pe });
  if (!p.carrier) out.push({ field: "carrier", message: "Choose the carrier you're leaving." });
  const acct = digits(p.account ?? "");
  if (!acct) out.push({ field: "account", message: "Enter your account number with that carrier." });
  else if (acct.length < 4 || acct.length > 20) out.push({ field: "account", message: "Account numbers are usually 4 to 20 digits." });
  const pin = (p.pin ?? "").trim();
  if (!pin) out.push({ field: "pin", message: "Enter the number transfer PIN." });
  else if (!/^\d{4,10}$/.test(pin)) out.push({ field: "pin", message: "A transfer PIN is 4 to 10 digits." });
  return out;
}

export function needsShipping(cart: Cart): boolean {
  return cart.lines.some((l) => l.sim === "psim" || l.device?.kind === "buy");
}

export function lineSummary(line: CartLine): string {
  const parts = [PLAN_BY_ID[line.planId].name, line.sim === "esim" ? "eSIM" : "Physical SIM"];
  parts.push(line.numberMode === "port" ? "Transfer number" : "New number");
  return parts.join(" · ");
}

/* ------------------------------------------------------------------ Sample QR */

function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A decorative QR-like matrix, deterministic for a seed string. It has the
 * three finder squares so it reads as a QR code, but it encodes nothing.
 */
export function sampleQr(seed: string, size = 25): boolean[][] {
  const rand = mulberry32(fnv1a(seed));
  const m: boolean[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => rand() > 0.52));
  const finder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const ring = r === -1 || c === -1 || r === 7 || c === 7;
        const outer = r === 0 || c === 0 || r === 6 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        m[rr][cc] = !ring && (outer || inner);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);
  // Timing pattern
  for (let i = 8; i < size - 8; i++) {
    m[6][i] = i % 2 === 0;
    m[i][6] = i % 2 === 0;
  }
  return m;
}

/* ------------------------------------------------------------------ US states */

export const US_STATES: [string, string][] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
  ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"],
  ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"],
  ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"],
  ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"],
  ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"],
  ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"],
  ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"],
  ["SC", "South Carolina"], ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"],
  ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
];
