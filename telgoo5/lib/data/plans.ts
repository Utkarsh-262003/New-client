/**
 * SAMPLE DATA. Plan names, allowances and prices are illustrative for the
 * Telgoo5 demo and are not an offer.
 */

export type PlanId = "lite" | "daily" | "plus" | "unlimited";

export interface Plan {
  id: PlanId;
  name: string;
  /** Monthly price for one line, before any discount. */
  price: number;
  /** Display string for high-speed data. */
  data: string;
  /** Numeric GB for comparisons; Infinity for unlimited. */
  dataGb: number;
  hotspot: string;
  hotspotGb: number;
  /** One line describing who it suits. */
  forWho: string;
  includes: string[];
  /** Conditions shown as margin notes, never hidden. */
  notes: string[];
  /** Whether the multi-line discount applies. */
  multiLineEligible: boolean;
  highlight?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: "lite",
    name: "Lite",
    price: 10,
    data: "3 GB",
    dataGb: 3,
    hotspot: "Not included",
    hotspotGb: 0,
    forWho: "A backup line, a kid's first phone, mostly Wi‑Fi.",
    includes: ["Unlimited talk & text", "3 GB 5G/4G LTE data", "Wi‑Fi calling", "Voicemail & caller ID"],
    notes: ["After 3 GB, data pauses until renewal or a top-up. Talk and text keep working."],
    multiLineEligible: false,
  },
  {
    id: "daily",
    name: "Daily",
    price: 20,
    data: "12 GB",
    dataGb: 12,
    hotspot: "5 GB",
    hotspotGb: 5,
    forWho: "Maps, messages, music on the commute.",
    includes: ["Unlimited talk & text", "12 GB 5G/4G LTE data", "5 GB hotspot", "Wi‑Fi calling", "Data rollover, 1 month"],
    notes: ["After 12 GB, speeds slow to 256 kbps until renewal.", "Unused high-speed data rolls over once, up to 12 GB."],
    multiLineEligible: true,
  },
  {
    id: "plus",
    name: "Plus",
    price: 30,
    data: "30 GB",
    dataGb: 30,
    hotspot: "10 GB",
    hotspotGb: 10,
    forWho: "Video calls, streaming, the occasional hotspot.",
    includes: ["Unlimited talk & text", "30 GB 5G/4G LTE data", "10 GB hotspot", "Wi‑Fi calling", "Data rollover, 1 month", "HD video"],
    notes: ["After 30 GB, speeds slow to 512 kbps until renewal.", "Video streams at up to 1080p."],
    multiLineEligible: true,
    highlight: true,
  },
  {
    id: "unlimited",
    name: "Unlimited",
    price: 45,
    data: "Unlimited",
    dataGb: Number.POSITIVE_INFINITY,
    hotspot: "25 GB",
    hotspotGb: 25,
    forWho: "Phone-as-internet. Travel to Canada and Mexico.",
    includes: [
      "Unlimited talk & text",
      "Unlimited 5G/4G LTE data",
      "60 GB priority data",
      "25 GB hotspot",
      "Canada & Mexico talk, text, 5 GB",
      "Wi‑Fi calling",
      "4K video",
    ],
    notes: [
      "After 60 GB in a month, data may be slowed during congestion. It is never cut off.",
      "Canada & Mexico use is for travel, not a permanent address.",
    ],
    multiLineEligible: true,
  },
];

export const PLAN_BY_ID: Record<PlanId, Plan> = Object.fromEntries(PLANS.map((p) => [p.id, p])) as Record<PlanId, Plan>;

export function getPlan(id: string): Plan | undefined {
  return PLAN_BY_ID[id as PlanId];
}

/** Multi-line discount per eligible line, by total lines on the order. */
export const MULTI_LINE_DISCOUNT: Record<number, number> = { 1: 0, 2: 3, 3: 5, 4: 6, 5: 7 };
export const MAX_LINES = 5;

/** Prepay terms. Discount applies to the monthly subtotal after line discounts. */
export type Term = 1 | 3 | 6 | 12;
export const TERMS: { months: Term; label: string; discount: number }[] = [
  { months: 1, label: "Monthly", discount: 0 },
  { months: 3, label: "3 months", discount: 0.05 },
  { months: 6, label: "6 months", discount: 0.1 },
  { months: 12, label: "12 months", discount: 0.15 },
];

/** Autopay credit per line per month. Monthly term only. */
export const AUTOPAY_CREDIT = 2;

export type AddonId = "intl" | "data2" | "roam" | "hotspot10";

export interface Addon {
  id: AddonId;
  name: string;
  price: number;
  /** recurring = every month; once = one-time top-up */
  kind: "recurring" | "once";
  blurb: string;
}

export const ADDONS: Addon[] = [
  { id: "intl", name: "World calling", price: 5, kind: "recurring", blurb: "Unlimited calls to landlines in 70+ countries, mobiles in 30+." },
  { id: "roam", name: "Travel pass", price: 10, kind: "recurring", blurb: "Talk, text and 2 GB while roaming in 40+ destinations." },
  { id: "hotspot10", name: "Hotspot +10 GB", price: 5, kind: "recurring", blurb: "Adds 10 GB of hotspot to any plan with hotspot." },
  { id: "data2", name: "Data top-up 2 GB", price: 5, kind: "once", blurb: "Instant 2 GB of high-speed data. Lasts until renewal." },
];

export const ADDON_BY_ID: Record<AddonId, Addon> = Object.fromEntries(ADDONS.map((a) => [a.id, a])) as Record<AddonId, Addon>;

/** Sample tax/fee rate used on receipts. Clearly labelled as an estimate. */
export const SAMPLE_TAX_RATE = 0.08;
