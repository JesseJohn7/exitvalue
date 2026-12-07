"use client";
import { useMemo, useState } from "react";
import { computeExit, exitCurve, gradeOf } from "@/lib/exit";

type Row = {
  mint: string;
  amount: number;
  price: number | null;
  value: number | null;
  symbol: string | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
};
type Report = { address: string; usingKey: boolean; totalValue: number; rows: Row[] };

// Add 2-3 real PUBLIC wallet addresses you have tested yourself. Chips appear automatically.
const SAMPLES: { label: string; address: string }[] = [
  // { label: "Small-cap holder", address: "PASTE_ADDRESS_HERE" },
];

// After you run the Jupiter check, fill this in and the "Proof" section appears.
const VALIDATION: { token: string; model: number; jupiter: number }[] = [
  // { token: "BONK", model: 1234.5, jupiter: 1201.2 },
];

const usd = (n: number | null | undefined) =>
  n == null ? "unknown" : "$" + n.toLocaleString(undefined, { maximumFractionDigits: 2 });
const short = (m: string) => m.slice(0, 4) + "…" + m.slice(-4);

const GRADE: Record<string, string> = {
  A: "bg-emerald-600", B: "bg-lime-600", C: "bg-yellow-500", D: "bg-orange-500", F: "bg-red-600",
};

function GradeBadge({ g, big }: { g: string; big?: boolean }) {
  return (
    <span className={`inline-flex items-center justify-center rounded-lg font-bold text-white ${GRADE[g]} ${big ? "h-14 w-14 text-3xl" : "h-7 w-7 text-sm"}`}>
      {g}
    </span>
  );
}

