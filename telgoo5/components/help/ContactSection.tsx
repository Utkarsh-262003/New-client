"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Button,
  DataList,
  Icon,
  Panel,
  Sample,
  SectionHead,
  SelectField,
  Status,
  Tag,
  TestValue,
  TextArea,
  TextField,
} from "@/components/ui";
import { findLineByNumber } from "@/lib/store";
import { date, digits, phoneInput, plural, time } from "@/lib/format";
import { collect, emailError, phoneError, required } from "@/lib/validate";
import { TEST } from "@/lib/test-values";
import { TOPICS, addTicket, closeTicket, replyTime, reopenTicket, useTickets, type SupportTicket } from "@/lib/help/tickets";
import { openAssistant } from "@/lib/help/dom";
import s from "./contact.module.css";

export interface ContactPrefill {
  topic?: string;
  message?: string;
  /** Changes on every request so the same prefill can be applied twice. */
  n: number;
}

type FieldName = "name" | "email" | "phone" | "topic" | "number" | "message";
type Values = Record<FieldName, string>;

const EMPTY: Values = { name: "", email: "", phone: "", topic: "", number: "", message: "" };
const ORDER: FieldName[] = ["name", "email", "phone", "topic", "number", "message"];
const MIN_MESSAGE = 20;

function messageError(v: string): string | null {
  const n = v.trim().length;
  if (!n) return "Write a short message so we know how to help.";
  if (n < MIN_MESSAGE) return `Tell us a little more: at least ${MIN_MESSAGE} characters (${n} so far).`;
  return null;
}

const optionalPhone = (v: string) => (v.trim() ? phoneError(v) : null);

