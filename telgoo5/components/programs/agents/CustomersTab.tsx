"use client";
import { useState, type FormEvent } from "react";
import { Button, Panel, Status, Tag, TestValue, TextField } from "@/components/ui";
import { findLineByNumber, planName, useDemo, type Account } from "@/lib/store";
import { date, digits, money2, phone as fmtPhone, phoneInput, plural } from "@/lib/format";
import { phoneError } from "@/lib/validate";
import { TEST } from "@/lib/test-values";
import { agentApps, agentOrders } from "@/lib/programs/agents";
import s from "./agents.module.css";

const LIFELINE_LABEL = { submitted: "Submitted", approved: "Approved", "needs-documents": "Needs documents" } as const;

export function CustomersTab({ agentId }: { agentId: string }) {
  const st = useDemo();
  const [num, setNum] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [hit, setHit] = useState<{ accountId: string; number: string } | null>(null);
  const [missing, setMissing] = useState(false);

  const find = (value: string) => {
    const e = phoneError(value);
    setErr(e);
    if (e) return;
    const r = findLineByNumber(value);
    setHit(r ? { accountId: r.account.id, number: r.line.number } : null);
    setMissing(!r);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    find(num);
  };

  const account: Account | undefined = hit ? st.accounts.find((a) => a.id === hit.accountId) : undefined;
  const orders = agentOrders(st, agentId);
  const apps = agentApps(st, agentId);

  return (
    <div className={s.tabStack}>
      <div className={s.lookupGrid}>
        <Panel tone="mint" as="form" onSubmit={onSubmit} noValidate className={s.lookupForm} aria-label="Find a customer">
          <h2 className={s.h3}>Find a customer</h2>
          <TextField
            id="ag-lookup"
            label="Phone number on the account"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="(512) 555-0142"
            value={num}
            onChange={(e) => setNum(phoneInput(e.target.value))}
            error={err}
            action={
              <TestValue
                onUse={() => {
                  const v = phoneInput(TEST.phone);
                  setNum(v);
                  find(v);
                }}
              />
            }
          />
          <Button type="submit" variant="primary" iconLeft="search">
            Look up
          </Button>
        </Panel>

        <Panel tone="card" className={s.lookupResult} aria-live="polite">
          {account && hit ? (
            <div className={s.acct}>
              <div className={s.acctHead}>
                <div>
                  <p className="kicker">Account</p>
                  <p className={s.acctName}>{account.name}</p>
                  <p className={s.muted}>
                    {account.email} · customer since {date(account.createdAt)}
                  </p>
                </div>
                <Tag>{plural(account.lines.length, "line")}</Tag>
              </div>
              <ul className={s.lineList}>
                {account.lines.map((l) => (
                  <li key={l.id} className={s.lineRow} data-match={l.number === hit.number || undefined}>
                    <span className={s.lineMain}>
                      <span className={`${s.lineNum} tnum`}>{fmtPhone(l.number)}</span>
                      <span className={s.muted}>
                        {l.nickname} · {planName(l.planId)}
                        {l.deviceName ? ` · ${l.deviceName}` : ""}
                      </span>
                    </span>
                    <span className={s.lineMeta}>
                      <Tag tone={l.status === "active" ? "accent" : l.status === "suspended" ? "danger" : "warn"} dot>
                        {l.status === "active" ? "Active" : l.status === "pending" ? "Pending" : "Suspended"}
                      </Tag>
                      <span className={s.muted}>Renews {date(l.renewsOn)}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className={s.acctActions}>
                <Button href={`/refill?number=${hit.number}`} variant="primary" size="sm" icon="arrowRight">
                  Take a payment
                </Button>
                <Button href="/plans" variant="secondary" size="sm">
                  Add a line
                </Button>
              </div>
            </div>
          ) : missing ? (
            <Status tone="error">No Telgoo5 line uses {fmtPhone(digits(num))}. Check the number with the customer, or start a new sale.</Status>
          ) : (
            <div className={s.emptyBlock}>
              <p className={s.acctName}>Customer details show here</p>
              <p className={s.muted}>Search by any line on the account. You&rsquo;ll see plans, renewal dates and quick actions.</p>
            </div>
          )}
        </Panel>
      </div>

      <section className={s.tableSection} aria-labelledby="orders-h">
        <div className={s.panelHead}>
          <h3 className={s.h3} id="orders-h">
            Your recent orders
          </h3>
          <span className={s.muted}>{plural(orders.length, "order")}</span>
        </div>
        {orders.length ? (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Date</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Lines</th>
                  <th scope="col" className={s.num}>
                    Total
                  </th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 10).map((o) => (
                  <tr key={o.id}>
                    <td data-label="Order" className="tnum">
                      <strong>{o.ref}</strong>
                    </td>
                    <td data-label="Date">{date(o.createdAt)}</td>
                    <td data-label="Customer">{o.contact.name}</td>
                    <td data-label="Lines">{o.lines.map((l) => planName(l.planId)).join(", ")}</td>
                    <td data-label="Total" className={`${s.num} tnum`}>
                      {money2(o.totals.total)}
                    </td>
                    <td data-label="Status">
                      <Tag tone="accent" dot>
                        {o.status === "placed" ? "Placed" : o.status === "shipped" ? "Shipped" : "Delivered"}
                      </Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className={s.emptyLine}>No orders yet. Sales you start from Enroll are listed here.</p>
        )}
      </section>

      <section className={s.tableSection} aria-labelledby="apps-h">
        <div className={s.panelHead}>
          <h3 className={s.h3} id="apps-h">
            Your Lifeline applications
          </h3>
          <span className={s.muted}>{plural(apps.length, "application")}</span>
        </div>
        {apps.length ? (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Date</th>
                  <th scope="col">Applicant</th>
                  <th scope="col">Qualifying by</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {apps.slice(0, 10).map((a) => (
                  <tr key={a.id}>
                    <td data-label="Reference" className="tnum">
                      <strong>{a.ref}</strong>
                    </td>
                    <td data-label="Date">{date(a.createdAt)}</td>
                    <td data-label="Applicant">
                      {a.first} {a.last}
                    </td>
                    <td data-label="Qualifying by">{a.qualifyBy === "program" ? (a.program ?? "Program") : "Income"}</td>
                    <td data-label="Status">
                      <Tag tone={a.status === "approved" ? "solid" : a.status === "needs-documents" ? "warn" : "accent"} dot>
                        {LIFELINE_LABEL[a.status]}
                      </Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className={s.emptyLine}>No Lifeline applications yet. Start one from Enroll and it&rsquo;s credited to you.</p>
        )}
      </section>
    </div>
  );
}
