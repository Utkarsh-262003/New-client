"use client";
import { useState, type FormEvent } from "react";
import { Button, Icon, Note, Panel, Status, TestValue, TextField } from "@/components/ui";
import { update } from "@/lib/store";
import { digits } from "@/lib/format";
import { TEST } from "@/lib/test-values";
import { checkAgentLogin } from "@/lib/programs/agents";
import s from "./agents.module.css";

const CAN = [
  { icon: "bag", t: "Sell plans and phones", d: "Every sale you ring up is credited to your Agent ID." },
  { icon: "shield", t: "Enroll Lifeline customers", d: "Help eligible households apply in your store." },
  { icon: "search", t: "Look up customers", d: "Find an account by phone number and take a payment." },
  { icon: "sim", t: "Track SIM stock", d: "Assign SIM cards to customers and copy ICCIDs." },
] as const;

export function AgentSignIn() {
  const [id, setId] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    window.setTimeout(() => {
      const res = checkAgentLogin(id, pin);
      setBusy(false);
      if (typeof res === "string") {
        setError(res);
        return;
      }
      setError(null);
      update((st) => ({ ...st, session: { ...st.session, agentId: res.id } }));
      window.scrollTo({ top: 0 });
    }, 500);
  };

  return (
    <section className={`page ${s.signInWrap}`} aria-label="Agent sign in">
      <Panel tone="card" raised as="form" onSubmit={submit} noValidate className={s.signIn}>
        <div className={s.signInHead}>
          <h2 className={s.h2}>Sign in to the portal</h2>
          <TestValue
            label="Use test agent"
            onUse={() => {
              setId(TEST.agent.id);
              setPin(TEST.agent.pin);
              setError(null);
            }}
          />
        </div>
        <TextField
          id="ag-id"
          label="Agent ID"
          autoComplete="username"
          placeholder="AG-0000"
          value={id}
          onChange={(e) => setId(e.target.value.toUpperCase())}
          hint="Printed on your dealer badge."
        />
        <TextField
          id="ag-pin"
          label="4-digit PIN"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          maxLength={4}
          mono
          value={pin}
          onChange={(e) => setPin(digits(e.target.value).slice(0, 4))}
        />
        {error ? <Status tone="error">{error}</Status> : null}
        <Button type="submit" variant="primary" size="lg" block loading={busy} icon="arrowRight">
          Sign in
        </Button>
        <p className={s.small}>
          <Icon name="lock" size={14} /> Shared store device? Sign out when you step away.
        </p>
      </Panel>

      <div className={s.signInSide}>
        <ul className={s.canList}>
          {CAN.map((c) => (
            <li key={c.t}>
              <span className={s.canIcon} aria-hidden>
                <Icon name={c.icon} size={20} />
              </span>
              <span>
                <strong>{c.t}</strong>
                <span className={s.muted}>{c.d}</span>
              </span>
            </li>
          ))}
        </ul>
        <div>
          <Note n={1}>This portal is part of the demo. The agent profile, store and commission rates are sample data.</Note>
          <Note n={2}>Signing in here doesn&rsquo;t sign anyone into a customer account. Sales you start are tagged with your Agent ID.</Note>
        </div>
      </div>
    </section>
  );
}
