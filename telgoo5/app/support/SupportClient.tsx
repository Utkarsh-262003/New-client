"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PageHead } from "@/components/ui";
import { Illo } from "@/components/viz";
import { FAQS, FAQ_CATEGORIES } from "@/lib/data/faq";
import { GUIDES } from "@/lib/help/guides";
import { matchesText, searchFaqs } from "@/lib/help/search";
import { scrollToId } from "@/lib/help/dom";
import { SearchField, SearchResults } from "@/components/help/HelpSearch";
import { QuickTasks } from "@/components/help/QuickTasks";
import { FaqBrowser } from "@/components/help/FaqBrowser";
import { Guides } from "@/components/help/Guides";
import { NetworkStatus } from "@/components/help/NetworkStatus";
import { ContactSection, type ContactPrefill } from "@/components/help/ContactSection";
import s from "./support.module.css";

/** Seeds the search from ?q= (and follows later ?q= navigations). Renders nothing. */
function QuerySeed({ onSeed }: { onSeed: (q: string) => void }) {
  const q = useSearchParams().get("q");
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (q !== null && q !== last.current) {
      last.current = q;
      onSeed(q);
    }
  }, [q, onSeed]);
  return null;
}

export function SupportClient() {
  const [query, setQuery] = useState("");
  const [prefill, setPrefill] = useState<ContactPrefill | null>(null);

  const { tokens, hits } = useMemo(() => searchFaqs(query), [query]);
  const guideHits = useMemo(
    () => (tokens.length ? GUIDES.filter((g) => matchesText(`${g.title} ${g.short} ${g.keywords.join(" ")}`, tokens)) : []),
    [tokens],
  );

  const q = query.trim();
  const status = !q
    ? `${FAQS.length} answers across ${FAQ_CATEGORIES.length} topics, plus ${GUIDES.length} setup guides.`
    : !hits.length && !guideHits.length
      ? `No answers for “${q}”.`
      : `${hits.length} ${hits.length === 1 ? "answer" : "answers"}${
          guideHits.length ? ` and ${guideHits.length} ${guideHits.length === 1 ? "guide" : "guides"}` : ""
        } for “${q}”.`;

  const goContact = useCallback((p: Omit<ContactPrefill, "n">) => {
    setPrefill({ ...p, n: Date.now() });
    window.requestAnimationFrame(() => scrollToId("contact"));
  }, []);

  return (
    <>
      <Suspense fallback={null}>
        <QuerySeed onSeed={setQuery} />
      </Suspense>

      <PageHead
        kicker="Help"
        title={
          <>
            How can we <span className="hl">help</span>?
          </>
        }
        deck="Search plain-English answers, follow a setup guide, check the network, or talk to a person."
        art={<Illo name="chat" />}
      >
        <SearchField value={query} onChange={setQuery} status={status} onSubmit={() => q && scrollToId("help-results")} />
      </PageHead>

      <div className={`page ${s.body}`}>
        <SearchResults
          query={query}
          tokens={tokens}
          hits={hits}
          guides={guideHits}
          onClear={() => setQuery("")}
          onPick={setQuery}
          onContact={() => goContact({ message: q ? `I searched for “${q}” but couldn’t find an answer. ` : undefined })}
        />

        <section id="quick-tasks" aria-labelledby="quick-tasks-title" className={s.section}>
          <QuickTasks />
        </section>

        <section id="faq" aria-labelledby="faq-title" className={s.section}>
          <FaqBrowser />
        </section>
      </div>

      <section id="guides" aria-labelledby="guides-title" className={s.band}>
        <div className="page">
          <Guides />
        </div>
      </section>

      <div className={`page ${s.body}`}>
        <section id="network-status" aria-labelledby="network-status-title" className={s.section}>
          <NetworkStatus
            onReport={(zip) =>
              goContact({
                topic: "network",
                message: zip ? `I’m having trouble with service near ZIP ${zip}. Here’s what happens: ` : "I’m having trouble with my service. Here’s what happens: ",
              })
            }
          />
        </section>

        <section id="contact" aria-labelledby="contact-title" className={s.section}>
          <ContactSection prefill={prefill} />
        </section>
      </div>
    </>
  );
}
