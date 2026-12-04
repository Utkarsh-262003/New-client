import type { Metadata } from "next";
import { LifelineClient } from "./LifelineClient";

export const metadata: Metadata = {
  title: "Lifeline — free phone service if you qualify",
  description:
    "Check if your household qualifies for Lifeline, apply online in about 10 minutes, and track your application. Demo with sample data.",
};

export default function LifelinePage() {
  return <LifelineClient />;
}
