import type { Metadata } from "next";
import { SupportClient } from "./SupportClient";

export const metadata: Metadata = {
  title: "Help centre",
  description:
    "Search answers, follow step-by-step setup guides for eSIM, Wi‑Fi calling and APN settings, check network status, or send us a message.",
};

export default function SupportPage() {
  return <SupportClient />;
}
