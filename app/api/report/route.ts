import { NextResponse } from "next/server";
import { getHoldings } from "@/lib/solana";
import { cg, usingKey } from "@/lib/cg";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function GET(req: Request) {
  const address = new URL(req.url).searchParams.get("address")?.trim() ?? "";
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
    return NextResponse.json({ error: "Invalid Solana address" }, { status: 400 });
  }
  try {
    const holdings = await getHoldings(address);

    // prices in chunks of 30
    const prices: Record<string, number | null> = {};
    for (let i = 0; i < holdings.length; i += 30) {
      const chunk = holdings.slice(i, i + 30).map((h) => h.mint);
      try {
        const j = await cg(`/simple/networks/solana/token_price/${chunk.join(",")}`);
        const tp = j?.data?.attributes?.token_prices ?? {};
        for (const m of chunk) prices[m] = tp[m] != null ? Number(tp[m]) : null;
      } catch {
        for (const m of chunk) prices[m] = null;
      }
    }

    const rows = holdings
      .map((h) => {
        const price = prices[h.mint] ?? null;
        return {
          mint: h.mint,
          amount: h.amount,
          price,
          value: price != null ? price * h.amount : null,
          symbol: null as string | null,
          liquidityUsd: null as number | null,
          volume24hUsd: null as number | null,
        };
      })
      .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));

    // pool info for the top tokens only (keeps us inside rate limits)
    const limit = usingKey ? 10 : 6;
    let n = 0;
    for (const r of rows) {
      if (r.value == null || n >= limit) continue;
      n++;
      try {
        const p = await cg(`/networks/solana/tokens/${r.mint}/pools?page=1`);
        const pools = p?.data ?? [];
        r.liquidityUsd = pools.reduce(
          (s: number, x: any) => s + Number(x.attributes?.reserve_in_usd ?? 0), 0);
        r.volume24hUsd = pools.reduce(
          (s: number, x: any) => s + Number(x.attributes?.volume_usd?.h24 ?? 0), 0);
        r.symbol = pools[0]?.attributes?.name?.split(" / ")[0] ?? null;
      } catch {}
      if (!usingKey) await sleep(2200);
    }

    const totalValue = rows.reduce((s, r) => s + (r.value ?? 0), 0);
    return NextResponse.json({ address, usingKey, totalValue, rows });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}