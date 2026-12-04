/**
 * SAMPLE network status for /support. Deterministic from the ZIP code so the
 * demo is repeatable. Not live network data.
 */
import { checkCoverage } from "@/lib/data/coverage";

export interface ServiceStatus {
  id: string;
  name: string;
  detail: string;
}

/** The status board. Every service reads "Operating normally" in this sample. */
export const SERVICES: ServiceStatus[] = [
  { id: "voice", name: "Voice", detail: "Calls, voicemail, Wi‑Fi calling" },
  { id: "text", name: "Text", detail: "SMS and picture messages" },
  { id: "data-5g", name: "Data · 5G", detail: "5G mobile data and hotspot" },
  { id: "data-lte", name: "Data · LTE", detail: "4G LTE mobile data" },
  { id: "esim", name: "eSIM provisioning", detail: "QR codes and eSIM downloads" },
  { id: "payments", name: "Payments", detail: "Refills, autopay and checkout" },
];

export type OutageKind = "clear" | "maintenance" | "reported";

export interface OutageResult {
  zip: string;
  place: string;
  kind: OutageKind;
  headline: string;
  detail: string;
  affected: string[];
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Fixed answers for the test ZIPs so the demo always shows each state. */
const FIXED: Record<string, OutageKind> = {
  "78701": "clear",
  "59330": "maintenance",
  "99950": "reported",
};

export function checkOutage(zipRaw: string): OutageResult {
  const zip = zipRaw.trim().slice(0, 5);
  const place = checkCoverage(zip).place;
  const n = hash(`outage:${zip}`) % 10;
  const kind: OutageKind = FIXED[zip] ?? (n === 8 ? "maintenance" : n === 9 ? "reported" : "clear");
  if (kind === "maintenance") {
    return {
      zip,
      place,
      kind,
      headline: `Planned maintenance near ${place}`,
      detail:
        "Tonight from 1 AM to 4 AM local time, engineers are upgrading a nearby cell site. Data may be slower for a few minutes at a time. Calls and texts aren't affected.",
      affected: ["Data · LTE"],
    };
  }
  if (kind === "reported") {
    return {
      zip,
      place,
      kind,
      headline: `Some people near ${place} report slow data`,
      detail:
        "We've had a few reports in the last two hours and are looking into it. Calls and texts are working. Wi‑Fi calling is a good workaround until it's fixed.",
      affected: ["Data · 5G", "Data · LTE"],
    };
  }
  return {
    zip,
    place,
    kind,
    headline: `No known problems near ${place}`,
    detail: "Calls, texts and data are operating normally around this ZIP code. No maintenance is planned for the next 48 hours.",
    affected: [],
  };
}
