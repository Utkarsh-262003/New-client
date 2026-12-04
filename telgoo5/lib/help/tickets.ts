"use client";
/**
 * Support requests from the /support contact form, persisted in demo state
 * under ext["support:tickets"]. Nothing is sent anywhere.
 */
import { getExt, setExt, useDemo, useHydrated } from "@/lib/store";
import { reference, uid } from "@/lib/format";

export const TICKETS_KEY = "support:tickets";

export type TicketStatus = "open" | "closed";

export interface SupportTicket {
  id: string;
  ref: string;
  createdAt: string;
  name: string;
  email: string;
  phone?: string;
  topic: string;
  topicLabel: string;
  number?: string;
  message: string;
  status: TicketStatus;
  closedAt?: string;
}

export const TOPICS: { value: string; label: string }[] = [
  { value: "switching", label: "Switching & keeping my number" },
  { value: "plans", label: "Plans & add-ons" },
  { value: "billing", label: "Billing & refills" },
  { value: "phones", label: "Phones, SIMs & eSIM" },
  { value: "network", label: "Network, coverage & outages" },
  { value: "lifeline", label: "Lifeline" },
  { value: "account", label: "My account" },
  { value: "other", label: "Something else" },
];

/** SAMPLE reply times. */
export function replyTime(topic: string): string {
  return topic === "network" || topic === "billing" ? "Within 4 hours" : "Within 1 business day";
}

function read(): SupportTicket[] {
  const v = getExt<SupportTicket[]>(TICKETS_KEY, []);
  return Array.isArray(v) ? v : [];
}

/** Reactive list, newest first. Empty until hydrated. */
export function useTickets(): { ready: boolean; tickets: SupportTicket[] } {
  const s = useDemo();
  const ready = useHydrated();
  const raw = s.ext[TICKETS_KEY];
  const tickets = ready && Array.isArray(raw) ? (raw as SupportTicket[]) : [];
  return { ready, tickets };
}

export function addTicket(input: Omit<SupportTicket, "id" | "ref" | "createdAt" | "status" | "topicLabel">): SupportTicket {
  const ticket: SupportTicket = {
    ...input,
    id: uid(),
    ref: reference("CS"),
    createdAt: new Date().toISOString(),
    status: "open",
    topicLabel: TOPICS.find((t) => t.value === input.topic)?.label ?? "Something else",
  };
  setExt(TICKETS_KEY, [ticket, ...read()].slice(0, 20));
  return ticket;
}

export function closeTicket(id: string): void {
  setExt(
    TICKETS_KEY,
    read().map((t) => (t.id === id ? { ...t, status: "closed" as const, closedAt: new Date().toISOString() } : t)),
  );
}

export function reopenTicket(id: string): void {
  setExt(
    TICKETS_KEY,
    read().map((t) => (t.id === id ? { ...t, status: "open" as const, closedAt: undefined } : t)),
  );
}
