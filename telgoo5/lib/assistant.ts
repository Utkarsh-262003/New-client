/**
 * The Telgoo5 assistant: a small, deterministic, rule-based responder.
 * It runs real checks (coverage, IMEI, line lookup) and real quotes against
 * the same data and pricing engine as the rest of the site. No network calls.
 */
import { checkCoverage, STRENGTH_LABEL } from "./data/coverage";
import { checkImei, TEST_IMEIS } from "./data/devices";
import { FAQS, type Faq } from "./data/faq";
import { AUTOPAY_CREDIT, MAX_LINES, PLANS, PLAN_BY_ID, type PlanId } from "./data/plans";
import { date, digits, money, phone } from "./format";
import { perLinePrice, quote } from "./pricing";
import { luhnOk } from "./validate";

export interface BotReply {
  text: string;
  links?: { label: string; href: string }[];
  chips?: string[];
}

export interface LineLookup {
  number: string;
  ownerFirst: string;
  planName: string;
  renewsOn: string;
  status: string;
}

export interface AssistantContext {
  /** Look up a Telgoo5 line by 10-digit number (provided by the store). */
  findLine?: (tenDigits: string) => LineLookup | null;
}

export const DEFAULT_CHIPS = ["Price for 3 lines", "Check coverage in 78701", "Will my phone work?", "Refill my line", "Lifeline", "Talk to a person"];

const WORD_NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, single: 1, couple: 2 };

function norm(s: string) {
  return s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
}

function has(text: string, ...words: string[]) {
  return words.some((w) => new RegExp(`\\b${w}\\b`, "i").test(text));
}

function planIn(text: string): PlanId | null {
  if (/\bunlimited\b/.test(text)) return "unlimited";
  if (/\bplus\b/.test(text)) return "plus";
  if (/\bdaily\b/.test(text)) return "daily";
  if (/\blite\b|\blight\b/.test(text)) return "lite";
  return null;
}

function linesIn(text: string): number | null {
  const m = /\b(\d)\s*(?:lines?|phones?|people|persons?|members?|users?|of us)\b/.exec(text);
  if (m) return Number(m[1]);
  const w = /\b(one|two|three|four|five|single|couple)\s*(?:of\s*)?(?:lines?|phones?|people|members?|users?|of us)\b/.exec(text);
  if (w) return WORD_NUM[w[1]];
  if (/\bfamily\b/.test(text)) return 4;
  return null;
}

function gbIn(text: string): number | null {
  const m = /(\d{1,3}(?:\.\d)?)\s*(?:gb|gigs?|gigabytes?)\b/.exec(text);
  return m ? Number(m[1]) : null;
}

function recommend(gb: number): PlanId {
  if (gb <= 3) return "lite";
  if (gb <= 12) return "daily";
  if (gb <= 30) return "plus";
  return "unlimited";
}

function faqScore(text: string, f: Faq): number {
  let score = 0;
  for (const k of f.keywords) if (text.includes(k.toLowerCase())) score += k.includes(" ") ? 4 : 3;
  const qWords = norm(f.q)
    .replace(/[^a-z0-9 ]/g, "")
    .split(" ")
    .filter((w) => w.length > 3);
  for (const w of qWords) if (new RegExp(`\\b${w}`).test(text)) score += 1;
  return score;
}

function quoteReply(lines: number, planId: PlanId): BotReply {
  const n = Math.max(1, Math.min(MAX_LINES, lines));
  const plan = PLAN_BY_ID[planId];
  const withAuto = quote({ lines: Array.from({ length: n }, () => ({ planId })), autopay: true });
  const without = quote({ lines: Array.from({ length: n }, () => ({ planId })), autopay: false });
  const extra = lines > MAX_LINES ? ` (Accounts hold up to ${MAX_LINES} lines, so I priced ${MAX_LINES}.)` : "";
  return {
    text:
      `${n} ${n === 1 ? "line" : "lines"} on ${plan.name} comes to ${money(withAuto.monthly)}/mo with autopay, or ${money(without.monthly)}/mo without. ` +
      `That's ${money(withAuto.monthly / n)} per line, ${plan.data} ${plan.dataGb === Infinity ? "data" : "of high-speed data"} each.${extra} Sample pricing — taxes are estimated at checkout.`,
    links: [{ label: `Build ${n} ${n === 1 ? "line" : "lines"} on ${plan.name}`, href: `/plans?lines=${n}&plan=${planId}` }],
    chips: ["Compare all plans", "Pay 12 months up front?", "Can I mix plans?"],
  };
}

