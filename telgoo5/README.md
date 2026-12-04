# Telgoo5 — prepaid 5G demo site

A frontend-only demo website for **Telgoo5**, a new prepaid 5G MVNO. Every feature works in the browser: plans with mix-and-match multi-line pricing, ZIP coverage check, IMEI check, phone shop, cart and checkout, SIM/eSIM activation, refill without sign-in, an account dashboard, Lifeline enrollment, an agent portal, a help centre, a store locator, a chat assistant and a light/dark theme.

There is no backend. Orders, accounts, payments and applications are saved in the browser's `localStorage`, so the demo behaves like a real site on one device. **All prices, coverage results, devices, stores and accounts are sample data**, and every form has **Use test value** buttons so the demo never gets stuck.

- Next.js 16 (App Router) + TypeScript + plain CSS Modules (no UI kit)
- Fonts: Bricolage Grotesque + Onest (self-hosted via Fontsource, no external calls)
- Design direction: "Fresh Mint" — see `DESIGN.md` and `design-directions/`

## Run locally

```bash
cd telgoo5
npm install
npm run dev        # http://localhost:3000
# or a production build
npm run build && npm start
```

Node 20.9 or newer.

## Deploy on Vercel

The app lives in the `telgoo5/` folder of this repository, so Vercel must use that folder as the **Root Directory**.

**Dashboard (recommended)**

1. Go to vercel.com → **Add New… → Project** and import this GitHub repository.
2. In **Configure Project**, set **Root Directory** to `telgoo5` (click *Edit* next to it and pick the folder).
3. Framework preset: **Next.js** (auto-detected). Leave Build Command, Output Directory and Install Command on their defaults.
4. No environment variables are needed.
5. Click **Deploy**. Every push to the branch redeploys automatically.

**CLI**

```bash
npm i -g vercel
cd telgoo5
vercel            # first run links the project; accept "./" as the code directory
vercel --prod
```

If the project was already created with the repository root, change it under **Project → Settings → Build and Deployment → Root Directory → `telgoo5`**, then redeploy.

## Test values

| What | Value |
| --- | --- |
| Sign in | `demo@telgoo5.test` / `telgoo5demo` |
| Refill without sign-in | `(512) 555-0142` |
| Agent portal | Agent ID `AG-1042`, PIN `2468` |
| Card that works | `4242 4242 4242 4242`, `12/30`, `123` |
| Card that declines | `4000 0000 0000 0002` |
| ZIP codes | `78701` strong · `59330` rural, partial · `99950` limited |
| Number transfer | `(312) 555-0123`, account `123456789`, PIN `1234` |

Every form also has a dashed **Use test value** button that fills these in. **Reset demo data** in the footer restores the starting state.

## 2-minute demo script

**Before you start:** click **Reset demo data** in the footer (or open a private/incognito window). The demo remembers carts, sign-ins and a signed-in agent from rehearsals, and this clears them. Times are a guide.

**0:00 — The pitch (home).** "This is Telgoo5: prepaid 5G, minus the small print." In the *Build your bill* panel press **+** twice — each line becomes a phone orbiting the network and the price recalculates with the multi-line discount. Flip **Autopay** off and on to show the $2/line credit. Say: *every condition is written in plain English next to the claim — no fine print.*

**0:20 — Before you switch.** Scroll to *Two checks*: click the **78701 · Strong city signal** chip under *Coverage by ZIP*, then **iPhone, works** under *Will my phone work?* Both answer instantly.

**0:35 — Buy.** Scroll back up and click **Add 4 to cart**. In the cart, set one line to **Transfer my number** and press **Use test transfer**; optionally switch another line to **Physical SIM**. Click **Checkout** and press **Fill all with test data** on each step, then **Continue**. On *Payment*, press **Try a declined card**, continue, tick the terms and **Place order** — it is refused and nothing is charged. Press **Use a different card**, then **Test card**, and place the order again. The confirmation shows the new numbers and a sample eSIM QR.

**1:05 — The account.** You are now signed in. Click your name (top right) for **My account**: usage rings, renewal dates, **Change plan** (the price difference is calculated), **Transfer PIN**, **Lost or stolen**, and the autopay switch under *Billing*.

**1:25 — Self-service without signing in.** Open **Refill** (top bar): **Use test value** → **Find line** → **Continue to payment** → **Test card** → **Pay** → instant receipt. Mention **Activate** for SIM cards and eSIMs — the physical SIM from the order is waiting there.

**1:40 — Programs and partners.** **Lifeline**: in *Do you qualify?* press **Use test answers** for an instant result, then **Apply now** to show the application wizard. **Agents**: **Use test agent** → **Sign in**, and show the dashboard. Sales made while an agent is signed in are credited to that agent.

**1:50 — Close.** Open **Ask Telgoo5** (bottom right) and type *"how much for 3 lines on unlimited?"* then *"coverage in 59330"*. Press the sun/moon icon in the header to switch between the day and night editions (the site starts in whichever matches the computer's setting). "All of this runs in the browser — ready to wire to the Telgoo5 BSS when we go live."

## Project map

```
app/                 routes (home, plans, cart, checkout, coverage, bring-your-phone,
                     phones, stores, activate, refill, account, lifeline, agents, support)
components/ui        design-system primitives (buttons, fields, panels, notes…)
components/viz       SVG motion kit (rings, radar, scan, meters, step rail, illustrations)
components/site      header, footer, logo, theme toggle
components/chat      the assistant UI;  lib/assistant.ts is its rule-based engine
lib/store.ts         localStorage state: cart, accounts, orders, Lifeline, session
lib/pricing.ts       the one pricing engine used everywhere
lib/data/*           sample plans, coverage model, devices, phones, FAQ
lib/test-values.ts   every test value used by the "Use test value" buttons
```

Motion respects `prefers-reduced-motion`: loops stop and draw-ins render in their final state.
