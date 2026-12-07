# ExitValue

**Your wallet says it's worth a lot. Here's what you'd actually get.**

ExitValue simulates selling every token in a Solana wallet through its real liquidity pools, so you see the true exit price, how long it takes, and how risky each bag is.

**Live demo:** https://exitvalue.vercel.app
**Built for:** Long Tail hackathon
**Data by:** CoinGecko API

<!-- Add a screenshot or GIF of a real result here: -->
<!-- ![ExitValue result](./public/screenshot.png) -->

## The problem

Wallet apps multiply price by balance. That assumes someone will buy all your tokens at that price. For small tokens, nobody will.

Example: you hold 5 million tokens priced at $0.01. Your wallet says $50,000. But the pools trading that token hold only about $20,000 of buying power, so selling pushes the price down with every swap. The real return is far lower. That gap is the haircut, and ExitValue shows it to you before you find out the hard way.

## What it does

Paste any public Solana address and get, for each token:

- **Paper value**: balance × market price
- **Exit value**: what you would receive selling the whole position through real pool liquidity
- **Haircut**: how much value you lose to slippage and fees
- **Days to exit**: how long it takes if you sell 10% of 24h volume per day
- **Risk grade**: A to F

It is read-only. No wallet connection, no signatures, no sign-up.

## How it works

1. **Read the wallet.** Fetch public token balances for the address.
2. **Pull market depth.** Use CoinGecko onchain data for each token's price, pool liquidity and 24h volume.
3. **Simulate the sale.** Model selling the full position through those pools, including the swap fee, and measure slippage.
4. **Grade the risk.** Output exit value, haircut, days to exit and a grade.

## The math

A token's pools are treated as one constant-product pool. Selling `a` tokens returns:

```
out = Q · a′ / (B + a′)
```

- `a′` is `a` after the 0.25% swap fee
- `B` is the token reserve
- `Q` is the USD reserve

```
Haircut = 1 − (exit value ÷ mark value)
```

Days to exit assumes you sell 10% of 24h volume per day. This is an estimate.

### Grades

| Grade | Haircut | Days to exit |
| ----- | ------------- | ------------ |
| A | under 5% | 1 or less |
| B | under 15% | 3 or less |
| C | under 30% | 7 or less |
| D | under 50% | any |
| F | anything worse | any |

## Limitations

- The result is a model-based estimate, not a live quote. Always check a live quote before trading.
- It is most reliable for standard constant-product pools. Concentrated-liquidity pools can differ.
- Tokens with no usable price or pool data are shown as **unknown** instead of an invented number.
- This is a risk visualization tool, not financial advice.

## Tech stack

- Next.js (App Router) + TypeScript
- CoinGecko API (onchain / GeckoTerminal endpoints)
- Deployed on Vercel

## Run locally

```bash
git clone https://github.com/JesseJohn7/exitvalue.git
cd exitvalue
npm install
```

Create a file named `.env.local` in the project root:

```
COINGECKO_API_KEY=your_key_here
```

Then start the dev server:

```bash
npm run dev
```

Open http://localhost:3000.

## License

MIT