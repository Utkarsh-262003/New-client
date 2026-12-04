/**
 * Step-by-step setup guides for /support. Menu names vary by phone maker and
 * software version, so steps name the usual path and say when it differs.
 * APN/MMS values are SAMPLE values for this demo.
 */

export type Platform = "iphone" | "android";

export type DiagramName =
  | "wifi"
  | "settings"
  | "qr"
  | "check"
  | "toggle"
  | "address"
  | "statusbar"
  | "form"
  | "restart"
  | "pin"
  | "signal"
  | "swap";

export interface GuideStep {
  title: string;
  body: string;
  art: DiagramName;
}

export interface Guide {
  id: "esim" | "wifi-calling" | "apn" | "transfer";
  /** Anchor id on the page. Prefixed so it never collides with FAQ ids. */
  anchor: string;
  title: string;
  /** Short name for the guide index. */
  short: string;
  summary: string;
  time: string;
  needs: string[];
  keywords: string[];
  steps: GuideStep[] | Record<Platform, GuideStep[]>;
  /** Copyable settings table (APN). */
  settings?: { label: string; value: string; blank?: boolean }[];
}

export const PLATFORM_LABEL: Record<Platform, string> = { iphone: "iPhone", android: "Android" };

export const GUIDES: Guide[] = [
  {
    id: "esim",
    anchor: "guide-esim",
    title: "Set up eSIM",
    short: "Set up eSIM",
    summary: "Download your Telgoo5 line straight to your phone with a QR code. Nothing to post, nothing to insert.",
    time: "About 5 minutes",
    needs: ["A Wi‑Fi connection", "The QR code from your order or the Activate page"],
    keywords: ["esim", "e-sim", "qr", "digital sim", "iphone", "android", "setup", "install"],
    steps: {
      iphone: [
        { title: "Join Wi‑Fi", body: "Your iPhone downloads the eSIM over the internet, so connect to Wi‑Fi first.", art: "wifi" },
        { title: "Open Cellular settings", body: "Go to Settings → Cellular → Add eSIM. On some models it reads Add Cellular Plan.", art: "settings" },
        { title: "Scan your QR code", body: "Choose Use QR Code and point the camera at the code from your order email or the Activate page.", art: "qr" },
        { title: "Name it and finish", body: "Label the line Telgoo5, pick it for calls and data, then tap Done. Service starts within a few minutes.", art: "check" },
      ],
      android: [
        { title: "Join Wi‑Fi", body: "Your phone downloads the eSIM over the internet, so connect to Wi‑Fi first.", art: "wifi" },
        { title: "Open SIM settings", body: "Go to Settings → Network & internet → SIMs → Add eSIM. Samsung: Connections → SIM manager.", art: "settings" },
        { title: "Scan your QR code", body: "Choose to download a SIM, then scan the code from your order email or the Activate page.", art: "qr" },
        { title: "Switch the line on", body: "Turn Telgoo5 on and set it as the default for calls, texts and mobile data.", art: "toggle" },
      ],
    },
  },
  {
    id: "wifi-calling",
    anchor: "guide-wifi-calling",
    title: "Turn on Wi‑Fi calling",
    short: "Wi‑Fi calling",
    summary: "Call and text over Wi‑Fi where the signal is weak, like basements or thick-walled buildings. Included on every plan.",
    time: "About 2 minutes",
    needs: ["An active Telgoo5 line", "Your home address, for 911"],
    keywords: ["wifi", "wi-fi calling", "indoor", "weak signal", "calling", "basement"],
    steps: {
      iphone: [
        { title: "Open Phone settings", body: "Go to Settings → Phone → Wi‑Fi Calling. On newer iOS: Settings → Apps → Phone.", art: "settings" },
        { title: "Switch it on", body: "Turn on Wi‑Fi Calling on This iPhone and confirm.", art: "toggle" },
        { title: "Add your 911 address", body: "Enter the address where you'll use it most. It's only used to send help to the right place.", art: "address" },
        { title: "Check the status bar", body: "On Wi‑Fi, the top of the screen reads Telgoo5 Wi‑Fi. Calls now work even with no bars.", art: "statusbar" },
      ],
      android: [
        { title: "Open call settings", body: "Open the Phone app, tap ⋮ → Settings → Calls. Some phones keep it under Settings → Connections.", art: "settings" },
        { title: "Switch it on", body: "Turn on Wi‑Fi calling. Choose Prefer Wi‑Fi if you're often indoors.", art: "toggle" },
        { title: "Add your 911 address", body: "Enter the address where you'll use it most. It's only used to send help to the right place.", art: "address" },
        { title: "Look for the icon", body: "A small phone-and-Wi‑Fi icon appears in the status bar when it's ready.", art: "statusbar" },
      ],
    },
  },
  {
    id: "apn",
    anchor: "guide-apn",
    title: "Fix data with APN settings",
    short: "APN settings",
    summary: "Most phones set this up automatically. If data or picture messages don't work, enter these values by hand.",
    time: "About 3 minutes",
    needs: ["The values in the table below"],
    keywords: ["apn", "data not working", "no internet", "mms", "picture message", "settings", "mmsc"],
    steps: {
      iphone: [
        { title: "Open Cellular Data Network", body: "Go to Settings → Cellular → Cellular Data Options → Cellular Data Network.", art: "settings" },
        { title: "Enter the APN", body: "Type telgoo5.data in the Cellular Data and MMS APN fields. Leave username and password blank.", art: "form" },
        { title: "Add the MMS values", body: "Fill in MMSC, MMS Proxy and MMS Max Message Size from the table.", art: "form" },
        { title: "Restart your iPhone", body: "Turn it off and on again so the new settings load.", art: "restart" },
      ],
      android: [
        { title: "Open Access Point Names", body: "Go to Settings → Network & internet → SIMs → Access Point Names. Samsung: Connections → Mobile networks.", art: "settings" },
        { title: "Add a new APN", body: "Tap + (or Add), name it Telgoo5 and enter the values from the table.", art: "form" },
        { title: "Save and select it", body: "Tap ⋮ → Save, then choose Telgoo5 in the list so the dot sits next to it.", art: "toggle" },
        { title: "Restart your phone", body: "Turn it off and on again so the new settings load.", art: "restart" },
      ],
    },
    settings: [
      { label: "Name", value: "Telgoo5" },
      { label: "APN", value: "telgoo5.data" },
      { label: "Username", value: "Leave blank", blank: true },
      { label: "Password", value: "Leave blank", blank: true },
      { label: "MMSC", value: "http://mms.telgoo5.example/mms" },
      { label: "MMS proxy", value: "proxy.telgoo5.example" },
      { label: "MMS port", value: "8080" },
      { label: "MMS max message size", value: "1048576" },
      { label: "APN type", value: "default,mms,supl" },
    ],
  },
  {
    id: "transfer",
    anchor: "guide-transfer",
    title: "Transfer your number",
    short: "Transfer your number",
    summary: "Bring the number you already have. Your old carrier closes that account for you when the move completes.",
    time: "About 10 minutes, then a short wait",
    needs: ["Your current account number", "A transfer PIN from your current carrier"],
    keywords: ["port", "port-in", "transfer", "keep number", "switch", "move", "pin"],
    steps: [
      { title: "Get your account number and PIN", body: "Your current carrier gives you both. Most let you create a Number Transfer PIN in their app.", art: "pin" },
      { title: "Keep your old service on", body: "Don't cancel it yourself. The transfer closes it for you once your number moves.", art: "signal" },
      { title: "Choose “Transfer my number”", body: "At checkout or on Activate, pick Transfer my number and enter the number, account number and PIN.", art: "form" },
      { title: "Wait for the switch", body: "Most transfers finish within an hour; a few take up to one business day. Restart your phone when it's done.", art: "swap" },
    ],
  },
];

export function stepsFor(g: Guide, p: Platform): GuideStep[] {
  return Array.isArray(g.steps) ? g.steps : g.steps[p];
}

export function hasPlatforms(g: Guide): boolean {
  return !Array.isArray(g.steps);
}
