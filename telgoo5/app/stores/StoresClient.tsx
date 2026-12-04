"use client";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button, Icon, Note, PageHead, Panel, Sample, Segmented, Spread, Status, Tag, TestValue, TextField } from "@/components/ui";
import { Illo } from "@/components/viz";
import { phone as fmtPhone } from "@/lib/format";
import { getExt, setExt, useHydrated } from "@/lib/store";
import {
  generateStores,
  locationSearch,
  openStatus,
  resolveSearch,
  SERVICES,
  sketchMap,
  telHref,
  weekSummary,
  type SampleStore,
  type Service,
  type StoreSearch,
} from "@/lib/tools/stores";
import s from "./stores.module.css";

const LAST_KEY = "stores:last";
type Filter = "all" | Service;

export function StoresClient() {
  const hydrated = useHydrated();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<StoreSearch | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "warn"; text: string } | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const restored = useRef(false);
  const itemRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const geoDone = useRef<(() => void) | null>(null);

  const apply = (next: StoreSearch) => {
    setSearch(next);
    setFilter("all");
    setSelected(null);
    setNow(new Date());
    setExt(LAST_KEY, next);
  };

  // Restore the last search once the saved state is available.
  useEffect(() => {
    if (!hydrated || restored.current) return;
    restored.current = true;
    const last = getExt<StoreSearch | null>(LAST_KEY, null);
    if (last && typeof last.seed === "number") {
      setSearch(last);
      setQuery(last.query);
      setNow(new Date());
    }
  }, [hydrated]);

  // Keep "open now" honest while the page stays open.
  useEffect(() => {
    if (!search) return;
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, [search]);

  useEffect(() => () => geoDone.current?.(), []);

  const run = (raw: string) => {
    setQuery(raw);
    const res = resolveSearch(raw);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    setError(null);
    setNotice(null);
    apply(res.search);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(query);
  };

  const fallback = (reason: string) => {
    const res = resolveSearch("78701");
    if ("search" in res) {
      setQuery("78701");
      apply({ ...res.search, source: "fallback" });
    }
    setNotice({ tone: "warn", text: `${reason} Showing sample stores near 78701 (Austin, TX) instead — search any ZIP or city above.` });
  };

  const locate = () => {
    setError(null);
    setNotice(null);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      fallback("This browser can't share your location.");
      return;
    }
    setLocating(true);
    let settled = false;
    const finish = () => {
      settled = true;
      setLocating(false);
      window.clearTimeout(timer);
      geoDone.current = null;
    };
    const timer = window.setTimeout(() => {
      if (settled) return;
      finish();
      fallback("Finding your location took too long.");
    }, 9000);
    geoDone.current = () => {
      settled = true;
      window.clearTimeout(timer);
    };
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        finish();
        setQuery("");
        apply(locationSearch(pos.coords.latitude, pos.coords.longitude));
        setNotice({ tone: "success", text: "Showing sample stores near your location. We use it once for this search and don't save it." });
      },
      (err) => {
        if (settled) return;
        finish();
        fallback(err.code === err.PERMISSION_DENIED ? "Location permission was turned off." : "We couldn't get your location.");
      },
      { timeout: 8000, maximumAge: 300_000 },
    );
  };

  const stores = useMemo(() => (search ? generateStores(search) : []), [search]);
  const shown = useMemo(() => (filter === "all" ? stores : stores.filter((st) => st.services.includes(filter))), [stores, filter]);
  const sketch = useMemo(() => (search ? sketchMap(search.seed) : sketchMap(7)), [search]);
  const active = shown.find((st) => st.id === selected) ?? null;

  const select = (id: string, from: "pin" | "list") => {
    setSelected(id);
    if (from === "pin") itemRefs.current[id]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  return (
    <>
      <PageHead
        kicker="Stores"
        title={
          <>
            Find a <span className="hl">Telgoo5 retailer</span> near you.
          </>
        }
        deck="Pick up a SIM, get an eSIM set up, pay a refill in cash or sign up for Lifeline — in person, with someone to help."
        art={<Illo name="store" />}
      />

      <section className={`page ${s.wrap}`} aria-labelledby="search-title">
        <Panel tone="mint" className={s.searchPanel}>
          <div className={s.searchHead}>
            <h2 id="search-title" className={s.searchTitle}>
              Search near a place
            </h2>
            <Sample>Sample locations</Sample>
          </div>
          <form className={s.form} onSubmit={submit} noValidate>
            <TextField
              label="ZIP code or city"
              name="where"
              autoComplete="postal-code"
              placeholder="78701 or Austin, TX"
              value={query}
              error={error}
              onChange={(e) => {
                setQuery(e.target.value);
                if (error) setError(null);
              }}
              action={<TestValue label="Use 78701" onUse={() => run("78701")} />}
            />
            <div className={s.formBtns}>
              <Button type="submit" size="lg" iconLeft="search" className={s.searchBtn}>
                Search
              </Button>
              <Button type="button" variant="secondary" size="lg" iconLeft="pin" onClick={locate} loading={locating} className={s.searchBtn}>
                {locating ? "Locating…" : "Use my location"}
              </Button>
            </div>
          </form>
          {notice ? <Status tone={notice.tone}>{notice.text}</Status> : null}
        </Panel>

        {search ? (
          <div className={s.results}>
            <div className={s.resultsBar}>
              <p className={s.count} role="status" aria-live="polite">
                <span className="tnum">{shown.length}</span> sample {shown.length === 1 ? "store" : "stores"} {search.source === "location" ? "near you" : `near ${search.label}`}
                {filter !== "all" ? <span className={s.countFilter}> · {filter}</span> : null}
              </p>
              <Segmented
                label="Filter by service"
                value={filter}
                onChange={(v) => {
                  setFilter(v);
                  setSelected(null);
                }}
                options={[{ value: "all" as Filter, label: "All services" }, ...SERVICES.map((sv) => ({ value: sv as Filter, label: sv }))]}
                className={s.filter}
              />
            </div>

            <div className={s.split}>
              <div className={s.mapCol}>
                <StoreMap stores={shown} search={search} sketch={sketch} selected={active?.id ?? null} onSelect={(id) => select(id, "pin")} />
                <p className={s.mapNote}>
                  <Icon name="info" size={14} />
                  Schematic map, not to scale. Locations and distances are sample data.
                </p>
              </div>

              <ol className={s.list} aria-label="Stores">
                {shown.map((st, i) => (
                  <StoreItem
                    key={st.id}
                    n={i + 1}
                    store={st}
                    now={now}
                    selected={active?.id === st.id}
                    onSelect={() => select(st.id, "list")}
                    refCb={(el) => {
                      itemRefs.current[st.id] = el;
                    }}
                  />
                ))}
              </ol>
            </div>
          </div>
        ) : (
          <div className={s.empty}>
            <Icon name="store" size={28} />
            <p className={s.emptyTitle}>Search a ZIP code or city to see nearby stores.</p>
            <p className={s.emptyText}>Or tap &ldquo;Use my location&rdquo; — if location is off, we&apos;ll show sample stores near Austin, TX.</p>
          </div>
        )}
      </section>

      <section className={`page ${s.notes}`} aria-labelledby="stores-notes-title">
        <h2 id="stores-notes-title" className={s.notesTitle}>
          Before you go
        </h2>
        <Spread
          margin={
            <>
              <Note n={1}>Store names, addresses and phone numbers on this page are fictional samples for the demo.</Note>
              <Note n={2}>Lifeline enrollment needs proof of eligibility, like a benefits letter. Bring it with you.</Note>
            </>
          }
        >
          <ul className={s.tips}>
            <li>
              <Icon name="sim" size={20} />
              <span>
                <strong>Activation is free in store.</strong> Bring your phone and, if you&apos;re keeping your number, your old carrier&apos;s account
                number and transfer PIN.
              </span>
            </li>
            <li>
              <Icon name="card" size={20} />
              <span>
                <strong>Refills in cash or card.</strong> Give the cashier your Telgoo5 number; the refill lands on your line right away.
              </span>
            </li>
            <li>
              <Icon name="shield" size={20} />
              <span>
                <strong>Lifeline in person.</strong> Staff at enrollment stores can help with the application on the spot.
              </span>
            </li>
          </ul>
        </Spread>
      </section>
    </>
  );
}

