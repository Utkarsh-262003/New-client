"use client";
/**
 * Demo state, persisted in localStorage. No backend.
 *
 * Read:   const s = useDemo();              // whole state (stable reference)
 *         const acct = useAccount();         // signed-in account or null
 *         const ready = useHydrated();       // false during SSR/hydration
 * Write:  update((s) => ({ ...s, ... }))     // immutable updater
 *         or the named actions exported below.
 */
import { useSyncExternalStore } from "react";
import type { AddonId, PlanId, Term } from "./data/plans";
import { PLAN_BY_ID } from "./data/plans";
import { getPhone } from "./data/phones";
import { addDays, cardBrand, digits, maskCard, reference, uid } from "./format";
import { quote, type Quote } from "./pricing";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type SimType = "esim" | "psim";

export interface PortIn {
  number: string; // 10 digits
  carrier: string;
  account: string;
  pin: string;
}

export type DeviceChoice =
  | { kind: "byop"; imei: string; model: string }
  | { kind: "buy"; phoneId: string; name: string; price: number; color?: string };

export interface CartLine {
  id: string;
  planId: PlanId;
  sim: SimType;
  numberMode: "new" | "port";
  areaCode?: string;
  port?: PortIn;
  device?: DeviceChoice;
  addons: AddonId[];
}

export interface Cart {
  lines: CartLine[];
  term: Term;
  autopay: boolean;
}

export interface Usage {
  dataGb: number;
  hotspotGb: number;
  talkMin: number;
  texts: number;
}

export type LineStatus = "active" | "pending" | "suspended";

export interface Line {
  id: string;
  number: string; // 10 digits
  nickname: string;
  planId: PlanId;
  status: LineStatus;
  sim: SimType;
  iccid?: string;
  imei?: string;
  deviceName?: string;
  addons: AddonId[];
  usage: Usage;
  activatedAt: string;
  renewsOn: string;
  /** Number transfer PIN for moving out. */
  portOutPin?: string;
}

export interface PaymentMethod {
  id: string;
  brand: string;
  last4: string;
  expiry: string;
}

export type PaymentKind = "order" | "refill" | "renewal" | "addon" | "plan-change";

export interface Payment {
  id: string;
  ref: string;
  date: string;
  amount: number;
  description: string;
  kind: PaymentKind;
  lineNumbers: string[];
  method: string; // e.g. "Visa •••• 4242"
}

export interface Account {
  id: string;
  name: string;
  email: string;
  password: string;
  zip: string;
  createdAt: string;
  autopay: boolean;
  credit: number;
  lines: Line[];
  payments: Payment[];
  methods: PaymentMethod[];
}

export interface OrderLine extends CartLine {
  assignedNumber: string;
  iccid?: string;
}

export interface Order {
  id: string;
  ref: string;
  createdAt: string;
  accountId: string;
  contact: { name: string; email: string; phone: string };
  shipping?: { address1: string; address2?: string; city: string; state: string; zip: string };
  lines: OrderLine[];
  term: Term;
  autopay: boolean;
  totals: { monthly: number; plans: number; devices: number; tax: number; total: number };
  payment: { brand: string; last4: string };
  status: "placed" | "shipped" | "delivered";
  agentId?: string;
}

export interface LifelineApp {
  id: string;
  ref: string;
  createdAt: string;
  status: "submitted" | "approved" | "needs-documents";
  first: string;
  last: string;
  email: string;
  phone: string;
  state: string;
  zip: string;
  householdSize: number;
  qualifyBy: "program" | "income";
  program?: string;
  annualIncome?: number;
  /** Set when the application was entered through the agent portal. */
  agentId?: string;
  /** Free-form extra fields owned by the Lifeline page. */
  extra?: Record<string, string | number | boolean>;
}

export interface ChatMessage {
  id: string;
  role: "user" | "bot";
  text: string;
  links?: { label: string; href: string }[];
  chips?: string[];
  at: string;
}

export interface DemoState {
  v: number;
  cart: Cart;
  accounts: Account[];
  orders: Order[];
  lifeline: LifelineApp[];
  session: { accountId: string | null; agentId: string | null };
  chat: ChatMessage[];
  /** Free-form per-feature storage for page groups that need extra state. */
  ext: Record<string, unknown>;
}

/* ------------------------------------------------------------------ */
/* Seed                                                                */
/* ------------------------------------------------------------------ */

const KEY = "telgoo5-demo";
const VERSION = 1;

export const DEMO_ACCOUNT_ID = "acct-demo";

