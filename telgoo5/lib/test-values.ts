/**
 * Every "Use test value" button in the demo reads from here, so the demo can
 * never get stuck on a form. All values are fictional.
 */
import { withLuhn } from "./validate";
export { TEST_ZIPS } from "./data/coverage";
export { TEST_IMEIS } from "./data/devices";

export const TEST = {
  zip: "78701",
  /** Seeded demo line — works for refill without login. */
  phone: "5125550142",
  login: { email: "demo@telgoo5.test", password: "telgoo5demo" },
  agent: { id: "AG-1042", pin: "2468" },
  card: { number: "4242 4242 4242 4242", expiry: "12/30", cvc: "123", name: "Dana Okafor", zip: "78701" },
  /** Always declines, to show the error state. */
  cardDeclined: "4000 0000 0000 0002",
  port: { number: "3125550123", carrier: "Other carrier", account: "123456789", pin: "1234" },
  person: {
    first: "Dana",
    last: "Okafor",
    email: "dana.okafor@example.com",
    phone: "5125550110",
    address1: "1100 Congress Ave",
    city: "Austin",
    state: "TX",
    zip: "78701",
  },
  /** Physical SIM numbers (ICCIDs) that activate in the demo. */
  iccids: [withLuhn("890126000000004213"), withLuhn("890126000000007781"), withLuhn("890126000000009034")],
} as const;

export const DECLINED_CARD_DIGITS = "4000000000000002";
