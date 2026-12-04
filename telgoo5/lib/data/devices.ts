/**
 * SAMPLE device compatibility model for the IMEI checker. Test IMEIs below are
 * constructed for the demo (valid check digits, made-up TACs).
 */
import { digits } from "../format";
import { luhnOk, withLuhn } from "../validate";

export type Compatibility = "compatible" | "partial" | "locked" | "incompatible";

export interface DeviceCheck {
  imei: string;
  brand: string;
  model: string;
  status: Compatibility;
  fiveG: boolean;
  esim: boolean;
  volte: boolean;
  wifiCalling: boolean;
  headline: string;
  detail: string;
  nextStep: string;
}

interface Profile {
  brand: string;
  model: string;
  status: Compatibility;
  fiveG: boolean;
  esim: boolean;
}

/** Made-up 8-digit TACs → sample models. */
const TACS: Record<string, Profile> = {
  "35512810": { brand: "Apple", model: "iPhone 15", status: "compatible", fiveG: true, esim: true },
  "35842510": { brand: "Apple", model: "iPhone 13", status: "compatible", fiveG: true, esim: true },
  "35693110": { brand: "Samsung", model: "Galaxy S24", status: "compatible", fiveG: true, esim: true },
  "35211620": { brand: "Google", model: "Pixel 8a", status: "compatible", fiveG: true, esim: true },
  "35467011": { brand: "Motorola", model: "moto g play (2023)", status: "partial", fiveG: false, esim: false },
  "35898710": { brand: "Samsung", model: "Galaxy A15 5G", status: "locked", fiveG: true, esim: false },
  "01325600": { brand: "Kyocera", model: "Flip phone (3G only)", status: "incompatible", fiveG: false, esim: false },
};

function build(tac: string, serial: string): string {
  return withLuhn(tac + serial);
}

export const TEST_IMEIS = [
  { imei: build("35512810", "482913"), label: "iPhone, works" },
  { imei: build("35693110", "117204"), label: "Android, works" },
  { imei: build("35467011", "123456"), label: "Older phone, 4G only" },
  { imei: build("35898710", "640331"), label: "Still locked" },
  { imei: build("01325600", "902118"), label: "Won't work" },
] as const;

function hash(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i);
  return h >>> 0;
}

export function checkImei(raw: string): DeviceCheck | null {
  const imei = digits(raw);
  if (imei.length !== 15 || !luhnOk(imei)) return null;
  const tac = imei.slice(0, 8);
  let p = TACS[tac];
  if (!p) {
    // Unknown model: most modern phones work. Deterministic per IMEI.
    const h = hash(imei) % 10;
    p =
      h < 7
        ? { brand: "Unlisted", model: "Unlocked 5G smartphone", status: "compatible", fiveG: true, esim: h % 2 === 0 }
        : h < 9
          ? { brand: "Unlisted", model: "4G LTE smartphone", status: "partial", fiveG: false, esim: false }
          : { brand: "Unlisted", model: "Carrier-locked smartphone", status: "locked", fiveG: true, esim: false };
  }

  const copy: Record<Compatibility, { headline: string; detail: string; nextStep: string }> = {
    compatible: {
      headline: "Your phone works with Telgoo5.",
      detail: p.esim
        ? "5G, Wi‑Fi calling and HD Voice all work. It supports eSIM, so you can be set up in minutes without waiting for a SIM card."
        : "5G, Wi‑Fi calling and HD Voice all work. We'll mail you a SIM card; delivery is free.",
      nextStep: "Choose a plan and keep this phone.",
    },
    partial: {
      headline: "Your phone works, on 4G LTE.",
      detail: "Calls, texts and data work on 4G LTE. This model doesn't support our 5G bands, so you won't see 5G speeds.",
      nextStep: "Keep it, or look at a 5G phone when you're ready.",
    },
    locked: {
      headline: "Your phone is still locked to another carrier.",
      detail:
        "The hardware is compatible, but your current carrier has to unlock it first. Most carriers unlock a paid-off phone within two business days if you ask.",
      nextStep: "Ask your current carrier to unlock it, then check again.",
    },
    incompatible: {
      headline: "This phone won't work on our network.",
      detail: "It relies on 3G, which US networks have switched off. It can't make calls on any current network, ours included.",
      nextStep: "Pick a phone from our shop, many under $200.",
    },
  };

  return {
    imei,
    brand: p.brand,
    model: p.model,
    status: p.status,
    fiveG: p.fiveG && p.status !== "incompatible",
    esim: p.esim,
    volte: p.status !== "incompatible",
    wifiCalling: p.status === "compatible" || p.status === "locked",
    ...copy[p.status],
  };
}
