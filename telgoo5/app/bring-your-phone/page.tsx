import type { Metadata } from "next";
import { ByopClient } from "./ByopClient";

export const metadata: Metadata = {
  title: "Bring your phone",
  description: "Check if your phone works on Telgoo5 with its IMEI: 5G, eSIM, HD Voice and Wi‑Fi calling, explained in plain English.",
};

export default function BringYourPhonePage() {
  return <ByopClient />;
}
