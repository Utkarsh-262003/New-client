"use client";
import { useEffect, useRef } from "react";
import { Button, Icon, IconButton, Panel, Tag } from "@/components/ui";
import { FAQ_CATEGORIES } from "@/lib/data/faq";
import { highlight, matchesText, type FaqHit } from "@/lib/help/search";
import type { Guide } from "@/lib/help/guides";
import { openAssistant } from "@/lib/help/dom";
import { FaqActions } from "./FaqBrowser";
import s from "./search.module.css";

const POPULAR = ["Keep my number", "eSIM", "Autopay", "APN", "Hotspot", "Lost phone"];

export function Hl({ text, tokens }: { text: string; tokens: string[] }) {
  return (
    <>
      {highlight(text, tokens).map((seg, i) =>
        seg.hit ? (
          <mark key={i} className={s.mark}>
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}

/** Big instant-search field for the page head. */
export function SearchField({
  value,
  onChange,
  status,
  onSubmit,
}: {
  value: string;
  onChange: (v: string) => void;
  status: string;
  onSubmit: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);

  // "/" focuses search from anywhere on the page (unless typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      role="search"
      className={s.search}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <label htmlFor="help-q" className="visually-hidden">
        Search help
      </label>
      <div className={s.box}>
        <Icon name="search" size={22} className={s.boxIcon} />
        <input
          ref={input}
          id="help-q"
          type="search"
          className={s.input}
          placeholder="Search help: keep my number, eSIM…"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          value={value}
          aria-describedby="help-q-status"
          aria-controls={value.trim() ? "help-results" : undefined}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && value) {
              e.preventDefault();
              onChange("");
            }
          }}
        />
        {value ? (
          <IconButton
            icon="x"
            label="Clear search"
            className={s.clear}
            onClick={() => {
              onChange("");
              input.current?.focus();
            }}
          />
        ) : (
          <kbd className={s.kbd} aria-hidden>
            /
          </kbd>
        )}
      </div>
      <div className={s.under}>
        <p id="help-q-status" className={s.status} role="status" aria-live="polite">
          {status}
        </p>
        <div className={s.popular}>
          <span className={s.popularLabel}>Popular</span>
          <ul className={s.chips}>
            {POPULAR.map((p) => (
              <li key={p}>
                <button type="button" className={s.chip} onClick={() => onChange(p)} aria-pressed={value.toLowerCase() === p.toLowerCase()}>
                  {p}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </form>
  );
}

const CAT_LABEL = Object.fromEntries(FAQ_CATEGORIES.map((c) => [c.id, c.label]));

/** Results under the page head. Renders nothing while the query is empty. */
export function SearchResults({
  query,
  tokens,
  hits,
  guides,
  onClear,
  onPick,
  onContact,
}: {
  query: string;
  tokens: string[];
  hits: FaqHit[];
  guides: Guide[];
  onClear: () => void;
  onPick: (q: string) => void;
  onContact: () => void;
}) {
  if (!query.trim()) return null;
  const q = query.trim();
  const empty = !hits.length && !guides.length;

  return (
    <Panel raised as="section" id="help-results" className={s.results} aria-labelledby="help-results-title">
      <div className={s.resultsHead}>
        <h2 className={s.resultsTitle} id="help-results-title">
          {empty ? (
            <>No answers for “{q}” yet</>
          ) : (
            <>
              Results for <span className="hl">{q}</span>
            </>
          )}
        </h2>
        <Button variant="link" onClick={onClear}>
          Clear search
        </Button>
      </div>

      {empty ? (
        <div className={s.empty}>
          <p className={s.emptyText}>
            Try fewer or different words, or ask a question in your own words. The assistant can usually find it, and a person can always
            help.
          </p>
          <div className={s.emptyActions}>
            <Button variant="accent" iconLeft="chat" onClick={() => openAssistant(q)}>
              Ask the assistant
            </Button>
            <Button variant="secondary" iconLeft="send" onClick={onContact}>
              Send us a message
            </Button>
          </div>
          <div className={s.popular}>
            <span className={s.popularLabel}>Or try</span>
            <ul className={s.chips}>
              {POPULAR.slice(0, 4).map((p) => (
                <li key={p}>
                  <button type="button" className={s.chip} onClick={() => onPick(p)}>
                    {p}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <>
          {guides.length ? (
            <div className={s.guideHits}>
              <span className={s.popularLabel}>Setup guides</span>
              <ul className={s.chips}>
                {guides.map((g) => (
                  <li key={g.id}>
                    <a href={`#${g.anchor}`} className={s.guideLink}>
                      <Icon name="doc" size={16} />
                      <Hl text={g.title} tokens={tokens} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <ol className={s.hitList}>
            {hits.map(({ faq }) => {
              const kws = faq.keywords.filter((k) => matchesText(k, tokens));
              return (
                <li key={faq.id} className={s.hit} id={`result-${faq.id}`}>
                  <Tag>{CAT_LABEL[faq.category]}</Tag>
                  <h3 className={s.hitQ}>
                    <Hl text={faq.q} tokens={tokens} />
                  </h3>
                  {kws.length ? (
                    <p className={s.alsoMatches}>
                      Matches{" "}
                      {kws.map((k, i) => (
                        <span key={k}>
                          {i ? ", " : ""}
                          <Hl text={k} tokens={tokens} />
                        </span>
                      ))}
                    </p>
                  ) : null}
                  <p className={s.hitText}>
                    <Hl text={faq.a} tokens={tokens} />
                  </p>
                  <FaqActions faq={faq} />
                </li>
              );
            })}
          </ol>
          <p className={s.notIt}>
            Not what you need?{" "}
            <button type="button" className={s.inlineBtn} onClick={() => openAssistant(q)}>
              Ask the assistant
            </button>{" "}
            or{" "}
            <button type="button" className={s.inlineBtn} onClick={onContact}>
              send us a message
            </button>
            .
          </p>
        </>
      )}
    </Panel>
  );
}
