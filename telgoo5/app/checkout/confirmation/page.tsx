import type { Metadata } from "next";
import { ConfirmationClient } from "./ConfirmationClient";

export const metadata: Metadata = {
  title: "Order confirmed",
  description: "Your Telgoo5 order: numbers, SIM set-up and receipt. Sample data.",
};

export default function ConfirmationPage() {
  return <ConfirmationClient />;
}
