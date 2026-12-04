import type { Metadata } from "next";
import { CheckoutClient } from "./CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Contact, shipping, account and payment for your Telgoo5 order. Demo only: no card is charged.",
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
