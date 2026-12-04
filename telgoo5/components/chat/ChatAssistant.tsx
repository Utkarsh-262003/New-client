"use client";
/**
 * Global assistant. Floating launcher → panel (full screen on phones).
 * Opens on the "telgoo5:open-chat" window event; pass { detail: { message } }
 * to send a question straight away. History persists in the demo store.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { DEFAULT_CHIPS, respond } from "@/lib/assistant";
import { planName, findLineByNumber, update, useDemo, useHydrated, type ChatMessage } from "@/lib/store";
import { uid } from "@/lib/format";
import s from "./chat.module.css";

const WELCOME: ChatMessage = {
  id: "welcome",
  role: "bot",
  text: "Hi, I'm the Telgoo5 assistant. Ask me to price a plan, check coverage by ZIP, see if your phone works, or look up a line to refill. Answers use this demo's sample data.",
  chips: DEFAULT_CHIPS,
  at: "",
};

function lookup(num: string) {
  const r = findLineByNumber(num);
  if (!r) return null;
  return {
    number: r.line.number,
    ownerFirst: r.line.nickname || r.account.name.split(" ")[0],
    planName: planName(r.line.planId),
    renewsOn: r.line.renewsOn,
    status: r.line.status,
  };
}

export function ChatAssistant() {
  const hydrated = useHydrated();
  const history = useDemo().chat;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [compact, setCompact] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);

  const messages = hydrated ? history : [];
  const all = [WELCOME, ...messages];
  const last = all[all.length - 1];
  const chips = !typing && last.role === "bot" ? (last.chips ?? []) : [];

  const send = useCallback((text: string) => {
    const q = text.trim();
    if (!q) return;
    const userMsg: ChatMessage = { id: uid(), role: "user", text: q, at: new Date().toISOString() };
    update((st) => ({ ...st, chat: [...st.chat, userMsg].slice(-60) }));
    setDraft("");
    setTyping(true);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const delay = reduce ? 150 : Math.min(1100, 450 + q.length * 8);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const reply = respond(q, { findLine: lookup });
      const botMsg: ChatMessage = { id: uid(), role: "bot", ...reply, at: new Date().toISOString() };
      update((st) => ({ ...st, chat: [...st.chat, botMsg].slice(-60) }));
      setTyping(false);
    }, delay);
  }, []);

  // the launcher shows its label only near the top of the page, then shrinks to an icon
  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 160);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // open from anywhere
  useEffect(() => {
    const onOpen = (e: Event) => {
      const msg = (e as CustomEvent<{ message?: string }>).detail?.message;
      setOpen(true);
      if (msg) window.setTimeout(() => send(msg), 120);
    };
    window.addEventListener("telgoo5:open-chat", onOpen);
    return () => window.removeEventListener("telgoo5:open-chat", onOpen);
  }, [send]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  // focus + escape
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        window.setTimeout(() => launcherRef.current?.focus(), 0);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // lock page scroll when full screen on phones
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia("(max-width: 40rem)");
    if (!mq.matches) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // keep the newest message in view
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, typing, open]);

  // close when navigating via a link inside the chat on phones
  useEffect(() => {
    if (window.matchMedia("(max-width: 40rem)").matches) setOpen(false);
  }, [pathname]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(draft);
  };

  const clear = () => {
    update((st) => ({ ...st, chat: [] }));
    inputRef.current?.focus();
  };

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        className={s.launcher}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="telgoo5-chat"
        aria-label="Ask Telgoo5 — open the assistant"
        data-compact={compact}
        hidden={open}
      >
        <span className={s.launcherIcon} aria-hidden>
          <Icon name="chat" size={20} />
          <span className={s.launcherPing} />
        </span>
        <span className={s.launcherText}>Ask Telgoo5</span>
      </button>

      <section
        id="telgoo5-chat"
        className={s.panel}
        role="dialog"
        aria-modal="false"
        aria-labelledby="chat-title"
        hidden={!open}
        data-open={open}
      >
        <header className={s.head}>
          <span className={s.headMark} aria-hidden>
            5
          </span>
          <div className={s.headText}>
            <h2 id="chat-title" className={s.title}>
              Telgoo5 assistant
            </h2>
            <p className={s.subtitle}>
              <span className={s.online} aria-hidden />
              Instant answers · sample data
            </p>
          </div>
          <button type="button" className={s.headBtn} onClick={clear} aria-label="Clear conversation" title="Clear conversation" disabled={messages.length === 0}>
            <Icon name="refresh" size={18} />
          </button>
          <button
            type="button"
            className={s.headBtn}
            onClick={() => {
              setOpen(false);
              window.setTimeout(() => launcherRef.current?.focus(), 0);
            }}
            aria-label="Close assistant"
            title="Close"
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        <div ref={logRef} className={s.log} role="log" aria-live="polite" aria-relevant="additions">
          {all.map((m) => (
            <div key={m.id} className={`${s.msg} ${m.role === "user" ? s.user : s.bot}`}>
              <p className={s.bubble}>
                <span className="visually-hidden">{m.role === "user" ? "You said: " : "Assistant: "}</span>
                {m.text}
              </p>
              {m.links?.length ? (
                <div className={s.links}>
                  {m.links.map((l) => (
                    <Link key={l.href + l.label} href={l.href} className={s.link}>
                      {l.label}
                      <Icon name="arrowRight" size={14} />
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
          {typing ? (
            <div className={`${s.msg} ${s.bot}`}>
              <p className={`${s.bubble} ${s.typing}`} aria-label="Assistant is typing">
                <span />
                <span />
                <span />
              </p>
            </div>
          ) : null}
        </div>

        {chips.length ? (
          <div className={s.chips} aria-label="Suggested questions">
            {chips.map((c) => (
              <button key={c} type="button" className={s.chip} onClick={() => send(c)}>
                {c}
              </button>
            ))}
          </div>
        ) : null}

        <form className={s.form} onSubmit={onSubmit}>
          <label htmlFor="chat-input" className="visually-hidden">
            Message the assistant
          </label>
          <input
            id="chat-input"
            ref={inputRef}
            className={s.input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask about plans, a ZIP, an IMEI…"
            autoComplete="off"
            maxLength={240}
          />
          <button type="submit" className={s.send} aria-label="Send" disabled={!draft.trim() || typing}>
            <Icon name="send" size={18} />
          </button>
        </form>
      </section>
    </>
  );
}
