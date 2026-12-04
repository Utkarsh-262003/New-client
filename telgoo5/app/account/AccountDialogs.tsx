"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Button, Checkbox, ChoiceGroup, DataList, Dialog, IconButton, Sample, Status } from "@/components/ui";
import { CardFields, ReceiptRows, SampleQr, validateCard, type CardErrors } from "@/components/self-service";
import { ADDONS, PLANS, PLAN_BY_ID, type PlanId } from "@/lib/data/plans";
import { addDays, date, digits, money, money2, phone } from "@/lib/format";
import { addPayment, updateAccount, updateLine, type Account, type Line, type PaymentKind } from "@/lib/store";
import {
  DECLINE_MESSAGE,
  EMPTY_CARD,
  EXT,
  addTopup,
  cardBrand,
  cardDeclines,
  daysLeft,
  lineMonthly,
  methodLabel,
  patchExtMap,
  prorate,
  readExt,
  sixDigitPin,
  withTax,
  type CardDraft,
  type PendingPlanMap,
  type PinExpiryMap,
} from "@/lib/self-service";
import type { DialogState } from "./Dashboard";
import s from "./account.module.css";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function AccountDialogs({
  account,
  dlg,
  setDlg,
  ext,
}: {
  account: Account;
  dlg: DialogState | null;
  setDlg: (d: DialogState | null) => void;
  ext: Record<string, unknown>;
}) {
  const line = dlg?.lineId ? account.lines.find((l) => l.id === dlg.lineId) : undefined;
  const close = () => setDlg(null);
  const key = dlg ? `${dlg.kind}-${dlg.lineId ?? ""}-${dlg.paymentId ?? ""}` : "none";

  let title: ReactNode = "";
  let body: ReactNode = null;
  if (dlg) {
    switch (dlg.kind) {
      case "plan":
        title = "Change plan";
        body = line ? <PlanDialog key={key} account={account} line={line} ext={ext} close={close} addCard={() => setDlg({ kind: "addCard" })} /> : null;
        break;
      case "addons":
        title = "Add-ons";
        body = line ? <AddonsDialog key={key} account={account} line={line} close={close} addCard={() => setDlg({ kind: "addCard" })} /> : null;
        break;
      case "topup":
        title = "Buy 2 GB of data";
        body = line ? <TopupDialog key={key} account={account} line={line} close={close} addCard={() => setDlg({ kind: "addCard" })} /> : null;
        break;
      case "suspend":
        title = line?.status === "suspended" ? "Restore service" : "Report lost or stolen";
        body = line ? <SuspendDialog key={key} account={account} line={line} close={close} /> : null;
        break;
      case "pin":
        title = "Number transfer PIN";
        body = line ? <PinDialog key={key} account={account} line={line} ext={ext} close={close} /> : null;
        break;
      case "qr":
        title = "Move your eSIM";
        body = line ? <QrDialog key={key} line={line} close={close} /> : null;
        break;
      case "addCard":
        title = "Add a card";
        body = <AddCardDialog key={key} account={account} close={close} />;
        break;
      case "receipt": {
        const p = account.payments.find((x) => x.id === dlg.paymentId);
        title = "Receipt";
        body = p ? <ReceiptDialog key={key} payment={p} email={account.email} close={close} /> : null;
        break;
      }
    }
  }

  return (
    <Dialog open={Boolean(dlg)} onClose={close} title={title}>
      {body}
    </Dialog>
  );
}

/* ------------------------------------------------------------------ shared bits */

type Charge = { ok: true } | { ok: false };

function useCharge(account: Account) {
  const [busy, setBusy] = useState(false);
  const method = account.methods[0];
  async function charge(amount: number, kind: PaymentKind, description: string, lineNumbers: string[]): Promise<Charge> {
    if (!method) return { ok: false };
    setBusy(true);
    await wait(900);
    addPayment(account.id, { kind, amount, description, lineNumbers, method: methodLabel(method) });
    setBusy(false);
    return { ok: true };
  }
  return { busy, method, charge };
}

function NoCard({ addCard }: { addCard: () => void }) {
  return (
    <Status tone="warn">
      There&apos;s no card on this account yet.{" "}
      <button type="button" className={s.inlineLink} onClick={addCard}>
        Add a card
      </button>{" "}
      first.
    </Status>
  );
}

