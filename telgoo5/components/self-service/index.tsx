"use client";
/**
 * Pieces shared by /activate, /refill and /account.
 */
import { useMemo, type ReactNode } from "react";
import { DataList, Sample, Tag, TestValue, TextField } from "@/components/ui";
import { cardInput, date, digits, expiryInput, money2, phone, time } from "@/lib/format";
import type { Payment } from "@/lib/store";
import { TEST } from "@/lib/test-values";
import { cardError, collect, cvcError, expiryError, zipError } from "@/lib/validate";
import type { CardDraft } from "@/lib/self-service";
import s from "./self-service.module.css";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ Card fields */

export type CardErrors = Partial<Record<keyof CardDraft, string>>;

export function validateCard(c: CardDraft): CardErrors {
  return collect({
    number: cardError(c.number),
    expiry: expiryError(c.expiry),
    cvc: cvcError(c.cvc),
    zip: zipError(c.zip),
  });
}

/** Card number, expiry, CVC and billing ZIP — with a good and a declined test card. */
export function CardFields({
  value,
  onChange,
  errors = {},
  idPrefix,
  disabled,
}: {
  value: CardDraft;
  onChange: (c: CardDraft) => void;
  errors?: CardErrors;
  idPrefix: string;
  disabled?: boolean;
}) {
  const set = (patch: Partial<CardDraft>) => onChange({ ...value, ...patch });
  return (
    <div className={s.cardFields}>
      <TextField
        id={`${idPrefix}-number`}
        className={s.cardNumber}
        label="Card number"
        mono
        inputMode="numeric"
        autoComplete="cc-number"
        placeholder="1234 5678 9012 3456"
        value={value.number}
        onChange={(e) => set({ number: cardInput(e.target.value) })}
        error={errors.number}
        disabled={disabled}
        action={
          <span className={s.testRow}>
            <TestValue
              label="Test card"
              disabled={disabled}
              onUse={() => onChange({ number: TEST.card.number, expiry: TEST.card.expiry, cvc: TEST.card.cvc, zip: TEST.card.zip })}
            />
            <TestValue
              label="Declined card"
              disabled={disabled}
              onUse={() => onChange({ number: TEST.cardDeclined, expiry: TEST.card.expiry, cvc: TEST.card.cvc, zip: TEST.card.zip })}
            />
          </span>
        }
      />
      <TextField
        id={`${idPrefix}-expiry`}
        label="Expiry"
        inputMode="numeric"
        autoComplete="cc-exp"
        placeholder="MM/YY"
        value={value.expiry}
        onChange={(e) => set({ expiry: expiryInput(e.target.value) })}
        error={errors.expiry}
        disabled={disabled}
      />
      <TextField
        id={`${idPrefix}-cvc`}
        label="CVC"
        inputMode="numeric"
        autoComplete="cc-csc"
        placeholder="123"
        maxLength={4}
        value={value.cvc}
        onChange={(e) => set({ cvc: digits(e.target.value).slice(0, 4) })}
        error={errors.cvc}
        disabled={disabled}
      />
      <TextField
        id={`${idPrefix}-zip`}
        label="Billing ZIP"
        inputMode="numeric"
        autoComplete="postal-code"
        placeholder="78701"
        maxLength={5}
        value={value.zip}
        onChange={(e) => set({ zip: digits(e.target.value).slice(0, 5) })}
        error={errors.zip}
        disabled={disabled}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ Sample QR */

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 1000) / 1000;
  };
}

/**
 * A decorative QR-like pattern. It is NOT a working code — the caption says so.
 */
export function SampleQr({ seed, size = 168, caption = "Sample QR — not scannable", className }: { seed: string; size?: number; caption?: ReactNode; className?: string }) {
  const n = 25;
  const cells = useMemo(() => {
    const rnd = seeded(seed);
    const out: [number, number][] = [];
    const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (inFinder(x, y)) continue;
        if (rnd() > 0.52) out.push([x, y]);
      }
    }
    return out;
  }, [seed]);
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={1.6} className={s.qrFinder} />
      <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.8} className={s.qrDot} />
    </g>
  );
  return (
    <figure className={cx(s.qr, className)}>
      <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={size} height={size} aria-hidden focusable="false">
        <rect x={-2} y={-2} width={n + 4} height={n + 4} rx={3} className={s.qrBg} />
        {cells.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x + 0.08} y={y + 0.08} width={0.84} height={0.84} rx={0.22} className={s.qrDot} />
        ))}
        {finder(0, 0)}
        {finder(n - 7, 0)}
        {finder(0, n - 7)}
      </svg>
      <figcaption className={s.qrCaption}>{caption}</figcaption>
    </figure>
  );
}

/* ------------------------------------------------------------------ Receipt rows */

const KIND_LABEL: Record<Payment["kind"], string> = {
  order: "New order",
  refill: "Refill",
  renewal: "Monthly renewal",
  addon: "Add-on",
  "plan-change": "Plan change",
};

export function paymentKindLabel(k: Payment["kind"]): string {
  return KIND_LABEL[k];
}

export function ReceiptRows({ payment, extra = [] }: { payment: Payment; extra?: { label: ReactNode; value: ReactNode }[] }) {
  return (
    <DataList
      rows={[
        { label: "Reference", value: <span className="tnum">{payment.ref}</span> },
        { label: "Date", value: `${date(payment.date)}, ${time(payment.date)}` },
        { label: "Type", value: KIND_LABEL[payment.kind] },
        { label: "For", value: payment.description },
        ...(payment.lineNumbers.length
          ? [{ label: payment.lineNumbers.length === 1 ? "Line" : "Lines", value: payment.lineNumbers.map((n) => phone(n)).join(", ") }]
          : []),
        { label: "Paid with", value: payment.method },
        ...extra,
        {
          label: (
            <>
              Total charged <Sample>Sample</Sample>
            </>
          ),
          value: <span className="tnum">{money2(payment.amount)}</span>,
          tone: "total" as const,
        },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ Small layout helpers */

/** Label + big value, used in summary rows. */
export function Stat({ label, value, sub, className }: { label: ReactNode; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cx(s.stat, className)}>
      <p className={s.statLabel}>{label}</p>
      <p className={s.statValue}>{value}</p>
      {sub ? <p className={s.statSub}>{sub}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Line status */

export function LineStatusTag({ status }: { status: "active" | "pending" | "suspended" }) {
  if (status === "active")
    return (
      <Tag tone="accent" dot>
        Active
      </Tag>
    );
  if (status === "pending")
    return (
      <Tag tone="warn" dot>
        Waiting to activate
      </Tag>
    );
  return (
    <Tag tone="danger" dot>
      Suspended
    </Tag>
  );
}