function StoreMap({
  stores,
  search,
  sketch,
  selected,
  onSelect,
}: {
  stores: SampleStore[];
  search: StoreSearch;
  sketch: ReturnType<typeof sketchMap>;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className={s.map}>
      <svg viewBox="0 0 400 300" className={s.mapSvg} aria-hidden preserveAspectRatio="xMidYMid slice">
        <rect width="400" height="300" className={s.mapBg} />
        <g transform={`rotate(${sketch.rotate} 200 150)`}>
          {sketch.parks.map((p, i) => (
            <rect key={i} x={p.x} y={p.y} width={Math.max(10, p.w)} height={Math.max(10, p.h)} rx="6" className={s.park} />
          ))}
          <path d={sketch.water} className={s.water} />
          <path d={sketch.minor} className={s.street} />
          <path d={sketch.avenue} className={s.avenue} />
          <path d={sketch.major} className={s.major} />
        </g>
        <circle cx="200" cy="150" r="22" className={s.hereRing} />
        <circle cx="200" cy="150" r="7" className={s.here} />
      </svg>
      <span className={s.hereLabel} aria-hidden>
        {search.source === "location" ? "You" : search.label.split(",")[0]}
      </span>
      <div className={s.pins} key={search.seed}>
        {stores.map((st, i) => (
          <button
            key={st.id}
            type="button"
            className={s.pin}
            style={{ left: `${st.x * 100}%`, top: `${st.y * 100}%`, ["--i" as string]: i }}
            aria-pressed={selected === st.id}
            aria-label={`${i + 1}. ${st.name}, ${st.miles.toFixed(1)} miles`}
            onClick={() => onSelect(st.id)}
          >
            <span className={s.pinHead}>
              <span className={s.pinNum}>{i + 1}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function StoreItem({
  n,
  store,
  now,
  selected,
  onSelect,
  refCb,
}: {
  n: number;
  store: SampleStore;
  now: Date | null;
  selected: boolean;
  onSelect: () => void;
  refCb: (el: HTMLLIElement | null) => void;
}) {
  const status = now ? openStatus(store.hours, now) : null;
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.mapsQuery)}`;
  return (
    <li ref={refCb} className={s.item} data-selected={selected}>
      <button type="button" className={s.itemHead} onClick={onSelect} aria-pressed={selected}>
        <span className={s.itemNum} aria-hidden>
          {n}
        </span>
        <span className={s.itemTitle}>
          <span className={s.itemName}>{store.name}</span>
          <span className={s.itemAddr}>{store.address}</span>
        </span>
        <span className={`${s.itemDist} tnum`}>{store.miles.toFixed(1)} mi</span>
      </button>
      <div className={s.itemBody}>
        {status ? (
          <p className={s.hours}>
            <Tag tone={status.open ? "accent" : undefined} dot>
              {status.open ? "Open now" : "Closed"}
            </Tag>
            <span>{status.text}</span>
          </p>
        ) : null}
        <ul className={s.services} aria-label="Services">
          {store.services.map((sv) => (
            <li key={sv}>
              <Tag>{sv}</Tag>
            </li>
          ))}
        </ul>
        <details className={s.week}>
          <summary>All hours</summary>
          <dl>
            {weekSummary(store.hours).map(([d, h]) => (
              <div key={d}>
                <dt>{d}</dt>
                <dd>{h}</dd>
              </div>
            ))}
          </dl>
        </details>
        <div className={s.itemActions}>
          <a href={telHref(store.phone)} className={s.action}>
            <Icon name="phone" size={16} />
            <span className="tnum">{fmtPhone(store.phone)}</span>
          </a>
          <a href={maps} target="_blank" rel="noopener noreferrer" className={`${s.action} ${s.actionStrong}`}>
            Directions
            <Icon name="external" size={16} />
            <span className="visually-hidden">(opens Google Maps in a new tab)</span>
          </a>
        </div>
      </div>
    </li>
  );
}
