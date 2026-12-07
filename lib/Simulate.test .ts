import { describe, it, expect } from "vitest";
import {
  swapOut,
  routeSale,
  gradeFor,
  poolFromLiquidity,
  simulateExit,
} from "./simulate";

describe("swapOut", () => {
  it("matches the closed form out = Q*a'/(B+a')", () => {
    // 5M tokens into a pool with $20k USD side and 2M tokens (price $0.01)
    const pool = { tokenReserve: 2_000_000, usdReserve: 20_000, fee: 0.0025 };
    const a = 5_000_000 * (1 - 0.0025);
    const expected = (20_000 * a) / (2_000_000 + a);
    expect(swapOut(pool, 5_000_000)).toBeCloseTo(expected, 6);
    expect(swapOut(pool, 5_000_000)).toBeLessThan(50_000 * 0.4); // far below the $50k sticker
  });
  it("returns 0 for zero or negative amounts", () => {
    expect(swapOut({ tokenReserve: 1, usdReserve: 1 }, 0)).toBe(0);
    expect(swapOut({ tokenReserve: 1, usdReserve: 1 }, -5)).toBe(0);
  });
});

describe("routeSale", () => {
  it("splitting across two identical pools beats one pool", () => {
    const p = { tokenReserve: 1_000_000, usdReserve: 10_000, fee: 0.0025 };
    const one = routeSale([p], 500_000).out;
    const two = routeSale([p, { ...p }], 500_000).out;
    expect(two).toBeGreaterThan(one);
  });
  it("splits roughly evenly across identical pools", () => {
    const p = { tokenReserve: 1_000_000, usdReserve: 10_000 };
    const { allocation } = routeSale([p, { ...p }], 400_000);
    expect(allocation[0] / 400_000).toBeGreaterThan(0.45);
    expect(allocation[0] / 400_000).toBeLessThan(0.55);
  });
  it("sends more to the deeper pool", () => {
    const deep = { tokenReserve: 4_000_000, usdReserve: 40_000 };
    const thin = { tokenReserve: 1_000_000, usdReserve: 10_000 };
    const { allocation } = routeSale([deep, thin], 500_000);
    expect(allocation[0]).toBeGreaterThan(allocation[1]);
  });
  it("never mutates the input pools", () => {
    const p = { tokenReserve: 1_000_000, usdReserve: 10_000 };
    routeSale([p], 100_000);
    expect(p.tokenReserve).toBe(1_000_000);
    expect(p.usdReserve).toBe(10_000);
  });
  it("total output never exceeds the USD reserves", () => {
    const p = { tokenReserve: 1_000, usdReserve: 100 };
    expect(routeSale([p], 1e12).out).toBeLessThan(100);
  });
});

describe("poolFromLiquidity", () => {
  it("halves total liquidity and derives the token side from price", () => {
    const p = poolFromLiquidity(40_000, 0.01)!;
    expect(p.usdReserve).toBe(20_000);
    expect(p.tokenReserve).toBe(2_000_000);
  });
  it("rejects missing data instead of guessing", () => {
    expect(poolFromLiquidity(0, 1)).toBeNull();
    expect(poolFromLiquidity(1000, 0)).toBeNull();
  });
});

describe("gradeFor", () => {
  it("follows the published grade table", () => {
    expect(gradeFor(0.04, 1)).toBe("A");
    expect(gradeFor(0.04, 2)).toBe("B");
    expect(gradeFor(0.14, 3)).toBe("B");
    expect(gradeFor(0.29, 7)).toBe("C");
    expect(gradeFor(0.3, 1)).toBe("D");
    expect(gradeFor(0.49, 100)).toBe("D");
    expect(gradeFor(0.5, 0)).toBe("F");
  });
});

describe("simulateExit", () => {
  it("reproduces the landing-page example (5M tokens at $0.01, thin pool)", () => {
    const pool = poolFromLiquidity(40_000, 0.01)!;
    const r = simulateExit({
      amount: 5_000_000,
      priceUsd: 0.01,
      pools: [pool],
      volume24hUsd: 100_000,
    })!;
    expect(r.paperValue).toBeCloseTo(50_000, 6);
    expect(r.exitValue).toBeLessThan(20_000);
    expect(r.haircut).toBeGreaterThan(0.6);
    expect(r.grade).toBe("F");
  });
  it("returns null with no pools or no price (shown as unknown)", () => {
    expect(simulateExit({ amount: 1, priceUsd: 1, pools: [], volume24hUsd: 1 })).toBeNull();
    expect(simulateExit({ amount: 1, priceUsd: 0, pools: [{ tokenReserve: 1, usdReserve: 1 }], volume24hUsd: 1 })).toBeNull();
  });
  it("gives Infinity days when there is no volume", () => {
    const r = simulateExit({ amount: 10, priceUsd: 1, pools: [{ tokenReserve: 1e6, usdReserve: 1e6 }], volume24hUsd: 0 })!;
    expect(r.daysToExit).toBe(Infinity);
  });
});