/**
 * SAMPLE store locator data. Locations are generated from the search so the
 * demo is repeatable. Names, addresses and phone numbers (555-01xx) are
 * fictional; no real retail chains.
 */
import { checkCoverage } from "@/lib/data/coverage";
import { digits } from "@/lib/format";
import { hash, pick, rng } from "./seed";

export const SERVICES = ["SIM & eSIM activation", "Refills", "Phone repair", "Lifeline enrollment", "Spanish spoken"] as const;
export type Service = (typeof SERVICES)[number];

/** [open, close] in hours (24h, close may be 24), or null when closed. Index 0 = Sunday. */
export type Week = ([number, number] | null)[];

export interface SampleStore {
  id: string;
  name: string;
  street: string;
  address: string;
  miles: number;
  /** Position on the schematic map, 0..1 from top-left. */
  x: number;
  y: number;
  hours: Week;
  services: Service[];
  phone: string;
  mapsQuery: string;
}

export interface StoreSearch {
  query: string;
  /** Human label: "Austin, TX" or "Near you". */
  label: string;
  /** Second address line for generated stores. */
  cityLine: string;
  seed: number;
  areaCode: string;
  source: "search" | "location" | "fallback";
}

const KNOWN_AREA: Record<string, string> = {
  "78701": "512",
  "10001": "212",
  "60601": "312",
  "94103": "415",
  "30303": "404",
  "33101": "305",
  "98101": "206",
  "80202": "303",
  "45202": "513",
  "57104": "605",
  "58103": "701",
  "59330": "406",
  "82190": "307",
  "99950": "907",
  "96701": "808",
};
const AREA_CODES = ["214", "317", "402", "480", "615", "704", "803", "919"];

const HOSTS = [
  "Corner Market",
  "Main Street Wireless",
  "Neighborhood Grocery",
  "Fix-It Phone Studio",
  "Daily Mart",
  "Family Pharmacy",
  "Mercado del Barrio",
  "Cellular Corner",
  "Hometown Hardware",
  "Station News & Snacks",
];
const STREETS = ["Congress Ave", "Main St", "Riverside Dr", "Oak Blvd", "5th St", "Cedar Ln", "Lamar Blvd", "Market St", "Park Ave", "Mill Rd", "Grand Ave", "Station Rd"];

const WEEKS: Week[] = [
  [[10, 18], [9, 21], [9, 21], [9, 21], [9, 21], [9, 21], [9, 21]],
  [[7, 23], [7, 23], [7, 23], [7, 23], [7, 23], [7, 23], [7, 23]],
  [null, [10, 19], [10, 19], [10, 19], [10, 19], [10, 19], [10, 17]],
  [[8, 22], [8, 22], [8, 22], [8, 22], [8, 22], [8, 22], [8, 22]],
  [[9, 17], [8, 20], [8, 20], [8, 20], [8, 20], [8, 20], [8, 20]],
];

/** Title-cases free text like "san antonio, tx" → "San Antonio, TX". */
function tidyCity(raw: string): string {
  const [city, state] = raw.split(",").map((p) => p.trim());
  const c = city
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
  return state ? `${c}, ${state.toUpperCase().slice(0, 2)}` : c;
}

