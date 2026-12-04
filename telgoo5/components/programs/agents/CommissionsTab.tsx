"use client";
import { AnimatedNumber, Note, Panel, Sample, Tag } from "@/components/ui";
import { planName, useDemo } from "@/lib/store";
import { PLANS } from "@/lib/data/plans";
import { date, money, money2 } from "@/lib/format";
import { COMMISSION, earnings } from "@/lib/programs/agents";
import s from "./agents.module.css";

export function CommissionsTab({ agentId }: { agentId: string }) {
  const st = useDemo();
  const rows = earnings(st, agentId, planName);
  const earned = rows.filter((r) => r.status === "Earned").reduce((a, r) => a + r.amount, 0);
  const pending = rows.filter((r) => r.status === "Pending").reduce((a, r) => a + r.amount, 0);

  return (
    <div className={s.tabStack}>
      <div>
        <h2 className={s.h2}>
          Commissions <Sample>Sample rates</Sample>
        </h2>
        <p className={s.muted}>Worked out from your real sales and Lifeline enrollments on this device, at the sample rates below.</p>
      </div>

      <div className={s.commGrid}>
        <div className={s.kpi}>
          <p className={s.kpiLabel}>Earned</p>
          <p className={s.kpiValue}>
            <AnimatedNumber value={earned} format={money2} />
          </p>
          <p className={s.kpiSub}>Active lines and approved Lifeline</p>
        </div>
        <div className={s.kpi}>
          <p className={s.kpiLabel}>Pending</p>
          <p className={s.kpiValue}>
            <AnimatedNumber value={pending} format={money2} />
          </p>
          <p className={s.kpiSub}>Waiting on activation or approval</p>
        </div>
        <div className={s.kpi}>
          <p className={s.kpiLabel}>Items</p>
          <p className={`${s.kpiValue} tnum`}>{rows.length}</p>
          <p className={s.kpiSub}>Lines sold and applications</p>
        </div>
      </div>

      <div className={s.commLayout}>
        <Panel tone="mint" className={s.rates}>
          <h3 className={s.h3}>Rate card</h3>
          <table className={s.rateTable}>
            <caption className="visually-hidden">Sample commission rates</caption>
            <thead>
              <tr>
                <th scope="col">What you sell</th>
                <th scope="col" className={s.num}>
                  You earn
                </th>
              </tr>
            </thead>
            <tbody>
              {PLANS.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.name} activation <span className={s.muted}>· per line</span>
                  </td>
                  <td className={`${s.num} tnum`}>{money(COMMISSION.activation[p.id])}</td>
                </tr>
              ))}
              <tr>
                <td>
                  Lifeline enrollment <span className={s.muted}>· flat</span>
                </td>
                <td className={`${s.num} tnum`}>{money(COMMISSION.lifeline)}</td>
              </tr>
            </tbody>
          </table>
          <Note n={3}>Rates are sample data for the demo. A line pays once it&rsquo;s active; a Lifeline enrollment pays once it&rsquo;s approved.</Note>
        </Panel>

        <section className={s.tableSection} aria-labelledby="earn-h">
          <h3 className={s.h3} id="earn-h">
            Line by line
          </h3>
          {rows.length ? (
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Item</th>
                    <th scope="col">Reference</th>
                    <th scope="col">Status</th>
                    <th scope="col" className={s.num}>
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td data-label="Date">{date(r.at)}</td>
                      <td data-label="Item">{r.item}</td>
                      <td data-label="Reference" className="tnum">
                        {r.ref}
                      </td>
                      <td data-label="Status">
                        <Tag tone={r.status === "Earned" ? "accent" : "warn"} dot>
                          {r.status}
                        </Tag>{" "}
                        <span className={s.muted}>{r.why}</span>
                      </td>
                      <td data-label="Amount" className={`${s.num} tnum`}>
                        {money2(r.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={s.emptyLine}>Nothing yet — earnings appear here once you make a sale or enroll a Lifeline customer. No made-up totals.</p>
          )}
        </section>
      </div>
    </div>
  );
}
