"use client";
import { useState, type FormEvent } from "react";
import { Button, Dialog, IconButton, Note, Sample, Segmented, Status, Tag, TestValue, TextField } from "@/components/ui";
import { findLineByNumber, update, useDemo } from "@/lib/store";
import { date, digits, phone as fmtPhone, phoneInput } from "@/lib/format";
import { phoneError } from "@/lib/validate";
import { TEST } from "@/lib/test-values";
import { formatIccid, inventoryFor, setSim, type SimItem, type SimStatus } from "@/lib/programs/agents";
import { copyText } from "@/components/programs/lifeline/LifelineConfirmation";
import s from "./agents.module.css";

type Filter = "all" | SimStatus;
const LABEL: Record<SimStatus, string> = { "in-stock": "In stock", assigned: "Assigned", activated: "Activated" };

export function InventoryTab({ agentId }: { agentId: string }) {
  const st = useDemo();
  const items = inventoryFor(st, agentId);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<SimItem | null>(null);
  const [announce, setAnnounce] = useState("");

  const count = (f: Filter) => (f === "all" ? items.length : items.filter((i) => i.status === f).length);
  const shown = items.filter((i) => (filter === "all" || i.status === filter) && (!q || i.iccid.includes(digits(q))));

  const copy = async (iccid: string) => {
    const ok = await copyText(iccid);
    setCopied(ok ? iccid : null);
    setAnnounce(ok ? `Copied SIM number ending ${iccid.slice(-4)}` : "Couldn't copy — select the number instead.");
    window.setTimeout(() => setCopied((c) => (c === iccid ? null : c)), 1800);
  };

  const patch = (item: SimItem, p: Omit<SimItem, "iccid" | "seeded">, msg: string) => {
    update((x) => setSim(x, agentId, item.iccid, p));
    setAnnounce(msg);
  };

  return (
    <div className={s.tabStack}>
      <div className={s.panelHead}>
        <div>
          <h2 className={s.h2}>
            SIM inventory <Sample />
          </h2>
          <p className={s.muted}>Physical SIM cards held at your store. Assign one to a customer before they activate it.</p>
        </div>
      </div>

      <div className={s.invTools}>
        <Segmented
          label="Filter by status"
          value={filter}
          onChange={setFilter}
          options={(["all", "in-stock", "assigned", "activated"] as Filter[]).map((f) => ({
            value: f,
            label: (
              <>
                {f === "all" ? "All" : LABEL[f]} <span className="tnum">{count(f)}</span>
              </>
            ),
          }))}
        />
        <TextField
          id="inv-q"
          label="Find by SIM number"
          inputMode="numeric"
          placeholder="Last digits"
          className={s.invSearch}
          value={q}
          onChange={(e) => setQ(digits(e.target.value).slice(0, 20))}
        />
      </div>

      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>

      {shown.length ? (
        <ul className={s.simList} aria-label={`${shown.length} SIM cards`}>
          {shown.map((item) => (
            <li key={item.iccid} className={s.simRow}>
              <span className={s.simMain}>
                <span className={`${s.iccid} tnum`}>{formatIccid(item.iccid)}</span>
                <span className={s.muted}>
                  {item.customer ? `${item.customerName ?? "Customer"} · ${fmtPhone(item.customer)}` : "Not assigned"}
                  {item.updatedAt ? ` · ${date(item.updatedAt)}` : ""}
                </span>
              </span>
              <span className={s.simStatus}>
                <Tag tone={item.status === "activated" ? "solid" : item.status === "assigned" ? "accent" : undefined} dot>
                  {LABEL[item.status]}
                </Tag>
              </span>
              <span className={s.simActions}>
                <IconButton
                  icon={copied === item.iccid ? "check" : "copy"}
                  label={`Copy SIM number ending ${item.iccid.slice(-4)}`}
                  onClick={() => copy(item.iccid)}
                />
                {item.status === "in-stock" ? (
                  <Button variant="primary" size="sm" onClick={() => setAssigning(item)}>
                    Assign
                  </Button>
                ) : item.status === "assigned" ? (
                  <>
                    <Button
                      variant="quiet"
                      size="sm"
                      onClick={() => patch(item, { status: "in-stock" }, `SIM ending ${item.iccid.slice(-4)} is back in stock.`)}
                    >
                      Unassign
                    </Button>
                    <Button
                      variant="accent"
                      size="sm"
                      onClick={() =>
                        patch(
                          item,
                          { status: "activated", customer: item.customer, customerName: item.customerName, updatedAt: new Date().toISOString() },
                          `SIM ending ${item.iccid.slice(-4)} marked activated.`,
                        )
                      }
                    >
                      Mark activated
                    </Button>
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={s.emptyLine}>No SIMs match. Clear the search or pick another filter.</p>
      )}

      <div className={s.notesRow}>
        <Note n={1}>SIM numbers (ICCIDs) and the pre-loaded statuses are sample data. They don&rsquo;t count toward your numbers on Today.</Note>
        <Note n={2}>Anything you assign or activate here is saved on this device and does count.</Note>
      </div>

      <AssignDialog
        item={assigning}
        onClose={() => setAssigning(null)}
        onAssign={(customer, customerName) => {
          if (!assigning) return;
          patch(
            assigning,
            { status: "assigned", customer, customerName, updatedAt: new Date().toISOString() },
            `SIM ending ${assigning.iccid.slice(-4)} assigned to ${customerName}.`,
          );
          setAssigning(null);
        }}
      />
    </div>
  );
}

function AssignDialog({
  item,
  onClose,
  onAssign,
}: {
  item: SimItem | null;
  onClose: () => void;
  onAssign: (customer: string, name: string) => void;
}) {
  const [num, setNum] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const match = !phoneError(num) ? findLineByNumber(num) : null;

  const close = () => {
    setNum("");
    setName("");
    setErr(null);
    onClose();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const pe = phoneError(num);
    if (pe) {
      setErr(pe);
      return;
    }
    const who = match ? match.account.name : name.trim() || "New customer";
    onAssign(digits(num).slice(-10), who);
    setNum("");
    setName("");
    setErr(null);
  };

  return (
    <Dialog open={!!item} onClose={close} title="Assign this SIM">
      {item ? (
        <form onSubmit={submit} noValidate className={s.dialogForm}>
          <p className={s.muted}>
            SIM <span className="tnum">{formatIccid(item.iccid)}</span>
          </p>
          <TextField
            id="assign-phone"
            label="Customer phone number"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            value={num}
            onChange={(e) => {
              setNum(phoneInput(e.target.value));
              setErr(null);
            }}
            error={err}
            action={<TestValue onUse={() => setNum(phoneInput(TEST.phone))} />}
          />
          {match ? (
            <Status tone="success">
              Existing customer: <strong>{match.account.name}</strong> ({match.line.nickname}&rsquo;s line).
            </Status>
          ) : num && !phoneError(num) ? (
            <TextField id="assign-name" label="Customer name" optional value={name} onChange={(e) => setName(e.target.value)} hint="New customer — not on file yet." />
          ) : null}
          <div className={s.dialogActions}>
            <Button type="button" variant="quiet" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Assign SIM
            </Button>
          </div>
        </form>
      ) : null}
    </Dialog>
  );
}