function Foot({ children }: { children: ReactNode }) {
  return <div className={s.dlgFoot}>{children}</div>;
}

/* ------------------------------------------------------------------ Change plan */

function PlanDialog({ account, line, ext, close, addCard }: { account: Account; line: Line; ext: Record<string, unknown>; close: () => void; addCard: () => void }) {
  const scheduled = readExt<PendingPlanMap>(ext, EXT.pendingPlan, {})[line.id];
  const [pick, setPick] = useState<PlanId>(scheduled?.planId ?? line.planId);
  const [done, setDone] = useState<string | null>(null);
  const { busy, method, charge } = useCharge(account);

  const cur = lineMonthly(account, line.id);
  const next = lineMonthly(account, line.id, { planId: pick });
  const diff = Math.round((next - cur) * 100) / 100;
  const left = Math.max(1, Math.min(30, daysLeft(line.renewsOn)));
  const pro = withTax(prorate(Math.max(0, diff), left));
  const upgrade = pick !== line.planId && diff > 0;
  const downgrade = pick !== line.planId && diff <= 0;

  async function confirm() {
    const newPlan = PLAN_BY_ID[pick];
    const addons = pick === "lite" ? line.addons.filter((a) => a !== "hotspot10") : line.addons;
    if (pick === line.planId) {
      patchExtMap(EXT.pendingPlan, line.id, null);
      setDone(`Staying on ${newPlan.name}. The scheduled switch is cancelled.`);
      return;
    }
    if (upgrade) {
      const r = await charge(pro.total, "plan-change", `Upgrade to ${newPlan.name}, prorated ${left} days · ${line.nickname}`, [line.number]);
      if (!r.ok) return;
      updateLine(account.id, line.id, { planId: pick, addons });
      patchExtMap(EXT.pendingPlan, line.id, null);
      setDone(`${line.nickname} is on ${newPlan.name} now. We charged ${money2(pro.total)} for the rest of this cycle.`);
    } else {
      patchExtMap(EXT.pendingPlan, line.id, { planId: pick, at: new Date().toISOString() });
      setDone(`${line.nickname} switches to ${newPlan.name} on ${date(line.renewsOn)}. Nothing to pay today.`);
    }
  }

  if (done) {
    return (
      <>
        <Status tone="success">{done}</Status>
        <Foot>
          <Button onClick={close}>Done</Button>
        </Foot>
      </>
    );
  }

  return (
    <>
      <p className={s.dlgLead}>
        {line.nickname} · {phone(line.number)}. Prices include your multi-line {account.autopay ? "and autopay " : ""}discounts. <Sample>Sample</Sample>
      </p>
      <ChoiceGroup<PlanId>
        legend="Plan"
        name={`plan-${line.id}`}
        value={pick}
        onChange={setPick}
        options={PLANS.map((p) => ({
          value: p.id,
          title: `${p.name} · ${p.data}`,
          desc: p.id === line.planId ? "Your current plan" : scheduled?.planId === p.id ? `Scheduled for ${date(line.renewsOn)}` : p.forWho,
          aside: (
            <span className="tnum">
              {money(lineMonthly(account, line.id, { planId: p.id }))}
              <span className={s.per}>/mo</span>
            </span>
          ),
        }))}
      />
      <div aria-live="polite">
        {pick === line.planId ? (
          scheduled ? <Status>Keep {PLAN_BY_ID[line.planId].name} and cancel the switch to {PLAN_BY_ID[scheduled.planId].name}?</Status> : <Status>This is the plan you have now.</Status>
        ) : upgrade ? (
          <DataList
            rows={[
              { label: "New monthly price", value: `${money2(next)}/mo (+${money2(diff)})` },
              { label: `Rest of this cycle (${left} days)`, value: money2(pro.subtotal) },
              { label: "Est. taxes & fees", value: money2(pro.tax) },
              { label: "Pay today", value: money2(pro.total), tone: "total" },
            ]}
          />
        ) : (
          <Status>
            Moving down a plan starts at your renewal on <strong>{date(line.renewsOn)}</strong>, so you keep what you&apos;ve paid for. Then it&apos;s{" "}
            {money2(next)}/mo ({money2(Math.abs(diff))} less). Nothing to pay today.
          </Status>
        )}
      </div>
      {upgrade && !method ? <NoCard addCard={addCard} /> : null}
      <Foot>
        <Button variant="quiet" onClick={close}>
          Cancel
        </Button>
        <Button
          onClick={confirm}
          loading={busy}
          disabled={(pick === line.planId && !scheduled) || (upgrade && !method)}
          variant={upgrade ? "accent" : "primary"}
        >
          {upgrade ? `Upgrade & pay ${money2(pro.total)}` : downgrade ? "Schedule the switch" : "Keep this plan"}
        </Button>
      </Foot>
      {upgrade && method ? <p className={s.small}>Charged to {methodLabel(method)}, your default card.</p> : null}
    </>
  );
}

