"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button, Icon, PageHead, Panel, Sample, Status, Tag } from "@/components/ui";
import { Illo } from "@/components/viz";
import { logout, update, useAccount, useDemo } from "@/lib/store";
import { plural, time, dateShortFmt } from "@/lib/format";
import { activity, agentApps, agentOrders, getAgent, inventoryFor, lastSevenDays, sameDay } from "@/lib/programs/agents";
import { ActivityChart } from "./ActivityChart";
import { CustomersTab } from "./CustomersTab";
import { InventoryTab } from "./InventoryTab";
import { CommissionsTab } from "./CommissionsTab";
import s from "./agents.module.css";

const TABS = [
  { id: "today", label: "Today" },
  { id: "enroll", label: "Enroll" },
  { id: "customers", label: "Customers" },
  { id: "inventory", label: "Inventory" },
  { id: "commissions", label: "Commissions" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function greeting(d: Date) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function AgentDashboard({ agentId }: { agentId: string }) {
  const agent = getAgent(agentId);
  const first = agent?.first ?? "there";
  const [tab, setTab] = useState<TabId>("today");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (TABS.some((t) => t.id === h)) setTab(h as TabId);
  }, []);

  const choose = (id: TabId, focus = false) => {
    setTab(id);
    window.history.replaceState(null, "", `#${id}`);
    if (focus) tabRefs.current[TABS.findIndex((t) => t.id === id)]?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let n = -1;
    if (e.key === "ArrowRight") n = (i + 1) % TABS.length;
    if (e.key === "ArrowLeft") n = (i - 1 + TABS.length) % TABS.length;
    if (e.key === "Home") n = 0;
    if (e.key === "End") n = TABS.length - 1;
    if (n >= 0) {
      e.preventDefault();
      choose(TABS[n].id, true);
    }
  };

  const signOut = () => {
    update((st) => ({ ...st, session: { ...st.session, agentId: null } }));
    window.history.replaceState(null, "", window.location.pathname);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <PageHead
        kicker={`Agent portal · ${agentId}`}
        title={
          <>
            {greeting(new Date())}, <span className="hl">{first}</span>.
          </>
        }
        deck={agent ? `${agent.store}. ${agent.address}.` : "Signed in to the agent portal."}
        art={<Illo name="store" />}
      >
        <div className={s.headMeta}>
          <Tag tone="accent" dot>
            Signed in as {agentId}
          </Tag>
          <Sample>Sample agent profile</Sample>
          <Button variant="secondary" size="sm" iconLeft="logout" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </PageHead>

      <div className={s.subnav}>
        <div className={`page ${s.subnavInner}`}>
          <div role="tablist" aria-label="Agent portal sections" className={s.tabs}>
            {TABS.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                className={s.tab}
                onClick={() => choose(t.id)}
                onKeyDown={(e) => onKey(e, i)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={`page ${s.tabPanelWrap}`}>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={-1} className={s.tabPanel}>
          {tab === "today" ? <TodayTab agentId={agentId} goEnroll={() => choose("enroll", true)} /> : null}
          {tab === "enroll" ? <EnrollTab agentId={agentId} /> : null}
          {tab === "customers" ? <CustomersTab agentId={agentId} /> : null}
          {tab === "inventory" ? <InventoryTab agentId={agentId} /> : null}
          {tab === "commissions" ? <CommissionsTab agentId={agentId} /> : null}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ Today */

function Kpi({ label, value, sub }: { label: string; value: number; sub: ReactNode }) {
  return (
    <div className={s.kpi}>
      <p className={s.kpiLabel}>{label}</p>
      <p className={`${s.kpiValue} tnum`}>{value}</p>
      <p className={s.kpiSub}>{sub}</p>
    </div>
  );
}

const EVENT_ICON = { sale: "bag", lifeline: "shield", "sim-assigned": "sim", "sim-activated": "bolt" } as const;

function TodayTab({ agentId, goEnroll }: { agentId: string; goEnroll: () => void }) {
  const st = useDemo();
  const now = new Date();
  const orders = agentOrders(st, agentId);
  const apps = agentApps(st, agentId);
  const todayOrders = orders.filter((o) => sameDay(new Date(o.createdAt), now));
  const days = lastSevenDays(st, agentId, now);
  const weekSales = days.reduce((a, d) => a + d.sales, 0);
  const weekApps = days.reduce((a, d) => a + d.lifeline, 0);
  const sims = inventoryFor(st, agentId).filter((x) => !x.seeded && x.updatedAt);
  const simsToday = sims.filter((x) => x.status === "activated" && sameDay(new Date(x.updatedAt as string), now)).length;
  const simsAll = sims.filter((x) => x.status === "activated").length;
  const events = activity(st, agentId).slice(0, 6);

  return (
    <div className={s.tabStack}>
      <h2 className="visually-hidden">Today</h2>
      <div className={s.kpis}>
        <Kpi label="Sales today" value={todayOrders.length} sub={`This week: ${weekSales}`} />
        <Kpi label="Lines sold today" value={todayOrders.reduce((a, o) => a + o.lines.length, 0)} sub={`All time: ${orders.reduce((a, o) => a + o.lines.length, 0)}`} />
        <Kpi label="Lifeline apps today" value={apps.filter((a) => sameDay(new Date(a.createdAt), now)).length} sub={`This week: ${weekApps}`} />
        <Kpi label="SIMs activated today" value={simsToday} sub={`Tracked here: ${simsAll}`} />
      </div>

      <div className={s.todayGrid}>
        <Panel tone="card" className={s.chartPanel}>
          <div className={s.panelHead}>
            <div>
              <h3 className={s.h3}>Last 7 days</h3>
              <p className={s.muted}>Sales and Lifeline enrollments credited to {agentId}, per day.</p>
            </div>
            <p className={s.weekTotal}>
              <span className="tnum">{weekSales + weekApps}</span>
              <span className={s.muted}>this week</span>
            </p>
          </div>
          <ActivityChart days={days} />
        </Panel>

        <section className={s.recent} aria-labelledby="recent-h">
          <h3 className={s.h3} id="recent-h">
            Recent activity
          </h3>
          {events.length ? (
            <ul className={s.feed}>
              {events.map((e) => (
                <li key={`${e.kind}-${e.ref}-${e.at}`}>
                  <span className={s.feedIcon} aria-hidden>
                    <Icon name={EVENT_ICON[e.kind]} size={18} />
                  </span>
                  <span className={s.feedBody}>
                    <span className={s.feedTitle}>{e.title}</span>
                    <span className={s.muted}>
                      {sameDay(new Date(e.at), now) ? time(e.at) : dateShortFmt(e.at)} · <span className="tnum">{e.ref}</span>
                      {e.lines ? ` · ${plural(e.lines, "line")}` : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className={s.emptyBlock}>
              <p>No activity yet. Start a sale or a Lifeline application and it lands here — and in your commissions.</p>
              <Button variant="primary" size="sm" icon="arrowRight" onClick={goEnroll}>
                Start enrolling
              </Button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Enroll */

function EnrollTab({ agentId }: { agentId: string }) {
  const account = useAccount();
  const cartLines = useDemo().cart.lines.length;
  return (
    <div className={s.tabStack}>
      <div>
        <h2 className={s.h2}>Start something new</h2>
        <p className={s.muted}>Anything you start from here is credited to {agentId} — you stay signed in while the customer checks out.</p>
      </div>

      {account ? (
        <Status tone="warn">
          <strong>A customer account ({account.name}) is signed in on this device.</strong> A new sale would be added to that account. For a new
          customer, sign it out first.{" "}
          <button type="button" className={s.inlineLink} onClick={() => logout()}>
            Sign out {account.name.split(" ")[0]}
          </button>
        </Status>
      ) : null}

      <div className={s.enrollGrid}>
        <Panel tone="mint" className={s.enrollCard}>
          <span className={s.enrollIcon} aria-hidden>
            <Icon name="bag" size={22} />
          </span>
          <h3 className={s.h3}>New sale</h3>
          <p className={s.muted}>
            Pick plans per line, add a phone or bring their own, then check out as usual. Because you&rsquo;re signed in, the order is tagged with{" "}
            <strong>{agentId}</strong> automatically.
          </p>
          <ol className={s.miniSteps}>
            <li>Choose plans</li>
            <li>Check the phone or pick one</li>
            <li>Customer pays at checkout</li>
          </ol>
          <div className={s.enrollActions}>
            <Button href="/plans" variant="primary" icon="arrowRight">
              Start a new sale
            </Button>
            {cartLines ? (
              <Button href="/cart" variant="link">
                Open cart ({plural(cartLines, "line")})
              </Button>
            ) : null}
          </div>
        </Panel>

        <Panel tone="mint" className={s.enrollCard}>
          <span className={s.enrollIcon} aria-hidden>
            <Icon name="shield" size={22} />
          </span>
          <h3 className={s.h3}>Lifeline enrollment</h3>
          <p className={s.muted}>
            Help a customer apply for free monthly service. The application shows &ldquo;Entering as agent {agentId}&rdquo; and is credited to you
            once submitted.
          </p>
          <ol className={s.miniSteps}>
            <li>Quick eligibility check</li>
            <li>Seven-step application</li>
            <li>Scan or photograph documents</li>
          </ol>
          <div className={s.enrollActions}>
            <Button href="/lifeline#apply" variant="primary" icon="arrowRight">
              Start a Lifeline application
            </Button>
          </div>
        </Panel>
      </div>

      <div className={s.quickLinks}>
        <span className={s.muted}>Also handy:</span>
        <Button href="/activate" variant="link">
          Activate a SIM
        </Button>
        <Button href="/bring-your-phone" variant="link">
          Check a phone (IMEI)
        </Button>
        <Button href="/coverage" variant="link">
          Check coverage
        </Button>
      </div>
    </div>
  );
}
