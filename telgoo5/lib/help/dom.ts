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
