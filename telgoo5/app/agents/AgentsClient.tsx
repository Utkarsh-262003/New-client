"use client";
import { PageHead } from "@/components/ui";
import { Illo } from "@/components/viz";
import { useDemo, useHydrated } from "@/lib/store";
import { AgentDashboard } from "@/components/programs/agents/AgentDashboard";
import { AgentSignIn } from "@/components/programs/agents/AgentSignIn";
import s from "@/components/programs/agents/agents.module.css";

export function AgentsClient() {
  const hydrated = useHydrated();
  const agentId = useDemo().session.agentId;

  if (!hydrated) {
    return (
      <>
        <PageHead kicker="Agent portal" title="Telgoo5 for retail partners." art={<Illo name="badge" />} />
        <div className={`page ${s.loading}`} aria-busy="true">
          <p className={s.muted}>Loading the portal…</p>
        </div>
      </>
    );
  }

  if (agentId) return <AgentDashboard agentId={agentId} />;

  return (
    <>
      <PageHead
        kicker="Agent portal"
        title={
          <>
            Telgoo5 for retail <span className="hl">partners</span>.
          </>
        }
        deck="Sign in with your Agent ID and PIN to sell plans, enroll Lifeline customers, look up accounts and track your SIM stock."
        art={<Illo name="badge" />}
      />
      <AgentSignIn />
    </>
  );
}