export default function Home() {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  async function run(addr: string) {
    const a = addr.trim();
    if (!a) return;
    setAddress(a); setLoading(true); setError(""); setData(null); setSelected(null);
    try {
      const res = await fetch("/api/report?address=" + encodeURIComponent(a));
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Something went wrong");
      setData(j as Report);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
    setLoading(false);
  }

  const view = useMemo(() => {
    if (!data) return null;
    const rows = data.rows.map((r) => ({
      ...r,
      exit: computeExit(r.amount, r.price, r.liquidityUsd, r.volume24hUsd),
    }));
    const modeled = rows.filter((r) => r.exit);
    const mark = modeled.reduce((s, r) => s + (r.value ?? 0), 0);
    const exit = modeled.reduce((s, r) => s + (r.exit?.exitValue ?? 0), 0);
    const haircut = mark > 0 ? (1 - exit / mark) * 100 : 0;
    const withDays = modeled.filter((r) => r.exit?.daysToExit != null);
    const dayWeight = withDays.reduce((s, r) => s + (r.value ?? 0), 0);
    const days = dayWeight > 0
      ? withDays.reduce((s, r) => s + (r.exit!.daysToExit! * (r.value ?? 0)), 0) / dayWeight
      : null;
    const grade = modeled.length ? gradeOf(haircut, days) : null;
    return { rows, modeled, mark, exit, haircut, days, grade };
  }, [data]);

  const sel = view?.rows.find((r) => r.mint === selected) ?? null;

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      {/* NAV */}
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <a href="#" className="text-lg font-bold tracking-tight">ExitValue</a>
          <nav className="hidden gap-6 text-sm text-neutral-600 sm:flex">
            <a href="#how">How it works</a>
            <a href="#math">The math</a>
            <a href="#faq">FAQ</a>
          </nav>
          <span className="rounded-full border border-neutral-200 px-3 py-1 text-xs text-neutral-600">
            Data by CoinGecko API
          </span>
        </div>
      </header>

      {/* HERO */}
      <section className="mx-auto max-w-5xl px-5 pb-10 pt-16 text-center">
        <span className="mb-5 inline-block rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-600">
          Read-only · No wallet connection · No sign-up
        </span>
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
          Your wallet says <span className="text-neutral-400">$12,400.</span><br />
          You&apos;d actually get <span className="text-red-600">$7,900.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-neutral-600">
          ExitValue simulates selling every token in a Solana wallet through its real liquidity pools,
          so you see the price you&apos;d truly get, how long exiting takes, and how risky each bag is.
        </p>

        <form
          onSubmit={(e) => { e.preventDefault(); run(address); }}
          className="mx-auto mt-8 flex max-w-2xl flex-col gap-2 sm:flex-row"
        >
          <input
            className="flex-1 rounded-xl border border-neutral-300 px-4 py-3 text-base outline-none focus:border-black"
            placeholder="Paste any Solana wallet address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <button
            type="submit"
            disabled={loading || !address.trim()}
            className="rounded-xl bg-black px-6 py-3 font-medium text-white disabled:opacity-40"
          >
            {loading ? "Checking…" : "Check exit value"}
          </button>
        </form>

        {SAMPLES.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-neutral-500">
            Try a sample:
            {SAMPLES.map((s) => (
              <button key={s.address} onClick={() => run(s.address)}
                className="rounded-full border border-neutral-200 px-3 py-1 hover:border-black hover:text-black">
                {s.label}
              </button>
            ))}
          </div>
        )}
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </section>

      {/* LOADING */}
      {loading && (
        <section className="mx-auto max-w-5xl px-5 pb-10">
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-neutral-100" />
            ))}
          </div>
          <p className="mt-3 text-center text-sm text-neutral-500">
            Reading balances and pool depth. This can take up to ~15 seconds on the free data tier.
          </p>
        </section>
      )}

      {/* RESULTS */}
      {view && (
        <section className="mx-auto max-w-5xl px-5 pb-16">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-neutral-200 p-5">
              <div className="text-xs text-neutral-500">Paper value</div>
              <div className="mt-1 text-2xl font-bold">{usd(view.mark)}</div>
            </div>
            <div className="rounded-2xl border border-neutral-200 p-5">
              <div className="text-xs text-neutral-500">Exit value if sold today</div>
              <div className="mt-1 text-2xl font-bold">{usd(view.exit)}</div>
            </div>
            <div className="rounded-2xl border border-neutral-200 p-5">
              <div className="text-xs text-neutral-500">Haircut</div>
              <div className="mt-1 text-2xl font-bold text-red-600">{view.haircut.toFixed(1)}%</div>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-neutral-200 p-5">
              <div>
                <div className="text-xs text-neutral-500">Wallet exit grade</div>
                <div className="mt-1 text-xs text-neutral-500">
                  {view.days != null ? `~${view.days.toFixed(1)} days to exit` : "days unknown"}
                </div>
              </div>
              {view.grade ? <GradeBadge g={view.grade} big /> : <span>–</span>}
            </div>
          </div>
          <p className="mt-3 text-xs text-neutral-500">
            Whole wallet marked at {usd(data!.totalValue)}. {view.modeled.length} of {view.rows.length} tokens
            had enough pool data to model. The rest show &quot;unknown&quot; and are never guessed.
          </p>

          <div className="mt-6 overflow-x-auto rounded-2xl border border-neutral-200">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
                <tr>
                  <th className="p-3">Token</th><th className="p-3">Mark value</th>
                  <th className="p-3">Liquidity</th><th className="p-3">Exit value</th>
                  <th className="p-3">Haircut</th><th className="p-3">Days</th><th className="p-3">Grade</th>
                </tr>
              </thead>
              <tbody>
                {view.rows.map((r) => (
                  <tr key={r.mint}
                    onClick={() => r.exit && setSelected(r.mint === selected ? null : r.mint)}
                    className={`border-t border-neutral-100 ${r.exit ? "cursor-pointer hover:bg-neutral-50" : ""} ${selected === r.mint ? "bg-neutral-50" : ""}`}>
                    <td className="p-3 font-medium">{r.symbol ?? short(r.mint)}</td>
                    <td className="p-3">{usd(r.value)}</td>
                    <td className="p-3">{usd(r.liquidityUsd)}</td>
                    <td className="p-3">{r.exit ? usd(r.exit.exitValue) : "unknown"}</td>
                    <td className="p-3">{r.exit ? r.exit.haircutPct.toFixed(1) + "%" : "unknown"}</td>
                    <td className="p-3">{r.exit?.daysToExit != null ? r.exit.daysToExit.toFixed(1) : "unknown"}</td>
                    <td className="p-3">{r.exit ? <GradeBadge g={r.exit.grade} /> : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-neutral-500">Tip: click a graded row to see its exit curve.</p>

          {sel && sel.exit && (
            <div className="mt-4 rounded-2xl border border-neutral-200 p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold">{sel.symbol ?? short(sel.mint)} exit curve</h3>
                  <p className="text-sm text-neutral-500">
                    The more you sell at once, the more the price drops against you.
                  </p>
                </div>
                <GradeBadge g={sel.exit.grade} big />
              </div>
              <svg viewBox="0 0 320 140" className="mt-4 w-full max-w-md">
                {exitCurve(sel.amount, sel.price, sel.liquidityUsd, sel.volume24hUsd).map((p, i) => {
                  const h = Math.min(100, p.haircutPct ?? 0) * 0.95;
                  const x = 15 + i * 60;
                  return (
                    <g key={p.fraction}>
                      <rect x={x} y={110 - h} width="40" height={h} rx="4" className="fill-neutral-900" />
                      <text x={x + 20} y={104 - h} textAnchor="middle" fontSize="10" className="fill-neutral-700">
                        {(p.haircutPct ?? 0).toFixed(0)}%
                      </text>
                      <text x={x + 20} y={128} textAnchor="middle" fontSize="10" className="fill-neutral-500">
                        sell {Math.round(p.fraction * 100)}%
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="mt-3 grid gap-2 text-sm text-neutral-600 sm:grid-cols-3">
                <div>Pool liquidity: <b>{usd(sel.liquidityUsd)}</b></div>
                <div>24h volume: <b>{usd(sel.volume24hUsd)}</b></div>
                <div>Days at 10% of volume: <b>{sel.exit.daysToExit?.toFixed(1) ?? "unknown"}</b></div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* HOW IT WORKS */}
      <section id="how" className="border-t border-neutral-200 bg-neutral-50">
        <div className="mx-auto max-w-5xl px-5 py-16">
          <h2 className="text-3xl font-bold tracking-tight">How it works</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {[
              ["01", "Read the wallet", "We read the public token balances for any Solana address. Nothing is signed and nothing is connected."],
              ["02", "Pull real market depth", "CoinGecko onchain data gives each token's price, pool liquidity and 24h volume."],
              ["03", "Simulate the sale", "We model selling your whole position through those pools, including the swap fee, and measure the slippage."],
              ["04", "Grade the risk", "You get exit value, haircut, days to exit at 10% of daily volume, and an A to F grade."],
            ].map(([n, t, d]) => (
              <div key={n} className="rounded-2xl bg-white p-6 shadow-sm">
                <div className="text-sm text-neutral-400">{n}</div>
                <h3 className="mt-1 text-lg font-semibold">{t}</h3>
                <p className="mt-1 text-neutral-600">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* THE MATH */}
      <section id="math" className="mx-auto max-w-5xl px-5 py-16">
        <h2 className="text-3xl font-bold tracking-tight">Check the math yourself</h2>
        <p className="mt-2 max-w-2xl text-neutral-600">
          Every number on this page comes from rules we publish. No hidden scoring.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-neutral-200 p-6 text-sm text-neutral-700">
            <h3 className="mb-2 font-semibold text-neutral-900">The model</h3>
            <p>A token&apos;s pools are treated as one constant-product pool. Selling <i>a</i> tokens returns
              out = Q·a′ / (B + a′), where a′ is a after the 0.25% fee, B the token reserve and Q the USD reserve.
              Haircut = 1 − exit value ÷ mark value.</p>
            <p className="mt-2">Days to exit assumes you sell 10% of 24h volume per day. This is an estimate.
              Concentrated-liquidity pools can differ, which is why we compare against real Jupiter quotes.</p>
          </div>
          <div className="rounded-2xl border border-neutral-200 p-6 text-sm text-neutral-700">
            <h3 className="mb-2 font-semibold text-neutral-900">Grades</h3>
            <ul className="space-y-1">
              <li><b>A</b> haircut under 5% and 1 day or less</li>
              <li><b>B</b> under 15% and 3 days or less</li>
              <li><b>C</b> under 30% and 7 days or less</li>
              <li><b>D</b> under 50%</li>
              <li><b>F</b> anything worse</li>
            </ul>
          </div>
        </div>

        {VALIDATION.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-neutral-200">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
                <tr><th className="p-3">Token</th><th className="p-3">Our estimate</th><th className="p-3">Jupiter quote</th><th className="p-3">Difference</th></tr>
              </thead>
              <tbody>
                {VALIDATION.map((v) => (
                  <tr key={v.token} className="border-t border-neutral-100">
                    <td className="p-3">{v.token}</td>
                    <td className="p-3">{usd(v.model)}</td>
                    <td className="p-3">{usd(v.jupiter)}</td>
                    <td className="p-3">{(((v.model - v.jupiter) / v.jupiter) * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-neutral-200 bg-neutral-50">
        <div className="mx-auto max-w-3xl px-5 py-16">
          <h2 className="text-3xl font-bold tracking-tight">FAQ</h2>
          <div className="mt-6 space-y-3">
            {[
              ["Do I need to connect my wallet?", "No. Paste any public address. ExitValue only reads public data, never asks for signatures and cannot move funds."],
              ["Is the exit value exact?", "No. It is a model-based estimate from pool liquidity. It is most reliable for standard pools and can differ for concentrated-liquidity pools."],
              ["Why do some tokens say unknown?", "When a token has no usable price or pool data we show unknown instead of inventing a number."],
              ["Is this financial advice?", "No. It is a risk visualization tool. Always check live quotes before you trade."],
            ].map(([q, a]) => (
              <details key={q} className="rounded-xl bg-white p-4 shadow-sm">
                <summary className="cursor-pointer font-medium">{q}</summary>
                <p className="mt-2 text-neutral-600">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-neutral-200 py-8 text-center text-xs text-neutral-500">
        ExitValue · Built for the Long Tail hackathon · Data by CoinGecko API
      </footer>
    </div>
  );
}