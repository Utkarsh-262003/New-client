/**
 * SAMPLE coverage model. Results are generated from the ZIP code so the demo
 * is repeatable; they are not a real coverage map.
 */

export type Strength = "excellent" | "good" | "fair" | "limited" | "none";

export interface CoverageResult {
  zip: string;
  place: string;
  /** 0–5 bars */
  bars: number;
  fiveG: Strength;
  lte: Strength;
  indoor: Strength;
  /** Distance to the nearest sample cell site, in miles. */
  siteMiles: number;
  /** Approximate download range for the sample, in Mbps. */
  downMbps: [number, number];
  summary: string;
  notes: string[];
}

/** Curated sample places so common test ZIPs read naturally. */
const KNOWN: Record<string, { place: string; tier: number }> = {
  "78701": { place: "Austin, TX", tier: 5 },
  "10001": { place: "New York, NY", tier: 5 },
  "60601": { place: "Chicago, IL", tier: 5 },
  "94103": { place: "San Francisco, CA", tier: 5 },
  "30303": { place: "Atlanta, GA", tier: 5 },
  "33101": { place: "Miami, FL", tier: 4 },
  "98101": { place: "Seattle, WA", tier: 5 },
  "80202": { place: "Denver, CO", tier: 4 },
  "45202": { place: "Cincinnati, OH", tier: 4 },
  "57104": { place: "Sioux Falls, SD", tier: 4 },
  "58103": { place: "Fargo, ND", tier: 3 },
  "59330": { place: "Glendive, MT", tier: 2 },
  "82190": { place: "Yellowstone, WY", tier: 1 },
  "99950": { place: "Ketchikan, AK", tier: 1 },
  "96701": { place: "Aiea, HI", tier: 3 },
};

/** First digit of a ZIP → broad region, for a readable fallback label. */
const REGION: Record<string, string> = {
  "0": "New England & Puerto Rico",
  "1": "New York & Pennsylvania",
  "2": "Mid-Atlantic",
  "3": "Southeast",
  "4": "Great Lakes",
  "5": "Upper Midwest",
  "6": "Central Plains",
  "7": "South Central",
  "8": "Mountain West",
  "9": "West Coast & Pacific",
};

export const TEST_ZIPS = [
  { zip: "78701", label: "Strong city signal" },
  { zip: "59330", label: "Rural, partial" },
  { zip: "99950", label: "Limited" },
] as const;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const STRENGTHS: Strength[] = ["none", "limited", "fair", "good", "excellent"];

export function checkCoverage(zipRaw: string): CoverageResult {
  const zip = zipRaw.trim().slice(0, 5);
  const known = KNOWN[zip];
  const h = hash(zip);
  // Most of the country lands in tiers 3–5; a few ZIPs read as rural.
  const tier = known ? known.tier : [3, 4, 4, 5, 5, 5, 4, 3, 2, 4][h % 10];
  const place = known ? known.place : `${REGION[zip[0]] ?? "United States"} · ZIP ${zip}`;

  const fiveG = STRENGTHS[Math.max(0, Math.min(4, tier - 1))];
  const lte = STRENGTHS[Math.max(0, Math.min(4, tier))];
  const indoor = STRENGTHS[Math.max(0, Math.min(4, tier - 1 - (h % 3 === 0 ? 1 : 0)))];
  const bars = Math.max(1, Math.min(5, tier));
  const siteMiles = Math.round((0.3 + ((h >>> 4) % 40) / 10 + (5 - tier) * 2.2) * 10) / 10;
  const top = [0, 8, 35, 120, 380, 640][tier];
  const low = Math.round(top * 0.35);

  const summary =
    tier >= 5
      ? "5G is strong here, indoors and out."
      : tier === 4
        ? "Solid 5G outdoors, dependable 4G LTE indoors."
        : tier === 3
          ? "Good 4G LTE, with 5G in parts of the area."
          : tier === 2
            ? "4G LTE outdoors; signal may drop inside buildings."
            : "Limited coverage. Wi‑Fi calling is recommended.";

  const notes = [
    "Sample data for this demo — not a real coverage map.",
    tier <= 2 ? "Turn on Wi‑Fi calling at home so calls and texts always work." : "Wi‑Fi calling is included on every plan.",
  ];

  return { zip, place, bars, fiveG, lte, indoor, siteMiles, downMbps: [low, top], summary, notes };
}

export const STRENGTH_LABEL: Record<Strength, string> = {
  excellent: "Excellent",
  good: "Good",
  fair: "Fair",
  limited: "Limited",
  none: "No signal",
};
