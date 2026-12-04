"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button, DataList, Icon, Panel, Sample, Tag } from "@/components/ui";
import { Illo } from "@/components/viz";
import { ConfirmMark, LineBadge, SampleQr, termLabel } from "@/components/shop";
import { ADDON_BY_ID, PLAN_BY_ID, SAMPLE_TAX_RATE } from "@/lib/data/plans";
import { date, money2, phone, plural, time } from "@/lib/format";
import { useDemo, useHydrated, type Order } from "@/lib/store";
import s from "./confirmation.module.css";

export function ConfirmationClient() {
  return (
    <Suspense fallback={<Loading />}>
      <WithRef />
    </Suspense>
  );
}

function Loading() {
  return (
    <div className={`page ${s.loading}`} aria-busy="true">
      <div className={s.skeleton} />
    </div>
  );
}

function WithRef() {
  const ref = useSearchParams().get("ref") ?? "";
  const hydrated = useHydrated();
  const orders = useDemo().orders;
  if (!hydrated) return <Loading />;
  const order = orders.find((o) => o.ref.toLowerCase() === ref.trim().toLowerCase());
  if (!order) return <NotFound refCode={ref} />;
  return <Confirmation order={order} />;
}

function NotFound({ refCode }: { refCode: string }) {
  return (
    <div className={`page ${s.notFound}`}>
      <Illo name="receipt" className={s.nfIllo} />
      <div className={s.nfText}>
        <p className="kicker">Order lookup</p>
        <h1 className={s.title}>
          We can&rsquo;t find that <span className="hl">order</span>.
        </h1>
        <p className={s.deck}>
          {refCode ? (
            <>
              There&rsquo;s no order <strong className="tnum">{refCode}</strong> saved in this browser.
            </>
          ) : (
            <>This link is missing its order reference.</>
          )}{" "}
          Demo orders live only on the device they were placed on, so a link opened elsewhere won&rsquo;t find them.
        </p>
        <div className={s.actions}>
          <Button href="/account" icon="arrowRight">
            See my orders
          </Button>
          <Button href="/plans" variant="secondary">
            Build a plan
          </Button>
        </div>
      </div>
    </div>
  );
}

