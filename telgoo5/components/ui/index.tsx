"use client";
/**
 * Telgoo5 UI primitives. Import from "@/components/ui".
 * Every interactive primitive ships default · hover · focus-visible · active · disabled.
 */
import Link from "next/link";
import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Icon, type IconName } from "./Icon";
import { SignalRings } from "@/components/viz";
import s from "./ui.module.css";

export { Icon, type IconName };

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ Button */

type Variant = "primary" | "accent" | "secondary" | "quiet" | "link" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonBaseProps {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  loading?: boolean;
  icon?: IconName;
  iconLeft?: IconName;
  className?: string;
  children?: ReactNode;
}

type ButtonProps = ButtonBaseProps & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type LinkButtonProps = ButtonBaseProps & { href: string; onClick?: () => void; "aria-label"?: string; target?: string; rel?: string };

function btnClass({ variant = "primary", size = "md", block, className }: ButtonBaseProps) {
  return cx(s.btn, s[variant], size !== "md" && s[size], block && s.block, className);
}

/** <Button> renders a button; pass href to render a Next <Link> with the same look. */
export function Button(props: ButtonProps | LinkButtonProps) {
  const { variant, size, block, loading, icon, iconLeft, className, children } = props;
  const cls = btnClass({ variant, size, block, className });
  const inner = (
    <>
      {loading ? <span className={s.spinner} aria-hidden /> : iconLeft ? <Icon name={iconLeft} size={18} /> : null}
      {children}
      {icon && !loading ? <Icon name={icon} size={18} /> : null}
    </>
  );
  if ("href" in props && props.href !== undefined) {
    const { href, onClick, target, rel } = props as LinkButtonProps;
    return (
      <Link
        href={href}
        className={cls}
        onClick={onClick}
        target={target}
        rel={rel ?? (target === "_blank" ? "noopener noreferrer" : undefined)}
        aria-label={props["aria-label"]}
      >
        {inner}
      </Link>
    );
  }
  const { variant: _v, size: _s, block: _b, loading: _l, icon: _i, iconLeft: _il, className: _c, children: _ch, type, disabled, ...rest } =
    props as ButtonProps;
  return (
    <button type={type ?? "button"} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {inner}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  className,
  ...rest
}: { icon: IconName; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={cx(s.iconBtn, className)} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={20} />
    </button>
  );
}

/* ------------------------------------------------------------------ Fields */

interface FieldShellProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  /** Rendered on the label row, right side — usually a <TestValue>. */
  action?: ReactNode;
  className?: string;
}

function FieldShell({
  id,
  label,
  hint,
  error,
  optional,
  action,
  className,
  children,
}: FieldShellProps & { id: string; children: ReactNode }) {
  return (
    <div className={cx(s.field, className)}>
      <div className={s.labelRow}>
        <label htmlFor={id} className={s.label}>
          {label}
          {optional ? <span className={s.optional}> (optional)</span> : null}
        </label>
        {action}
      </div>
      {children}
      {error ? (
        <p className={s.error} id={`${id}-err`} role="alert">
          <Icon name="alert" size={16} />
          {error}
        </p>
      ) : hint ? (
        <p className={s.hint} id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type TextFieldProps = FieldShellProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
    /** Tabular, spaced digits for IMEI / ICCID / card numbers. */
    mono?: boolean;
  };

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hint, error, optional, action, className, mono, id: idProp, ...input },
  ref,
) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} action={action} className={className}>
      <div className={s.control}>
        <input
          ref={ref}
          id={id}
          className={cx(s.input, mono && s.mono)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          {...input}
        />
      </div>
    </FieldShell>
  );
});

type SelectFieldProps = FieldShellProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> & {
    options: { value: string; label: string; disabled?: boolean }[];
    placeholder?: string;
  };

export function SelectField({ label, hint, error, optional, action, className, options, placeholder, id: idProp, ...rest }: SelectFieldProps) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} action={action} className={className}>
      <div className={s.control}>
        <select
          id={id}
          className={s.select}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          {...rest}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
        <Icon name="chevronDown" size={18} className={s.selectChevron} />
      </div>
    </FieldShell>
  );
}

type TextAreaProps = FieldShellProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">;

export function TextArea({ label, hint, error, optional, action, className, id: idProp, ...rest }: TextAreaProps) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} action={action} className={className}>
      <textarea
        id={id}
        className={s.textarea}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        {...rest}
      />
    </FieldShell>
  );
}

/** Dashed pill that fills a field with a known-good demo value. */
export function TestValue({ onUse, label = "Use test value", disabled }: { onUse: () => void; label?: string; disabled?: boolean }) {
  return (
    <button type="button" className={s.testValue} onClick={onUse} disabled={disabled}>
      <Icon name="bolt" size={12} />
      {label}
    </button>
  );
}

