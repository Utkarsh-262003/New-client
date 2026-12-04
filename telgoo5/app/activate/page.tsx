import type { Metadata } from "next";
import { ActivateClient } from "./ActivateClient";

export const metadata: Metadata = {
  title: "Activate",
  description: "Turn on a Telgoo5 SIM card or eSIM: check your phone, pick a plan, get a new number or keep yours. Demo with sample data.",
};

export default function ActivatePage() {
  return <ActivateClient />;
}
