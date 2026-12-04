/**
 * Agent (retail dealer) portal — SAMPLE DATA.
 * Agent profiles, commission rates and the pre-loaded SIM inventory are made up
 * for the demo. Every count and earnings figure is computed from real local
 * demo state (orders, Lifeline applications, SIMs you assign or activate).
 */
import type { PlanId } from "@/lib/data/plans";
import type { DemoState } from "@/lib/store";
import { withLuhn } from "@/lib/validate";

export interface AgentProfile {
  id: string;
  pin: string;
  name: string;
  first: string;
  store: string;
  address: string;
  since: string;
}

export const AGENTS: AgentProfile[] = [
  {
    id: "AG-1042",
    pin: "2468",
    name: "Riley Chen",
    first: "Riley",
    store: "Telgoo5 at Corner Market — Congress Ave",
    address: "1100 Congress Ave, Austin, TX 78701",
    since: "2025-03-01",
  },
];

export function getAgent(id: string | null | undefined): AgentProfile | undefined {
  return AGENTS.find((a) => a.id === id);
}

export function normalizeAgentId(v: string): string {
  const t = v.trim().toUpperCase().replace(/\s+/g, "");
  if (/^\d{4}$/.test(t)) return `AG-${t}`;
  if (/^AG\d{4}$/.test(t)) return `AG-${t.slice(2)}`;
  return t;
}

/** Returns the agent, or an error message. */
export function checkAgentLogin(id: string, pin: string): AgentProfile | string {
  const nid = normalizeAgentId(id);
  if (!nid) return "Enter your Agent ID.";
  if (!/^AG-\d{4}$/.test(nid)) return "Agent IDs look like AG-1042.";
  if (!/^\d{4}$/.test(pin.trim())) return "Your PIN is 4 digits.";
  const a = getAgent(nid);
  if (!a || a.pin !== pin.trim()) return "That Agent ID and PIN don't match. Check both and try again.";
  return a;
}

/* ------------------------------------------------------------------ Commission (SAMPLE rates) */

export const COMMISSION: { activation: Record<PlanId, number>; lifeline: number } = {
  activation: { lite: 8, daily: 12, plus: 18, unlimited: 25 },
  lifeline: 10,
};

/* ------------------------------------------------------------------ SIM inventory (SAMPLE) */

export type SimStatus = "in-stock" | "assigned" | "activated";

export interface SimItem {
  iccid: string;
  status: SimStatus;
  /** Customer phone number (10 digits) once assigned. */
  customer?: string;
  customerName?: string;
  /** Set only for changes you make — seeded statuses carry no date. */
  updatedAt?: string;
  /** True for statuses that came pre-loaded with the demo. */
  seeded?: boolean;
}

export const INVENTORY_KEY = "agents:inventory";

type Overrides = Record<string, Record<string, Omit<SimItem, "iccid" | "seeded">>>;

function seedInventory(agentId: string): SimItem[] {
  const num = agentId.replace(/\D/g, "").padStart(4, "0").slice(-4);
  return Array.from({ length: 12 }, (_, i) => {
    const iccid = withLuhn(`8901260${num}0000${String(i + 101).padStart(3, "0")}`);
    if (i === 8) return { iccid, status: "assigned", customer: "5125550163", customerName: "Sample customer", seeded: true };
    if (i === 9) return { iccid, status: "activated", customer: "5125550171", customerName: "Sample customer", seeded: true };
    if (i === 10) return { iccid, status: "activated", customer: "5125550158", customerName: "Sample customer", seeded: true };
    return { iccid, status: "in-stock", seeded: true };
  });
}

export function inventoryFor(s: DemoState, agentId: string): SimItem[] {
  const all = (s.ext[INVENTORY_KEY] as Overrides | undefined) ?? {};
  const mine = all[agentId] ?? {};
  return seedInventory(agentId).map((item) => {
    const o = mine[item.iccid];
    return o ? { iccid: item.iccid, ...o, seeded: false } : item;
  });
}