function seed(now: Date): DemoState {
  const iso = now.toISOString();
  const renew = addDays(iso, 11);
  const cardLabel = "Visa •••• 4242";
  return {
    v: VERSION,
    cart: { lines: [], term: 1, autopay: true },
    accounts: [
      {
        id: DEMO_ACCOUNT_ID,
        name: "Dana Okafor",
        email: "demo@telgoo5.test",
        password: "telgoo5demo",
        zip: "78701",
        createdAt: addDays(iso, -210),
        autopay: true,
        credit: 0,
        methods: [{ id: "pm-demo", brand: "Visa", last4: "4242", expiry: "12/30" }],
        lines: [
          {
            id: "line-demo-1",
            number: "5125550142",
            nickname: "Dana",
            planId: "unlimited",
            status: "active",
            sim: "esim",
            imei: "355128104829135",
            deviceName: "iPhone 15",
            addons: ["intl"],
            usage: { dataGb: 18.4, hotspotGb: 3.2, talkMin: 412, texts: 1290 },
            activatedAt: addDays(iso, -210),
            renewsOn: renew,
          },
          {
            id: "line-demo-2",
            number: "5125550187",
            nickname: "Theo",
            planId: "daily",
            status: "active",
            sim: "psim",
            iccid: "8901260000000001234",
            deviceName: "Galaxy A16 5G",
            addons: [],
            usage: { dataGb: 9.1, hotspotGb: 0.6, talkMin: 133, texts: 2210 },
            activatedAt: addDays(iso, -96),
            renewsOn: renew,
          },
        ],
        payments: [
          {
            id: "pay-s1",
            ref: "T5-R8K2-4Q",
            date: addDays(iso, -19),
            amount: 63,
            description: "Monthly renewal · 2 lines",
            kind: "renewal",
            lineNumbers: ["5125550142", "5125550187"],
            method: cardLabel,
          },
          {
            id: "pay-s2",
            ref: "T5-M3TZ-7H",
            date: addDays(iso, -33),
            amount: 5,
            description: "Data top-up 2 GB · Theo",
            kind: "addon",
            lineNumbers: ["5125550187"],
            method: cardLabel,
          },
          {
            id: "pay-s3",
            ref: "T5-C9WD-2N",
            date: addDays(iso, -49),
            amount: 63,
            description: "Monthly renewal · 2 lines",
            kind: "renewal",
            lineNumbers: ["5125550142", "5125550187"],
            method: cardLabel,
          },
        ],
      },
    ],
    orders: [],
    lifeline: [],
    session: { accountId: null, agentId: null },
    chat: [],
    ext: {},
  };
}

/** Fixed date so server and first client render agree. */
const SERVER_STATE: DemoState = seed(new Date("2026-01-15T12:00:00Z"));

/* ------------------------------------------------------------------ */
/* External store                                                      */
/* ------------------------------------------------------------------ */

let state: DemoState = SERVER_STATE;
let loaded = false;
const listeners = new Set<() => void>();

function readStorage(): DemoState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (parsed && parsed.v === VERSION) {
        const base = seed(new Date());
        return { ...base, ...parsed, session: { ...base.session, ...parsed.session }, ext: parsed.ext ?? {} };
      }
    }
  } catch {
    /* corrupted storage falls through to a fresh seed */
  }
  return seed(new Date());
}

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  state = readStorage();
}

function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: the demo keeps working in memory */
  }
}

function emit() {
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  ensureLoaded();
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = readStorage();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function getState(): DemoState {
  ensureLoaded();
  return state;
}

/** Immutable update. Persists and notifies subscribers. */
export function update(fn: (s: DemoState) => DemoState): void {
  ensureLoaded();
  state = fn(state);
  persist();
  emit();
}

export function resetDemo(): void {
  state = seed(new Date());
  persist();
  emit();
}

/* ------------------------------------------------------------------ */
/* Hooks                                                               */
/* ------------------------------------------------------------------ */

export function useDemo(): DemoState {
  return useSyncExternalStore(subscribe, getState, () => SERVER_STATE);
}

const noopSubscribe = () => () => {};
/** True once running on the client after hydration. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export function useAccount(): Account | null {
  const s = useDemo();
  return s.accounts.find((a) => a.id === s.session.accountId) ?? null;
}

export function useCart(): Cart {
  return useDemo().cart;
}

/* ------------------------------------------------------------------ */
/* Ext storage for page-specific state                                 */
/* ------------------------------------------------------------------ */

export function getExt<T>(key: string, fallback: T): T {
  const v = getState().ext[key];
  return (v as T) ?? fallback;
}

export function setExt<T>(key: string, value: T): void {
  update((s) => ({ ...s, ext: { ...s.ext, [key]: value } }));
}

/* ------------------------------------------------------------------ */
/* Cart                                                                */
/* ------------------------------------------------------------------ */

export function newCartLine(planId: PlanId, patch: Partial<CartLine> = {}): CartLine {
  return { id: uid(), planId, sim: "esim", numberMode: "new", areaCode: "", addons: [], ...patch };
}

export function cartAdd(lines: CartLine[]): void {
  update((s) => ({ ...s, cart: { ...s.cart, lines: [...s.cart.lines, ...lines].slice(0, 5) } }));
}

export function cartUpdateLine(id: string, patch: Partial<CartLine>): void {
  update((s) => ({
    ...s,
    cart: { ...s.cart, lines: s.cart.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) },
  }));
}