/** Returns an error message, or a search. */
export function resolveSearch(raw: string): { error: string } | { search: StoreSearch } {
  const q = raw.trim();
  if (!q) return { error: "Enter a 5-digit ZIP code or a city name." };
  if (/^\d+$/.test(q)) {
    if (q.length !== 5) return { error: "A ZIP code is 5 digits, like 78701." };
    const place = checkCoverage(q).place;
    const known = !place.includes("·");
    const h = hash(q);
    return {
      search: {
        query: q,
        label: known ? place : `ZIP ${q}`,
        cityLine: known ? `${place} ${q}` : `ZIP ${q}`,
        seed: h,
        areaCode: KNOWN_AREA[q] ?? AREA_CODES[h % AREA_CODES.length],
        source: "search",
      },
    };
  }
  if (!/^[a-zA-Z][a-zA-Z .,'-]{1,60}$/.test(q)) return { error: "Use a ZIP code like 78701 or a city like Austin, TX." };
  const label = tidyCity(q);
  const h = hash(label.toLowerCase());
  return { search: { query: q, label, cityLine: label, seed: h, areaCode: AREA_CODES[h % AREA_CODES.length], source: "search" } };
}

export function locationSearch(lat: number, lon: number): StoreSearch {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const h = hash(key);
  return { query: "", label: "Near you", cityLine: "Near your location", seed: h, areaCode: AREA_CODES[h % AREA_CODES.length], source: "location" };
}

export function generateStores(search: StoreSearch, count = 8): SampleStore[] {
  const r = rng(search.seed);
  const hosts = [...HOSTS];
  for (let i = hosts.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [hosts[i], hosts[j]] = [hosts[j], hosts[i]];
  }
  const startAngle = r() * Math.PI * 2;
  const stores: SampleStore[] = [];
  let miles = 0.2 + r() * 0.4;
  for (let i = 0; i < count; i++) {
    const host = hosts[i % hosts.length];
    const street = pick(r, STREETS);
    const num = 100 + Math.floor(r() * 49) * 20 + (i % 2 ? 1 : 0);
    const angle = startAngle + i * 2.4 + (r() - 0.5) * 0.6;
    const services = SERVICES.filter((_, k) => r() < [0.85, 0.9, 0.3, 0.4, 0.45][k]);
    if (services.length === 0) services.push("Refills");
    const address = `${num} ${street}`;
    stores.push({
      id: `${search.seed.toString(36)}-${i}`,
      name: `Telgoo5 at ${host} — ${street}`,
      street: address,
      address: `${address}, ${search.cityLine}`,
      miles: Math.round(miles * 10) / 10,
      x: Math.cos(angle),
      y: Math.sin(angle),
      hours: WEEKS[Math.floor(r() * WEEKS.length)],
      services,
      phone: `${search.areaCode}55501${String(10 + Math.floor(r() * 90)).padStart(2, "0")}`,
      mapsQuery: search.source === "location" ? `${address} (sample)` : `${address}, ${search.cityLine}`,
    });
    miles += 0.25 + r() * 0.8;
  }
  // Every service is offered somewhere, so no filter ever comes back empty.
  SERVICES.forEach((svc, k) => {
    if (!stores.some((st) => st.services.includes(svc))) {
      const st = stores[(k * 3) % stores.length];
      st.services = SERVICES.filter((x) => st.services.includes(x) || x === svc);
    }
  });
  // Place pins: distance → radius, then nudge apart so numbers don't overlap.
  const max = stores[stores.length - 1].miles * 1.08;
  const pts = stores.map((st) => {
    const rad = 0.12 + (st.miles / max) * 0.3;
    return { x: 0.5 + st.x * rad * 1.15, y: 0.5 + st.y * rad };
  });
  for (let pass = 0; pass < 30; pass++) {
    for (let a = 0; a < pts.length; a++) {
      for (let b = a + 1; b < pts.length; b++) {
        const dx = pts[b].x - pts[a].x;
        const dy = pts[b].y - pts[a].y;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d < 0.11) {
          const push = (0.11 - d) / 2;
          pts[a].x -= (dx / d) * push;
          pts[a].y -= (dy / d) * push;
          pts[b].x += (dx / d) * push;
          pts[b].y += (dy / d) * push;
        }
      }
    }
  }
  return stores.map((st, i) => ({
    ...st,
    x: Math.min(0.92, Math.max(0.08, pts[i].x)),
    y: Math.min(0.9, Math.max(0.14, pts[i].y)),
  }));
}

function hourLabel(h: number): string {
  if (h === 0 || h === 24) return "midnight";
  if (h === 12) return "noon";
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function openStatus(week: Week, now: Date): { open: boolean; text: string } {
  const day = now.getDay();
  const t = now.getHours() + now.getMinutes() / 60;
  const today = week[day];
  if (today && t >= today[0] && t < today[1]) {
    const closesSoon = today[1] - t <= 1;
    return { open: true, text: `${closesSoon ? "Closes soon · " : ""}until ${hourLabel(today[1])}` };
  }
  if (today && t < today[0]) return { open: false, text: `opens ${hourLabel(today[0])}` };
  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7;
    const w = week[d];
    if (w) return { open: false, text: `opens ${i === 1 ? "tomorrow" : DAYS[d]} ${hourLabel(w[0])}` };
  }
  return { open: false, text: "hours vary" };
}

/** Compact weekly hours: [["Mon–Sat", "9 AM – 9 PM"], ["Sun", "10 AM – 6 PM"]]. */
export function weekSummary(week: Week): [string, string][] {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const label = (w: [number, number] | null) => (w ? `${hourLabel(w[0])} – ${hourLabel(w[1])}` : "Closed");
  const out: [string, string][] = [];
  let start = order[0];
  let prev = order[0];
  for (let i = 1; i <= order.length; i++) {
    const d = order[i];
    if (i < order.length && label(week[d]) === label(week[prev])) {
      prev = d;
      continue;
    }
    out.push([start === prev ? DAYS[start] : `${DAYS[start]}–${DAYS[prev]}`, label(week[prev])]);
    if (i < order.length) {
      start = d;
      prev = d;
    }
  }
  return out.length === 1 && out[0][0] === "Mon–Sun" ? [["Every day", out[0][1]]] : out;
}

/** Schematic street grid for the map, deterministic per search. viewBox 0 0 400 300. */
export interface MapSketch {
  rotate: number;
  minor: string;
  major: string;
  avenue: string;
  water: string;
  parks: { x: number; y: number; w: number; h: number }[];
}

export function sketchMap(seed: number): MapSketch {
  const r = rng(seed ^ 0x5bd1e995);
  const vs: number[] = [];
  const hs: number[] = [];
  for (let x = -80 + r() * 30; x < 480; x += 30 + r() * 26) vs.push(Math.round(x));
  for (let y = -80 + r() * 30; y < 380; y += 28 + r() * 24) hs.push(Math.round(y));
  const mv = vs[Math.floor(vs.length / 2) + (r() < 0.5 ? -1 : 1)];
  const mh = hs[Math.floor(hs.length / 2) + (r() < 0.5 ? -1 : 0)];
  const minor = [...vs.filter((x) => x !== mv).map((x) => `M${x} -100V400`), ...hs.filter((y) => y !== mh).map((y) => `M-100 ${y}H500`)].join("");
  const major = `M${mv} -100V400M-100 ${mh}H500`;
  const a = r() * 120;
  const avenue = `M-60 ${Math.round(260 + a / 3)}L460 ${Math.round(a - 40)}`;
  const w0 = 40 + r() * 220;
  const water = `M-60 ${Math.round(w0)}C 90 ${Math.round(w0 + 90)} 210 ${Math.round(w0 - 70)} 460 ${Math.round(w0 + 40)}`;
  const parks: MapSketch["parks"] = [];
  for (let k = 0; k < 2; k++) {
    const i = 2 + Math.floor(r() * (vs.length - 5));
    const j = 2 + Math.floor(r() * (hs.length - 5));
    parks.push({ x: vs[i] + 4, y: hs[j] + 4, w: vs[i + 1] - vs[i] - 8, h: hs[j + 1] - hs[j] - 8 });
  }
  return { rotate: Math.round((r() - 0.5) * 22), minor, major, avenue, water, parks };
}

export function telHref(tenDigits: string): string {
  return `tel:+1${digits(tenDigits)}`;
}
