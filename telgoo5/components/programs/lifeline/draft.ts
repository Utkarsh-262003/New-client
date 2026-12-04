"use client";
import { useMemo } from "react";
import { update, useDemo } from "@/lib/store";
import { DRAFT_KEY, EMPTY_DRAFT, type LifelineDraft } from "@/lib/programs/lifeline";

/** The application draft lives in demo state (ext["lifeline:draft"]) so a refresh keeps progress. */
export function useLifelineDraft(): LifelineDraft {
  const stored = useDemo().ext[DRAFT_KEY] as Partial<LifelineDraft> | undefined;
  return useMemo(() => ({ ...EMPTY_DRAFT, ...(stored ?? {}) }), [stored]);
}

/** Merges into the latest stored draft (never a stale copy). */
export function patchDraft(p: Partial<LifelineDraft>): void {
  update((st) => ({
    ...st,
    ext: { ...st.ext, [DRAFT_KEY]: { ...EMPTY_DRAFT, ...((st.ext[DRAFT_KEY] as Partial<LifelineDraft> | undefined) ?? {}), ...p } },
  }));
}

export function readDraft(ext: Record<string, unknown>): LifelineDraft {
  return { ...EMPTY_DRAFT, ...((ext[DRAFT_KEY] as Partial<LifelineDraft> | undefined) ?? {}) };
}

export function withoutDraft(ext: Record<string, unknown>): Record<string, unknown> {
  const next = { ...ext };
  delete next[DRAFT_KEY];
  return next;
}
