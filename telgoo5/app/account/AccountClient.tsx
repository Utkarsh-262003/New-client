"use client";
import Link from "next/link";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Icon, Panel, Status, TestValue, TextField } from "@/components/ui";
import { login, useAccount, useHydrated } from "@/lib/store";
import { TEST } from "@/lib/test-values";
import { emailError } from "@/lib/validate";
import { Dashboard } from "./Dashboard";
import s from "./account.module.css";

export function AccountClient() {
  const hydrated = useHydrated();
  const account = useAccount();
  if (!hydrated) return <Placeholder />;
  if (!account) return <SignIn />;
  return <Dashboard account={account} />;
}

function Placeholder() {
  return (
    <div className={`page ${s.placeholderWrap}`} aria-busy="true" aria-label="Loading your account">
      <div className={s.phLine} style={{ width: "8rem" }} />
      <div className={s.phTitle} />
      <div className={s.phGrid}>
        <div className={s.phBlock} />
        <div className={s.phBlock} />
      </div>
    </div>
  );
}

/** Reads ?next= — must sit inside <Suspense>. Only same-site paths are allowed. */
function NextFromQuery({ onNext }: { onNext: (n: string) => void }) {
  const next = useSearchParams().get("next");
  useEffect(() => {
    if (next && next.startsWith("/") && !next.startsWith("//")) onNext(next);
  }, [next, onNext]);
  return null;
}

const PERKS = [
  "See data, hotspot, talk and text for every line",
  "Change plans, add data, add-ons and travel passes",
  "Autopay, saved cards and every receipt",
  "Suspend a lost phone or get a transfer PIN",
];

function SignIn() {
  const router = useRouter();
  const [next, setNext] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errs, setErrs] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const fe = { email: emailError(email) ?? undefined, password: password ? undefined : "Enter your password." };
    setErrs(fe);
    setError(null);
    if (fe.email || fe.password) return;
    setBusy(true);
    await new Promise((r) => setTimeout(r, 600));
    const err = login(email, password);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    if (next) router.push(next);
  }

  return (
    <div className={`page ${s.signin}`}>
      <Suspense fallback={null}>
        <NextFromQuery onNext={setNext} />
      </Suspense>
      <div className={s.signinIntro}>
        <p className="kicker">Your account</p>
        <h1 className={s.signinTitle}>
          Everything about your lines, <span className="hl">in one place.</span>
        </h1>
        <ul className={s.perks}>
          {PERKS.map((p) => (
            <li key={p}>
              <span className={s.perkMark} aria-hidden>
                <Icon name="check" size={14} strokeWidth={2.5} />
              </span>
              {p}
            </li>
          ))}
        </ul>
        <div className={s.signinLinks}>
          <p>
            Not with us yet? <Link href="/plans">Become a customer</Link>
          </p>
          <p>
            Just paying a bill? <Link href="/refill">Refill without signing in</Link>
          </p>
        </div>
      </div>

      <Panel as="form" raised className={s.signinForm} onSubmit={submit} noValidate aria-labelledby="signin-title">
        <h2 id="signin-title" className={s.formTitle}>
          Sign in
        </h2>
        {next ? <Status>Sign in to carry on where you left off.</Status> : null}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errs.email}
          action={
            <TestValue
              label="Use test login"
              onUse={() => {
                setEmail(TEST.login.email);
                setPassword(TEST.login.password);
                setErrs({});
                setError(null);
              }}
            />
          }
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errs.password}
        />
        {error ? (
          <Status tone="error">
            {error} Check for typos, or use the test login.
          </Status>
        ) : null}
        <Button type="submit" size="lg" block loading={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <div className={s.forgotRow}>
          <Button variant="link" size="sm" onClick={() => setForgot(true)}>
            Forgot password?
          </Button>
        </div>
        {forgot ? (
          <Status>
            In this demo there&apos;s no email to reset. Use the test login: <strong>{TEST.login.email}</strong> /{" "}
            <strong>{TEST.login.password}</strong>.
          </Status>
        ) : null}
      </Panel>
    </div>
  );
}
