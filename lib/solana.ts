const RPC = process.env.SOLANA_RPC_URL!;
export const SOL_MINT = "So11111111111111111111111111111111111111112";

async function rpc(method: string, params: unknown[]) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}

export type Holding = { mint: string; amount: number };

export async function getHoldings(owner: string): Promise<Holding[]> {
  const programs = [
    "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
    "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
  ];
  const [sol, ...accts] = await Promise.all([
    rpc("getBalance", [owner]),
    ...programs.map((p) =>
      rpc("getTokenAccountsByOwner", [owner, { programId: p }, { encoding: "jsonParsed" }])
    ),
  ]);
  const map = new Map<string, number>();
  map.set(SOL_MINT, sol.value / 1e9);
  for (const a of accts) {
    for (const acc of a.value) {
      const info = acc.account.data.parsed.info;
      const amt = info.tokenAmount.uiAmount ?? 0;
      if (amt > 0) map.set(info.mint, (map.get(info.mint) ?? 0) + amt);
    }
  }
  return [...map].map(([mint, amount]) => ({ mint, amount }));
}