export function cartRemoveLine(id: string): void {
  update((s) => ({ ...s, cart: { ...s.cart, lines: s.cart.lines.filter((l) => l.id !== id) } }));
}

export function cartSetTerm(term: Term): void {
  update((s) => ({ ...s, cart: { ...s.cart, term, autopay: term === 1 ? s.cart.autopay : false } }));
}

export function cartSetAutopay(autopay: boolean): void {
  update((s) => ({ ...s, cart: { ...s.cart, autopay } }));
}

export function cartClear(): void {
  update((s) => ({ ...s, cart: { lines: [], term: 1, autopay: true } }));
}

export interface CartTotals {
  quote: Quote;
  devices: number;
  /** Plans for the prepaid term + one-time add-ons + devices. */
  subtotal: number;
  tax: number;
  total: number;
}

export function cartTotals(cart: Cart): CartTotals {
  const q = quote({ lines: cart.lines.map((l) => ({ planId: l.planId, addons: l.addons })), term: cart.term, autopay: cart.autopay });
  const devices = cart.lines.reduce((acc, l) => acc + (l.device?.kind === "buy" ? l.device.price : 0), 0);
  const subtotal = Math.round((q.dueToday + devices) * 100) / 100;
  const tax = Math.round(subtotal * 0.08 * 100) / 100;
  return { quote: q, devices, subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 };
}

/* ------------------------------------------------------------------ */
/* Accounts & session                                                  */
/* ------------------------------------------------------------------ */

export function findAccountByEmail(email: string): Account | undefined {
  return getState().accounts.find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
}

export function findLineByNumber(num: string): { account: Account; line: Line } | null {
  const d = digits(num).slice(-10);
  for (const account of getState().accounts) {
    const line = account.lines.find((l) => l.number === d);
    if (line) return { account, line };
  }
  return null;
}

/** Returns an error message, or null on success. */
export function login(email: string, password: string): string | null {
  const acct = findAccountByEmail(email);
  if (!acct || acct.password !== password) return "That email and password don't match an account.";
  update((s) => ({ ...s, session: { ...s.session, accountId: acct.id } }));
  return null;
}

export function logout(): void {
  update((s) => ({ ...s, session: { ...s.session, accountId: null } }));
}

export function updateAccount(id: string, fn: (a: Account) => Account): void {
  update((s) => ({ ...s, accounts: s.accounts.map((a) => (a.id === id ? fn(a) : a)) }));
}

export function updateLine(accountId: string, lineId: string, patch: Partial<Line>): void {
  updateAccount(accountId, (a) => ({ ...a, lines: a.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)) }));
}

export function addPayment(accountId: string, p: Omit<Payment, "id" | "ref" | "date"> & { ref?: string }): Payment {
  const payment: Payment = { id: uid(), ref: p.ref ?? reference(), date: new Date().toISOString(), ...p };
  updateAccount(accountId, (a) => ({ ...a, payments: [payment, ...a.payments] }));
  return payment;
}

/** Picks an unused fictional number: AAA-555-01XX. */
export function assignNumber(areaCode?: string, exclude?: Set<string>): string {
  const ac = /^[2-9]\d{2}$/.test(areaCode ?? "") ? (areaCode as string) : "512";
  const used = new Set(getState().accounts.flatMap((a) => a.lines.map((l) => l.number)));
  exclude?.forEach((n) => used.add(n));
  for (let i = 0; i < 200; i++) {
    const n = `${ac}55501${String(Math.floor(Math.random() * 100)).padStart(2, "0")}`;
    if (!used.has(n)) return n;
  }
  return `${ac}5550199`;
}

export function blankUsage(): Usage {
  return { dataGb: 0, hotspotGb: 0, talkMin: 0, texts: 0 };
}

