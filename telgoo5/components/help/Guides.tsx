"use client";
import { useEffect, useState } from "react";
import { IconButton, Panel, Sample, Segmented, SectionHead } from "@/components/ui";
import { GUIDES, PLATFORM_LABEL, hasPlatforms, stepsFor, type Guide, type Platform } from "@/lib/help/guides";
import { StepDiagram } from "./StepDiagram";
import s from "./guides.module.css";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

function CopyValue({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className={s.copyWrap}>
      <code className={s.code}>{value}</code>
      <IconButton
        icon={copied ? "check" : "copy"}
        label={copied ? `${label} copied` : `Copy ${label}`}
        className={s.copyBtn}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          } catch {
            /* clipboard blocked: the value is still selectable */
          }
        }}
      />
    </span>
  );
}

function GuidePanel({ guide, index, open, onToggle }: { guide: Guide; index: number; open: boolean; onToggle: () => void }) {
  const [platform, setPlatform] = useState<Platform>("iphone");
  const multi = hasPlatforms(guide);
  const steps = stepsFor(guide, platform);
  const bodyId = `${guide.anchor}-steps`;
  const titleId = `${guide.anchor}-title`;
  return (
    <Panel as="article" id={guide.anchor} className={s.guide} aria-labelledby={titleId}>
      <div className={s.guideHead}>
        <div className={s.guideIntro}>
          <p className={s.guideMeta}>
            <span className="tnum">Guide {index + 1}</span>
            <span aria-hidden>·</span>
            <span>{guide.time}</span>
          </p>
          <h3 className={s.guideTitle} id={titleId}>
            {guide.title}
            {multi ? <span className={s.on}> on {PLATFORM_LABEL[platform]}</span> : null}
          </h3>
          <p className={s.guideSummary}>{guide.summary}</p>
        </div>
        <div className={s.guideControls}>
          {multi ? (
            <Segmented
              label={`${guide.short}: phone type`}
              value={platform}
              onChange={setPlatform}
              options={[
                { value: "iphone", label: "iPhone" },
                { value: "android", label: "Android" },
              ]}
            />
          ) : null}
          <button type="button" className={s.toggle} aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
            {open ? "Hide steps" : "Show steps"}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>

      <div id={bodyId} className={s.guideBody} data-open={open}>
        <p className={s.needs}>
          <span className={s.needsLabel}>You’ll need</span>
          {guide.needs.map((n) => (
            <span key={n} className={s.need}>
              {n}
            </span>
          ))}
        </p>
        <ol className={s.steps} key={platform}>
          {steps.map((st, i) => (
            <li key={st.title + i} className={s.step}>
              <div className={s.art}>
                <StepDiagram name={st.art} />
              </div>
              <div className={s.stepText}>
                <span className={cx(s.stepNum, "tnum")} aria-hidden>
                  {i + 1}
                </span>
                <h4 className={s.stepTitle}>
                  <span className="visually-hidden">Step {i + 1}: </span>
                  {st.title}
                </h4>
                <p className={s.stepBody}>{st.body}</p>
              </div>
            </li>
          ))}
        </ol>
        {guide.settings ? (
          <div className={s.settings}>
            <div className={s.settingsHead}>
              <h4 className={s.settingsTitle}>APN and MMS values</h4>
              <Sample>Sample values</Sample>
            </div>
            <dl className={s.settingsList}>
              {guide.settings.map((row) => (
                <div key={row.label} className={s.settingsRow}>
                  <dt>{row.label}</dt>
                  <dd>{row.blank ? <span className={s.blank}>{row.value}</span> : <CopyValue value={row.value} label={row.label} />}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

export function Guides() {
  const [open, setOpen] = useState<Record<string, boolean>>({});

  // A link to #guide-apn (from an FAQ or the outage checker) expands that guide on mobile.
  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.slice(1);
      if (GUIDES.some((g) => g.anchor === id)) setOpen((o) => ({ ...o, [id]: true }));
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  return (
    <div className={s.layout}>
      <div className={s.aside}>
        <SectionHead
          kicker="Setup guides"
          id="guides-title"
          title={
            <>
              Set it up <span className="hl">yourself</span>
            </>
          }
          deck="Step-by-step, with the menu names your phone actually uses."
        />
        <nav aria-label="Guides" className={s.index}>
          <ol>
            {GUIDES.map((g, i) => (
              <li key={g.id}>
                <a href={`#${g.anchor}`} className={s.indexLink} onClick={() => setOpen((o) => ({ ...o, [g.anchor]: true }))}>
                  <span className={cx(s.indexNum, "tnum")}>{String(i + 1).padStart(2, "0")}</span>
                  <span>{g.short}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>
      <div className={s.list}>
        {GUIDES.map((g, i) => (
          <GuidePanel
            key={g.id}
            guide={g}
            index={i}
            open={!!open[g.anchor]}
            onToggle={() => setOpen((o) => ({ ...o, [g.anchor]: !o[g.anchor] }))}
          />
        ))}
      </div>
    </div>
  );
}
