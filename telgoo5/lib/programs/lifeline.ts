/**
 * Lifeline page data and rules — SAMPLE / DEMO ONLY.
 *
 * Program rules are summarized in plain English for the demo. Real eligibility
 * is decided by the National Verifier (run by USAC), not by Telgoo5. Income
 * thresholds below are made up from an illustrative formula — they are NOT
 * the real federal limits.
 */
import { TEST } from "@/lib/test-values";
import { digits } from "@/lib/format";
import { emailError, phoneError, required, zipError } from "@/lib/validate";

/* ------------------------------------------------------------------ Programs */

export type ProgramId = "snap" | "medicaid" | "ssi" | "fpha" | "vets" | "tribal";

export const PROGRAMS: { id: ProgramId; label: string; desc: string }[] = [
  { id: "snap", label: "SNAP", desc: "Food assistance, sometimes called food stamps or EBT." },
  { id: "medicaid", label: "Medicaid", desc: "Health coverage from your state's Medicaid program." },
  { id: "ssi", label: "Supplemental Security Income (SSI)", desc: "Monthly payments from Social Security based on need." },
  { id: "fpha", label: "Federal Public Housing Assistance", desc: "Public housing, Section 8 vouchers and similar help." },
  { id: "vets", label: "Veterans Pension or Survivors Benefit", desc: "VA pension or survivors pension payments." },
  { id: "tribal", label: "Tribal programs", desc: "For people living on Tribal lands, e.g. Tribal TANF or Tribal Head Start." },
];

export const PROGRAM_LABEL: Record<string, string> = Object.fromEntries(PROGRAMS.map((p) => [p.id, p.label]));

/* ------------------------------------------------------------------ States */

export const US_STATES: { value: string; label: string }[] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
  ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"],
  ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"],
  ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"],
  ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"],
  ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"],
  ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"],
  ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"],
  ["SC", "South Carolina"], ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"],
  ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
].map(([value, label]) => ({ value, label }));

export const STATE_NAME: Record<string, string> = Object.fromEntries(US_STATES.map((s) => [s.value, s.label]));

/* ------------------------------------------------------------------ Sample income thresholds */

/** Illustrative only: a made-up base plus a made-up amount per extra person. */
const SAMPLE_BASE = 20_000;
const SAMPLE_PER_PERSON = 7_000;
/** Sample adjustment for states with a higher cost of living in this demo. */
const SAMPLE_STATE_FACTOR: Record<string, number> = { AK: 1.25, HI: 1.15 };

export const MAX_HOUSEHOLD = 8;

export function sampleThreshold(size: number, state = ""): number {
  const n = Math.max(1, Math.min(MAX_HOUSEHOLD, Math.round(size)));
  const base = SAMPLE_BASE + SAMPLE_PER_PERSON * (n - 1);
  const factor = SAMPLE_STATE_FACTOR[state] ?? 1;
  return Math.round((base * factor) / 100) * 100;
}

export function sampleStateNote(state: string): string | null {
  if (SAMPLE_STATE_FACTOR[state]) {
    return `This demo adds a sample ${Math.round((SAMPLE_STATE_FACTOR[state] - 1) * 100)}% to the thresholds in ${STATE_NAME[state]}, where living costs run higher.`;
  }
  return null;
}

/* ------------------------------------------------------------------ Eligibility */

export type QualifyBy = "program" | "income";

export interface EligibilityInput {
  by: QualifyBy;
  programs: string[];
  householdSize: number;
  /** Raw text from the income field. */
  income: string;
  state: string;
}

export type EligibilityResult =
  | { kind: "incomplete"; message: string }
  | { kind: "likely"; message: string; threshold?: number }
  | { kind: "unlikely"; message: string; threshold?: number };

export function parseIncome(v: string): number | null {
  const d = v.replace(/[^\d.]/g, "");
  if (!d) return null;
  const n = Number(d);
  return Number.isFinite(n) ? Math.round(n) : null;
}

/** Formats an income field while typing: 28500 → "28,500". */
export function incomeInput(v: string): string {
  const d = digits(v).slice(0, 7);
  return d ? Number(d).toLocaleString("en-US") : "";
}

export function checkEligibility(i: EligibilityInput): EligibilityResult {
  if (i.by === "program") {
    if (i.programs.length === 0) return { kind: "incomplete", message: "Tick any program someone in your household takes part in." };
    if (!i.state) return { kind: "incomplete", message: "Pick your state to see your result." };
    const names = i.programs.map((p) => PROGRAM_LABEL[p] ?? p);
    return {
      kind: "likely",
      message: `Taking part in ${listJoin(names)} is one of the ways to qualify for Lifeline.`,
    };
  }
  const income = parseIncome(i.income);
  if (income === null) return { kind: "incomplete", message: "Enter your household's total yearly income before taxes." };
  if (!i.state) return { kind: "incomplete", message: "Pick your state to see your result." };
  const threshold = sampleThreshold(i.householdSize, i.state);
  if (income <= threshold) {
    return { kind: "likely", message: "Your household income is at or under the sample limit for your household size.", threshold };
  }
  return { kind: "unlikely", message: "Your household income is over the sample limit for your household size.", threshold };
}

