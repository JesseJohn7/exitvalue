# ExitValue

**What your Solana wallet is really worth if you sold it today.**

ExitValue simulates selling every token in a Solana wallet through its real liquidity pools. It shows the true exit value, the haircut versus the wallet's paper value, how many days a full exit would take, and an A to F risk grade for each token.

It is read-only. There is no wallet connection, no signature request and no sign-up. Paste any public Solana address.

| | |
|---|---|
| **Live app** | https://exitvalue.vercel.app |
| **Repository** | https://github.com/JesseJohn7/exitvalue |
| **Demo video (3 min)** | https://www.loom.com/share/271681c53a124fa4b506118c7b5dc896 |
| **Hackathon track** | Long Tail: Trading & Financial Markets with Coingecko Data |

![ExitValue home page](docs/screenshot-hero.png)

![Exit value results for a tested wallet](docs/screenshot-results.png)

## Try it in 30 seconds

1. Open https://exitvalue.vercel.app
2. Paste a public Solana wallet address, for example: `PASTE_A_REAL_WALLET_ADDRESS_HERE`
3. Click **Check exit value** and read the haircut, days to exit and grade for each token.

## The problem

Wallet apps multiply a token's price by how many tokens you hold. That assumes someone will buy all of them at that price. For small or new tokens, nobody will.

Example: you hold 5 million tokens priced at $0.01, so your wallet says $50,000. The pools that trade the token hold only about $20,000 of buying power, so every swap pushes the price down. Selling it all returns far less than $50,000. ExitValue shows that gap, token by token, before you find out the hard way.

**Who it is for:** anyone holding small or new Solana tokens who wants an honest answer to one question: if I had to sell today, what would I really walk away with?

## What you get for each wallet

- **Paper value:** balance × market price.
- **Exit value:** what a full sale returns through the token's real pools, after swap fees and slippage.
- **Haircut:** 1 − exit value ÷ paper value.
- **Days to exit:** how long a full exit takes if you sell at most 10% of the token's 24h volume per day.
- **Grade (A to F):** a single risk grade per token.
- **Unknown, not invented:** if a token has no usable price or pool data, it is shown as unknown and excluded from totals rather than guessed.

## Run it locally

Requirements: Node.js 20 or newer, npm, and a CoinGecko API key.

```bash
git clone https://github.com/JesseJohn7/exitvalue.git
cd exitvalue
npm install
cp .env.example .env.local
```

Open `.env.local` and set your values (see [Environment variables](#environment-variables)). Then:

```bash
npm run dev
```

Open http://localhost:3000, paste a public Solana wallet address and click **Check exit value**.

To build for production:

```bash
npm run build
npm start
```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `COINGECKO_API_KEY` | Yes | Your CoinGecko API key. Used only on the server. |
| `COINGECKO_API_BASE` | Yes | `https://pro-api.coingecko.com/api/v3` for Pro/Analyst keys. For a free Demo key use `https://api.coingecko.com/api/v3`. |
| `SOLANA_RPC_URL` | Yes | Solana RPC endpoint used to read public token balances. The public endpoint is rate-limited; a free key from an RPC provider is more reliable. |

No real keys are committed. `.env.local` is git-ignored. All CoinGecko calls run in server-side route handlers, so the key is never sent to the browser.

## Deploy

The app is deployed on Vercel. To deploy your own copy, import the repo in Vercel and add the three environment variables above under Project Settings → Environment Variables.

## How CoinGecko API is used

CoinGecko onchain data drives every number in the app. For each token in the wallet, ExitValue uses CoinGecko to get:

| What | Used for | CoinGecko onchain endpoint (network id `solana`) |
|---|---|---|
| Token price and metadata | Paper value | `/onchain/networks/solana/tokens/{address}` (and the multi variant for batches) |
| Pools that trade the token | Which pools the sale is routed through | `/onchain/networks/solana/tokens/{address}/pools` |
| Pool reserves and liquidity | Depth for the slippage model | Pool data from the endpoint above |
| 24h volume | Days-to-exit estimate | Pool and token volume fields from the endpoints above |

Requests are batched and cached on the server to stay inside rate limits.

Data is attributed to CoinGecko API wherever it is shown, following the CoinGecko attribution guide.

## How Solana is used

- **Onchain wallet data:** ExitValue reads the public SPL token balances (including Token-2022 mints) of any Solana address through RPC. Nothing is signed and no wallet is connected.
- **Solana DEX liquidity:** each token is priced against its real Solana pools (for example Raydium, Orca and Meteora pools surfaced by CoinGecko onchain data), not against a headline price.
- **Network:** Solana mainnet.

## The math

Every number comes from rules published here. There is no hidden scoring.

### Sale model

A token's pools are treated as one constant-product pool. Selling `a` tokens returns:

```
a′  = a × (1 − fee)          fee = 0.25%
out = Q × a′ / (B + a′)
```

- `B` is the token reserve and `Q` is the USD reserve of the pool.
- Exit value = `out`.
- Haircut = 1 − exit value ÷ paper value.

### Days to exit

Days to exit assumes you sell 10% of the token's 24h volume per day. This is an estimate based on one volume snapshot.

### Grades

| Grade | Rule |
|---|---|
| A | haircut under 5% and 1 day or less |
| B | haircut under 15% and 3 days or less |
| C | haircut under 30% and 7 days or less |
| D | haircut under 50% |
| F | anything worse |

### Known limitations

- **Concentrated-liquidity pools** (for example Orca Whirlpools, Raydium CLMM, Meteora DLMM) can hold more usable depth near the current price than a constant-product model shows. For those tokens the exit value can be understated.
- **Pools are combined into a single model pool.** This is a simplification when pools quote different prices.
- **Snapshot data.** Liquidity and volume change quickly. Results are a point-in-time estimate.
- **Not a quote.** Always check a live quote before you trade.

## Project structure

```
app/      Next.js App Router pages and API route handlers
lib/      Wallet reading, CoinGecko client, sale simulation, grading
public/   Static assets
docs/     README screenshots
```

## Tech stack

Next.js (App Router), TypeScript, Vercel.

## Built during the hackathon

ExitValue was built for the Coingecko x Superteam Long Tail hackathon. All code in this repository was written from December 2026 as a new project for this event.

## Disclaimer

ExitValue is a risk visualization tool, not financial advice. Estimates come from a published model and public data and can differ from real execution prices.

Data by [CoinGecko API](https://www.coingecko.com/en/api).