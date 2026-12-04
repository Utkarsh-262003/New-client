/**
 * Help-centre search. Pure functions, safe on server and client.
 *
 * Matching is by word start, never by substring: "port" matches "port-in" and
 * "port out" but not "support". Keyword hits weigh most, then the question,
 * then the answer. The same rule drives <mark> highlighting.
 */
import { FAQS, type Faq } from "@/lib/data/faq";

const STOP = new Set([
  "a",
  "an",
  "the",
  "i",
  "im",
  "my",
  "me",
  "to",
  "do",
  "does",
  "how",
  "what",
  "is",
  "are",
  "can",
  "of",
  "for",
  "on",
  "in",
  "and",
  "or",
  "it",
  "you",
  "your",
  "with",
  "be",
  "get",
  "where",
  "why",
]);

/** Lower-case, fold accents and the non-breaking hyphen used in "Wi‑Fi". */
function fold(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[‐-―]/g, "-")
    .toLowerCase();
}

/** Every alphanumeric run in a string, folded. */
export function words(s: string): string[] {
  return fold(s).match(/[a-z0-9]+/g) ?? [];
}

/** Query → distinct search tokens. Stopwords drop out unless they are all there is. */
export function tokenize(query: string): string[] {
  const all = Array.from(new Set(words(query)));
  const meaningful = all.filter((w) => !STOP.has(w) && (w.length > 1 || /\d/.test(w)));
  return meaningful.length ? meaningful : all.filter((w) => w.length > 1);
}

function startsAny(list: string[], token: string): boolean {
  for (const w of list) if (w.startsWith(token)) return true;
  return false;
}

export interface FaqHit {
  faq: Faq;
  score: number;
  /** How many of the query tokens matched somewhere in this FAQ. */
  matched: number;
}

const WEIGHT = { keyword: 4, keywordExact: 2, question: 3, answer: 1, phrase: 5 };

interface Indexed {
  faq: Faq;
  kw: string[];
  kwWhole: Set<string>;
  q: string[];
  a: string[];
  qFolded: string;
}

const INDEX: Indexed[] = FAQS.map((faq) => ({
  faq,
  kw: faq.keywords.flatMap(words),
  kwWhole: new Set(faq.keywords.map((k) => words(k).join(" "))),
  q: words(faq.q),
  a: words(faq.a),
  qFolded: words(faq.q).join(" "),
}));

export function searchFaqs(query: string, limit = 8): { tokens: string[]; hits: FaqHit[] } {
  const tokens = tokenize(query);
  if (!tokens.length) return { tokens, hits: [] };
  const phrase = words(query).join(" ");
  const need = Math.max(1, Math.ceil(tokens.length / 2));
  const hits: FaqHit[] = [];
  for (const it of INDEX) {
    let score = 0;
    let matched = 0;
    for (const t of tokens) {
      let hit = false;
      if (startsAny(it.kw, t)) {
        score += WEIGHT.keyword;
        if (it.kwWhole.has(t)) score += WEIGHT.keywordExact;
        hit = true;
      }
      if (startsAny(it.q, t)) {
        score += WEIGHT.question;
        hit = true;
      }
      if (startsAny(it.a, t)) {
        score += WEIGHT.answer;
        hit = true;
      }
      if (hit) matched++;
    }
    if (phrase.length >= 4 && phrase.includes(" ") && (it.qFolded.includes(phrase) || it.kwWhole.has(phrase))) score += WEIGHT.phrase;
    if (matched >= need && score > 0) hits.push({ faq: it.faq, score, matched });
  }
  hits.sort((x, y) => y.matched - x.matched || y.score - x.score);
  return { tokens, hits: hits.slice(0, limit) };
}

/** Does any word of `text` start with one of the tokens? */
export function matchesText(text: string, tokens: string[]): boolean {
  if (!tokens.length) return false;
  const ws = words(text);
  return tokens.some((t) => startsAny(ws, t));
}

export interface Segment {
  text: string;
  hit: boolean;
}

/**
 * Splits text into plain and highlighted segments. A whole word is highlighted
 * when it starts with a token — the same rule the scorer uses.
 */
export function highlight(text: string, tokens: string[]): Segment[] {
  if (!tokens.length) return [{ text, hit: false }];
  const out: Segment[] = [];
  const re = /[\p{L}\p{N}]+/gu;
  let last = 0;
  let m: RegExpExecArray | null;
  const push = (t: string, hit: boolean) => {
    if (!t) return;
    const prev = out[out.length - 1];
    if (prev && prev.hit === hit && !hit) prev.text += t;
    else out.push({ text: t, hit });
  };
  while ((m = re.exec(text))) {
    const w = fold(m[0]);
    const hit = tokens.some((t) => w.startsWith(t));
    if (hit) {
      push(text.slice(last, m.index), false);
      push(m[0], true);
      last = m.index + m[0].length;
    }
  }
  push(text.slice(last), false);
  return out;
}
