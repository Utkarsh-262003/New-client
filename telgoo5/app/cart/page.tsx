import type { Metadata } from "next";
import { CartClient } from "./CartClient";

export const metadata: Metadata = {
  title: "Cart",
  description: "Review each line: plan, SIM type, number, phone and add-ons. Sample pricing.",
};

export default function CartPage() {
  return <CartClient />;
}
