/**
 * ExitValue sale simulator.
 *
 * Each pool is modelled as a constant-product pool (x * y = k).
 * A sale is split across pools by always sending the next small slice
 * to the pool that currently pays the most for it. With constant-product
 * pools this converges on the optimal split (equal marginal price).
 */

export type Pool = {
  /** Token-side reserve, in tokens (B) */
  tokenReserve: number;
  /** Quote-side reserve, in USD (Q) */
  usdReserve: number;
  /** Swap fee as a fraction, e.g. 0.0025 for 0.25% */
  fee?: number;
  /** Optional label, e.g. pool address */
  id?: string;
};

export type Grade = "A" | "B" | "C" | "D" | "F";

export type ExitResult = {
  paperValue: number;
  exitValue: number;
  /** 0..1, where 0.3 means you lose 30% versus paper value */
  haircut: number;
  /** Days to sell the whole position at `volumeShare` of 24h volume. Infinity if no volume. */
  daysToExit: number;
  grade: Grade;
  /** Tokens routed to each pool, same order as the input pools */
  allocation: number[];
};

export const DEFAULT_FEE = 0.0025;
export const DEFAULT_VOLUME_SHARE = 0.1;

/** USD received for selling `amount` tokens into one pool. */
export function swapOut(pool: Pool, amount: number): number {
  if (amount <= 0) return 0;
  const fee = pool.fee ?? DEFAULT_FEE;
  const a = amount * (1 - fee);
  return (pool.usdReserve * a) / (pool.tokenReserve + a);
}

/**
 * Build a pool from CoinGecko-style data. CoinGecko reports total pool
 * liquidity in USD (both sides). For a balanced constant-product pool,
 * the USD side is half of that, and the token side is that half divided
 * by the pool's token price.
 */
export function poolFromLiquidity(
  reserveInUsd: number,
  tokenPriceUsd: number,
  fee = DEFAULT_FEE,
  id?: string
): Pool | null {
  if (!(reserveInUsd > 0) || !(tokenPriceUsd > 0)) return null;
  const usdReserve = reserveInUsd / 2;
  return { usdReserve, tokenReserve: usdReserve / tokenPriceUsd, fee, id };
}

/** Split `amount` across pools and return the total USD out plus the split. */
export function routeSale(
  pools: Pool[],
  amount: number,
  slices = 400
): { out: number; allocation: number[] } {
  const allocation = pools.map(() => 0);
  if (amount <= 0 || pools.length === 0) return { out: 0, allocation };

  const slice = amount / slices;
  // Work on copies so callers' pools are never mutated.
  const state = pools.map((p) => ({ ...p }));
  let out = 0;

  for (let i = 0; i < slices; i++) {
    let best = -1;
    let bestOut = -1;
    for (let j = 0; j < state.length; j++) {
      const o = swapOut(state[j], slice);
      if (o > bestOut) {
        bestOut = o;
        best = j;
      }
    }
    const fee = state[best].fee ?? DEFAULT_FEE;
    const a = slice * (1 - fee);
    state[best].tokenReserve += a; // fee stays in the pool, as on a real AMM
    state[best].usdReserve -= bestOut;
    allocation[best] += slice;
    out += bestOut;
  }
  return { out, allocation };
}

export function gradeFor(haircut: number, daysToExit: number): Grade {
  if (haircut < 0.05 && daysToExit <= 1) return "A";
  if (haircut < 0.15 && daysToExit <= 3) return "B";
  if (haircut < 0.3 && daysToExit <= 7) return "C";
  if (haircut < 0.5) return "D";
  return "F";
}

export function simulateExit(input: {
  amount: number;
  priceUsd: number;
  pools: Pool[];
  volume24hUsd: number;
  volumeShare?: number;
}): ExitResult | null {
  const { amount, priceUsd, pools, volume24hUsd } = input;
  const share = input.volumeShare ?? DEFAULT_VOLUME_SHARE;
  if (!(amount > 0) || !(priceUsd > 0) || pools.length === 0) return null;

  const paperValue = amount * priceUsd;
  const { out, allocation } = routeSale(pools, amount);
  const haircut = Math.min(1, Math.max(0, 1 - out / paperValue));
  const dailyCapacity = volume24hUsd * share;
  const daysToExit = dailyCapacity > 0 ? paperValue / dailyCapacity : Infinity;

  return {
    paperValue,
    exitValue: out,
    haircut,
    daysToExit,
    grade: gradeFor(haircut, daysToExit),
    allocation,
  };
}