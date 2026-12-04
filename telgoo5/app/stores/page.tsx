import type { Metadata } from "next";
import { StoresClient } from "./StoresClient";

export const metadata: Metadata = {
  title: "Store locator",
  description: "Find a sample Telgoo5 retailer near you for SIM and eSIM activation, refills, phone repair and Lifeline enrollment.",
};

export default function StoresPage() {
  return <StoresClient />;
}