export function setSim(s: DemoState, agentId: string, iccid: string, patch: Omit<SimItem, "iccid" | "seeded">): DemoState {
  const all = (s.ext[INVENTORY_KEY] as Overrides | undefined) ?? {};
  return { ...s, ext: { ...s.ext, [INVENTORY_KEY]: { ...all, [agentId]: { ...(all[agentId] ?? {}), [iccid]: patch } } } };
}

export function formatIccid(iccid: string): string {
  return iccid.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/* ------------------------------------------------------------------ Activity, computed from real state */

export interface ActivityEvent {
  kind: "sale" | "lifeline" | "sim-assigned" | "sim-activated";
  at: string;
  title: string;
  ref: string;
  lines?: number;
}

export function agentOrders(s: DemoState, agentId: string) {
  return s.orders.filter((o) => o.agentId === agentId);
}

export function agentApps(s: DemoState, agentId: string) {
  return s.lifeline.filter((a) => a.agentId === agentId);
}

export function activity(s: DemoState, agentId: string): ActivityEvent[] {
  const ev: ActivityEvent[] = [];
  for (const o of agentOrders(s, agentId)) {
    ev.push({ kind: "sale", at: o.createdAt, title: `New sale · ${o.contact.name}`, ref: o.ref, lines: o.lines.length });
  }
  for (const a of agentApps(s, agentId)) {
    ev.push({ kind: "lifeline", at: a.createdAt, title: `Lifeline application · ${a.first} ${a.last}`, ref: a.ref });
  }
  for (const sim of inventoryFor(s, agentId)) {
    if (!sim.updatedAt || sim.seeded) continue;
    if (sim.status === "assigned") ev.push({ kind: "sim-assigned", at: sim.updatedAt, title: `SIM assigned · ${sim.customerName ?? "customer"}`, ref: sim.iccid.slice(-6) });
    if (sim.status === "activated") ev.push({ kind: "sim-activated", at: sim.updatedAt, title: `SIM activated · ${sim.customerName ?? "customer"}`, ref: sim.iccid.slice(-6) });
  }
  return ev.sort((a, b) => b.at.localeCompare(a.at));
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export interface DayPoint {
  date: Date;
  sales: number;
  lifeline: number;
  total: number;
}

/** The last 7 days (oldest first), counting sales and Lifeline applications per local day. */
export function lastSevenDays(s: DemoState, agentId: string, now = new Date()): DayPoint[] {
  const orders = agentOrders(s, agentId);
  const apps = agentApps(s, agentId);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
    const sales = orders.filter((o) => sameDay(new Date(o.createdAt), d)).length;
    const lifeline = apps.filter((a) => sameDay(new Date(a.createdAt), d)).length;
    return { date: d, sales, lifeline, total: sales + lifeline };
  });
}

export interface EarningRow {
  id: string;
  at: string;
  item: string;
  ref: string;
  amount: number;
  status: "Earned" | "Pending";
  why: string;
}

/** Commission line items from this agent's real orders and Lifeline apps, at the SAMPLE rates. */
export function earnings(s: DemoState, agentId: string, planName: (id: PlanId) => string): EarningRow[] {
  const rows: EarningRow[] = [];
  for (const o of agentOrders(s, agentId)) {
    const acct = s.accounts.find((a) => a.id === o.accountId);
    o.lines.forEach((l, i) => {
      const line = acct?.lines.find((x) => x.number === l.assignedNumber);
      const active = line?.status === "active";
      rows.push({
        id: `${o.id}-${i}`,
        at: o.createdAt,
        item: `${planName(l.planId)} activation`,
        ref: o.ref,
        amount: COMMISSION.activation[l.planId] ?? 0,
        status: active ? "Earned" : "Pending",
        why: active ? "Line is active" : "Paid once the SIM is activated",
      });
    });
  }
  for (const a of agentApps(s, agentId)) {
    const ok = a.status === "approved";
    rows.push({
      id: a.id,
      at: a.createdAt,
      item: `Lifeline enrollment · ${a.first} ${a.last.slice(0, 1)}.`,
      ref: a.ref,
      amount: COMMISSION.lifeline,
      status: ok ? "Earned" : "Pending",
      why: ok ? "Approved" : "Paid once approved",
    });
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}