/* ------------------------------------------------------------------ Add-ons */

function AddonsDialog({ account, line, close, addCard }: { account: Account; line: Line; close: () => void; addCard: () => void }) {
  const { busy, method, charge } = useCharge(account);
  const [working, setWorking] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const plan = PLAN_BY_ID[line.planId];

  async function toggle(id: (typeof ADDONS)[number]["id"], on: boolean) {
    const a = ADDONS.find((x) => x.id === id)!;
    setWorking(id);
    if (on) {
      const t = withTax(a.price);
      const r = await charge(t.total, "addon", `${a.name}, first month · ${line.nickname}`, [line.number]);
      if (r.ok) {
        updateLine(account.id, line.id, { addons: [...line.addons, id] });
        setMsg(`${a.name} is on. We charged ${money2(t.total)} today; after that it's ${money(a.price)}/mo with your plan.`);
      }
    } else {
      updateLine(account.id, line.id, { addons: line.addons.filter((x) => x !== id) });
      setMsg(`${a.name} removed. It won't be charged at your next renewal.`);
    }
    setWorking(null);
  }

  return (
    <>
      <p className={s.dlgLead}>
        Monthly extras for {line.nickname}. Adding one charges the first month today; it then renews with the plan. <Sample>Sample prices</Sample>
      </p>
      <div className={s.addonList}>
        {ADDONS.filter((a) => a.kind === "recurring").map((a) => {
          const on = line.addons.includes(a.id);
          const blocked = a.id === "hotspot10" && plan.hotspotGb === 0;
          return (
            <Checkbox
              key={a.id}
              checked={on}
              disabled={blocked || busy || (!on && !method)}
              onChange={(v) => void toggle(a.id, v)}
              title={a.name}
              desc={blocked ? `${plan.name} doesn't include hotspot.` : working === a.id ? "Working…" : on ? `On this line. Untick to remove.` : a.blurb}
              aside={
                <span className="tnum">
                  {money(a.price)}
                  <span className={s.per}>/mo</span>
                </span>
              }
            />
          );
        })}
      </div>
      {!method ? <NoCard addCard={addCard} /> : null}
      <div aria-live="polite">{msg ? <Status tone="success">{msg}</Status> : null}</div>
      <Foot>
        <Button onClick={close}>Done</Button>
      </Foot>
    </>
  );
}

/* ------------------------------------------------------------------ Top-up */

function TopupDialog({ account, line, close, addCard }: { account: Account; line: Line; close: () => void; addCard: () => void }) {
  const { busy, method, charge } = useCharge(account);
  const [done, setDone] = useState(false);
  const t = withTax(ADDONS.find((a) => a.id === "data2")!.price);

  async function buy() {
    const r = await charge(t.total, "addon", `Data top-up 2 GB · ${line.nickname}`, [line.number]);
    if (!r.ok) return;
    addTopup(line, 2);
    setDone(true);
  }

  if (done)
    return (
      <>
        <Status tone="success">2 GB added to {line.nickname}. It&apos;s ready to use now and lasts until {date(line.renewsOn)}.</Status>
        <Foot>
          <Button onClick={close}>Done</Button>
        </Foot>
      </>
    );

  return (
    <>
      <p className={s.dlgLead}>
        2 GB of high-speed data for {line.nickname}, added straight away. It lasts until your renewal on {date(line.renewsOn)}; unused top-up data
        doesn&apos;t roll over.
      </p>
      <DataList
        rows={[
          { label: "Data top-up 2 GB", value: money2(t.subtotal) },
          { label: "Est. taxes & fees", value: money2(t.tax) },
          { label: <>Pay today <Sample>Sample</Sample></>, value: money2(t.total), tone: "total" },
        ]}
      />
      {!method ? <NoCard addCard={addCard} /> : <p className={s.small}>Charged to {methodLabel(method)}.</p>}
      <Foot>
        <Button variant="quiet" onClick={close}>
          Cancel
        </Button>
        <Button variant="accent" onClick={buy} loading={busy} disabled={!method}>
          Buy for {money2(t.total)}
        </Button>
      </Foot>
    </>
  );
}