/* ------------------------------------------------------------------ Segmented */

export function Segmented<T extends string | number>({
  label,
  value,
  onChange,
  options,
  full,
  className,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; sub?: ReactNode; disabled?: boolean }[];
  full?: boolean;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = options.findIndex((o) => o.value === value);
  const move = (dir: number) => {
    let i = idx;
    for (let n = 0; n < options.length; n++) {
      i = (i + dir + options.length) % options.length;
      if (!options[i].disabled) break;
    }
    onChange(options[i].value);
    refs.current[i]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={cx(s.segmented, full && s.full, className)}>
      {options.map((o, i) => (
        <button
          key={String(o.value)}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value || (idx === -1 && i === 0) ? 0 : -1}
          disabled={o.disabled}
          className={s.segment}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") {
              e.preventDefault();
              move(1);
            } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
              e.preventDefault();
              move(-1);
            }
          }}
        >
          {o.label}
          {o.sub ? <span className={s.segmentSub}>{o.sub}</span> : null}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Stepper */

export function Stepper({
  label,
  value,
  min = 1,
  max = 5,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className={s.stepper} role="group" aria-label={label}>
      <button type="button" className={s.stepBtn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Fewer ${label.toLowerCase()}`}>
        <Icon name="minus" size={18} />
      </button>
      <output className={s.stepValue} aria-live="polite" aria-label={`${value} ${label.toLowerCase()}`}>
        {value}
      </output>
      <button type="button" className={s.stepBtn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ Switch */

export function Switch({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: ReactNode;
  hint?: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className={s.switchRow}>
      <span className={s.switchText}>
        <label htmlFor={id} className={s.switchLabel}>
          {label}
        </label>
        {hint ? <span className={s.switchHint}>{hint}</span> : null}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        className={s.switch}
        onClick={() => onChange(!checked)}
        disabled={disabled}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ Choice (radio / checkbox cards) */

export function ChoiceGroup<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  className,
}: {
  legend: ReactNode;
  name: string;
  value: T | "";
  onChange: (v: T) => void;
  options: { value: T; title: ReactNode; desc?: ReactNode; aside?: ReactNode; disabled?: boolean }[];
  className?: string;
}) {
  return (
    <fieldset className={cx(s.choices, className)}>
      <legend className={s.choicesLegend}>{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className={s.choice}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} disabled={o.disabled} />
          <span className={s.choiceMark} aria-hidden>
            <Icon name="check" size={12} strokeWidth={2.5} />
          </span>
          <span className={s.choiceBody}>
            <span className={s.choiceTitle}>{o.title}</span>
            {o.desc ? <span className={s.choiceDesc}>{o.desc}</span> : null}
          </span>
          {o.aside ? <span className={s.choiceAside}>{o.aside}</span> : <span />}
        </label>
      ))}
    </fieldset>
  );
}

export function Checkbox({
  checked,
  onChange,
  title,
  desc,
  aside,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: ReactNode;
  desc?: ReactNode;
  aside?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className={cx(s.choice, s.checkbox)}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span className={s.choiceMark} aria-hidden>
        <Icon name="check" size={12} strokeWidth={2.5} />
      </span>
      <span className={s.choiceBody}>
        <span className={s.choiceTitle}>{title}</span>
        {desc ? <span className={s.choiceDesc}>{desc}</span> : null}
      </span>
      {aside ? <span className={s.choiceAside}>{aside}</span> : <span />}
    </label>
  );
}

/* ------------------------------------------------------------------ Status */

export function Status({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "success" | "error" | "warn";
  children: ReactNode;
  className?: string;
}) {
  const icon: IconName = tone === "success" ? "check" : tone === "error" || tone === "warn" ? "alert" : "info";
  return (
    <div className={cx(s.status, tone !== "info" && s[tone], className)} role={tone === "error" ? "alert" : "status"}>
      <Icon name={icon} size={18} />
      <div>{children}</div>
    </div>
  );
}

export function Tag({ tone, children, dot }: { tone?: "accent" | "solid" | "danger" | "warn"; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cx(s.tag, tone && s[tone])}>
      {dot ? <span className={s.dot} aria-hidden /> : null}
      {children}
    </span>
  );
}

/** "Sample data" marker. Put it next to any figure that isn't real. */
export function Sample({ children = "Sample data" }: { children?: ReactNode }) {
  return <span className={s.sample}>{children}</span>;
}

/* ------------------------------------------------------------------ Margin notes (the signature) */

/** Main column + right margin for notes. Margin collapses under content below 70rem. */
export function Spread({
  children,
  margin,
  marginTitle = "Good to know",
  className,
}: {
  children: ReactNode;
  margin?: ReactNode;
  marginTitle?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx(s.spread, className)}>
      <div style={{ minWidth: 0 }}>{children}</div>
      {margin ? (
        <aside className={s.margin} aria-label="Plain-English notes">
          {marginTitle ? <p className={s.marginTitle}>{marginTitle}</p> : null}
          {margin}
        </aside>
      ) : null}
    </div>
  );
}

/** Rounded surface. tone: card (white, bordered) · mint · ink. Never nest panels. */
export function Panel({
  tone = "card",
  raised,
  className,
  children,
  as: As = "div",
  ...rest
}: {
  tone?: "card" | "mint" | "ink";
  raised?: boolean;
  className?: string;
  children: ReactNode;
  as?: "div" | "section" | "article" | "aside" | "form";
} & Record<string, unknown>) {
  const toneClass = tone === "mint" ? s.panelMint : tone === "ink" ? s.panelInk : s.panelCard;
  return (
    <As className={cx(s.panel, toneClass, raised && s.panelRaised, className)} {...rest}>
      {children}
    </As>
  );
}

/** A numbered margin note. n is shown in an accent pill; omit n for an unnumbered note. */
export function Note({ n, children, id }: { n?: number | string; children: ReactNode; id?: string }) {
  return (
    <p className={s.note} id={id ?? (n !== undefined ? `note-${n}` : undefined)}>
      <span className={cx(s.noteMark, n === undefined && s.plain)} aria-hidden={n === undefined}>
        {n ?? "i"}
      </span>
      <span>{children}</span>
    </p>
  );
}

/** Superscript reference that jumps to <Note n={n}>. */
export function Ref({ n }: { n: number | string }) {
  return (
    <a href={`#note-${n}`} className={s.ref} aria-label={`Note ${n}`}>
      {n}
    </a>
  );
}

/* ------------------------------------------------------------------ Headings */

export function PageHead({
  kicker,
  title,
  deck,
  children,
  art,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  deck?: ReactNode;
  children?: ReactNode;
  /** Decorative SVG on the right. Defaults to <SignalRings/>; pass null for none. */
  art?: ReactNode | null;
}) {
  return (
    <header className={s.pageHead}>
      {art === null ? null : <div className={s.pageArt}>{art ?? <SignalRings />}</div>}
      <div className={cx("page", s.pageHeadInner)}>
        {kicker ? <p className="kicker">{kicker}</p> : null}
        <h1 className={s.pageTitle}>{title}</h1>
        {deck ? <p className={s.pageDeck}>{deck}</p> : null}
        {children}
      </div>
    </header>
  );
}

export function SectionHead({
  title,
  deck,
  kicker,
  as: As = "h2",
  id,
}: {
  title: ReactNode;
  deck?: ReactNode;
  kicker?: ReactNode;
  as?: "h2" | "h3";
  id?: string;
}) {
  return (
    <div className={s.sectionHead}>
      {kicker ? <p className="kicker">{kicker}</p> : null}
      <As className={s.sectionTitle} id={id}>
        {title}
      </As>
      {deck ? <p className={s.sectionDeck}>{deck}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Accordion */

export function Accordion({ items, className }: { items: { q: ReactNode; a: ReactNode; id?: string }[]; className?: string }) {
  return (
    <div className={cx(s.accordion, className)}>
      {items.map((it, i) => (
        <details key={it.id ?? i} className={s.accItem} id={it.id}>
          <summary className={s.accSummary}>
            <span>{it.q}</span>
            <span className={s.accIcon} aria-hidden>
              <Icon name="plus" size={18} />
            </span>
          </summary>
          <div className={s.accBody}>{it.a}</div>
        </details>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Dialog */

export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={s.dialog}
      onClose={onClose}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby={titleId}
    >
      <div className={s.dialogHead}>
        <h2 className={s.dialogTitle} id={titleId}>
          {title}
        </h2>
        <IconButton icon="x" label="Close" onClick={onClose} />
      </div>
      <div className={s.dialogBody}>{children}</div>
    </dialog>
  );
}

/* ------------------------------------------------------------------ Data list */

export function DataList({
  rows,
  className,
}: {
  rows: { label: ReactNode; value: ReactNode; tone?: "total" | "credit" }[];
  className?: string;
}) {
  return (
    <dl className={cx(s.dl, className)}>
      {rows.map((r, i) => (
        <div key={i} className={cx(s.dlRow, r.tone && s[r.tone])}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ------------------------------------------------------------------ Animated number */

/** Counts smoothly to a new value. Instant under reduced motion. */
export function AnimatedNumber({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || from.current === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    const dur = 420;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(a + (value - a) * e);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value]);
  return (
    <span className={cx("tnum", className)}>
      <span aria-hidden>{format(Math.round(shown * 100) / 100)}</span>
      <span className="visually-hidden">{format(value)}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ Motion */

/** Re-exported for convenience. Prefer the kit in "@/components/viz". */
export { useMotionOK } from "@/components/viz/motion";
