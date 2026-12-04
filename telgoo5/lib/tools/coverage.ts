/**
 * Turns a SAMPLE coverage result into radar blips (sample cell sites).
 * Deterministic per ZIP, so a re-check draws the same picture.
 */
import type { Blip } from "@/components/viz";
import type { CoverageResult, Strength } from "@/lib/data/coverage";
import { hash, rng } from "./seed";

export interface SiteSketch {
  blips: Blip[];
  /** Miles represented by the outer radar ring. */
  rangeMiles: number;
  count: number;
}

const NICE = [1, 2, 3, 5, 8, 10, 15, 20, 25];

/**
 * Distance to the nearest sample site. checkCoverage() can return a negative
 * value for some ZIPs (signed shift on the hash), so clamp it to a sane miles figure.
 */
export function siteMiles(r: CoverageResult): number {
  return Math.max(0.2, Math.round(Math.abs(r.siteMiles) * 10) / 10);
}

export function sketchSites(r: CoverageResult): SiteSketch {
  const rand = rng(hash(`sites:${r.zip}`));
  const count = Math.max(3, Math.min(7, r.bars + 2));
  const miles = siteMiles(r);
  const rangeMiles = NICE.find((n) => n >= miles * 1.8) ?? 25;
  const nearest = Math.max(0.12, Math.min(0.6, miles / rangeMiles));
  const start = rand() * 360;
  const blips: Blip[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (start + (360 / count) * i + (rand() - 0.5) * (220 / count)) % 360;
    const dist = i === 0 ? nearest : Math.min(0.94, nearest + 0.12 + rand() * (0.9 - nearest));
    blips.push({ angle: Math.round(angle), dist: Math.round(dist * 100) / 100 });
  }
  return { blips, rangeMiles, count };
}

/** 0–4 for a strength, used by small meters. */
export const STRENGTH_LEVEL: Record<Strength, number> = {
  none: 0,
  limited: 1,
  fair: 2,
  good: 3,
  excellent: 4,
};
