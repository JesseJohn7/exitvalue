import { NextResponse } from "next/server";
import { getHoldings } from "@/lib/solana";
import { cg, usingKey } from "@/lib/cg";

// Free-tier CoinGecko calls are throttled with sleeps, so allow a longer run.
export const maxDuration = 60;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Same wallet searched again within a minute reuses the result and saves API calls.
const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

type Pool = {
  attributes?: {
    name?: string;
    reserve_in_usd?: string | number;
    volume_usd?: { h24?: string | number };
  };
};

type Row = {
  mint: string;
  amount: number;
  price: number | null;
  value: number | null;
  symbol: string | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  // true only when pool data was loaded successfully for this token
  analyzed: boolean;
};

async function loadPoolInfo(mint: string) {
  const p = await cg(`/networks/solana/tokens/${mint}/pools?page=1`);
  const pools: Pool[] = p?.data ?? [];
  return {
    liquidityUsd: pools.reduce(
      (s, x) => s + Number(x.attributes?.reserve_in_usd ?? 0),
      0
    ),
    volume24hUsd: pools.reduce(
      (s, x) => s + Number(x.attributes?.volume_usd?.h24 ?? 0),
      0
    ),
    symbol: pools[0]?.attributes?.name?.split(" / ")[0] ?? null,
  };
}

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

    const rows: Row[] = holdings
      .map((h) => {
        const price = prices[h.mint] ?? null;
        return {
          mint: h.mint,
          amount: h.amount,
          price,
          value: price != null ? price * h.amount : null,
          symbol: null,
          liquidityUsd: null,
          volume24hUsd: null,
          analyzed: false,
        };
      })
      .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));

    // pool info for the top priced tokens only (keeps us inside rate limits)
    const candidates = rows
      .filter((r) => r.value != null)
      .slice(0, usingKey ? 10 : 6);

    if (usingKey) {
      // With a key we can fetch in small parallel batches.
      for (let i = 0; i < candidates.length; i += 5) {
        const batch = candidates.slice(i, i + 5);
        const results = await Promise.allSettled(
          batch.map((r) => loadPoolInfo(r.mint))
        );
        results.forEach((res, idx) => {
          if (res.status === "fulfilled") {
            Object.assign(batch[idx], res.value, { analyzed: true });
          }
        });
      }
    } else {
      // Without a key we go one at a time and pause between calls.
      for (let i = 0; i < candidates.length; i++) {
        try {
          const info = await loadPoolInfo(candidates[i].mint);
          Object.assign(candidates[i], info, { analyzed: true });
        } catch {
          // leave this token as not analyzed
        }
        if (i < candidates.length - 1) await sleep(2200);
      }
    }

    const totalValue = rows.reduce((s, r) => s + (r.value ?? 0), 0);

    return NextResponse.json(
      {
        address,
        usingKey,
        totalValue,
        totalTokens: rows.length,
        analyzedCount: rows.filter((r) => r.analyzed).length,
        rows,
      },
      { headers: CACHE_HEADERS }
    );
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Something went wrong";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}