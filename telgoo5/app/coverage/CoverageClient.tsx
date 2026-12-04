"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Icon, Note, PageHead, Panel, Ref, Sample, SectionHead, Spread, TestValue, TextField } from "@/components/ui";
import { Illo, Radar } from "@/components/viz";
import { QueryParam } from "@/components/tools/QueryParam";
import { SignalBars, StrengthMeter } from "@/components/tools/SignalBars";
import { checkCoverage, STRENGTH_LABEL, TEST_ZIPS, type CoverageResult } from "@/lib/data/coverage";
import { digits } from "@/lib/format";
import { getExt, setExt, useDemo, useHydrated } from "@/lib/store";
import { siteMiles, sketchSites, STRENGTH_LEVEL } from "@/lib/tools/coverage";
import { zipError } from "@/lib/validate";
import s from "./coverage.module.css";

interface RecentCheck {
  zip: string;
  place: string;
  bars: number;
  at: string;
}

const RECENT_KEY = "coverage:recent";
type Phase = "idle" | "scanning" | "done";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function CoverageClient() {
  const [zip, setZip] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [target, setTarget] = useState("");
  const [result, setResult] = useState<CoverageResult | null>(null);
  const timer = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hydrated = useHydrated();
  const ext = useDemo().ext;
  const recent = hydrated ? ((ext[RECENT_KEY] as RecentCheck[] | undefined) ?? []) : [];

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const run = useCallback((raw: string, opts: { reveal?: boolean } = {}) => {
    const value = digits(raw).slice(0, 5);
    setZip(value);
    const err = zipError(value);
    setError(err);
    if (err) return;
    if (timer.current) window.clearTimeout(timer.current);
    setTarget(value);
    setResult(null);
    setPhase("scanning");

    // On narrow screens the radar sits below the form: bring it into view so the sweep is seen.
    const stage = stageRef.current;
    if (opts.reveal && stage) {
      const top = stage.getBoundingClientRect().top;
      if (top > window.innerHeight * 0.55 || top < 0) {
        stage.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
      }
    }

    timer.current = window.setTimeout(
      () => {
        timer.current = null;
        const r = checkCoverage(value);
        setResult(r);
        setPhase("done");
        const prev = getExt<RecentCheck[]>(RECENT_KEY, []);
        const next = [{ zip: r.zip, place: r.place, bars: r.bars, at: new Date().toISOString() }, ...prev.filter((p) => p.zip !== r.zip)].slice(0, 5);
        setExt(RECENT_KEY, next);
      },
      reducedMotion() ? 450 : 1200,
    );
  }, []);

  const onQuery = useCallback(
    (value: string | null) => {
      if (value !== null && value.trim()) run(value);
    },
    [run],
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(zip, { reveal: true });
  };

  const sketch = result ? sketchSites(result) : null;
  const scanning = phase === "scanning";
  const radarLabel = scanning
    ? `Scanning sample cell sites near ZIP ${target}`
    : result && sketch
      ? `${sketch.count} sample cell sites within ${sketch.rangeMiles} ${sketch.rangeMiles === 1 ? "mile" : "miles"} of ZIP ${result.zip}. Signal ${result.bars} of 5 bars.`
      : "Coverage radar, waiting for a ZIP code";

  return (
    <>
      <QueryParam name="zip" onValue={onQuery} />
      <PageHead
        kicker="Coverage"
        title={
          <>
            Check the signal <span className="hl">where you live</span>.
          </>
        }
        deck="Type a ZIP code to see 5G and 4G LTE strength, indoors and out — with a plain-English read on what it means."
        art={<Illo name="tower" />}
      />

      <section className={`page ${s.tool}`} aria-labelledby="check-title">
        <div className={s.toolGrid}>
          <Panel tone="mint" className={s.formPanel}>
            <div className={s.formHead}>
              <h2 id="check-title" className={s.toolTitle}>
                Check a ZIP code
              </h2>
              <Sample>Sample results</Sample>
            </div>
            <form className={s.form} onSubmit={submit} noValidate>
              <TextField
                label="ZIP code"
                name="zip"
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder="e.g. 78701"
                maxLength={5}
                value={zip}
                error={error}
                hint="Five digits. We check the area around it."
                onChange={(e) => {
                  setZip(digits(e.target.value).slice(0, 5));
                  if (error) setError(null);
                }}
                className={s.zipField}
              />
              <Button type="submit" size="lg" iconLeft="search" loading={scanning} className={s.checkBtn}>
                {scanning ? "Checking…" : "Check coverage"}
              </Button>
            </form>

            <div className={s.tryRow}>
              <p className={s.tryLabel}>Try a test ZIP</p>
              <div className={s.chips}>
                {TEST_ZIPS.map((t) => (
                  <TestValue key={t.zip} label={`${t.zip} · ${t.label}`} onUse={() => run(t.zip, { reveal: true })} />
                ))}
              </div>
            </div>

            {recent.length > 0 ? (
              <div className={s.recent}>
                <div className={s.recentHead}>
                  <h3 className={s.recentTitle}>Recent checks</h3>
                  <Button variant="link" size="sm" onClick={() => setExt<RecentCheck[]>(RECENT_KEY, [])}>
                    Clear
                  </Button>
                </div>
                <ul className={s.recentList}>
                  {recent.map((r) => (
                    <li key={r.zip}>
                      <button
                        type="button"
                        className={s.recentBtn}
                        onClick={() => run(r.zip, { reveal: true })}
                        aria-label={`Check ${r.zip}, ${r.place} again`}
                      >
                        <SignalBars bars={r.bars} size={22} />
                        <span className={`${s.recentZip} tnum`}>{r.zip}</span>
                        <span className={s.recentPlace}>{r.place}</span>
                        <Icon name="refresh" size={16} className={s.recentIcon} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Panel>

          <div ref={stageRef} className={s.stage} data-phase={phase}>
            <div className={s.stageTop}>
              <p className={s.stageStatus}>
                <span className={s.statusDot} aria-hidden />
                {scanning ? (
                  <span>
                    Scanning <span className="tnum">{target}</span>…
                  </span>
                ) : result ? (
                  <span>{result.place}</span>
                ) : (
                  <span>Ready when you are</span>
                )}
              </p>
              {result && !scanning ? (
                <span className={s.stageBars}>
                  <SignalBars bars={result.bars} size={26} />
                  <span className="tnum">{result.bars}/5</span>
                </span>
              ) : null}
            </div>
            <div className={`${s.radarWrap} ${phase === "idle" ? s.radarIdle : ""}`}>
              <Radar scanning={scanning} blips={!scanning && sketch ? sketch.blips : []} strength={!scanning && result ? result.bars : 0} label={radarLabel} />
            </div>
            <ul className={s.legend} aria-label="Radar key">
              <li>
                <span className={s.keyBlip} aria-hidden /> Sample cell site
              </li>
              <li>
                <span className={s.keyRing} aria-hidden /> Lit rings = signal strength
              </li>
              <li className="tnum">Outer ring ≈ {sketch ? sketch.rangeMiles : 5} mi</li>
            </ul>
          </div>
        </div>

        <div role="status" aria-live="polite" className={s.resultRegion}>
          {scanning ? <p className="visually-hidden">Checking coverage for ZIP {target}…</p> : null}
          {result && phase === "done" ? <ResultPanel result={result} /> : null}
        </div>
      </section>

      <section className={`page ${s.explain}`} aria-labelledby="explain-title">
        <SectionHead
          id="explain-title"
          kicker="Plain English"
          title={
            <>
              What your result <span className="hl">actually means</span>
            </>
          }
          deck="Three things worth knowing before you choose a plan. No jargon, no asterisks."
        />
        <Spread
          margin={
            <>
              <Note n={1}>5G also depends on your phone. Older or 4G-only models stay on 4G LTE even where 5G is strong — check yours on Bring your phone.</Note>
              <Note n={2}>Wi‑Fi calling needs a compatible phone and a Wi‑Fi connection. For emergency calls over Wi‑Fi, add your address in your phone&apos;s Wi‑Fi calling settings.</Note>
              <Note n={3}>This demo generates sample results from the ZIP code. It isn&apos;t a real coverage map and makes no promise about a specific address.</Note>
            </>
          }
        >
          <div className={s.rows}>
            <article className={s.row}>
              <div className={s.rowHead}>
                <span className={s.rowIcon} aria-hidden>
                  <Icon name="signal" size={20} />
                </span>
                <h3>5G vs 4G LTE</h3>
              </div>
              <div className={s.rowBody}>
                <p>
                  5G is the newest network. Where it&apos;s strong, downloads feel instant and video calls stay sharp. 4G LTE is the layer underneath: a bit
                  slower, but it reaches further and gets inside more buildings.
                  <Ref n={1} />
                </p>
                <p>Your phone switches between them on its own. You don&apos;t pick one, and you pay the same either way.</p>
              </div>
            </article>
            <article className={s.row}>
              <div className={s.rowHead}>
                <span className={s.rowIcon} aria-hidden>
                  <Icon name="wifi" size={20} />
                </span>
                <h3>Wi‑Fi calling</h3>
              </div>
              <div className={s.rowBody}>
                <p>
                  When the signal is weak — a basement, a thick-walled office, a cabin — your phone can send calls and texts over Wi‑Fi instead. It uses your
                  normal number and is included on every plan.
                  <Ref n={2} />
                </p>
                <p>Turn it on once in your phone&apos;s settings and it takes over automatically whenever it helps.</p>
              </div>
            </article>
            <article className={s.row}>
              <div className={s.rowHead}>
                <span className={s.rowIcon} aria-hidden>
                  <Icon name="info" size={20} />
                </span>
                <h3>Why it&apos;s an estimate</h3>
              </div>
              <div className={s.rowBody}>
                <p>
                  Signal depends on things a map can&apos;t see: hills, trees, building materials, how busy the network is, even which side of the house
                  you&apos;re on. A ZIP-level result is a fair guide to the area, not a promise for one address.
                  <Ref n={3} />
                </p>
                <p>That&apos;s why every result here says &ldquo;sample&rdquo; and shows a range, not a single speed.</p>
              </div>
            </article>
          </div>
        </Spread>
      </section>
    </>
  );
}

function ResultPanel({ result }: { result: CoverageResult }) {
  const ratings = [
    { label: "5G", value: result.fiveG },
    { label: "4G LTE", value: result.lte },
    { label: "Indoors", value: result.indoor },
  ];
  return (
    <Panel as="article" raised className={s.result} aria-labelledby="result-title">
      <div className={s.resultTop}>
        <div className={s.resultIntro}>
          <p className={s.resultKicker}>
            <span className="kicker">
              Coverage at ZIP <span className="tnum">{result.zip}</span>
            </span>
            <Sample />
          </p>
          <h2 id="result-title" className={s.place}>
            {result.place}
          </h2>
          <p className={s.summary}>{result.summary}</p>
        </div>
        <div className={s.barsBlock}>
          <SignalBars bars={result.bars} size={92} />
          <p className={s.barsText}>
            <strong className="tnum">{result.bars}</strong> of 5 bars
          </p>
        </div>
      </div>

      <dl className={s.metrics}>
        {ratings.map((r) => (
          <div key={r.label} className={s.metric}>
            <dt>{r.label}</dt>
            <dd>
              <span className={s.metricValue}>{STRENGTH_LABEL[r.value]}</span>
              <StrengthMeter level={STRENGTH_LEVEL[r.value]} />
            </dd>
          </div>
        ))}
        <div className={s.metric}>
          <dt>Nearest sample site</dt>
          <dd>
            <span className={`${s.metricValue} tnum`}>{siteMiles(result)} mi</span>
          </dd>
        </div>
        <div className={s.metric}>
          <dt>Typical download</dt>
          <dd>
            <span className={`${s.metricValue} tnum`}>
              {result.downMbps[0]}–{result.downMbps[1]}
            </span>
            <span className={s.metricUnit}>Mbps, sample range</span>
          </dd>
        </div>
      </dl>

      <ul className={s.notes}>
        {result.notes.map((n) => (
          <li key={n}>
            <Icon name="info" size={16} />
            <span>{n}</span>
          </li>
        ))}
      </ul>

      <div className={s.ctas}>
        <Button href="/plans" icon="arrowRight">
          See plans
        </Button>
        <Button href="/bring-your-phone" variant="secondary" iconLeft="phone">
          Check your phone
        </Button>
      </div>
    </Panel>
  );
}
