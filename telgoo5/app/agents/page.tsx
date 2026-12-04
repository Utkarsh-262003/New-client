import type { Metadata } from "next";
import { AgentsClient } from "./AgentsClient";

export const metadata: Metadata = {
  title: "Agent portal",
  description: "Telgoo5 retail agent portal: enroll customers, look up accounts, manage SIM stock and see commissions. Demo with sample data.",
};

export default function AgentsPage() {
  return <AgentsClient />;
}
