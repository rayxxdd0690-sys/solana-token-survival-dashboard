// Test harness for Solana Token Survival Dashboard (v1)
// Run: node test-score.js   (from this folder)
const fs = require("fs");
const html = fs.readFileSync("index.html", "utf8");
let pass = 0, fail = 0; const lines = [];
function check(name, cond, detail = "") {
  if (cond) { pass++; lines.push(`PASS  ${name}${detail ? " — " + detail : ""}`); }
  else { fail++; lines.push(`FAIL  ${name}${detail ? " — " + detail : ""}`); }
}
function approx(a, b, tol = 0.15) { return Math.abs(a - b) <= tol; }

// --- Extract pure score functions between markers ---
const m = html.match(/\/\* SCORE-START[\s\S]*?\/\* SCORE-END \*\//);
check("score block present", !!m);
let survivalScore, bandOf, tierOf, median, isExcluded;
if (m) {
  const factory = new Function(m[0] + "\nreturn {survivalScore, bandOf, tierOf, median, clamp, isExcluded};");
  ({ survivalScore, bandOf, tierOf, median, isExcluded } = factory());
}

if (survivalScore) {
  // Case 1: large-cap healthy (SOL-like)
  let s = survivalScore({ market_cap: 1e11, total_volume: 4e9, price_change_percentage_30d_in_currency: 10, price_change_percentage_7d_in_currency: 5, ath_change_percentage: -25 });
  check("C1 liquidity math", approx(s.liq, 35 * (1 - Math.exp(-0.04 / 0.05))), `liq=${s.liq}`);
  check("C1 scale capped at 25", s.scale === 25, `scale=${s.scale}`);
  check("C1 momentum math", approx(s.mom, 15 * 0.6 + 10 * (35 / 60)), `mom=${s.mom}`);
  check("C1 drawdown math", approx(s.dd, 11.25), `dd=${s.dd}`);
  check("C1 total ~70.4 thriving/alive boundary", approx(s.score, 70.4, 0.3), `score=${s.score} band=${bandOf(s)}`);

  // Case 2: zombie micro-cap
  s = survivalScore({ market_cap: 1e6, total_volume: 1000, price_change_percentage_30d_in_currency: -80, price_change_percentage_7d_in_currency: -40, ath_change_percentage: -99 });
  check("C2 zombie score < 10", s.score < 10, `score=${s.score}`);
  check("C2 zombie band", bandOf(s) === "zombie");

  // Case 3: mid-cap alive
  s = survivalScore({ market_cap: 5e8, total_volume: 25e6, price_change_percentage_30d_in_currency: 0, price_change_percentage_7d_in_currency: 0, ath_change_percentage: -50 });
  check("C3 alive ~60.6", approx(s.score, 60.6, 0.4), `score=${s.score}`);
  check("C3 alive band", bandOf(s) === "alive");

  // Case 4: fragile small-cap
  s = survivalScore({ market_cap: 2e7, total_volume: 2e5, price_change_percentage_30d_in_currency: -20, price_change_percentage_7d_in_currency: -10, ath_change_percentage: -70 });
  check("C4 fragile band", bandOf(s) === "fragile", `score=${s.score}`);

  // Case 5: missing data
  s = survivalScore({ market_cap: null, total_volume: null });
  check("C5 missing data flagged", s.hasData === false && bandOf(s) === "nodata");
  check("C5 missing ATH neutral 7.5, score 7.5", s.dd === 7.5 && s.score === 7.5, `score=${s.score}`);

  // Case 6: zero volume still has data, liquidity 0
  s = survivalScore({ market_cap: 1e8, total_volume: 0, price_change_percentage_30d_in_currency: 0, price_change_percentage_7d_in_currency: 0, ath_change_percentage: -50 });
  check("C6 zero volume -> liq 0, hasData true", s.liq === 0 && s.hasData === true);

  // Case 7: clamps at extremes
  s = survivalScore({ market_cap: 1e12, total_volume: 1e12, price_change_percentage_30d_in_currency: 500, price_change_percentage_7d_in_currency: 500, ath_change_percentage: 5 });
  check("C7 extreme inputs clamp to <=100", s.score <= 100 && s.mom === 25 && s.dd === 15, `score=${s.score}`);

  // Case 8: component sum equals total (within rounding)
  s = survivalScore({ market_cap: 3.7e8, total_volume: 8.2e6, price_change_percentage_30d_in_currency: -12.3, price_change_percentage_7d_in_currency: 4.5, ath_change_percentage: -63.2 });
  check("C8 components sum to total", approx(s.liq + s.scale + s.mom + s.dd, s.score, 0.25), `${s.liq}+${s.scale}+${s.mom}+${s.dd} vs ${s.score}`);

  // Case 9: tiers at boundaries
  check("C9 tier Large at 1e9", tierOf(1e9).startsWith("Large"));
  check("C9 tier Mid just under 1e9", tierOf(999999999).startsWith("Mid"));
  check("C9 tier Small at 1e7", tierOf(1e7).startsWith("Small"));
  check("C9 tier Micro under 1e7", tierOf(9.9e6).startsWith("Micro"));
  check("C9 tier No data on null", tierOf(null) === "No data");

  // Case 10: median
  check("C10 median odd", median([3, 1, 2]) === 2);
  check("C10 median even", median([1, 2, 3, 4]) === 2.5);
  check("C10 median empty", median([]) === 0);

  // Case 11: fuzz — score always in [0,100], band consistent
  let ok = true, bands = new Set();
  for (let i = 0; i < 1000; i++) {
    const t = { market_cap: Math.pow(10, 5 + Math.random() * 7), total_volume: Math.random() * 1e9,
      price_change_percentage_30d_in_currency: (Math.random() - 0.6) * 200,
      price_change_percentage_7d_in_currency: (Math.random() - 0.5) * 120,
      ath_change_percentage: -Math.random() * 100 };
    const r = survivalScore(t); bands.add(bandOf(r));
    if (!(r.score >= 0 && r.score <= 100)) { ok = false; break; }
    const b = bandOf(r);
    if (r.score >= 70 && b !== "thriving") ok = false;
    if (r.score >= 50 && r.score < 70 && b !== "alive") ok = false;
    if (r.score >= 30 && r.score < 50 && b !== "fragile") ok = false;
    if (r.score < 30 && b !== "zombie") ok = false;
  }
  check("C11 fuzz 1000 cases: score in [0,100], bands consistent", ok, `bands seen: ${[...bands].join(",")}`);

  // Case 12: demo dataset renders a sensible spread
  const dm = html.match(/const DEMO_DATA = \[([\s\S]*?)\n\];/);
  check("C12 demo dataset present", !!dm);
  if (dm) {
    const demoSpark = (base, drift) => { const pts = []; let v = base; for (let i = 0; i < 28; i++) { v *= (1 + drift + Math.sin(i * 1.7) * 0.01); pts.push(v); } return pts; };
    const DEMO = eval("[" + dm[1] + "]");
    const scored = DEMO.map(t => ({ sym: t.symbol, s: survivalScore(t) }));
    const bs = scored.map(x => bandOf(x.s));
    check("C12 demo has >=12 tokens", DEMO.length >= 12, `n=${DEMO.length}`);
    check("C12 demo spans thriving..zombie", bs.includes("thriving") && bs.includes("zombie"), bs.join(","));
    check("C12 demo SOL scores alive+", scored.find(x => x.sym === "sol").s.score >= 50, `sol=${scored.find(x => x.sym === "sol").s.score}`);
    check("C12 demo dead token scores zombie", scored.find(x => x.sym === "deta").s.score < 30, `deta=${scored.find(x => x.sym === "deta").s.score}`);
  }

  // Case 13: stablecoin/wrapped exclusion (ids observed live 2026-12-08)
  check("C13 excludes USDT/USDC/USDe", isExcluded({id:"tether"}) && isExcluded({id:"usd-coin"}) && isExcluded({id:"ethena-usde"}));
  check("C13 excludes wrapped + LST", isExcluded({id:"wrapped-bitcoin"}) && isExcluded({id:"coinbase-wrapped-btc"}) && isExcluded({id:"jito-staked-sol"}));
  check("C13 excludes tokenized funds", isExcluded({id:"blackrock-usd-institutional-digital-liquidity-fund"}) && isExcluded({id:"pax-gold"}));
  check("C13 keeps SOL/JUP/PUMP", !isExcluded({id:"solana"}) && !isExcluded({id:"jupiter-exchange-solana"}) && !isExcluded({id:"pump-fun"}));
  check("C13 keeps demo ids", !isExcluded({id:"demo-alpha"}) && !isExcluded({id:"bonk"}));
  check("C13 excludes euro stables/xStock/LST", isExcluded({id:"euro-coin"}) && isExcluded({id:"societe-generale-forge-eurcv"}) && isExcluded({id:"sp500-xstock"}) && isExcluded({id:"msol"}) && isExcluded({id:"solv-btc"}));
}

// --- Static / safety checks on index.html ---
check("S1 API key placeholder present, no real key", html.includes("YOUR_COINGECKO_ANALYST_API_KEY_HERE") && !/CG-[A-Za-z0-9]{20,}/.test(html));
check("S2 demo mode labelled in UI", html.includes("DEMO DATA") && html.includes("illustrative"));
check("S3 no wallet signing calls", !/signTransaction|signMessage|signAndSendTransaction|sendTransaction/.test(html));
check("S4 Phantom read-only connect present", html.includes("provider.connect()") && html.includes("isPhantom"));
check("S5 Solana RPC getBalance present", html.includes("getBalance") && html.includes("api.mainnet-beta.solana.com"));
check("S6 CoinGecko solana-ecosystem endpoint", html.includes("category=solana-ecosystem") && html.includes("coins/markets"));
check("S7 no external script CDN", !/<script[^>]+src=/.test(html));
check("S8 methodology documented in page", html.includes("How the Survival Score works") && html.includes("Liquidity — 35"));
check("S9 single script block", (html.match(/<script>/g) || []).length === 1);

console.log(lines.join("\n"));
console.log(`\nTOTAL: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
