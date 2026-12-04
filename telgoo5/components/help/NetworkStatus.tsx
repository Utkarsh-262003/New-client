"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Panel, Sample, SectionHead, Status, TestValue, TextField } from "@/components/ui";
import { DrawGroup, DrawPath, PacketPath, useInView, useSvgPause } from "@/components/viz";
import { time } from "@/lib/format";
import { zipError } from "@/lib/validate";
import { TEST } from "@/lib/test-values";
import { SERVICES, checkOutage, type OutageResult } from "@/lib/help/outage";
import s from "./status.module.css";

/* A calm heartbeat: long flat runs with a soft blip every so often. */
const PULSE = (() => {
  const base = 58;
  let d = `M0 ${base}`;
  for (const b of [70, 230, 390, 520]) {
    d += ` L${b} ${base} C${b + 8} ${base} ${b + 11} ${base - 30} ${b + 18} ${base - 30} C${b + 25} ${base - 30} ${b + 27} ${base + 18} ${b + 35} ${base + 18} C${b + 42} ${base + 18} ${b + 45} ${base} ${b + 54} ${base}`;
  }
  return `${d} L600 ${base}`;
})();

/** The page's one signature SVG moment: system health drawn as a live pulse. */
function HealthPulse() {
  const svgRef = useRef<SVGSVGElement>(null);
  const { ref, seen, visible } = useInView<HTMLDivElement>({ threshold: 0.2 });
  useSvgPause(svgRef, visible);
  return (
    <div ref={ref} className={s.pulse} aria-hidden>
      <svg ref={svgRef} viewBox="0 0 600 90" className={s.pulseSvg}>
        <path className={s.gridLine} d="M0 18H600M0 58H600M0 88H600" />
        <DrawGroup seen={seen}>
          <DrawPath d={PULSE} accent width={2.5} duration={2.4} />
        </DrawGroup>
        {visible ? (
          <>
            <PacketPath d={PULSE} dur={8} r={4} />
            <PacketPath d={PULSE} dur={8} delay={4} r={4} />
          </>
        ) : null}
        <circle className={s.endDot} cx="600" cy="58" r="4.5" />
      </svg>
    </div>
  );
}

function StatusBoard() {
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [checking, setChecking] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setCheckedAt(new Date());
    return () => window.clearTimeout(timer.current);
  }, []);

  const refresh = () => {
    setChecking(true);
    timer.current = window.setTimeout(() => {
      setCheckedAt(new Date());
      setChecking(false);
    }, 900);
  };

  return (
    <Panel tone="mint" as="section" className={s.board} aria-labelledby="status-title">
      <div className={s.boardTop}>
        <span className={s.livePill}>
          <span className={s.liveDot} aria-hidden />
          All systems normal
        </span>
        <Sample>Sample status</Sample>
      </div>
      <h3 className={s.boardTitle} id="status-title">
        Everything is operating normally.
      </h3>
      <HealthPulse />
      <ul className={s.services}>
        {SERVICES.map((svc) => (
          <li key={svc.id} className={s.service}>
            <span className={s.svcText}>
              <span className={s.svcName}>{svc.name}</span>
              <span className={s.svcDetail}>{svc.detail}</span>
            </span>
            <span className={s.svcState}>
              <span className={s.okDot} aria-hidden />
              Operating normally
            </span>
          </li>
        ))}
      </ul>
      <div className={s.boardFoot}>
        <p className={s.checked} role="status" aria-live="polite">
          {checking ? "Checking…" : checkedAt ? <>Last checked <span className="tnum">{time(checkedAt)}</span> today</> : "Checking…"}
        </p>
        <Button variant="quiet" size="sm" iconLeft="refresh" onClick={refresh} loading={checking}>
          Check again
        </Button>
      </div>
    </Panel>
  );
}

function OutageCheck({ onReport }: { onReport: (zip: string) => void }) {
  const [zip, setZip] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OutageResult | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = zipError(zip);
    setError(err);
    if (err) {
      setResult(null);
      document.getElementById("outage-zip")?.focus();
      return;
    }
    setLoading(true);
    setResult(null);
    timer.current = window.setTimeout(() => {
      setResult(checkOutage(zip));
      setLoading(false);
    }, 800);
  };

  return (
    <Panel as="section" className={s.outage} aria-labelledby="outage-title">
      <div className={s.outageHead}>
        <h3 className={s.outageTitle} id="outage-title">
          Check for an outage near you
        </h3>
        <p className={s.muted}>Enter the ZIP code where you’re having trouble.</p>
      </div>
      <form className={s.outageForm} onSubmit={submit} noValidate>
        <TextField
          id="outage-zip"
          label="ZIP code"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          value={zip}
          error={error}
          onChange={(e) => {
            setZip(e.target.value.replace(/\D/g, "").slice(0, 5));
            if (error) setError(null);
          }}
          action={
            <TestValue
              label={`Use ${TEST.zip}`}
              onUse={() => {
                setZip(TEST.zip);
                setError(null);
              }}
            />
          }
        />
        <Button type="submit" loading={loading} className={s.outageBtn}>
          Check ZIP
        </Button>
      </form>
      <div className={s.outageResult} role="status" aria-live="polite">
        {loading ? <p className={s.muted}>Checking reports near {zip}…</p> : null}
        {result ? (
          <>
            <Status tone={result.kind === "clear" ? "success" : "warn"}>
              <strong className={s.resultHead}>{result.headline}</strong>
              <span className={s.resultDetail}>{result.detail}</span>
              {result.affected.length ? <span className={s.resultDetail}>Affected: {result.affected.join(", ")}</span> : null}
              <span className={s.resultSample}>
                <Sample>Sample result</Sample>
              </span>
            </Status>
            <div className={s.tips}>
              <p className={s.tipsTitle}>Still having trouble?</p>
              <ol className={s.tipList}>
                <li>Restart your phone, or turn airplane mode on for 10 seconds, then off.</li>
                <li>
                  Check your <a href="#guide-apn">APN settings</a> if data won’t connect.
                </li>
                <li>
                  Turn on <a href="#guide-wifi-calling">Wi‑Fi calling</a> for calls indoors.
                </li>
              </ol>
              <Button variant="link" onClick={() => onReport(result.zip)}>
                Report a problem
              </Button>
            </div>
          </>
        ) : null}
      </div>
    </Panel>
  );
}

export function NetworkStatus({ onReport }: { onReport: (zip: string) => void }) {
  return (
    <div className={s.wrap}>
      <SectionHead
        kicker="Network status"
        id="network-status-title"
        title={
          <>
            Is it <span className="hl">just me</span>?
          </>
        }
        deck="See the whole network at a glance, or check the ZIP code where you are."
      />
      <div className={s.grid}>
        <StatusBoard />
        <OutageCheck onReport={onReport} />
      </div>
    </div>
  );
}
