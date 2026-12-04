# Telgoo5 — design & build guide

Read this whole file before writing code. It is the contract that keeps five people's pages looking like one site.

## The brief

Telgoo5 is a new prepaid 5G MVNO. This is a **frontend-only demo** for a boss: it must look premium ("high-end, magical, SVG-animated") and **every feature must really work in the browser** with state in localStorage. Our previous demo (Punch Mobile) was dark + cream + orange, bold-technical. Telgoo5 is the opposite: **Fresh Mint** — near-white, mint panels, deep forest-green ink, one vivid green accent, soft rounded chunky shapes, a bold grotesk display face, and refined single-hue green SVG line animation.

Visual target: `design-directions/A-desktop.png` (the approved mockup). The live header/footer at http://localhost:3000 is the reference implementation.

Position: **"Prepaid 5G, minus the small print."** Every caveat is written in plain English *next to* the claim it applies to (the `Spread` + `Note` components), never hidden in fine print.

## Hard rules

1. **Honest data.** Every price, coverage result, device, store, stat is SAMPLE data. Label it with `<Sample />` (or "Sample data" text) near the figure. Never invent customer counts, ratings, testimonials, awards or "% faster" stats.
2. **Every form can be completed in one click** with `<TestValue onUse={...} />` buttons reading from `lib/test-values.ts`. The demo must never get stuck. Show real validation errors (`lib/validate.ts`) and an error path (e.g. the declined test card `TEST.cardDeclined`).
3. **Tokens only.** Every colour/font uses CSS variables from `app/globals.css`. No raw hex in CSS modules (product colour swatches from data are the only exception).
   - `var(--accent)` is for **fills only** (buttons, badges, meters, dots) with `var(--accent-ink)` text on top. It fails contrast as text.
   - Green **text** uses `var(--accent-text)`.
   - Surfaces: `--paper` (page), `--paper-2` (mint panel), `--paper-3` (stronger mint), `--card` (white raised surface), `--ink`/`--ink-2`/`--ink-3` text, `--rule` borders (1.5px), `--danger`, `--warn` + their `-wash` backgrounds.
   - Radii: `--radius-1` 8, `--radius-2` 14 (inputs), `--radius-3` 22 (choice cards), `--radius-4` 32 (panels), `--radius-pill`.
   - Space: `--space-1..10` (4px base). Type: `--text-2xs..hero`, `--font-display` (Bricolage Grotesque, weight 700–800, tracking `var(--tracking-display)`), `--font-body` (Onest).
