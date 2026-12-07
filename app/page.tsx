"use client";
import { useState } from "react";

const usd = (n: number | null) =>
  n == null ? "unknown" : "$" + n.toLocaleString(undefined, { maximumFractionDigits: 2 });
const short = (m: string) => m.slice(0, 4) + "…" + m.slice(-4);

export default function Home() {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  async function check() {
    setLoading(true); setError(""); setData(null);
    try {
      const res = await fetch("/api/report?address=" + encodeURIComponent(address));
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setData(j);
    } catch (e: any) { setError(e.message); }
    setLoading(false);
  }

  return (
    <main className="max-w-4xl mx-auto p-6">
      <h1 className="text-3xl font-bold">ExitValue</h1>
      <p className="text-gray-500 mb-6">What your Solana wallet is really worth if you sold today.</p>
      <div className="flex gap-2 mb-4">
        <input className="flex-1 border rounded p-2 text-black" placeholder="Paste a Solana wallet address"
          value={address} onChange={(e) => setAddress(e.target.value)} />
        <button className="bg-black text-white rounded px-4 disabled:opacity-50"
          onClick={check} disabled={loading || !address}>
          {loading ? "Checking…" : "Check"}
        </button>
      </div>
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <>
          <p className="mb-2">Marked value: <b>{usd(data.totalValue)}</b></p>
          <table className="w-full text-sm">
            <thead><tr className="text-left border-b">
              <th>Token</th><th>Balance</th><th>Price</th><th>Mark value</th><th>Liquidity</th><th>24h volume</th>
            </tr></thead>
            <tbody>
              {data.rows.map((r: any) => (
                <tr key={r.mint} className="border-b">
                  <td>{r.symbol ?? short(r.mint)}</td>
                  <td>{r.amount.toLocaleString(undefined, { maximumFractionDigits: 4 })}</td>
                  <td>{usd(r.price)}</td>
                  <td>{usd(r.value)}</td>
                  <td>{usd(r.liquidityUsd)}</td>
                  <td>{usd(r.volume24hUsd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <footer className="mt-10 text-xs text-gray-500">Data by CoinGecko API</footer>
    </main>
  );
} 