export function respond(input: string, ctx: AssistantContext = {}): BotReply {
  const raw = input.trim();
  const text = norm(raw);
  if (!text) return { text: "Ask me about plans, coverage, your phone, refills or Lifeline.", chips: DEFAULT_CHIPS };

  const digitRuns = (raw.match(/[\d][\d\s\-().]{8,}[\d]/g) ?? []).map(digits);
  const imei = digitRuns.find((d) => d.length === 15);
  const tenDigit = digitRuns.map((d) => (d.length === 11 && d.startsWith("1") ? d.slice(1) : d)).find((d) => d.length === 10);
  const zip = /\b(\d{5})\b/.exec(raw.replace(/[\d][\d\s\-().]{8,}[\d]/g, " "))?.[1];

  // --- small talk
  if (/^(hi|hello|hey|hiya|yo|namaste|good (morning|afternoon|evening))\b/.test(text)) {
    return {
      text: "Hi! I'm the Telgoo5 assistant. I can price plans, check coverage by ZIP, check if your phone works, look up a line for a refill, and explain Lifeline. What do you need?",
      chips: DEFAULT_CHIPS,
    };
  }
  if (/\b(thanks|thank you|thx|cheers|great|perfect|awesome)\b/.test(text) && text.length < 40) {
    return { text: "Happy to help. Anything else?", chips: ["Compare all plans", "Talk to a person"] };
  }

  // --- test helpers
  if (/use a test imei/.test(text)) return respond(TEST_IMEIS[0].imei, ctx);
  if (/^refill \(512\) 555-0142$/.test(text)) return respond("5125550142", ctx);

  // --- IMEI
  if (imei || (has(text, "imei") && !imei)) {
    if (!imei) {
      return {
        text: "Send me your phone's 15-digit IMEI and I'll check it. Dial *#06# to see it, or look in Settings › About.",
        links: [{ label: "Open the phone checker", href: "/bring-your-phone" }],
        chips: ["Use a test IMEI"],
      };
    }
    if (!luhnOk(imei)) return { text: "That IMEI doesn't pass its check digit — could you re-check the last digit?" };
    const r = checkImei(imei)!;
    const name = r.brand === "Unlisted" ? r.model : `${r.brand} ${r.model}`;
    return {
      text: `${r.headline.replace(/\.$/, "")} (${name}${r.esim ? ", eSIM ready" : ""}${r.fiveG ? ", 5G" : ""}). ${r.nextStep} Sample result.`,
      links: [{ label: "See the full result", href: `/bring-your-phone?imei=${imei}` }],
      chips: r.status === "incompatible" ? ["Show me phones"] : ["Compare all plans"],
    };
  }

  // --- line lookup (refill)
  if (tenDigit && ctx.findLine) {
    const found = ctx.findLine(tenDigit);
    if (found) {
      return {
        text: `Found ${phone(found.number)} — ${found.ownerFirst}'s line on ${found.planName}, ${found.status}, renews ${date(found.renewsOn)}. You can renew, add data or add credit without signing in.`,
        links: [{ label: "Refill this line", href: `/refill?number=${found.number}` }],
        chips: ["What happens if I miss renewal?", "Turn on autopay"],
      };
    }
    return {
      text: `I couldn't find ${phone(tenDigit)} on Telgoo5. In this demo, try the sample line (512) 555-0142.`,
      chips: ["Refill (512) 555-0142"],
    };
  }

  // --- coverage
  if (zip || has(text, "coverage", "signal", "reception", "bars", "network", "service in", "tower", "dead zone")) {
    if (zip) {
      const c = checkCoverage(zip);
      return {
        text: `${c.place}: ${c.summary} 5G ${STRENGTH_LABEL[c.fiveG].toLowerCase()}, 4G LTE ${STRENGTH_LABEL[c.lte].toLowerCase()}, indoors ${STRENGTH_LABEL[c.indoor].toLowerCase()} — about ${c.downMbps[0]}–${c.downMbps[1]} Mbps. This is sample data for the demo.`,
        links: [{ label: `Open the coverage report for ${zip}`, href: `/coverage?zip=${zip}` }],
        chips: ["Will my phone work?", "Compare all plans"],
      };
    }
    return {
      text: "Tell me a 5-digit ZIP code and I'll check 5G, LTE and indoor signal there.",
      chips: ["Check coverage in 78701", "Check coverage in 59330"],
      links: [{ label: "Open the coverage checker", href: "/coverage" }],
    };
  }

  // --- data usage recommendation
  const gb = gbIn(text);
  if (gb !== null || has(text, "which plan", "recommend", "best plan", "what plan", "right plan", "suggest")) {
    if (gb === null) {
      return {
        text: "Roughly how much data do you use a month? Your phone shows it under Settings › Cellular (iPhone) or Network › Data usage (Android). Or pick one:",
        chips: ["About 3 GB", "About 10 GB", "About 25 GB", "50 GB or more"],
      };
    }
    const id = recommend(gb);
    const p = PLAN_BY_ID[id];
    return {
      text: `For about ${gb} GB a month, ${p.name} fits best: ${p.data} ${p.dataGb === Infinity ? "data" : "high-speed data"} for ${money(p.price)}/line (sample). ${p.forWho}`,
      links: [{ label: `Choose ${p.name}`, href: `/plans?plan=${id}&lines=1` }],
      chips: [`Price for 2 lines on ${p.name}`, "Compare all plans"],
    };
  }
  if (/^(about|around)?\s*\d+\s*gb( or more)?$/.test(text)) return respond(`I use ${text}`, ctx);

  // --- pricing
  const plan = planIn(text);
  const lines = linesIn(text);
  if (
    lines !== null ||
    (plan && has(text, "price", "cost", "how much", "pricing", "per month", "monthly", "lines?")) ||
    has(text, "how much", "price", "prices", "pricing", "cost", "cheap", "cheapest", "compare all plans", "what plans", "your plans", "list plans", "plan prices")
  ) {
    if (lines !== null) return quoteReply(lines, plan ?? "plus");
    if (plan) return quoteReply(1, plan);
    const list = PLANS.map((p) => `${p.name} ${money(p.price)} (${p.data})`).join(" · ");
    return {
      text: `Four plans, per line per month: ${list}. Daily, Plus and Unlimited get $3–$7 off each line with 2+ lines, and autopay takes $${AUTOPAY_CREDIT} off each line. With 3 lines, Plus works out to ${money(perLinePrice("plus", 3, true))}/line. Sample pricing.`,
      links: [{ label: "Build your plan", href: "/plans" }],
      chips: ["Price for 3 lines", "Which plan should I get?", "Pay 12 months up front?"],
    };
  }

  // --- quick intents
  if (has(text, "person", "human", "agent", "representative", "call", "phone number for support", "contact", "speak", "talk to")) {
    if (has(text, "dealer", "retailer", "portal", "agent portal")) {
      return { text: "Retail partners sign in to the agent portal to enroll customers, take payments and manage SIM stock.", links: [{ label: "Agent portal", href: "/agents" }] };
    }
    return {
      text: "You can reach a person by phone at (800) 555-0199 (sample number), send a request through the contact form, or visit a store. Requests get a reference number you can track.",
      links: [
        { label: "Contact form", href: "/support#contact" },
        { label: "Find a store", href: "/stores" },
      ],
    };
  }
  if (has(text, "store", "stores", "near me", "location", "retailer", "shop near")) {
    return { text: "The store locator finds retailers near a ZIP code that activate SIMs, take refills and help with Lifeline.", links: [{ label: "Find a store", href: "/stores" }] };
  }
  if (has(text, "buy a phone", "new phone", "phones", "show me phones", "iphone", "samsung", "pixel", "galaxy", "motorola")) {
    return { text: "We sell a small range of unlocked 5G phones, all eSIM ready, from about $149 (sample prices). Or keep the phone you have.", links: [{ label: "Shop phones", href: "/phones" }, { label: "Check my phone", href: "/bring-your-phone" }] };
  }
  if (has(text, "will my phone work", "compatible", "my phone work", "byop", "bring my phone", "bring your own")) {
    return {
      text: "Most unlocked phones from the last five years work. Send me your 15-digit IMEI (dial *#06#) and I'll check it right here.",
      links: [{ label: "Open the phone checker", href: "/bring-your-phone" }],
      chips: ["Use a test IMEI"],
    };
  }
  if (has(text, "refill", "top up", "top-up", "recharge", "pay my bill", "make a payment", "pay bill", "renew")) {
    return {
      text: "You can refill without signing in — just your Telgoo5 number and a card. Send me the number and I'll look up the line.",
      links: [{ label: "Refill now", href: "/refill" }],
      chips: ["Refill (512) 555-0142"],
    };
  }
  if (has(text, "activate", "activation", "iccid", "sim card", "new sim")) {
    return { text: "Activation takes about five minutes: enter the SIM number (ICCID) printed on the card, check your phone, pick a plan and choose a new number or bring yours.", links: [{ label: "Activate a SIM", href: "/activate" }] };
  }
  if (has(text, "sign in", "log in", "login", "my account", "password", "dashboard", "usage")) {
    return { text: "Your account shows usage, renewal dates, plan changes, autopay and receipts. In this demo, sign in with demo@telgoo5.test / telgoo5demo.", links: [{ label: "Go to my account", href: "/account" }] };
  }

  // --- FAQ search
  const ranked = FAQS.map((f) => ({ f, score: faqScore(text, f) }))
    .filter((r) => r.score >= 3)
    .sort((a, b) => b.score - a.score);
  if (ranked.length) {
    const top = ranked[0].f;
    const links = top.link ? [top.link] : [];
    const chips = ranked.slice(1, 3).map((r) => r.f.q);
    return { text: top.a, links, chips: chips.length ? chips : undefined };
  }

  return {
    text: "I'm not sure about that one. I'm best at plans and prices, coverage, phone compatibility, refills, activation and Lifeline — or I can point you to a person.",
    links: [{ label: `Search help for “${raw.slice(0, 40)}”`, href: `/support?q=${encodeURIComponent(raw.slice(0, 60))}` }],
    chips: DEFAULT_CHIPS,
  };
}
