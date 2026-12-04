import type { Metadata } from "next";
import { PlansClient } from "./PlansClient";

export const metadata: Metadata = {
  title: "Plans",
  description: "Build your Telgoo5 bill line by line: four prepaid 5G plans, add-ons, prepay terms and autopay, with the full total up front. Sample pricing.",
};

export default function PlansPage() {
  return <PlansClient />;
}
