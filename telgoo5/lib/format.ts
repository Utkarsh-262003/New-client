/** Formatting helpers. Pure, safe on server and client. */

const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** $45 for whole numbers, $44.50 otherwise. */
export function money(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? usd0.format(rounded) : usd2.format(rounded);
}

/** Always two decimals: $45.00 — use on receipts and invoices. */
export function money2(n: number): string {
  return usd2.format(Math.round(n * 100) / 100);
}

export function digits(s: string): string {
  return s.replace(/\D/g, "");
}

/** (512) 555-0142 from any 10-digit input (a leading 1 is dropped). */
export function phone(s: string): string {
  let d = digits(s);
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  if (d.length !== 10) return s;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/** Progressive formatting while typing a phone number. */
export function phoneInput(s: string): string {
  const d = digits(s).slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/** 4242 4242 4242 4242 while typing. */
export function cardInput(s: string): string {
  return digits(s)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

/** MM/YY while typing. */
export function expiryInput(s: string): string {
  const d = digits(s).slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}/${d.slice(2)}`;
}

/** Card network from the number's prefix. */
export function cardBrand(cardNumber: string): string {
  const d = digits(cardNumber);
  if (/^4/.test(d)) return "Visa";
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(d)) return "Mastercard";
  if (/^3[47]/.test(d)) return "Amex";
  if (/^(6011|65|64[4-9])/.test(d)) return "Discover";
  return "Card";
}

export function maskCard(cardNumber: string): string {
  const d = digits(cardNumber);
  return `•••• ${d.slice(-4)}`;
}

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const dateShort = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const dateLong = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

export function date(iso: string | number | Date): string {
  return dateFmt.format(new Date(iso));
}
export function dateShortFmt(iso: string | number | Date): string {
  return dateShort.format(new Date(iso));
}
export function dateLongFmt(iso: string | number | Date): string {
  return dateLong.format(new Date(iso));
}
export function time(iso: string | number | Date): string {
  return timeFmt.format(new Date(iso));
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Short, human-readable reference like T5-7K3Q-92. Not cryptographic; demo only. */
export function reference(prefix = "T5"): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${prefix}-${out.slice(0, 4)}-${out.slice(4)}`;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function addDays(iso: string | Date, days: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function daysBetween(a: string | Date, b: string | Date): number {
  const ms = new Date(b).getTime() - new Date(a).getTime();
  return Math.round(ms / 86_400_000);
}