export function listJoin(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/* ------------------------------------------------------------------ Application draft */

export interface DocMeta {
  id: string;
  name: string;
  size: number;
  type: string;
}

export const CONSENTS: { id: string; title: string; desc?: string }[] = [
  {
    id: "true",
    title: "Everything in this application is true, as far as I know.",
    desc: "Giving false information to get Lifeline is against the law and can mean losing the benefit.",
  },
  {
    id: "one",
    title: "My household gets only one Lifeline benefit.",
    desc: "No one else in my household gets Lifeline from Telgoo5 or any other company.",
  },
  {
    id: "tell",
    title: "I'll tell Telgoo5 within 30 days if things change.",
    desc: "For example, if I stop taking part in the program I listed, or my income goes over the limit.",
  },
  {
    id: "recert",
    title: "I understand I need to renew (recertify) every year.",
    desc: "If I don't, my Lifeline benefit can end. Telgoo5 will remind me before it's due.",
  },
  {
    id: "share",
    title: "Telgoo5 may share my details with the National Verifier to check that I qualify.",
    desc: "The National Verifier is run by USAC for the federal Lifeline program.",
  },
];

export const STEPS = ["You", "Address", "Household", "Qualify", "Documents", "Consent", "Review"] as const;

export interface LifelineDraft {
  step: number;
  first: string;
  last: string;
  dob: string;
  idType: "ssn" | "tribal";
  ssn4: string;
  tribalId: string;
  email: string;
  phone: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  zip: string;
  temporary: boolean;
  householdSize: number;
  otherLifeline: "" | "no" | "yes" | "unsure";
  sharesExpenses: "" | "yes" | "no";
  qualifyBy: QualifyBy;
  programs: string[];
  income: string;
  proofDocs: DocMeta[];
  idDocs: DocMeta[];
  docsLater: boolean;
  consents: string[];
  signature: string;
}

export const EMPTY_DRAFT: LifelineDraft = {
  step: 0,
  first: "",
  last: "",
  dob: "",
  idType: "ssn",
  ssn4: "",
  tribalId: "",
  email: "",
  phone: "",
  address1: "",
  address2: "",
  city: "",
  state: "",
  zip: "",
  temporary: false,
  householdSize: 1,
  otherLifeline: "",
  sharesExpenses: "",
  qualifyBy: "program",
  programs: [],
  income: "",
  proofDocs: [],
  idDocs: [],
  docsLater: false,
  consents: [],
  signature: "",
};

export const DRAFT_KEY = "lifeline:draft";

/**
 * Sample applicant values that TEST.person doesn't carry (date of birth, last 4
 * of SSN, household size, program). All fictional.
 */
export const LIFELINE_TEST = {
  dob: "04/12/1986",
  ssn4: "4821",
  tribalId: "TR-58214",
  householdSize: 3,
  programs: ["snap"] as string[],
  income: "28,500",
} as const;

export function testStepPatch(step: number): Partial<LifelineDraft> {
  const p = TEST.person;
  switch (step) {
    case 0:
      return {
        first: p.first,
        last: p.last,
        dob: LIFELINE_TEST.dob,
        idType: "ssn",
        ssn4: LIFELINE_TEST.ssn4,
        email: p.email,
        phone: phoneFmt(p.phone),
      };
    case 1:
      return { address1: p.address1, address2: "", city: p.city, state: p.state, zip: p.zip, temporary: false };
    case 2:
      return { householdSize: LIFELINE_TEST.householdSize, otherLifeline: "no", sharesExpenses: "" };
    case 3:
      return { qualifyBy: "program", programs: [...LIFELINE_TEST.programs] };
    case 5:
      return { consents: CONSENTS.map((c) => c.id), signature: "" };
    default:
      return {};
  }
}

function phoneFmt(v: string): string {
  const d = digits(v);
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/* ------------------------------------------------------------------ Validation */

/** MM/DD/YYYY while typing. */
export function dobInput(v: string): string {
  const d = digits(v).slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

export function dobError(v: string, now = new Date()): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v.trim());
  if (!m) return "Use MM/DD/YYYY, like 04/12/1986.";
  const [mm, dd, yyyy] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(yyyy, mm - 1, dd);
  if (dt.getFullYear() !== yyyy || dt.getMonth() !== mm - 1 || dt.getDate() !== dd) return "That date doesn't exist. Check the month and day.";
  if (yyyy < 1900 || dt > now) return "Check the year of birth.";
  const age = now.getFullYear() - yyyy - (now < new Date(now.getFullYear(), mm - 1, dd) ? 1 : 0);
  if (age < 18) return "You need to be 18 or older to apply (or an emancipated minor — call us).";
  return null;
}

export function ssn4Error(v: string): string | null {
  if (!v.trim()) return "Enter the last 4 digits of your Social Security number.";
  if (!/^\d{4}$/.test(v.trim())) return "That's 4 digits, numbers only.";
  if (v.trim() === "0000") return "0000 isn't a valid ending. Check your card.";
  return null;
}

export function tribalIdError(v: string): string | null {
  const t = v.trim();
  if (!t) return "Enter your Tribal ID number.";
  if (!/^[A-Za-z0-9-]{4,20}$/.test(t)) return "Use 4–20 letters, numbers or dashes, as printed on your Tribal ID.";
  return null;
}

export function normName(v: string): string {
  return v.trim().replace(/\s+/g, " ").toLowerCase();
}

export function signatureError(sig: string, first: string, last: string): string | null {
  if (!sig.trim()) return "Type your full name to sign.";
  if (normName(sig) !== normName(`${first} ${last}`)) return `Type your name exactly as on step 1: ${first} ${last}.`;
  return null;
}

export type StepErrors = Partial<Record<string, string>>;

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ACCEPT = "image/jpeg,image/png,image/heic,image/webp,application/pdf";

export function fileError(f: { name: string; size: number; type: string }): string | null {
  const okType = f.type.startsWith("image/") || f.type === "application/pdf" || /\.(pdf|jpe?g|png|heic|webp)$/i.test(f.name);
  if (!okType) return `${f.name} isn't a photo or PDF. Use JPG, PNG, HEIC or PDF.`;
  if (f.size > MAX_FILE_BYTES) return `${f.name} is over 10 MB. Try a smaller photo or a PDF.`;
  if (f.size === 0) return `${f.name} looks empty. Try taking the photo again.`;
  return null;
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateStep(step: number, d: LifelineDraft): StepErrors {
  const e: StepErrors = {};
  const put = (k: string, msg: string | null) => {
    if (msg) e[k] = msg;
  };
  if (step === 0) {
    put("first", required(d.first, "First name"));
    put("last", required(d.last, "Last name"));
    put("dob", dobError(d.dob));
    if (d.idType === "ssn") put("ssn4", ssn4Error(d.ssn4));
    else put("tribalId", tribalIdError(d.tribalId));
    put("email", emailError(d.email));
    put("phone", phoneError(d.phone));
  }
  if (step === 1) {
    put("address1", required(d.address1, "Street address"));
    put("city", required(d.city, "City"));
    put("state", d.state ? null : "Pick your state.");
    put("zip", zipError(d.zip));
    if (/\b(p\.?\s?o\.?\s?box)\b/i.test(d.address1)) put("address1", "Lifeline needs the address where you live, not a P.O. box. Add a mailing address later.");
  }
  if (step === 2) {
    put("otherLifeline", d.otherLifeline ? null : "Choose an answer.");
    if (d.otherLifeline === "yes" || d.otherLifeline === "unsure") {
      put("sharesExpenses", d.sharesExpenses ? null : "Choose an answer.");
      if (d.sharesExpenses === "yes") {
        put("sharesExpenses", "You count as one household, and a household can have only one Lifeline benefit.");
      }
    }
  }
  if (step === 3) {
    if (d.qualifyBy === "program") put("programs", d.programs.length ? null : "Tick at least one program, or switch to qualifying by income.");
    else {
      const n = parseIncome(d.income);
      put("income", n === null ? "Enter your household's total yearly income before taxes." : null);
    }
  }
  if (step === 4 && !d.docsLater) {
    put("proofDocs", d.proofDocs.length ? null : "Add proof, or tick “I'll send documents later”.");
    put("idDocs", d.idDocs.length ? null : "Add a photo ID, or tick “I'll send documents later”.");
  }
  if (step === 5) {
    const missing = CONSENTS.filter((c) => !d.consents.includes(c.id));
    put("consents", missing.length ? `Tick all ${CONSENTS.length} statements to continue — ${missing.length} still to go.` : null);
    put("signature", signatureError(d.signature, d.first, d.last));
  }
  return e;
}

/** What happens next — SAMPLE timings. */
export function nextSteps(status: "submitted" | "needs-documents" | "approved") {
  const base = [
    { title: "Application received", when: "Today", desc: "We've saved your application and sent a copy to your email." },
    { title: "Eligibility check", when: "1–2 business days", desc: "The National Verifier (USAC) checks your details against program or income records." },
    { title: "Decision", when: "3–5 business days", desc: "We text and email you the result. You can also check the status below any time." },
    { title: "Service starts", when: "After approval", desc: "Pick eSIM for same-day service, or we post a free SIM card to your address." },
  ];
  if (status === "needs-documents") {
    base.splice(1, 0, {
      title: "Send your documents",
      when: "Within 45 days",
      desc: "Upload proof and a photo ID from the status check below, or bring them to a Telgoo5 store.",
    });
  }
  return base;
}