/* ------------------------------------------------------------------ Suspend / restore */

function SuspendDialog({ account, line, close }: { account: Account; line: Line; close: () => void }) {
  const [reason, setReason] = useState<"lost" | "stolen">("lost");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const suspended = line.status === "suspended";

  async function confirm() {
    setBusy(true);
    await wait(700);
    if (suspended) {
      updateLine(account.id, line.id, { status: "active" });
      patchExtMap(EXT.suspended, line.id, null);
      setDone(`Service is back on ${phone(line.number)}. It can take a minute for the phone to reconnect.`);
    } else {
      updateLine(account.id, line.id, { status: "suspended" });
      patchExtMap(EXT.suspended, line.id, { reason, at: new Date().toISOString() });
      setDone(`${phone(line.number)} is suspended. Nobody can use it to call, text or use data. Restore it here any time.`);
    }
    setBusy(false);
  }

  if (done)
    return (
      <>
        <Status tone="success">{done}</Status>
        <Foot>
          <Button onClick={close}>Done</Button>
        </Foot>
      </>
    );

  if (suspended)
    return (
      <>
        <p className={s.dlgLead}>
          Found the phone, or got a replacement SIM? Restoring turns calls, texts and data back on for {line.nickname} · {phone(line.number)}.
        </p>
        <Foot>
          <Button variant="quiet" onClick={close}>
            Cancel
          </Button>
          <Button variant="accent" onClick={confirm} loading={busy} iconLeft="refresh">
            Restore service
          </Button>
        </Foot>
      </>
    );

  return (
    <>
      <p className={s.dlgLead}>
        Suspending stops calls, texts and data on {line.nickname} · {phone(line.number)} right away, so nobody else can run up a bill. The number
        stays yours and the plan still renews.
      </p>
      <ChoiceGroup<"lost" | "stolen">
        legend="What happened?"
        name={`suspend-${line.id}`}
        value={reason}
        onChange={setReason}
        options={[
          { value: "lost", title: "It's lost", desc: "You can restore service yourself when it turns up." },
          { value: "stolen", title: "It was stolen", desc: "Also report it to the police and your phone maker to block the device." },
        ]}
      />
      <Foot>
        <Button variant="quiet" onClick={close}>
          Cancel
        </Button>
        <Button variant="danger" onClick={confirm} loading={busy}>
          Suspend line
        </Button>
      </Foot>
    </>
  );
}

/* ------------------------------------------------------------------ Transfer PIN */

function PinDialog({ account, line, ext, close }: { account: Account; line: Line; ext: Record<string, unknown>; close: () => void }) {
  const expiry = readExt<PinExpiryMap>(ext, EXT.pinExpiry, {})[line.id];
  const valid = Boolean(line.portOutPin && expiry && new Date(expiry).getTime() > Date.now());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(t);
  }, [copied]);

  function generate() {
    updateLine(account.id, line.id, { portOutPin: sixDigitPin() });
    patchExtMap(EXT.pinExpiry, line.id, addDays(new Date(), 7));
    setCopied(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(line.portOutPin ?? "");
    } catch {
      /* clipboard blocked: the PIN is still on screen */
    }
    setCopied(true);
  }

  return (
    <>
      <p className={s.dlgLead}>
        Moving {phone(line.number)} to another carrier? They&apos;ll ask for your account number and a transfer PIN. We&apos;re sorry to see you go —
        there&apos;s no fee and no catch.
      </p>
      {valid ? (
        <>
          <div className={s.pinBox}>
            <div>
              <p className={s.pinLabel}>Transfer PIN</p>
              <p className={s.pin}>{line.portOutPin}</p>
            </div>
            <IconButton icon="copy" label="Copy PIN" onClick={copy} />
          </div>
          <div aria-live="polite">{copied ? <Status tone="success">PIN copied.</Status> : null}</div>
          <DataList
            rows={[
              { label: "Account number", value: <span className="tnum">{digits(line.number)}</span> },
              { label: "PIN valid until", value: date(expiry!) },
            ]}
          />
          <p className={s.small}>Only share it with the carrier you&apos;re moving to. Your Telgoo5 line ends once the move finishes.</p>
        </>
      ) : (
        <Status>Generate a 6-digit PIN. It works once and expires after 7 days.</Status>
      )}
      <Foot>
        <Button variant="quiet" onClick={close}>
          Close
        </Button>
        <Button onClick={generate} variant={valid ? "secondary" : "primary"}>
          {valid ? "Generate a new PIN" : "Generate PIN"}
        </Button>
      </Foot>
    </>
  );
}

