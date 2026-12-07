const KEY = process.env.COINGECKO_API_KEY;
export const usingKey = !!KEY;

// With a key: CoinGecko Pro onchain API. Without: free public endpoint.
const BASE = KEY
  ? "https://pro-api.coingecko.com/api/v3/onchain"
  : "https://api.geckoterminal.com/api/v2";

export async function cg(path: string) {
  const res = await fetch(BASE + path, {
    headers: KEY
      ? { "x-cg-pro-api-key": KEY, accept: "application/json" }
      : { accept: "application/json;version=20230302" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`CoinGecko ${res.status} for ${path}`);
  return res.json();
}