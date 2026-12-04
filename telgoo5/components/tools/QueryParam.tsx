"use client";
/**
 * Reads one query-string value and reports it (on mount and whenever it
 * changes). Wrapped in its own <Suspense> so the rest of the page still
 * prerenders — only this tiny reader is client-rendered.
 */
import { Suspense, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";

function Reader({ name, onValue }: { name: string; onValue: (value: string | null) => void }) {
  const value = useSearchParams().get(name);
  const cb = useRef(onValue);
  useEffect(() => {
    cb.current = onValue;
  });
  useEffect(() => {
    cb.current(value);
  }, [value]);
  return null;
}

export function QueryParam(props: { name: string; onValue: (value: string | null) => void }) {
  return (
    <Suspense fallback={null}>
      <Reader {...props} />
    </Suspense>
  );
}
