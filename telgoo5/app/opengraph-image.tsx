import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Telgoo5 — Prepaid 5G, minus the small print";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/* Link-preview card. Inline styles are required by the OG renderer; the
 * values mirror the Fresh Mint tokens in app/globals.css. */
const MINT = "#e2f4e9";
const MINT_2 = "#c9eed6";
const INK = "#0b2b1e";
const ACCENT = "#16c46e";
const PAPER = "#f8fbf9";

async function font(weight: 600 | 800) {
  return readFile(join(process.cwd(), `node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-${weight}-normal.woff`));
}

export default async function OpengraphImage() {
  const [semibold, extrabold] = await Promise.all([font(600), font(800)]);
  const rings = [120, 190, 260, 330];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, color: INK, position: "relative", fontFamily: "Bricolage" }}>
        <div style={{ position: "absolute", right: -120, top: -60, width: 760, height: 760, display: "flex" }}>
          {rings.map((r) => (
            <div
              key={r}
              style={{
                position: "absolute",
                left: 380 - r,
                top: 380 - r,
                width: r * 2,
                height: r * 2,
                borderRadius: r,
                border: `2px solid ${ACCENT}`,
                opacity: 0.55 - r / 900,
              }}
            />
          ))}
          <div
            style={{
              position: "absolute",
              left: 300,
              top: 300,
              width: 160,
              height: 160,
              borderRadius: 44,
              background: ACCENT,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 110,
              fontWeight: 800,
              color: INK,
            }}
          >
            5
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", width: 760 }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 48, fontWeight: 800, letterSpacing: -2 }}>
            telgoo
            <div style={{ marginLeft: 6, width: 52, height: 52, borderRadius: 15, background: ACCENT, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34 }}>5</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 0.95, letterSpacing: -4 }}>Prepaid 5G,</div>
            <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 0.95, letterSpacing: -4 }}>minus the</div>
            <div style={{ display: "flex" }}>
              <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1, letterSpacing: -4, background: MINT_2, borderRadius: 18, padding: "0 14px", marginLeft: -14 }}>small print.</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 12, fontSize: 22, fontWeight: 600 }}>
            {["No contract", "Keep your number", "eSIM in minutes"].map((t) => (
              <div key={t} style={{ display: "flex", alignItems: "center", flexShrink: 0, whiteSpace: "nowrap", height: 54, padding: "0 22px", borderRadius: 999, background: MINT }}>
                {t}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Bricolage", data: semibold, weight: 600, style: "normal" },
        { name: "Bricolage", data: extrabold, weight: 800, style: "normal" },
      ],
    },
  );
}
