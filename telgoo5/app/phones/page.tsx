import type { Metadata } from "next";
import { PhonesClient } from "./PhonesClient";

export const metadata: Metadata = {
  title: "Phones",
  description: "Unlocked 5G phones that work on Telgoo5, new and renewed, paid in full with no financing or credit check. Sample prices.",
};

export default function PhonesPage() {
  return <PhonesClient />;
}
