import type { Metadata } from "next";
import { AccountClient } from "./AccountClient";

export const metadata: Metadata = {
  title: "Your account",
  description: "Sign in to see usage, change plans, manage autopay and payment methods, and get a transfer PIN. Demo with sample data.",
};

export default function AccountPage() {
  return <AccountClient />;
}
