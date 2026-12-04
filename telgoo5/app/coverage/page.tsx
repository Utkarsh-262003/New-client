import type { Metadata } from "next";
import { CoverageClient } from "./CoverageClient";

export const metadata: Metadata = {
  title: "Coverage check",
  description: "Check sample 5G and 4G LTE coverage for any US ZIP code, indoors and out, with plain-English notes on what the result means.",
};

export default function CoveragePage() {
  return <CoverageClient />;
}
