# Solana Token Survival Dashboard

**One-line pitch:** Most tokens die quietly — this dashboard scores every Solana-ecosystem token on whether it still has real market life, shows whether it's recovering or flatlining, checks your own wallet for zombie holdings, and turns the answer into shareable data stories.

Built for the **CoinGecko × Superteam “Long Tail” hackathon** (Analytics, Data & Media track — one project, one track). Deadline: 2026-12-15 23:59 UTC. **Build dates: v1 and v2 were built on 2026-12-08, inside the Dec 1–15 hackathon window.**

Data by [CoinGecko](https://www.coingecko.com).

![Summary card](screenshots/01-summary-card.png)
![Survival charts](screenshots/02-survival-charts.png)
![SOL 30-day trajectory](screenshots/03-trajectory-sol.png)

*Screenshots above are chart renders generated from live CoinGecko data on 2026-12-08 (see SCREENSHOTS-TODO below for browser captures still to take).*

## What it does

- Fetches the top 100 Solana-ecosystem tokens from the CoinGecko API and computes a **Survival Score (0–100)** for each.
- **30-second first screen:** headline “% still alive” stat with the most-alive vs fading-fastest contrast, then KPIs (tokens tracked, % alive, median score, total 24h volume and market cap).
- Charts (hand-drawn canvas, zero dependencies): survival-band distribution, alive-rate by market-cap tier, and a scale-vs-survival scatter that spots “big but fading” tokens.
- **30-day trajectories (v2):** for the top 10 tokens by market cap, fetches CoinGecko `market_chart` history and classifies each path as Surging / Recovering / Holding / Flatlining / Fading, with 30-day change, max drawdown and bounce-off-trough stats.
- **Wallet-aware scoring (v2):** read-only Phantom connect reads your SPL token accounts (both token programs) from a public Solana RPC endpoint, maps mints to CoinGecko ids, scores your actual holdings, and flags **zombie holdings** (score < 30) with a value-weighted wallet survival score. Tokens outside the scored universe are shown as **unscored** — never given an invented score. A sample-holdings preview lets judges see the panel without a wallet.
- Sortable, searchable token table with per-token score breakdown (liquidity / scale / momentum / drawdown), 7-day sparklines, and band filters.
- Shareable output for the Media side of the track: most-alive / fading-fastest cards, a **Daily Survival Report** generator producing a ready-to-post 5-post X thread (headline stat, most alive, biggest zombie, tier insight, methodology) with per-post and whole-thread copy buttons, a copy-ready X summary, a downloadable 1200×630 PNG summary card (with CoinGecko attribution), and CSV export (with attribution comment + trajectory columns).
- An in-page “For judges” section maps the judging criteria (working product, CoinGecko role, Solana role, data story) to the app.

## Setup

1. **Run it:** open `index.html` in any modern browser — no build step, no server, no dependencies. It fetches live CoinGecko data on load. If the API is unreachable or rate-limited, it falls back to a built-in demo dataset with a visible **DEMO DATA** badge (illustrative values, never presented as live market data).
2. **Optional Analyst key:** copy `.env.example` for reference, then paste your CoinGecko Analyst key into the `COINGECKO_API_KEY` constant near the top of the `<script>` in your local copy of `index.html`. Requests then go to `pro-api.coingecko.com` with the `x-cg-pro-api-key` header. **Never commit a real key to a public repo** — the shipped file contains only a placeholder, and the app works fully on the public API without a key.
3. **Optional wallet:** install Phantom from phantom.com to use the read-only wallet panel. The dashboard works fully without a wallet; a sample-holdings preview is built in.
4. **Tests:** run `node test-score.js` (v1: 45 checks) and `node test-v2.js` (v2: 63 checks) in this folder. See `TEST-REPORT.md`.

## Deployment (demo link)

The app is a single self-contained `index.html` with no external assets, fonts, CDNs or relative-path dependencies, so it can be dropped onto **GitHub Pages** (or any static host) unchanged: push `index.html` to a repo, enable Pages, done. The demo link is the hosted `index.html`. All API calls are made from the visitor's browser; no backend or secrets are involved (leave the API-key placeholder in the public copy).

## How CoinGecko API is used

All market data comes from CoinGecko:

- **`coins/markets`** with `category=solana-ecosystem`, `sparkline=true`, `price_change_percentage=7d,30d` — the scoring universe. Fields used: `market_cap`, `total_volume`, `current_price`, `price_change_percentage_7d_in_currency`, `price_change_percentage_30d_in_currency`, `ath_change_percentage`, `market_cap_rank`, `sparkline_in_7d.price`.
- **`coins/{id}/market_chart`** with `days=30` — 30-day price history for the trajectory classifier (top 10 by market cap). Requests run **sequentially with a small delay** (400 ms public API / 150 ms with an Analyst key) and are cached in memory for the session; if the endpoint fails for a token, its card falls back to the 7-day sparkline and labels the fallback.

Attribution: “Data by CoinGecko” appears in the page footer and hero, on the downloadable PNG card, and as a comment line in the CSV export, per CoinGecko's attribution guidelines.

## How Solana is used

- The tracked universe is the Solana ecosystem (CoinGecko category), anchored by SOL.
- A read-only Phantom connection (`window.solana`, `provider.connect()` only) reads the connected address, then queries a public Solana mainnet RPC endpoint: `getBalance` for native SOL and `getTokenAccountsByOwner` with `jsonParsed` encoding across **both** token programs (classic SPL Token `Tokenkeg…` and Token-2022 `TokenzQd…`, so Token-2022 mints like PUMP are not missed).
- Each held mint is mapped to a CoinGecko id via a built-in major-token map (16 mints: SOL/wSOL, USDC, USDT, JUP, BONK, WIF, PYTH, RAY, ORCA, JTO, PUMP, RENDER, TRUMP, FARTCOIN, POPCAT, MEW), then scored against the tracked universe. **The page never requests a signature and never sends a transaction** — connection and reads only (verified by static tests).

### Mint-map verification notes

- **Verified against issuer/explorer sources on 2026-12-08:** wSOL `So111…11112`, USDC `EPjFWdd5…TDt1v` (Circle), USDT `Es9vMFrza…BenwNYB` (Tether), BONK `DezXAZ8z…B263`, JUP `JUPyiwrY…NsDvCN`, RAY `4k3Dyjzv…X6R`, PUMP `pumpCmXq…9Dfn` (Token-2022).
- **Included from ecosystem knowledge, not independently re-verified (`verified:false` in code):** WIF, PYTH, ORCA, JTO, RENDER, TRUMP, FARTCOIN, POPCAT, MEW. These are long-standing canonical mints; the map is deliberately limited to well-known tokens, and any holding whose mint is absent — or whose token is outside the scored universe — is displayed as **unscored** rather than matched by guesswork. Stablecoins (USDC/USDT) are mapped so they can be labelled honestly; they are excluded from survival scoring by design.

## Survival Score methodology

| Component | Weight | Formula |
|---|---|---|
| Liquidity | 35 | `35 × (1 − e^(−(vol/mcap)/0.05))`, vol/mcap = 24h volume ÷ market cap |
| Scale | 25 | `25 × clamp((log₁₀(market cap) − 5) / 5, 0, 1)` |
| Momentum resilience | 25 | `15 × clamp((30d% + 50)/100, 0, 1) + 10 × clamp((7d% + 30)/60, 0, 1)` |
| Drawdown survival | 15 | `15 × clamp((100 + ATH change%) / 100, 0, 1)` (missing ATH → neutral 7.5) |

Bands: **≥70 Thriving · 50–69 Alive · 30–49 Fragile · <30 Zombie**. Tokens missing market-cap or volume data are flagged “No data” and excluded from alive-rate statistics.

**Trajectory classification (v2):** from the 30-day price series — change % (mean of last 3 points vs first 3), max peak-to-trough drawdown %, bounce % off the trough, and recent-quarter momentum. Labels, in priority order: **Flatlining** (range < 8% and |change| < 5%), **Surging** (change ≥ +50%), **Recovering** (bounce ≥ 15% with the trough before the last 20% of the window and positive recent momentum), **Fading** (change ≤ −20%), otherwise **Holding**. Series shorter than 5 points are “insufficient data”.

**Excluded from tracking:** stablecoins (USDT, USDC, USDe, EURC…), wrapped/bridged assets (wBTC, cbBTC…), liquid-staking derivatives (jitoSOL, mSOL…), tokenized stocks/funds (xStocks, BUIDL…). “Survival” is not a meaningful question for a $1-pegged or 1:1-backed asset, and their volume would otherwise bury the signal. In a live smoke test on 2026-12-08, 49–50 of the category's top 100 remained after exclusion; ~35% scored alive, median score ~45.4, SOL's 30-day trajectory classified **Fading** (−33.0%, max drawdown 39.8%).

## Screenshots

In `screenshots/`: `01-summary-card.png` (the app's 1200×630 share card design, live data), `02-survival-charts.png` (band/tier/scatter charts, live data), `03-trajectory-sol.png` (SOL 30-day trajectory, live `market_chart` data). These are chart renders produced from the same live data and formulas the app uses; this build environment has no headless browser.

**SCREENSHOTS-TODO (capture in Zhang's Chrome before submitting, ~3 minutes):** open `index.html` (live mode), then capture (1) main dashboard first screen incl. hero stat, (2) token table with a score breakdown visible, (3) wallet panel after connecting Phantom (or sample preview), (4) Daily Survival Report thread + share cards. Save over/into `screenshots/` as `04-dashboard.png` … `07-thread.png` and update the links above. A short GIF of the trajectory load + thread generation is a bonus if time allows.

## Limitations (stated plainly)

- Volume/market-cap is a liquidity **proxy**, not order-book depth; wash trading can inflate volume and therefore scores.
- The score measures **market life**, not project quality, team credibility, or investment merit. Not financial advice.
- The token universe is CoinGecko's `solana-ecosystem` category (top 100 by market cap), which includes some multichain tokens; it is not an on-chain census of all Solana mints. True new-launch survival tracking (7/30 days post-mint) needs on-chain mint/liquidity data and is planned for v3.
- The mint map covers 16 major tokens (7 verified, 9 unverified — see notes above); other holdings show as unscored by design. NFT accounts and zero-balance accounts are ignored in the holdings panel.
- Trajectory classification is price-only (no volume history) and uses fixed thresholds; it describes the path, not its cause.
- Public-API rate limits can force demo mode or sparkline fallbacks; an Analyst key removes most of that. Public Solana RPC rate limits may affect holdings reads under heavy use; failures degrade to an honest empty/unscored state.
- Wallet features require the Phantom browser extension; the dashboard itself works fully without a wallet.

## Roadmap (v3)

- Launchpad cohort analysis: group tokens by launchpad/launch window using on-chain data, plot true 7/30-day survival curves.
- Historical snapshots: store daily scores and show score trajectories (who is recovering, who is flatlining) at the score level, not just price.
- Embeddable chart widgets and a scheduled daily survival-report post.
