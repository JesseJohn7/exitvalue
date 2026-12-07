import { ImageResponse } from "next/og";

// Renders a 1200x630 share card from query params:
//   /api/card?paper=12400&exit=7900&tokens=6&addr=So1a...abcd
// Values are clamped and validated; anything invalid falls back to a safe default.

function num(v: string | null, max = 1e12): number | null {
  if (v === null) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}

function usd(n: number): string {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: n >= 100 ? 0 : 2,
  });
}

function shortAddr(a: string | null): string {
  if (!a) return "";
  const clean = a.replace(/[^1-9A-HJ-NP-Za-km-z]/g, "").slice(0, 44);
  return clean.length > 10 ? `${clean.slice(0, 4)}...${clean.slice(-4)}` : clean;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const paper = num(searchParams.get("paper"));
  const exit = num(searchParams.get("exit"));
  const tokens = num(searchParams.get("tokens"), 100000);
  const addr = shortAddr(searchParams.get("addr"));

  const valid = paper !== null && exit !== null && paper > 0;
  const haircut = valid ? Math.min(1, Math.max(0, 1 - exit! / paper!)) : 0;
  const lost = valid ? Math.max(0, paper! - exit!) : 0;
  const pct = Math.round(haircut * 100);
  const accent = pct < 15 ? "#34d399" : pct < 40 ? "#fbbf24" : "#f87171";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "linear-gradient(135deg, #0b1020 0%, #111a33 100%)",
          color: "#e5e7eb",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: "#ffffff" }}>
            ExitValue
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#9ca3af" }}>
            {addr ? `Wallet ${addr}` : "Solana wallet"}
          </div>
        </div>

        {valid ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 30, color: "#9ca3af" }}>
              Wallet says
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 64,
                color: "#9ca3af",
                textDecoration: "line-through",
              }}
            >
              {usd(paper!)}
            </div>
            <div style={{ display: "flex", fontSize: 30, color: "#9ca3af", marginTop: 16 }}>
              You would actually get
            </div>
            <div style={{ display: "flex", fontSize: 120, fontWeight: 800, color: accent }}>
              {usd(exit!)}
            </div>
            <div style={{ display: "flex", fontSize: 34, color: "#e5e7eb", marginTop: 8 }}>
              {`${pct}% haircut, ${usd(lost)} lost to thin liquidity`}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 60, fontWeight: 700 }}>
            What would your Solana wallet really sell for?
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#6b7280" }}>
          <div style={{ display: "flex" }}>
            {tokens !== null ? `${Math.round(tokens)} tokens simulated` : "Simulated through real pools"}
          </div>
          <div style={{ display: "flex" }}>exitvalue.vercel.app · Data by CoinGecko API</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}