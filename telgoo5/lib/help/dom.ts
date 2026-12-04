/** Small browser helpers for /support. Call from event handlers or effects only. */

/**
 * Opens the global chat assistant. The lead's <ChatAssistant> listens for
 * `telgoo5:open-chat`; `detail.message` (optional) is sent as the first message.
 */
export function openAssistant(message?: string): void {
  const text = message?.trim();
  window.dispatchEvent(new CustomEvent("telgoo5:open-chat", { detail: text ? { message: text } : {} }));
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Scrolls an element into view, smoothly unless the user prefers reduced motion. */
export function scrollToId(id: string, block: ScrollLogicalPosition = "start"): HTMLElement | null {
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block });
  return el;
}

function readHash(h: string): string {
  try {
    return decodeURIComponent(h.replace(/^#/, ""));
  } catch {
    return "";
  }
}

/**
 * Calls `cb` with the target id for the initial hash, on `hashchange`, and on
 * clicks of same-page hash links (Next <Link> uses pushState, which doesn't
 * fire `hashchange`). Returns an unsubscribe function.
 */
export function onHashTarget(cb: (id: string) => void): () => void {
  const initial = readHash(window.location.hash);
  if (initial) cb(initial);
  const onChange = () => {
    const id = readHash(window.location.hash);
    if (id) cb(id);
  };
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.("a");
    if (!(a instanceof HTMLAnchorElement) || !a.hash || a.target === "_blank") return;
    if (a.origin !== window.location.origin || a.pathname !== window.location.pathname) return;
    const id = readHash(a.hash);
    if (id) window.setTimeout(() => cb(id), 0);
  };
  window.addEventListener("hashchange", onChange);
  document.addEventListener("click", onClick);
  return () => {
    window.removeEventListener("hashchange", onChange);
    document.removeEventListener("click", onClick);
  };
}
