"use client";
import { useEffect, useMemo, useState } from "react";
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

// Add 2-3 real PUBLIC wallet addresses you tested yourself. Chips appear automatically.
const SAMPLES: { label: string; address: string }[] = [
  // { label: "Small-cap holder", address: "PASTE_ADDRESS_HERE" },
];

// After the Jupiter check, fill this and the comparison table appears.
const VALIDATION: { token: string; model: number; jupiter: number }[] = [
  // { token: "BONK", model: 1234.5, jupiter: 1201.2 },
];

const usd = (n: number | null | undefined) =>
  n == null ? "unknown" : "$" + n.toLocaleString(undefined, { maximumFractionDigits: 2 });
const short = (m: string) => m.slice(0, 4) + "…" + m.slice(-4);

const GRADE_BG: Record<string, string> = {
  A: "bg-emerald-500", B: "bg-lime-500", C: "bg-yellow-500", D: "bg-orange-500", F: "bg-red-500",
};
const GRADE_TEXT: Record<string, string> = {
  A: "Easy to sell", B: "Mostly easy", C: "Some friction", D: "Hard to sell", F: "Stuck",
};

function Grade({ g, big }: { g: string; big?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl font-bold text-black ${GRADE_BG[g]} ${
        big ? "h-16 w-16 text-4xl" : "h-7 w-7 text-sm"
      }`}
    >
      {g}
    </span>
  );
}

const card = "rounded-2xl border border-white/10 bg-white/[0.04]";

export default function Home() {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function run(addr: string) {
    const a = addr.trim();
    if (!a) return;
    setAddress(a); setLoading(true); setError(""); setData(null); setSelected(null);
    try {
      const res = await fetch("/api/report?address=" + encodeURIComponent(a));
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Something went wrong");
      setData(j as Report);
      window.history.replaceState(null, "", "?address=" + encodeURIComponent(a));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
    setLoading(false);
  }

  // Open a shared link like /?address=... and run it automatically
  useEffect(() => {
    const a = new URLSearchParams(window.location.search).get("address");
    if (a) run(a);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    const days =
      dayWeight > 0
        ? withDays.reduce((s, r) => s + r.exit!.daysToExit! * (r.value ?? 0), 0) / dayWeight
        : null;
    const grade = modeled.length ? gradeOf(haircut, days) : null;
    const leak = modeled
      .map((r) => ({ r, lost: (r.value ?? 0) - (r.exit?.exitValue ?? 0) }))
      .sort((a, b) => b.lost - a.lost)[0];
    return { rows, modeled, mark, exit, haircut, days, grade, leak };
  }, [data]);

  const sel = view?.rows.find((r) => r.mint === selected) ?? null;

  function copySummary() {
    if (!view || !data) return;
    const text =
      `ExitValue report for ${short(data.address)}: paper value ${usd(view.mark)}, ` +
      `exit value ${usd(view.exit)} (${view.haircut.toFixed(1)}% haircut), grade ${view.grade ?? "n/a"}. ` +
      `Data by CoinGecko API.`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0b0f17] text-slate-100">
      {/* background glow */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(60%_60%_at_50%_0%,rgba(52,211,153,0.16),transparent_70%)]" />

      {/* NAV */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0b0f17]/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5">
          <a href="#" className="flex items-center gap-2 text-lg font-bold tracking-tight">
           {/*  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-400 text-sm font-black text-black">
              E
            </span> */}
            ExitValue
          </a>
          <nav className="hidden gap-6 text-sm text-slate-400 sm:flex">
            <a className="hover:text-white" href="#why">Why it matters</a>
            <a className="hover:text-white" href="#how">How it works</a>
            <a className="hover:text-white" href="#math">The math</a>
            <a className="hover:text-white" href="#faq">FAQ</a>
          </nav>
          <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-400">
            Data by CoinGecko API
          </span>
        </div>
      </header>

      {/* HERO */}
      <section className="relative mx-auto max-w-5xl px-5 pb-12 pt-16 text-center">
        <span className="fade-up mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Read-only · No wallet connection · No sign-up
        </span>
        <h1 className="fade-up text-4xl font-bold tracking-tight sm:text-6xl">
          Your wallet says <span className="text-slate-500">it&apos;s worth a lot.</span>
          <br />
          Here&apos;s what you&apos;d <span className="text-emerald-400">actually get.</span>
        </h1>
        <p className="fade-up mx-auto mt-5 max-w-2xl text-lg text-slate-400">
          ExitValue simulates selling every token in a Solana wallet through its real liquidity pools, so
          you see the true exit price, how long it takes, and how risky each bag is.
        </p>

        <form
          onSubmit={(e) => { e.preventDefault(); run(address); }}
          className="fade-up mx-auto mt-8 flex max-w-2xl flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.05] p-2 sm:flex-row"
        >
          <input
            className="flex-1 rounded-xl bg-transparent px-4 py-3 text-base text-white outline-none placeholder:text-slate-500"
            placeholder="Paste any Solana wallet address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <button
            type="submit"
            disabled={loading || !address.trim()}
            className="rounded-xl bg-emerald-400 px-6 py-3 font-semibold text-black transition hover:bg-emerald-300 disabled:opacity-40"
          >
            {loading ? "Checking…" : "Check exit value"}
          </button>
        </form>

        {SAMPLES.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-slate-500">
            Try a sample:
            {SAMPLES.map((s) => (
              <button
                key={s.address}
                onClick={() => run(s.address)}
                className="rounded-full border border-white/10 px-3 py-1 text-slate-300 hover:border-emerald-400 hover:text-emerald-300"
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
        {error && (
          <p className="mx-auto mt-4 max-w-xl rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-300">
            {error}
          </p>
        )}
      </section>

      {/* PREVIEW (only before first search) */}
      {!view && !loading && (
        <section className="relative mx-auto max-w-3xl px-5 pb-16">
          <div className={`${card} p-6`}>
            <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
              <span>What a result looks like</span>
              <span className="rounded-full border border-white/10 px-2 py-0.5">
                Illustrative example, not live data
              </span>
            </div>
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-slate-400">Paper value</span><span>$12,400</span>
                </div>
                <div className="h-3 rounded-full bg-white/10"><div className="h-3 w-full rounded-full bg-slate-500" /></div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-slate-400">Exit value if sold today</span>
                  <span className="text-emerald-400">$7,900</span>
                </div>
                <div className="h-3 rounded-full bg-white/10"><div className="h-3 w-[64%] rounded-full bg-emerald-400" /></div>
              </div>
            </div>
            <p className="mt-4 text-sm text-slate-400">
              The gap is the price you pay for selling into thin liquidity. ExitValue measures it token by token.
            </p>
          </div>
        </section>
      )}

      {/* LOADING */}
      {loading && (
        <section className="relative mx-auto max-w-5xl px-5 pb-12">
          <div className="grid gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/5" />
            ))}
          </div>
          <p className="mt-3 text-center text-sm text-slate-500">
            Reading balances and pool depth. This can take up to ~15 seconds on the free data tier.
          </p>
        </section>
      )}

      {/* RESULTS */}
      {view && data && (
        <section className="relative mx-auto max-w-5xl px-5 pb-16">
          <div className="fade-up grid gap-3 sm:grid-cols-4">
            <div className={`${card} p-5`}>
              <div className="text-xs text-slate-400">Paper value</div>
              <div className="mt-1 text-2xl font-bold">{usd(view.mark)}</div>
            </div>
            <div className={`${card} p-5`}>
              <div className="text-xs text-slate-400">Exit value if sold today</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">{usd(view.exit)}</div>
            </div>
            <div className={`${card} p-5`}>
              <div className="text-xs text-slate-400">Haircut</div>
              <div className="mt-1 text-2xl font-bold text-red-400">{view.haircut.toFixed(1)}%</div>
            </div>
            <div className={`${card} flex items-center justify-between p-5`}>
              <div>
                <div className="text-xs text-slate-400">Wallet exit grade</div>
                <div className="mt-1 text-sm font-medium">
                  {view.grade ? GRADE_TEXT[view.grade] : "Not enough data"}
                </div>
                <div className="text-xs text-slate-500">
                  {view.days != null ? `~${view.days.toFixed(1)} days to exit` : "days unknown"}
                </div>
              </div>
              {view.grade ? <Grade g={view.grade} big /> : <span>–</span>}
            </div>
          </div>

          {/* paper vs exit bar */}
          <div className={`${card} mt-3 p-5`}>
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-slate-400">Paper value</span><span>{usd(view.mark)}</span>
                </div>
                <div className="h-3 rounded-full bg-white/10"><div className="h-3 w-full rounded-full bg-slate-500" /></div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-slate-400">Exit value</span>
                  <span className="text-emerald-400">{usd(view.exit)}</span>
                </div>
                <div className="h-3 rounded-full bg-white/10">
                  <div
                    className="h-3 rounded-full bg-emerald-400 transition-all duration-700"
                    style={{ width: `${view.mark > 0 ? Math.max(2, (view.exit / view.mark) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">
                Whole wallet marked at {usd(data.totalValue)}. {view.modeled.length} of {view.rows.length} tokens
                had enough pool data to model. The rest show &quot;unknown&quot; and are never guessed.
              </p>
              <button
                onClick={copySummary}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:border-emerald-400 hover:text-emerald-300"
              >
                {copied ? "Copied" : "Copy summary"}
              </button>
            </div>
          </div>

          {/* biggest leak */}
          {view.leak && view.leak.lost > 0 && (
            <div className="mt-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-5">
              <div className="text-xs uppercase tracking-wide text-red-300">Biggest leak</div>
              <p className="mt-1 text-slate-200">
                <b>{view.leak.r.symbol ?? short(view.leak.r.mint)}</b> loses the most if you sell today:
                about <b>{usd(view.leak.lost)}</b> of its {usd(view.leak.r.value)} paper value.
              </p>
            </div>
          )}

          {/* table */}
          <div className={`${card} mt-3 overflow-x-auto`}>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr>
                  <th className="p-3">Token</th><th className="p-3">Mark value</th>
                  <th className="p-3">Liquidity</th><th className="p-3">Exit value</th>
                  <th className="p-3">Haircut</th><th className="p-3">Days</th><th className="p-3">Grade</th>
                </tr>
              </thead>
              <tbody>
                {view.rows.map((r) => (
                  <tr
                    key={r.mint}
                    onClick={() => r.exit && setSelected(r.mint === selected ? null : r.mint)}
                    className={`border-t border-white/5 ${r.exit ? "cursor-pointer hover:bg-white/5" : "opacity-60"} ${
                      selected === r.mint ? "bg-white/5" : ""
                    }`}
                  >
                    <td className="p-3 font-medium">{r.symbol ?? short(r.mint)}</td>
                    <td className="p-3">{usd(r.value)}</td>
                    <td className="p-3">{usd(r.liquidityUsd)}</td>
                    <td className="p-3">{r.exit ? usd(r.exit.exitValue) : "unknown"}</td>
                    <td className="p-3">{r.exit ? r.exit.haircutPct.toFixed(1) + "%" : "unknown"}</td>
                    <td className="p-3">{r.exit?.daysToExit != null ? r.exit.daysToExit.toFixed(1) : "unknown"}</td>
                    <td className="p-3">{r.exit ? <Grade g={r.exit.grade} /> : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Tip: click a graded row for its exit curve and a plain-English summary.
          </p>

          {/* detail panel */}
          {sel && sel.exit && (
            <div className={`${card} fade-up mt-3 p-5`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-semibold">{sel.symbol ?? short(sel.mint)}: exit curve</h3>
                  <p className="mt-1 max-w-xl text-sm text-slate-400">
                    If you sold all {sel.amount.toLocaleString(undefined, { maximumFractionDigits: 2 })} today,
                    you&apos;d receive about <b className="text-slate-200">{usd(sel.exit.exitValue)}</b> instead of{" "}
                    {usd(sel.value)}.{" "}
                    {sel.exit.daysToExit != null
                      ? `Selling without pushing the price around would take about ${sel.exit.daysToExit.toFixed(1)} days.`
                      : "Daily volume is unknown, so time to exit can't be estimated."}
                  </p>
                </div>
                <Grade g={sel.exit.grade} big />
              </div>
              <svg viewBox="0 0 320 140" className="mt-4 w-full max-w-md">
                {exitCurve(sel.amount, sel.price, sel.liquidityUsd, sel.volume24hUsd).map((p, i) => {
                  const h = Math.min(100, p.haircutPct ?? 0) * 0.95;
                  const x = 15 + i * 60;
                  return (
                    <g key={p.fraction}>
                      <rect x={x} y={110 - h} width="40" height={Math.max(h, 1)} rx="4" fill="#34d399" />
                      <text x={x + 20} y={104 - h} textAnchor="middle" fontSize="10" fill="#cbd5e1">
                        {(p.haircutPct ?? 0).toFixed(0)}%
                      </text>
                      <text x={x + 20} y={128} textAnchor="middle" fontSize="10" fill="#64748b">
                        sell {Math.round(p.fraction * 100)}%
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="mt-3 grid gap-2 text-sm text-slate-400 sm:grid-cols-3">
                <div>Pool liquidity: <b className="text-slate-200">{usd(sel.liquidityUsd)}</b></div>
                <div>24h volume: <b className="text-slate-200">{usd(sel.volume24hUsd)}</b></div>
                <div>
                  Days at 10% of volume:{" "}
                  <b className="text-slate-200">{sel.exit.daysToExit?.toFixed(1) ?? "unknown"}</b>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* WHY IT MATTERS */}
      <section id="why" className="relative border-t border-white/10">
        <div className="mx-auto max-w-5xl px-5 py-16">
          <h2 className="text-3xl font-bold tracking-tight">Why a wallet balance can lie</h2>
          <p className="mt-2 max-w-2xl text-slate-400">
            Wallet apps multiply the price by how many tokens you hold. That assumes someone will buy all of
            them at that price. For small tokens, nobody will.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className={`${card} p-6`}>
              <div className="text-2xl">1</div>
              <h3 className="mt-2 font-semibold">The sticker price</h3>
              <p className="mt-1 text-sm text-slate-400">
                You hold 5 million tokens priced at $0.01. Your wallet says $50,000.
              </p>
            </div>
            <div className={`${card} p-6`}>
              <div className="text-2xl">2</div>
              <h3 className="mt-2 font-semibold">The thin pool</h3>
              <p className="mt-1 text-sm text-slate-400">
                The pools that trade this token only hold about $20,000 of buying power. Selling pushes the
                price down with every swap.
              </p>
            </div>
            <div className={`${card} p-6`}>
              <div className="text-2xl">3</div>
              <h3 className="mt-2 font-semibold">The real number</h3>
              <p className="mt-1 text-sm text-slate-400">
                Selling it all returns far less than $50,000. That gap is the haircut ExitValue shows you
                before you find out the hard way.
              </p>
            </div>
          </div>
          <div className={`${card} mt-4 p-6`}>
            <h3 className="font-semibold">Who is this for?</h3>
            <p className="mt-1 text-sm text-slate-400">
              Anyone holding small or new Solana tokens who wants an honest answer to one question: if I had to
              sell today, what would I really walk away with?
            </p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="relative border-t border-white/10">
        <div className="mx-auto max-w-5xl px-5 py-16">
          <h2 className="text-3xl font-bold tracking-tight">How it works</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              ["01", "Read the wallet", "We read the public token balances for any Solana address. Nothing is signed and nothing is connected."],
              ["02", "Pull real market depth", "CoinGecko onchain data gives each token's price, pool liquidity and 24h volume."],
              ["03", "Simulate the sale", "We model selling your whole position through those pools, including the swap fee, and measure the slippage."],
              ["04", "Grade the risk", "You get exit value, haircut, days to exit at 10% of daily volume, and an A to F grade."],
            ].map(([n, t, d]) => (
              <div key={n} className={`${card} p-6`}>
                <div className="text-sm text-emerald-400">{n}</div>
                <h3 className="mt-1 text-lg font-semibold">{t}</h3>
                <p className="mt-1 text-slate-400">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* THE MATH */}
      <section id="math" className="relative border-t border-white/10">
        <div className="mx-auto max-w-5xl px-5 py-16">
          <h2 className="text-3xl font-bold tracking-tight">Check the math yourself</h2>
          <p className="mt-2 max-w-2xl text-slate-400">
            Every number on this page comes from rules we publish. No hidden scoring.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className={`${card} p-6 text-sm text-slate-400`}>
              <h3 className="mb-2 font-semibold text-slate-100">The model</h3>
              <p>
                A token&apos;s pools are treated as one constant-product pool. Selling <i>a</i> tokens returns
                out = Q·a′ / (B + a′), where a′ is a after the 0.25% fee, B the token reserve and Q the USD
                reserve. Haircut = 1 − exit value ÷ mark value.
              </p>
              <p className="mt-2">
                Days to exit assumes you sell 10% of 24h volume per day. This is an estimate. Concentrated-liquidity
                pools can differ, which is why we compare against real Jupiter quotes.
              </p>
            </div>
            <div className={`${card} p-6 text-sm text-slate-400`}>
              <h3 className="mb-2 font-semibold text-slate-100">Grades</h3>
              <ul className="space-y-1.5">
                <li><b className="text-emerald-400">A</b> haircut under 5% and 1 day or less</li>
                <li><b className="text-lime-400">B</b> under 15% and 3 days or less</li>
                <li><b className="text-yellow-400">C</b> under 30% and 7 days or less</li>
                <li><b className="text-orange-400">D</b> under 50%</li>
                <li><b className="text-red-400">F</b> anything worse</li>
              </ul>
            </div>
          </div>

          {VALIDATION.length > 0 && (
            <div className={`${card} mt-4 overflow-x-auto`}>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr>
                    <th className="p-3">Token</th><th className="p-3">Our estimate</th>
                    <th className="p-3">Jupiter quote</th><th className="p-3">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {VALIDATION.map((v) => (
                    <tr key={v.token} className="border-t border-white/5">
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
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="relative border-t border-white/10">
        <div className="mx-auto max-w-3xl px-5 py-16">
          <h2 className="text-3xl font-bold tracking-tight">FAQ</h2>
          <div className="mt-6 space-y-3">
            {[
              ["Do I need to connect my wallet?", "No. Paste any public address. ExitValue only reads public data, never asks for signatures and cannot move funds."],
              ["Is the exit value exact?", "No. It is a model-based estimate from pool liquidity. It is most reliable for standard pools and can differ for concentrated-liquidity pools."],
              ["Why do some tokens say unknown?", "When a token has no usable price or pool data we show unknown instead of inventing a number."],
              ["Is this financial advice?", "No. It is a risk visualization tool. Always check live quotes before you trade."],
            ].map(([q, a]) => (
              <details key={q} className={`${card} p-4`}>
                <summary className="cursor-pointer font-medium">{q}</summary>
                <p className="mt-2 text-slate-400">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="relative border-t border-white/10 py-8 text-center text-xs text-slate-500">
        ExitValue · Built for the Long Tail hackathon · Data by CoinGecko API
      </footer>
    </div>
  );
}