function ContactForm({ prefill }: { prefill: ContactPrefill | null }) {
  const [v, setV] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<SupportTicket | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Apply a prefill from the search empty state or the outage checker.
  useEffect(() => {
    if (!prefill) return;
    setSent(null);
    setV((cur) => ({
      ...cur,
      topic: prefill.topic ?? cur.topic,
      message: cur.message.trim() ? cur.message : (prefill.message ?? cur.message),
    }));
    window.setTimeout(() => document.getElementById("cf-name")?.focus({ preventScroll: true }), 0);
  }, [prefill]);

  useEffect(() => {
    if (sent) doneRef.current?.focus();
  }, [sent]);

  const set = (k: FieldName, value: string) => {
    setV((cur) => ({ ...cur, [k]: value }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const fillTest = () => {
    setV({
      name: `${TEST.person.first} ${TEST.person.last}`,
      email: TEST.person.email,
      phone: phoneInput(TEST.person.phone),
      topic: "billing",
      number: phoneInput(TEST.phone),
      message: "My autopay renewal didn’t go through this month. Can you check what happened and renew the line?",
    });
    setErrors({});
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = collect<FieldName>({
      name: required(v.name, "Your name"),
      email: emailError(v.email),
      phone: optionalPhone(v.phone),
      topic: v.topic ? null : "Choose the topic that fits best.",
      number: optionalPhone(v.number),
      message: messageError(v.message),
    });
    setErrors(errs);
    const first = ORDER.find((k) => errs[k]);
    if (first) {
      document.getElementById(`cf-${first}`)?.focus();
      return;
    }
    setSending(true);
    timer.current = window.setTimeout(() => {
      const ticket = addTicket({
        name: v.name.trim(),
        email: v.email.trim(),
        phone: v.phone.trim() ? digits(v.phone) : undefined,
        topic: v.topic,
        number: v.number.trim() ? digits(v.number).slice(-10) : undefined,
        message: v.message.trim(),
      });
      setSending(false);
      setSent(ticket);
      setV(EMPTY);
    }, 700);
  };

  const errorCount = Object.values(errors).filter(Boolean).length;
  const msgLen = v.message.trim().length;
  const linked = !optionalPhone(v.number) && v.number.trim() ? findLineByNumber(v.number) : null;

  if (sent) {
    return (
      <Panel raised className={s.formPanel}>
        <div className={s.done}>
          <span className={s.doneMark} aria-hidden>
            <Icon name="check" size={26} strokeWidth={2.5} />
          </span>
          <p className="kicker">Request sent</p>
          <h3 className={s.formTitle} ref={doneRef} tabIndex={-1}>
            Thanks, {sent.name.split(" ")[0]}. We’ve got it.
          </h3>
          <p className={s.muted}>A person on our support team will reply by email. Keep your reference handy if you call or chat.</p>
          <DataList
            className={s.doneList}
            rows={[
              { label: "Reference", value: <span className="tnum">{sent.ref}</span> },
              { label: "Topic", value: sent.topicLabel },
              {
                label: "Expected reply",
                value: (
                  <span className={s.withSample}>
                    {replyTime(sent.topic)} <Sample>Sample</Sample>
                  </span>
                ),
              },
              { label: "We’ll reply to", value: sent.email },
            ]}
          />
          <p className={s.fine}>This is a demo, so no email is sent. Your request is saved in this browser only.</p>
          <div className={s.actions}>
            <Button variant="secondary" onClick={() => setSent(null)}>
              Send another request
            </Button>
            <Button variant="quiet" iconLeft="chat" onClick={() => openAssistant()}>
              Chat while you wait
            </Button>
          </div>
        </div>
      </Panel>
    );
  }

  return (
    <Panel as="form" raised className={s.formPanel} onSubmit={submit} noValidate aria-labelledby="cf-title">
      <div className={s.formHead}>
        <h3 className={s.formTitle} id="cf-title">
          Send us a message
        </h3>
        <TestValue label="Fill with test values" onUse={fillTest} />
      </div>
      {errorCount ? (
        <Status tone="error">
          Check {plural(errorCount, "field")} below, then send again.
        </Status>
      ) : null}
      <div className={s.fields}>
        <TextField
          id="cf-name"
          label="Your name"
          autoComplete="name"
          value={v.name}
          error={errors.name}
          onChange={(e) => set("name", e.target.value)}
        />
        <TextField
          id="cf-email"
          label="Email"
          type="email"
          autoComplete="email"
          value={v.email}
          error={errors.email}
          hint="We reply here."
          onChange={(e) => set("email", e.target.value)}
        />
        <TextField
          id="cf-phone"
          label="Contact phone"
          optional
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={v.phone}
          error={errors.phone}
          hint="Only if you’d like a call back."
          onChange={(e) => set("phone", phoneInput(e.target.value))}
        />
        <SelectField
          id="cf-topic"
          label="Topic"
          placeholder="Choose a topic"
          options={TOPICS}
          value={v.topic}
          error={errors.topic}
          onChange={(e) => set("topic", e.target.value)}
        />
        <TextField
          id="cf-number"
          label="Telgoo5 number"
          optional
          type="tel"
          inputMode="tel"
          value={v.number}
          error={errors.number}
          hint={linked ? `Found it: a ${linked.line.status} line. We’ll attach it to your request.` : "The line this is about, if any."}
          onChange={(e) => set("number", phoneInput(e.target.value))}
          className={s.span2}
        />
        <TextArea
          id="cf-message"
          label="How can we help?"
          rows={5}
          value={v.message}
          error={errors.message}
          hint={
            <span className="tnum">
              {msgLen < MIN_MESSAGE ? `${msgLen} of ${MIN_MESSAGE} characters minimum` : `${msgLen} characters`}
            </span>
          }
          onChange={(e) => set("message", e.target.value)}
          className={s.span2}
        />
      </div>
      <div className={s.submitRow}>
        <Button type="submit" size="lg" icon="send" loading={sending}>
          Send request
        </Button>
        <p className={s.fine}>Demo only: nothing leaves your browser.</p>
      </div>
    </Panel>
  );
}

function TicketList() {
  const { ready, tickets } = useTickets();
  const [announce, setAnnounce] = useState("");
  if (!ready || !tickets.length) {
    return (
      <p className="visually-hidden" role="status" aria-live="polite">
        {announce}
      </p>
    );
  }
  const open = tickets.filter((t) => t.status === "open").length;
  return (
    <section className={s.tickets} aria-labelledby="tickets-title" id="support-requests">
      <div className={s.ticketsHead}>
        <h3 className={s.ticketsTitle} id="tickets-title">
          Your recent requests
        </h3>
        <span className={s.muted}>{open ? `${plural(open, "open request")}` : "All closed"}</span>
      </div>
      <ul className={s.ticketList}>
        {tickets.map((t) => (
          <li key={t.id} className={s.ticket} data-status={t.status}>
            <div className={s.ticketMain}>
              <p className={s.ticketTop}>
                <span className={`${s.ref} tnum`}>{t.ref}</span>
                {t.status === "open" ? (
                  <Tag tone="accent" dot>
                    Open
                  </Tag>
                ) : (
                  <Tag>Closed</Tag>
                )}
              </p>
              <p className={s.ticketTopic}>{t.topicLabel}</p>
              <p className={s.ticketMsg}>{t.message}</p>
              <p className={s.ticketMeta}>
                Sent {date(t.createdAt)}, {time(t.createdAt)}
                {t.status === "closed" && t.closedAt ? ` · Closed ${date(t.closedAt)}` : ` · Reply ${replyTime(t.topic).toLowerCase()}`}
              </p>
            </div>
            <div className={s.ticketAction}>
              {t.status === "open" ? (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Close request ${t.ref}`}
                  onClick={() => {
                    closeTicket(t.id);
                    setAnnounce(`Request ${t.ref} closed.`);
                  }}
                >
                  Close request
                </Button>
              ) : (
                <Button
                  variant="link"
                  size="sm"
                  aria-label={`Reopen request ${t.ref}`}
                  onClick={() => {
                    reopenTicket(t.id);
                    setAnnounce(`Request ${t.ref} reopened.`);
                  }}
                >
                  Reopen
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="visually-hidden" role="status" aria-live="polite">
        {announce}
      </p>
    </section>
  );
}

function Options() {
  return (
    <div className={s.options}>
      <h3 className={s.optionsTitle}>Other ways to reach us</h3>
      <ul className={s.optionList}>
        <li className={s.option}>
          <span className={s.optIcon} aria-hidden>
            <Icon name="chat" size={20} />
          </span>
          <div className={s.optBody}>
            <p className={s.optName}>Chat with the assistant</p>
            <p className={s.muted}>Instant answers, any time. It reads the same help articles as this page.</p>
            <Button variant="accent" size="sm" iconLeft="chat" onClick={() => openAssistant()} className={s.optBtn}>
              Open chat
            </Button>
          </div>
        </li>
        <li className={s.option}>
          <span className={s.optIcon} aria-hidden>
            <Icon name="phone" size={20} />
          </span>
          <div className={s.optBody}>
            <p className={s.optName}>Call us</p>
            <p className={s.phone}>
              <span className="tnum">(800) 555-0199</span> <Sample>sample</Sample>
            </p>
            <p className={s.muted}>Mon–Sat, 8 AM–8 PM Central.</p>
          </div>
        </li>
        <li className={s.option}>
          <span className={s.optIcon} aria-hidden>
            <Icon name="store" size={20} />
          </span>
          <div className={s.optBody}>
            <p className={s.optName}>Visit a store</p>
            <p className={s.muted}>Help in person with SIM swaps, new phones and payments.</p>
            <Button href="/stores" variant="secondary" size="sm" icon="arrowRight" className={s.optBtn}>
              Find a store
            </Button>
          </div>
        </li>
      </ul>

      <div className={s.hours}>
        <div className={s.hoursHead}>
          <h4 className={s.hoursTitle}>Hours</h4>
          <Sample />
        </div>
        <DataList
          rows={[
            { label: "Chat assistant", value: "Every day, 24 hours" },
            { label: "Phone", value: "Mon–Sat, 8 AM–8 PM CT" },
            { label: "Message replies", value: "Within 1 business day" },
            { label: "Stores", value: "Varies by store" },
          ]}
        />
      </div>

      <Panel tone="mint" as="aside" className={s.lang} aria-labelledby="lang-title">
        <p className="kicker">Language & accessibility</p>
        <h4 className={s.langTitle} id="lang-title">
          Hablamos <span className="hl">español</span>.
        </h4>
        <p className={s.muted}>
          Phone and chat support in English and Spanish. Say “Español” when you call, or type it in chat. <Sample>Sample</Sample>
        </p>
        <ul className={s.langList}>
          <li>Deaf, hard of hearing or speech-disabled? Dial 711 to reach us through a free relay service.</li>
          <li>This site works with a keyboard and screen readers, respects larger text settings and turns off animation if you prefer reduced motion.</li>
        </ul>
      </Panel>
    </div>
  );
}

export function ContactSection({ prefill }: { prefill: ContactPrefill | null }) {
  return (
    <div className={s.wrap}>
      <SectionHead
        kicker="Contact"
        id="contact-title"
        title={
          <>
            Talk to a <span className="hl">person</span>
          </>
        }
        deck="Send a message and we’ll reply by email, or pick the way that suits you."
      />
      <div className={s.grid}>
        <div className={s.main}>
          <ContactForm prefill={prefill} />
          <TicketList />
        </div>
        <Options />
      </div>
    </div>
  );
}