4. **Headings are never italic.** Emphasis in a heading = the mint highlight: `<span className="hl">small print</span>`.
5. **No** purple/blue/multi-hue gradients, glows, blurred blobs, glassmorphism, emoji icons, fake browser/phone chrome, card-inside-card, thick coloured side stripes, `transition: all`, animating width/height/top/left/margin/padding, or a fade-up on every section.
6. **Mobile is a floor**: no horizontal scroll at 320px. Grid tracks use `minmax(0, 1fr)`. Button/link text never wraps. Test 320px + desktop, light + dark.
7. Every interactive element has default · hover · `:focus-visible` · `:active` · disabled. Focus rings are instant (global `:focus-visible` already handles it — don't remove outlines).
8. Accessibility: real `<label>`s (the field primitives do this), `aria-live`/`role="status"` for async results, buttons are `<button>`, links are `<Link>`.
9. Use `font-variant-numeric: tabular-nums` (class `tnum`) on prices and numbers in columns.

## Building blocks (import, don't re-create)

`@/components/ui` — `Button` (variants: primary · accent · secondary · quiet · link · danger; sizes sm/md/lg; `href` makes it a Link; `icon`/`iconLeft`; `loading`), `IconButton`, `Icon` (the only icon set — names in `components/ui/Icon.tsx`), `TextField` (`mono` for IMEI/ICCID/card), `SelectField`, `TextArea`, `TestValue`, `Segmented` (chip radio group), `Stepper`, `Switch`, `ChoiceGroup` (radio cards), `Checkbox` (card), `Status` (info/success/error/warn callout), `Tag`, `Sample`, `Panel` (tone card/mint/ink, `raised`) — **never nest Panels**, `Spread` (main + "Good to know" notes column) with `Note n={1}` and inline `Ref n={1}`, `PageHead` (kicker, title, deck, `art` — defaults to animated `SignalRings`; pass an `<Illo name="sim" />` for your page), `SectionHead`, `Accordion`, `Dialog`, `DataList` (label/value rows; tone `total`/`credit`), `AnimatedNumber` (price ticker).

`@/components/viz` — the SVG motion kit:
- `SignalRings` — breathing concentric rings + slow orbits (page-head art, behind widgets).
- `Strands` — flowing signal strands with travelling packets (a band, use at most once per page).
- `DrawPath` + `DrawGroup seen={seen}` — stroke draw-in on enter. `PacketPath` — a dot travelling a path (inside your own `<svg>`).
- `Radar` — coverage sweep with sample cell-site blips (`scanning`, `blips`, `strength`).
- `ScanPhone` — IMEI scan beam + result mark (`state`: idle/scanning/ok/warn/fail).
- `RingMeter` — usage ring (`value`, `max`, `unlimited`, `label`, `sub`, `ariaLabel`).
- `StepRail` — progress rail for multi-step flows (`steps`, `current`).
- `Illo` — line illustrations that draw in: sim · esim · phone · store · shield · chat · receipt · tower · badge · swap.
- Hooks: `useMotionOK()` (false on server/first render and under reduced motion), `useInView()` (`seen` once, `visible` live).

**Motion rule: one signature SVG moment per page, built from the kit.** Plus small state transitions (e.g. AnimatedNumber, StepRail). Any looping/SMIL/rAF animation you write must be gated by `useMotionOK()` and paused offscreen; CSS-only loops must also be disabled in `@media (prefers-reduced-motion: reduce)`. Animate only transform, opacity, stroke-dashoffset.

## Data & state (read-only for you — do not edit these files)

- `lib/store.ts` — `useDemo()`, `useAccount()`, `useCart()`, `useHydrated()`, `update(fn)`, `getExt/setExt(key, value)` for your own extra persisted state (namespace keys like `"lifeline:draft"`), cart actions (`newCartLine`, `cartAdd`, `cartUpdateLine`, `cartRemoveLine`, `cartSetTerm`, `cartSetAutopay`, `cartClear`, `cartTotals`), accounts (`login`, `logout`, `findLineByNumber`, `updateAccount`, `updateLine`, `addPayment`, `assignNumber`), `placeOrder`, `cardDeclines`, `resetDemo`. Types: `CartLine`, `Account`, `Line`, `Order`, `Payment`, `LifelineApp`…
- `lib/pricing.ts` — `quote({ lines, term, autopay })` and `perLinePrice()`. **All prices come from here.**
- `lib/data/plans.ts` (PLANS, ADDONS, TERMS, MULTI_LINE_DISCOUNT, AUTOPAY_CREDIT), `coverage.ts` (`checkCoverage`, `TEST_ZIPS`), `devices.ts` (`checkImei`, `TEST_IMEIS`), `phones.ts` (PHONES), `faq.ts` (FAQS).
- `lib/format.ts` (money, phone, phoneInput, cardInput, expiryInput, date…), `lib/validate.ts`, `lib/test-values.ts` (`TEST`).
- Anything that reads localStorage state must render a sensible placeholder until `useHydrated()` is true.

## Ownership (to avoid collisions)

You only create/edit files inside your own route folders (`app/<route>/…`) and, if needed, your own helpers in `lib/<yourgroup>/…` or `components/<yourgroup>/…`. **Do not edit** `lib/store.ts`, `lib/pricing.ts`, `lib/data/*`, `components/ui/*`, `components/viz/*`, `components/site/*`, `app/globals.css`, `app/layout.tsx`, `package.json`. If you truly need a shared change, put it in your final report instead. **No `npm install`.**

## Next.js 16 notes

- App Router. A page that needs metadata: `app/x/page.tsx` is a server component exporting `metadata` and rendering a `"use client"` component from a sibling file (e.g. `app/x/XClient.tsx`). A `"use client"` file cannot export `metadata`.
- `useSearchParams()` must be inside a `<Suspense>` boundary or `next build` fails.
- Dynamic route `params` is a `Promise` — `export default async function Page({ params }: { params: Promise<{ id: string }> })`. Prefer query strings over dynamic routes for client-only data.
- CSS Modules: one `*.module.css` per route/component. Global classes available: `page` (max-width container + gutters), `kicker`, `hl`, `tnum`, `visually-hidden`.

## Dev & testing

- A shared dev server runs at **http://localhost:3000**. Don't start another, don't stop it. If it's down, start your own with `NEXT_DIST_DIR=.next-<you> npx next dev -p <your port>` and stop it when done.
- Typecheck with `npx tsc --noEmit -p . 2>&1 | grep <your folder>` (others are editing in parallel; ignore their errors).
- Screenshots/flows with Playwright (`require('playwright')`, `chromium.launch()`), saved to your scratch folder. Set the theme with `localStorage.setItem('telgoo5-theme','dark'|'light')` via `addInitScript`. Check: desktop 1440, mobile 320, light and dark, no console errors, `document.documentElement.scrollWidth <= innerWidth`.
- Actually click through every flow end-to-end, including the error path.
