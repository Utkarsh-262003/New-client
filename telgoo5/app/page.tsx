import type { Metadata } from "next";
import { HomeClient } from "@/components/home/HomeClient";

export const metadata: Metadata = {
  title: "Telgoo5 — Prepaid 5G, minus the small print",
};

export default function HomePage() {
  return <HomeClient />;
}
