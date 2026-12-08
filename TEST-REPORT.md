# Test Report — Solana Token Survival Dashboard v2

Date: 2026-12-08 · Environment: Node v24.22.1, Python 3.12.3 · Harnesses: `test-score.js` (v1) + `test-v2.js` (v2), run `node test-score.js && node test-v2.js` in this folder.

## Summary

- **108 checks passed, 0 failed** (v1: 45/45, v2: 63/63; exit code 0 both). All v1 checks still pass — no regressions.
- Full inline script extracted and verified with `node --check`: **syntax OK** (46,482 bytes of JS).
- Live smoke tests against the real CoinGecko and Solana RPC endpoints: **all HTTP 200**, response shapes match every field the code consumes.

## v2 cases run (`test-v2.js`)

### Mint map (V1–V2)
- SOL/USDC/USDT/JUP/BONK/WIF/PYTH/RAY/ORCA/JTO mints resolve to the expected CoinGecko ids; USDC carries the stable flag; unknown and non-string mints return null (never a guessed match).
- Map holds 16 entries, all base58-shaped (32–44 chars); verified flags present for the cross-checked mints.
- Alias matching: demo id `jupiter` matches the live CoinGecko id `jupiter-exchange-solana`; a mapped token absent from the universe returns null.

### Wallet holdings / zombie logic (V3)
- Native SOL scored via the `solana` universe entry (70.4 in fixture); healthy BONK scored non-zombie; a dead WIF fixture scores 8.8 and is flagged **zombie**.
- USDC labelled `stablecoin` with no score and value = amount; unknown mint → `unscored`, score null; mapped-but-not-in-universe JUP → `unscored` with an explanatory reason.
- Summary math: counts (6 total / 3 scored / 1 zombie / 2 unscored / 1 stablecoin), zombie value share 10.4% (= 50/480), value-weighted score 64.0 between min/max holdings.
- Empty/null holdings and zero-amount holdings handled without crashing.

### Trajectory classification (V4)
- Flat series → Flatlining (change 0%); +3%/day → Surging (+122.1%); −3%/day → Fading (−56.1%); V-shaped dip → Recovering with max drawdown 42.0% and bounce 96.6% matching hand computation; mild sine drift → Holding.
- Short series (<5 points) → “insufficient data”; junk values (null/string/negative) filtered before classification.
- **Fuzz test, 200 random series:** every label valid, every max drawdown within [0, 100].

### Daily thread generator (V5)
- Exactly 5 posts; every post ≤ 280 chars (fixture lengths 172/156/135/102/211; live-data lengths 175/159/138/102/211).
- Post 1 carries the headline alive % + tracked count; post 2 names the most-alive token; post 3 names the biggest zombie; post 4 carries the tier insight; post 5 carries methodology, the `[dashboard link]` placeholder and hashtags. Demo mode is labelled DEMO in post 5. Empty universe does not crash.

### Static / safety / submission checks (W1–W20)
- `market_chart` wired with `days=30`, sequential fetch with `await sleep(delay)`, in-memory cache, sparkline fallback text present.
- Both Solana token programs queried (`Tokenkeg…` + `TokenzQd…`); zombie-holding flag and unscored honesty copy in UI; sample holdings labelled illustrative.
- Daily thread UI + copy-all, judges' criteria section, loading and empty states present.
- Safety unchanged: **no wallet signing calls** (`signTransaction`, `signMessage`, `signAndSendTransaction`, `sendTransaction` all absent); no external script CDN; single script block.
- CoinGecko attribution: footer link, PNG-card line, CSV comment line. Hero first screen present. `.env.example` exists with placeholder only (no real key pattern). Screenshot files exist.

## v1 cases (unchanged, all passing)

Score math C1–C8 (hand-computed components, clamps, component-sum), bands/tiers/median C9–C11 incl. a 1,000-case fuzz test, demo dataset C12, exclusion filter C13, safety S1–S9 (API-key placeholder, demo labelling, read-only Phantom, endpoint shapes). See git history / v1 report for detail; results identical to the v1 run (45 passed, 0 failed).

## Live smoke tests (2026-12-08, real endpoints)

- `GET coins/markets?category=solana-ecosystem&per_page=100&sparkline=true&price_change_percentage=7d,30d` → HTTP 200, 100 rows. Pipeline: 49–50 tokens kept after exclusion, **~35% alive, median score ~45.4**, top STRK 76.5, bottom FLUID 22.0 (snapshot; live values move).
- `GET coins/solana/market_chart?vs_currency=usd&days=30` → HTTP 200, **721 price points**; the shipped classifier labels real SOL **Fading** (30d −33.0%, max drawdown 39.8%, bounce 11.1%).
- Solana RPC `getTokenAccountsByOwner` with `jsonParsed` against a public probe address → both token programs respond; parsed shape (`account.data.parsed.info.mint`, `tokenAmount.uiAmount`) matches the code's parsing, including zero-balance accounts the UI filters out.
- Thread generator run on live data: 5 posts, all ≤ 280 chars, headline “39% of 100 tracked…” on the unfiltered category set.

## Known gaps / not tested

- Browser rendering (canvas charts, Phantom popup, clipboard) was not exercised in a real browser in this environment — no headless browser is available here; DOM code paths are syntax-checked and all pure logic is unit-tested. **Before submission:** manual open-and-click pass in Zhang's Chrome with Phantom installed, and capture the browser screenshots listed in README's SCREENSHOTS-TODO (the shipped `screenshots/` are live-data chart renders, honestly labelled as such).
- Analyst-key (pro-api) path is implemented but untested without a real key; the public-API path is the tested one.
- Nine mint-map entries are unverified against a second source (flagged in code and README); a wrong entry degrades to “unscored”, never to a fabricated score.
- Public Solana RPC and CoinGecko public-API rate limits may force demo mode / sparkline fallbacks under heavy use; both degrade visibly rather than silently.
