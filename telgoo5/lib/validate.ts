/** Validators. Each returns an error message string, or null when valid. */
import { digits } from "./format";

export function luhnOk(num: string): boolean {
  const d = digits(num);
  if (d.length < 2) return false;
  let sum = 0;
  let dbl = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = d.charCodeAt(i) - 48;
    if (dbl) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

/** Appends a Luhn check digit to a digit string. */
export function withLuhn(body: string): string {
  for (let c = 0; c <= 9; c++) {
    if (luhnOk(body + c)) return body + c;
  }
  return body + "0";
}

export function required(v: string, label = "This field"): string | null {
  return v.trim() ? null : `${label} is required.`;
}

export function zipError(v: string): string | null {
  if (!v.trim()) return "Enter a 5-digit ZIP code.";
  return /^\d{5}$/.test(v.trim()) ? null : "A ZIP code is 5 digits, like 78701.";
}

export function phoneError(v: string): string | null {
  let d = digits(v);
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  if (!d) return "Enter a 10-digit phone number.";
  if (d.length !== 10) return "Phone numbers have 10 digits, area code first.";
  if (d[0] === "0" || d[0] === "1") return "US area codes don't start with 0 or 1.";
  return null;
}

export function emailError(v: string): string | null {
  if (!v.trim()) return "Enter an email address.";
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : "That email address looks incomplete.";
}

export function imeiError(v: string): string | null {
  const d = digits(v);
  if (!d) return "Enter the 15-digit IMEI. Dial *#06# to see it.";
  if (d.length !== 15) return `An IMEI has 15 digits — this one has ${d.length}.`;
  if (!luhnOk(d)) return "That IMEI fails its check digit. Re-check the last digit.";
  return null;
}

/** SIM card ICCID: 19–20 digits starting with 89, Luhn-valid. */
export function iccidError(v: string): string | null {
  const d = digits(v);
  if (!d) return "Enter the SIM number (ICCID) printed on the card.";
  if (!d.startsWith("89")) return "SIM numbers start with 89.";
  if (d.length < 19 || d.length > 20) return "A SIM number has 19 or 20 digits.";
  if (!luhnOk(d)) return "That SIM number fails its check digit.";
  return null;
}

export function cardError(v: string): string | null {
  const d = digits(v);
  if (!d) return "Enter a card number.";
  if (d.length < 13 || d.length > 19) return "Card numbers are 13 to 19 digits.";
  if (!luhnOk(d)) return "That card number isn't valid. Use the test card.";
  return null;
}

export function expiryError(v: string, now = new Date()): string | null {
  const m = /^(\d{2})\/(\d{2})$/.exec(v.trim());
  if (!m) return "Use MM/YY.";
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return "Month must be 01–12.";
  const end = new Date(year, month, 1);
  if (end <= now) return "This card has expired.";
  return null;
}

export function cvcError(v: string): string | null {
  return /^\d{3,4}$/.test(v.trim()) ? null : "3 or 4 digits on the back.";
}

export function pinError(v: string, len = 4): string | null {
  return new RegExp(`^\\d{${len}}$`).test(v.trim()) ? null : `Enter a ${len}-digit PIN.`;
}

/** Runs a map of validators; returns only the failing fields. */
export function collect<T extends string>(checks: Record<T, string | null>): Partial<Record<T, string>> {
  const out: Partial<Record<T, string>> = {};
  for (const k in checks) {
    const msg = checks[k];
    if (msg) out[k] = msg;
  }
  return out;
}
