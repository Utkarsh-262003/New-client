import type { Metadata } from "next";
import { RefillClient } from "./RefillClient";

export const metadata: Metadata = {
  title: "Refill",
  description: "Pay for any Telgoo5 line without signing in: renew, change plan, add data or add account credit. Demo with sample prices.",
};

export default function RefillPage() {
  return <RefillClient />;
}