/* ------------------------------------------------------------------ */
/* Checkout                                                            */
/* ------------------------------------------------------------------ */

export interface PlaceOrderInput {
  contact: { name: string; email: string; phone: string };
  shipping?: Order["shipping"];
  password?: string;
  card: { number: string; expiry: string; name: string };
  agentId?: string;
}

/**
 * Turns the cart into an order. Creates an account (or adds lines to the
 * signed-in one), signs the customer in, clears the cart.
 * eSIM lines are active immediately; physical SIM lines stay "pending" until
 * activated on /activate.
 */
export function placeOrder(input: PlaceOrderInput): Order {
  const s = getState();
  const cart = s.cart;
  const totals = cartTotals(cart);
  const now = new Date().toISOString();
  const renewsOn = addDays(now, 30 * cart.term);
  const last4 = digits(input.card.number).slice(-4);
  const brand = cardBrand(input.card.number);
  const methodLabel = `${brand} ${maskCard(input.card.number)}`;

  let account = s.accounts.find((a) => a.id === s.session.accountId) ?? findAccountByEmail(input.contact.email);
  const isNew = !account;
  if (!account) {
    account = {
      id: uid(),
      name: input.contact.name,
      email: input.contact.email.trim(),
      password: input.password || "telgoo5demo",
      zip: input.shipping?.zip ?? "",
      createdAt: now,
      autopay: cart.autopay,
      credit: 0,
      lines: [],
      payments: [],
      methods: [],
    };
  }

  const taken = new Set<string>();
  const orderLines: OrderLine[] = cart.lines.map((l) => {
    const assignedNumber = l.numberMode === "port" && l.port ? digits(l.port.number) : assignNumber(l.areaCode, taken);
    taken.add(assignedNumber);
    return { ...l, assignedNumber };
  });

  const newLines: Line[] = orderLines.map((l, i) => ({
    id: uid(),
    number: l.assignedNumber,
    nickname: i === 0 ? input.contact.name.split(" ")[0] || "Line 1" : `Line ${account!.lines.length + i + 1}`,
    planId: l.planId,
    status: l.sim === "esim" ? "active" : "pending",
    sim: l.sim,
    imei: l.device?.kind === "byop" ? l.device.imei : undefined,
    deviceName: l.device?.kind === "byop" ? l.device.model : l.device?.kind === "buy" ? (getPhone(l.device.phoneId)?.name ?? l.device.name) : undefined,
    addons: l.addons.filter((a) => a !== "data2"),
    usage: blankUsage(),
    activatedAt: now,
    renewsOn,
  }));

  const order: Order = {
    id: uid(),
    ref: reference("T5"),
    createdAt: now,
    accountId: account.id,
    contact: input.contact,
    shipping: input.shipping,
    lines: orderLines,
    term: cart.term,
    autopay: cart.autopay,
    totals: {
      monthly: totals.quote.monthly,
      plans: totals.quote.dueToday,
      devices: totals.devices,
      tax: totals.tax,
      total: totals.total,
    },
    payment: { brand, last4 },
    status: "placed",
    agentId: input.agentId ?? s.session.agentId ?? undefined,
  };

  const payment: Payment = {
    id: uid(),
    ref: order.ref,
    date: now,
    amount: totals.total,
    description: `New order · ${orderLines.length} line${orderLines.length === 1 ? "" : "s"}`,
    kind: "order",
    lineNumbers: orderLines.map((l) => l.assignedNumber),
    method: methodLabel,
  };

  const finalAccount: Account = {
    ...account,
    autopay: account.autopay || cart.autopay,
    lines: [...account.lines, ...newLines],
    payments: [payment, ...account.payments],
    methods: account.methods.some((m) => m.last4 === last4)
      ? account.methods
      : [...account.methods, { id: uid(), brand, last4, expiry: input.card.expiry }],
  };

  update((st) => ({
    ...st,
    accounts: isNew ? [...st.accounts, finalAccount] : st.accounts.map((a) => (a.id === finalAccount.id ? finalAccount : a)),
    orders: [order, ...st.orders],
    cart: { lines: [], term: 1, autopay: true },
    session: { ...st.session, accountId: st.session.agentId && !st.session.accountId ? st.session.accountId : finalAccount.id },
  }));

  return order;
}

export function planName(id: PlanId): string {
  return PLAN_BY_ID[id]?.name ?? id;
}

/** Cards that end in 0002 decline, to demo the error path. */
export function cardDeclines(cardNumber: string): boolean {
  return digits(cardNumber) === "4000000000000002";
}