function Confirmation({ order }: { order: Order }) {
  const first = order.contact.name.split(" ")[0] || "there";
  const esims = order.lines.filter((l) => l.sim === "esim").length;
  const psims = order.lines.length - esims;
  const t = order.totals;
  return (
    <div className={s.printRoot}>
      <header className={`page ${s.hero}`}>
        <div className={s.heroText}>
          <p className="kicker">Order placed</p>
          <h1 className={s.title}>
            You&rsquo;re on Telgoo5, <span className="hl">{first}</span>.
          </h1>
          <p className={s.deck}>
            {plural(order.lines.length, "line")} ready
            {esims && psims ? ": eSIMs work now, SIM cards are on their way." : esims ? " to go — your eSIMs work as soon as they're installed." : ", SIM cards on their way."} A copy of
            this receipt is saved in your account.
          </p>
          <dl className={s.meta}>
            <div>
              <dt>Order</dt>
              <dd className="tnum">{order.ref}</dd>
            </div>
            <div>
              <dt>Placed</dt>
              <dd>
                {date(order.createdAt)}, {time(order.createdAt)}
              </dd>
            </div>
            <div>
              <dt>Paid with</dt>
              <dd className="tnum">Card •••• {order.payment.last4}</dd>
            </div>
          </dl>
        </div>
        <div className={s.heroArt}>
          <ConfirmMark />
        </div>
      </header>

      <div className={`page ${s.body}`}>
        <section aria-labelledby="lines-title" className={s.linesSection}>
          <h2 id="lines-title" className={s.h2}>
            Your {order.lines.length === 1 ? "number" : "numbers"}
          </h2>
          <ol className={s.lines}>
            {order.lines.map((l, i) => {
              const plan = PLAN_BY_ID[l.planId];
              return (
                <li key={l.id}>
                  <Panel tone="card" as="article" className={s.line} aria-label={`Line ${i + 1}, ${phone(l.assignedNumber)}`}>
                    <div className={s.lineHead}>
                      <LineBadge n={i + 1} />
                      <div className={s.lineId}>
                        <p className={`${s.number} tnum`}>{phone(l.assignedNumber)}</p>
                        <p className={s.lineMeta}>
                          {plan.name} · {plan.data} data
                          {l.addons.length ? ` · ${l.addons.map((a) => ADDON_BY_ID[a].name).join(", ")}` : ""}
                        </p>
                      </div>
                      <div className={s.tags}>
                        <Tag tone={l.sim === "esim" ? "accent" : undefined}>{l.sim === "esim" ? "eSIM" : "Physical SIM"}</Tag>
                        {l.numberMode === "port" ? <Tag>Transferring</Tag> : <Tag>New number</Tag>}
                      </div>
                    </div>

                    {l.numberMode === "port" && l.port ? (
                      <p className={s.portNote}>
                        Moving from {l.port.carrier}. Transfers usually finish within a few hours <Sample /> — keep your old service on until your phone shows
                        Telgoo5.
                      </p>
                    ) : null}

                    {l.sim === "esim" ? (
                      <div className={s.esim}>
                        <SampleQr seed={`${order.ref}-${i}`} />
                        <div className={s.steps}>
                          <h3 className={s.h3}>Install the eSIM</h3>
                          <ol className={s.stepList}>
                            <li>On the phone for this line, connect to Wi‑Fi.</li>
                            <li>
                              Open <strong>Settings → Cellular → Add eSIM</strong> (iPhone) or <strong>Settings → Connections → SIM manager → Add eSIM</strong>{" "}
                              (Android).
                            </li>
                            <li>Choose &ldquo;Use QR code&rdquo; and scan the code. We&rsquo;ve also emailed it to {order.contact.email}.</li>
                            <li>Wait for &ldquo;Activated&rdquo; — usually a minute or two — then make a test call.</li>
                          </ol>
                        </div>
                      </div>
                    ) : (
                      <div className={s.psim}>
                        <span className={s.psimIcon} aria-hidden>
                          <Icon name="sim" size={30} />
                        </span>
                        <div className={s.steps}>
                          <h3 className={s.h3}>Your SIM card arrives in 2–3 days <Sample /></h3>
                          <p className={s.help}>
                            {order.shipping
                              ? `Shipping to ${order.shipping.address1}, ${order.shipping.city}, ${order.shipping.state} ${order.shipping.zip}.`
                              : "We'll ship it to the address on your order."}{" "}
                            When it arrives, pop it in and activate it with the SIM number printed on the card.
                          </p>
                          <div className={`${s.actions} ${s.noPrint}`}>
                            <Button href="/activate" variant="secondary" icon="arrowRight" size="sm">
                              Activate a SIM
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                    {l.device?.kind === "buy" ? (
                      <p className={s.deviceNote}>
                        Phone: {l.device.name}
                        {l.device.color ? `, ${l.device.color}` : ""} · {money2(l.device.price)}
                      </p>
                    ) : null}
                  </Panel>
                </li>
              );
            })}
          </ol>
        </section>

        <aside aria-labelledby="receipt-title" className={s.receiptCol}>
          <Panel tone="mint" className={s.receipt}>
            <div className={s.receiptHead}>
              <h2 id="receipt-title" className={s.h3}>
                Receipt
              </h2>
              <Sample>Sample</Sample>
            </div>
            <DataList
              rows={[
                { label: `Per month, ${termLabel(order.term).toLowerCase()}${order.autopay ? " with autopay" : ""}`, value: money2(t.monthly) },
                { label: order.term === 1 ? "Plans & add-ons, first month" : `Plans & add-ons, ${order.term} months`, value: money2(t.plans) },
                ...(t.devices > 0 ? [{ label: "Phones", value: money2(t.devices) }] : []),
                { label: `Est. tax & fees, ${Math.round(SAMPLE_TAX_RATE * 100)}%`, value: money2(t.tax) },
                { label: "Total paid", value: money2(t.total), tone: "total" },
              ]}
            />
            <p className={s.help}>
              Charged to card •••• {order.payment.last4}. {order.autopay ? "Autopay renews from this card each month." : `Renews after ${plural(order.term, "month")}.`}
            </p>
            <div className={`${s.receiptActions} ${s.noPrint}`}>
              <Button href="/account" icon="arrowRight" block>
                Go to my account
              </Button>
              <Button variant="secondary" iconLeft="download" block onClick={() => window.print()}>
                Print receipt
              </Button>
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