/* ------------------------------------------------------------------ eSIM QR */

function QrDialog({ line, close }: { line: Line; close: () => void }) {
  return (
    <>
      <p className={s.dlgLead}>Got a new phone? Scan this from the new phone to move {line.nickname}&apos;s eSIM across.</p>
      <div className={s.qrWrap}>
        <SampleQr seed={`${line.number}-transfer`} size={184} />
      </div>
      <ol className={s.steps}>
        <li>Connect the new phone to Wi‑Fi.</li>
        <li>Go to Settings › Mobile data › Add eSIM, then scan.</li>
        <li>The old phone loses service as soon as the new one connects.</li>
      </ol>
      <Foot>
        <Button onClick={close}>Done</Button>
      </Foot>
    </>
  );
}

/* ------------------------------------------------------------------ Add card */

function AddCardDialog({ account, close }: { account: Account; close: () => void }) {
  const [card, setCard] = useState<CardDraft>(EMPTY_CARD);
  const [errs, setErrs] = useState<CardErrors>({});
  const [makeDefault, setMakeDefault] = useState(account.methods.length === 0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function save() {
    const e = validateCard(card);
    setErrs(e);
    setError(null);
    if (Object.keys(e).length) return;
    const last4 = digits(card.number).slice(-4);
    if (account.methods.some((m) => m.last4 === last4 && m.expiry === card.expiry)) {
      setError("That card is already saved.");
      return;
    }
    setBusy(true);
    await wait(800);
    setBusy(false);
    if (cardDeclines(card.number)) {
      setError(DECLINE_MESSAGE);
      return;
    }
    const m = { id: `pm-${Date.now().toString(36)}`, brand: cardBrand(card.number), last4, expiry: card.expiry };
    updateAccount(account.id, (a) => ({ ...a, methods: makeDefault ? [m, ...a.methods] : [...a.methods, m] }));
    setDone(`${methodLabel(m)} saved${makeDefault ? " as your default card" : ""}.`);
  }

  if (done)
    return (
      <>
        <Status tone="success">{done}</Status>
        <Foot>
          <Button onClick={close}>Done</Button>
        </Foot>
      </>
    );

  return (
    <>
      <p className={s.dlgLead}>Cards are stored in this browser only — it&apos;s a demo, nothing is charged.</p>
      <CardFields
        idPrefix="add-card"
        value={card}
        onChange={(c) => {
          setCard(c);
          setError(null);
        }}
        errors={errs}
        disabled={busy}
      />
      {account.methods.length ? (
        <Checkbox checked={makeDefault} onChange={setMakeDefault} title="Make this my default card" desc="Autopay and one-tap purchases use the default card." />
      ) : null}
      {error ? <Status tone="error">{error}</Status> : null}
      <Foot>
        <Button variant="quiet" onClick={close}>
          Cancel
        </Button>
        <Button onClick={save} loading={busy}>
          Save card
        </Button>
      </Foot>
    </>
  );
}

/* ------------------------------------------------------------------ Receipt */

function ReceiptDialog({ payment, email, close }: { payment: import("@/lib/store").Payment; email: string; close: () => void }) {
  const [sent, setSent] = useState(false);
  return (
    <>
      <ReceiptRows payment={payment} />
      <div aria-live="polite">{sent ? <Status tone="success">Sent to {email}. (Demo: no email actually leaves this browser.)</Status> : null}</div>
      <Foot>
        <Button variant="secondary" iconLeft="send" onClick={() => setSent(true)} disabled={sent}>
          Email receipt
        </Button>
        <Button onClick={close}>Close</Button>
      </Foot>
    </>
  );
}
