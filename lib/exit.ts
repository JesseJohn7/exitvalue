export type Exit = {
  exitValue: number;
  haircutPct: number;
  daysToExit: number | null;
  grade: "A" | "B" | "C" | "D" | "F";
};

const FEE = 0.0025; // 0.25% swap fee assumption, shown in the UI

export function gradeOf(haircutPct: number, days: number | null): Exit["grade"] {
  const d = days ?? 999;
  if (haircutPct < 5 && d <= 1) return "A";
  if (haircutPct < 15 && d <= 3) return "B";
  if (haircutPct < 30 && d <= 7) return "C";
  if (haircutPct < 50) return "D";
  return "F";
}

// Treats all of the token's pools as one constant-product pool.
// Estimate only: concentrated-liquidity pools can differ, which is why we check Jupiter next.
export function computeExit(
  amount: number,
  price: number | null,
  liquidityUsd: number | null,
  volume24hUsd: number | null
): Exit | null {
  if (!price || !liquidityUsd || liquidityUsd <= 0) return null;
  const mark = amount * price;
  if (mark <= 0) return null;
  const quoteReserve = liquidityUsd / 2; // half of pool value sits on the USD side
  const baseReserve = quoteReserve / price;
  const aIn = amount * (1 - FEE);
  const exitValue = Math.min(mark, (quoteReserve * aIn) / (baseReserve + aIn));
  const haircutPct = (1 - exitValue / mark) * 100;
  const daysToExit =
    volume24hUsd && volume24hUsd > 0 ? mark / (0.1 * volume24hUsd) : null;
  return { exitValue, haircutPct, daysToExit, grade: gradeOf(haircutPct, daysToExit) };
}

// How much of the position you sell vs the haircut you take (same pool depth)
export function exitCurve(
  amount: number,
  price: number | null,
  liquidityUsd: number | null,
  volume24hUsd: number | null
) {
  return [0.1, 0.25, 0.5, 0.75, 1].map((f) => {
    const e = computeExit(amount * f, price, liquidityUsd, volume24hUsd);
    return { fraction: f, haircutPct: e ? e.haircutPct : null };
  });
}