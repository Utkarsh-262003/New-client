"use client";
import { useCallback, useEffect, useState } from "react";
import { Accordion, Button, Note, Ref, Segmented, SectionHead, Spread } from "@/components/ui";
import { FAQS, FAQ_CATEGORIES, type Faq, type FaqCategory } from "@/lib/data/faq";
import { openAssistant, prefersReducedMotion } from "@/lib/help/dom";
import s from "./faq.module.css";

type Cat = "all" | FaqCategory;

/** FAQ links that point back at /support go to the guides on this page instead. */
export function faqHref(f: Faq): string | undefined {
  if (!f.link) return undefined;
  return f.link.href === "/support" ? (f.id === "apn" ? "#guide-apn" : "#guides") : f.link.href;
}

function CopyLink({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={s.copy}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${window.location.origin}/support#${id}`);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}

/** The answer's link button + "Copy link". Shared with search results. */
export function FaqActions({ faq }: { faq: Faq }) {
  const href = faqHref(faq);
  return (
    <div className={s.answerActions}>
      {faq.link && href ? (
        <Button href={href} variant="secondary" size="sm" icon="arrowRight">
          {faq.link.label}
        </Button>
      ) : null}
      <CopyLink id={faq.id} />
    </div>
  );
}

function FaqAnswer({ faq }: { faq: Faq }) {
  return (
    <div className={s.answer}>
      <p>{faq.a}</p>
      <FaqActions faq={faq} />
    </div>
  );
}

export function FaqBrowser() {
  const [cat, setCat] = useState<Cat>("all");
  const [pending, setPending] = useState<string | null>(null);

  const openFaq = useCallback((id: string) => {
    const f = FAQS.find((x) => x.id === id);
    if (!f) return;
    setCat((c) => (c === "all" || c === f.category ? c : f.category));
    setPending(id);
  }, []);

  // Deep links: /support#keep-number opens that answer.
  useEffect(() => {
    const sync = () => openFaq(decodeURIComponent(window.location.hash.slice(1)));
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [openFaq]);

  // Runs after the category switch has rendered the item.
  useEffect(() => {
    if (!pending) return;
    const el = document.getElementById(pending);
    if (el instanceof HTMLDetailsElement) {
      el.open = true;
      el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
      el.querySelector("summary")?.focus({ preventScroll: true });
    }
    setPending(null);
  }, [pending, cat]);

  const list = cat === "all" ? FAQS : FAQS.filter((f) => f.category === cat);
  const label = cat === "all" ? "All topics" : FAQ_CATEGORIES.find((c) => c.id === cat)?.label;

  return (
    <Spread
      margin={
        <>
          <Note n={1}>
            These are sample policies for this demo, written the way we’d write real ones: plain English, nothing hidden in fine print.
          </Note>
          <Note n={2}>
            Every answer has its own link. Use “Copy link” to send someone straight to it.
          </Note>
          <Note>
            Can’t find it?{" "}
            <button type="button" className={s.inlineBtn} onClick={() => openAssistant()}>
              Ask the assistant
            </button>
            . It reads these same answers.
          </Note>
        </>
      }
    >
      <div className={s.wrap}>
        <SectionHead
          kicker="Questions"
          id="faq-title"
          title={
            <>
              Straight <span className="hl">answers</span>
              <Ref n={1} />
            </>
          }
          deck={
            <>
              The questions people ask most, answered in a few sentences each.
            </>
          }
        />
        <Segmented
          label="Question topic"
          value={cat}
          onChange={setCat}
          options={[{ value: "all" as Cat, label: "All" }, ...FAQ_CATEGORIES.map((c) => ({ value: c.id as Cat, label: c.label }))]}
          className={s.cats}
        />
        <p className={s.count} aria-live="polite">
          <span className="tnum">{list.length}</span> {list.length === 1 ? "answer" : "answers"} · {label}
        </p>
        <Accordion items={list.map((f) => ({ id: f.id, q: f.q, a: <FaqAnswer faq={f} /> }))} />
      </div>
    </Spread>
  );
}
