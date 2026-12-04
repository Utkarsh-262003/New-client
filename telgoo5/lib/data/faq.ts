/**
 * Help content shared by /support and the chat assistant.
 * Policies described here are SAMPLE policies for the demo.
 */

export type FaqCategory = "switching" | "plans" | "billing" | "phones" | "network" | "lifeline" | "account";

export interface Faq {
  id: string;
  category: FaqCategory;
  q: string;
  a: string;
  /** Extra words people use for this topic, for search and the assistant. */
  keywords: string[];
  link?: { label: string; href: string };
}

export const FAQ_CATEGORIES: { id: FaqCategory; label: string }[] = [
  { id: "switching", label: "Switching" },
  { id: "plans", label: "Plans & add-ons" },
  { id: "billing", label: "Billing & refills" },
  { id: "phones", label: "Phones & SIMs" },
  { id: "network", label: "Network & coverage" },
  { id: "lifeline", label: "Lifeline" },
  { id: "account", label: "Your account" },
];

export const FAQS: Faq[] = [
  {
    id: "keep-number",
    category: "switching",
    q: "Can I keep my phone number?",
    a: "Yes. Choose “Transfer my number” for a line at checkout or activation and enter your current account number and transfer PIN. Most transfers finish within an hour; a few take up to one business day. Keep your old service active until the transfer completes.",
    keywords: ["port", "port-in", "transfer", "number", "keep", "switch", "move"],
    link: { label: "Start with a plan", href: "/plans" },
  },
  {
    id: "transfer-pin",
    category: "switching",
    q: "Where do I find my transfer PIN?",
    a: "Your current carrier issues it. Most let you generate a Number Transfer PIN in their app or by dialing a short code; some use your account PIN. You'll also need the account number from your current bill.",
    keywords: ["pin", "transfer pin", "account number", "port out"],
  },
  {
    id: "contract",
    category: "plans",
    q: "Is there a contract or a credit check?",
    a: "No to both. Telgoo5 is prepaid: you pay for a month (or a longer term) up front, and you can stop or change any time.",
    keywords: ["contract", "credit", "commitment", "cancel"],
  },
  {
    id: "multi-line",
    category: "plans",
    q: "How do multi-line discounts work?",
    a: "Each line on Daily, Plus or Unlimited gets money off when you have two or more lines: $3 off each with 2 lines, $5 with 3, $6 with 4 and $7 with 5. Lines can be on different plans. Lite is already our lowest price, so it doesn't take the discount, but it still counts toward the number of lines.",
    keywords: ["family", "lines", "multi", "discount", "multiple", "mix"],
    link: { label: "Build a multi-line plan", href: "/plans" },
  },
  {
    id: "term",
    category: "plans",
    q: "What do the 3, 6 and 12-month options save?",
    a: "Paying for a longer term up front takes 5% (3 months), 10% (6 months) or 15% (12 months) off your plan price. Autopay's $2 per line credit applies to monthly plans only.",
    keywords: ["term", "months", "annual", "yearly", "prepay", "12 month", "save"],
  },
  {
    id: "data-runs-out",
    category: "plans",
    q: "What happens when I use all my data?",
    a: "On Lite, data pauses until your renewal date or a top-up; talk and text keep working. On Daily and Plus, speeds slow until renewal. Unlimited never stops; after 60 GB it may slow during congestion. A 2 GB top-up costs $5 any time.",
    keywords: ["data", "run out", "slow", "throttle", "top up", "more data"],
    link: { label: "Top up a line", href: "/refill" },
  },
  {
    id: "hotspot",
    category: "plans",
    q: "Is hotspot included?",
    a: "Daily includes 5 GB, Plus 10 GB and Unlimited 25 GB of hotspot each month. Add 10 GB more for $5 on any of them.",
    keywords: ["hotspot", "tether", "laptop", "share"],
  },
  {
    id: "international",
    category: "plans",
    q: "Can I call other countries or use my phone abroad?",
    a: "Unlimited includes talk, text and 5 GB in Canada and Mexico. World calling ($5/mo) adds calls to 70+ countries, and Travel pass ($10/mo) covers roaming in 40+ destinations.",
    keywords: ["international", "abroad", "travel", "roaming", "mexico", "canada", "country", "world"],
  },
  {
    id: "refill",
    category: "billing",
    q: "How do I refill or pay without signing in?",
    a: "Go to Refill, enter your Telgoo5 number, choose a renewal or add-on and pay by card. You get a receipt reference on screen straight away.",
    keywords: ["refill", "pay", "payment", "renew", "top up", "bill", "recharge"],
    link: { label: "Refill now", href: "/refill" },
  },
  {
    id: "autopay",
    category: "billing",
    q: "How does autopay work?",
    a: "Turn on autopay in your account and we'll renew each line on its renewal date with the card on file. You get a $2 per line monthly credit while it's on. Turn it off any time.",
    keywords: ["autopay", "automatic", "auto pay", "recurring"],
    link: { label: "Manage autopay", href: "/account" },
  },
  {
    id: "renewal-missed",
    category: "billing",
    q: "What if I miss my renewal date?",
    a: "Your line pauses but keeps its number for 30 days. Refill any time in that window and service resumes within minutes.",
    keywords: ["late", "missed", "miss", "expired", "suspended", "paused", "renewal date"],
  },
  {
    id: "byop",
    category: "phones",
    q: "Will my current phone work?",
    a: "Most unlocked phones from the last five years work. Check yours with its IMEI — dial *#06# to see it. If it's locked, your old carrier can unlock it once it's paid off.",
    keywords: ["compatible", "byop", "bring", "imei", "unlock", "my phone", "work"],
    link: { label: "Check your phone", href: "/bring-your-phone" },
  },
  {
    id: "esim",
    category: "phones",
    q: "What is eSIM, and can I use it?",
    a: "An eSIM is a SIM built into your phone. You activate it by scanning a QR code, so there's nothing to mail. Most phones from 2019 onwards support it; the IMEI check tells you.",
    keywords: ["esim", "e-sim", "qr", "digital sim"],
  },
  {
    id: "activate",
    category: "phones",
    q: "How do I activate my SIM card?",
    a: "Go to Activate, enter the SIM number (ICCID) printed on the card, pick a plan and choose a new number or transfer yours. It takes about five minutes.",
    keywords: ["activate", "activation", "sim", "iccid", "start service", "new sim"],
    link: { label: "Activate a SIM", href: "/activate" },
  },
  {
    id: "coverage",
    category: "network",
    q: "How good is coverage where I live?",
    a: "Enter your ZIP code on the coverage page for a 5G, LTE and indoor estimate. Wi‑Fi calling is included on every plan for places with weak signal.",
    keywords: ["coverage", "signal", "map", "5g", "zip", "network", "bars"],
    link: { label: "Check coverage", href: "/coverage" },
  },
  {
    id: "wifi-calling",
    category: "network",
    q: "Do you support Wi‑Fi calling?",
    a: "Yes, on every plan at no extra cost. Turn it on in your phone's settings under Phone or Connections.",
    keywords: ["wifi", "wi-fi calling", "indoor", "weak signal"],
  },
  {
    id: "apn",
    category: "network",
    q: "My data isn't working. What are the APN settings?",
    a: "Most phones set this automatically. If not, set APN to “telgoo5.data”, leave username and password blank, and restart the phone. Help → Guides has step-by-step screens.",
    keywords: ["apn", "data not working", "no internet", "mms", "settings"],
    link: { label: "Open the APN guide", href: "/support#guide-apn" },
  },
  {
    id: "lifeline-what",
    category: "lifeline",
    q: "What is Lifeline, and do I qualify?",
    a: "Lifeline is a federal program that lowers the cost of phone service for eligible households. You may qualify through programs like SNAP, Medicaid or SSI, or by household income. One benefit per household.",
    keywords: ["lifeline", "government", "free phone", "snap", "medicaid", "ssi", "low income", "assistance"],
    link: { label: "Check eligibility", href: "/lifeline" },
  },
  {
    id: "lifeline-docs",
    category: "lifeline",
    q: "What documents do I need for Lifeline?",
    a: "Proof of program participation (like a benefits letter) or proof of income (like a tax return or three pay stubs), plus a government ID. You can upload photos during the application.",
    keywords: ["documents", "proof", "id", "upload", "lifeline application"],
  },
  {
    id: "lost-phone",
    category: "account",
    q: "I lost my phone. What should I do?",
    a: "Sign in and suspend the line from your account so no one can use it. Your number is kept. When you have a new phone, restore the line and move your eSIM or insert a new SIM.",
    keywords: ["lost", "stolen", "suspend", "block", "missing"],
    link: { label: "Go to my account", href: "/account" },
  },
  {
    id: "change-plan",
    category: "account",
    q: "Can I change my plan?",
    a: "Yes, any time from your account. Upgrades start immediately and you pay the difference for the days left; downgrades start at your next renewal.",
    keywords: ["change plan", "upgrade", "downgrade", "switch plan"],
    link: { label: "Change plan", href: "/account" },
  },
  {
    id: "port-out",
    category: "account",
    q: "How do I get a PIN to move my number out?",
    a: "Sign in, open the line and choose “Transfer PIN”. It's valid for 7 days. We're sorry to see you go — no fees, no questions.",
    keywords: ["leave", "port out", "cancel", "transfer out", "unlock"],
  },
];
