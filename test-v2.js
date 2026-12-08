// Test harness for Solana Token Survival Dashboard v2 features
// Run: node test-v2.js   (from this folder) — v1 checks live in test-score.js
const fs = require("fs");
const html = fs.readFileSync("index.html", "utf8");
let pass = 0, fail = 0; const lines = [];
function check(name, cond, detail = "") {
  if (cond) { pass++; lines.push(`PASS  ${name}${detail ? " — " + detail : ""}`); }
  else { fail++; lines.push(`FAIL  ${name}${detail ? " — " + detail : ""}`); }
}
function approx(a, b, tol = 0.6) { return a !== null && Math.abs(a - b) <= tol; }

// --- Extract SCORE + V2 pure blocks ---
const sm = html.match(/\/\* SCORE-START[\s\S]*?\/\* SCORE-END \*\//);
const vm = html.match(/\/\* V2-START[\s\S]*?\/\* V2-END \*\//);
check("V0 score block present", !!sm);
check("V0 v2 block present", !!vm);
let F = {};
if (sm && vm) {
  const factory = new Function(sm[0] + "\n" + vm[0] +
    "\nreturn {survivalScore, bandOf, tierOf, median, isExcluded, MINT_MAP, lookupMint, findScoredToken, scoreHoldings, classifyTrajectory, tierAliveRates, buildDailyThread};");
  F = factory();
}
const { survivalScore, bandOf, tierOf, lookupMint, findScoredToken, scoreHoldings, classifyTrajectory, tierAliveRates, buildDailyThread, MINT_MAP } = F;

function enrichOne(t){ const s = survivalScore(t); return { ...t, _s: s, _band: bandOf(s), _tier: tierOf(t.market_cap) }; }

if (lookupMint) {
  // --- Mint map ---
  check("V1 SOL mint maps to solana", lookupMint("So11111111111111111111111111111111111111112").cg === "solana");
  check("V1 USDC mint maps + stable flag", lookupMint("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v").cg === "usd-coin" && lookupMint("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v").stable === true);
  check("V1 USDT mint maps", lookupMint("Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB").sym === "USDT");
  check("V1 JUP/BONK/WIF/PYTH/RAY/ORCA/JTO present", ["JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN","DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263","EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm","HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3","4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R","orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE","jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL"].every(m=>!!lookupMint(m)));
  check("V1 unknown mint -> null", lookupMint("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU") === null);
  check("V1 non-string mint -> null", lookupMint(null) === null && lookupMint(42) === null);
  check("V1 map has >=14 entries, all base58-ish", Object.keys(MINT_MAP).length >= 14 && Object.keys(MINT_MAP).every(k=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(k)), `n=${Object.keys(MINT_MAP).length}`);
  check("V1 verified flags exist (SOL/USDC verified)", lookupMint("So11111111111111111111111111111111111111112").verified === true && lookupMint("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v").verified === true);

  // --- findScoredToken with aliases (demo ids) ---
  const demoTokens = [
    enrichOne({ id:"jupiter", symbol:"jup", name:"Jupiter", current_price:0.82, market_cap:2.4e9, total_volume:96e6, price_change_percentage_30d_in_currency:6.8, price_change_percentage_7d_in_currency:-2.1, ath_change_percentage:-61.2 }),
    enrichOne({ id:"solana", symbol:"sol", name:"Solana", current_price:212.4, market_cap:108e9, total_volume:3.9e9, price_change_percentage_30d_in_currency:11.5, price_change_percentage_7d_in_currency:4.2, ath_change_percentage:-28.4 })
  ];
  check("V2 alias match jupiter demo id", findScoredToken(lookupMint("JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"), demoTokens).id === "jupiter");
  check("V2 no match returns null", findScoredToken(lookupMint("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"), demoTokens) === null);

  // --- scoreHoldings / zombie logic ---
  const universe = [
    enrichOne({ id:"solana", symbol:"sol", name:"Solana", current_price:200, market_cap:1e11, total_volume:4e9, price_change_percentage_30d_in_currency:10, price_change_percentage_7d_in_currency:5, ath_change_percentage:-25 }),
    enrichOne({ id:"bonk", symbol:"bonk", name:"Bonk", current_price:0.00003, market_cap:2e9, total_volume:2e8, price_change_percentage_30d_in_currency:-14, price_change_percentage_7d_in_currency:9, ath_change_percentage:-49 }),
    enrichOne({ id:"dogwifhat", symbol:"wif", name:"dogwifhat", current_price:0.5, market_cap:5e6, total_volume:1000, price_change_percentage_30d_in_currency:-80, price_change_percentage_7d_in_currency:-40, ath_change_percentage:-99 })
  ];
  const res = scoreHoldings([
    { mint:"native:SOL", amount:2 },
    { mint:"DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", amount:1000000 },
    { mint:"EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", amount:100 },
    { mint:"EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", amount:250 },
    { mint:"7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU", amount:900 },
    { mint:"JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", amount:10 }
  ], universe);
  const row = sym => res.rows.find(r=>r.sym===sym);
  check("V3 native SOL scored", row("SOL").status === "scored" && row("SOL").score > 50, `sol=${row("SOL").score}`);
  check("V3 BONK scored, not zombie", row("BONK").status === "scored" && row("BONK").zombie === false, `bonk=${row("BONK").score}`);
  check("V3 dead WIF flagged zombie", row("WIF").status === "scored" && row("WIF").score < 30 && row("WIF").zombie === true, `wif=${row("WIF").score}`);
  check("V3 USDC labelled stablecoin, no score", row("USDC").status === "stablecoin" && row("USDC").score === null && row("USDC").value === 250);
  check("V3 unknown mint unscored, no invented score", res.rows[4].status === "unscored" && res.rows[4].score === null);
  check("V3 mapped-but-not-in-universe JUP unscored", row("JUP").status === "unscored" && /scored universe/.test(row("JUP").reason));
  check("V3 summary counts", res.summary.total === 6 && res.summary.scored === 3 && res.summary.zombies === 1 && res.summary.unscored === 2 && res.summary.stablecoins === 1, JSON.stringify(res.summary));
  check("V3 zombie value pct math", approx(res.summary.zombieValuePct, 50/(400+30+50)*100, 0.2), `pct=${res.summary.zombieValuePct}`);
  check("V3 value-weighted score between min/max", res.summary.valueWeightedScore > row("WIF").score && res.summary.valueWeightedScore < row("SOL").score, `vw=${res.summary.valueWeightedScore}`);
  check("V3 empty holdings safe", scoreHoldings([], universe).summary.total === 0 && scoreHoldings(null, universe).rows.length === 0);
  check("V3 zero-amount holding does not crash", scoreHoldings([{mint:"native:SOL",amount:0}], universe).rows[0].value === 0);

  // --- Trajectory classification ---
  const flat = classifyTrajectory(Array(30).fill(100));
  check("V4 flat series -> flatlining", flat.label === "flatlining" && flat.changePct === 0, JSON.stringify(flat));
  const up = classifyTrajectory(Array.from({length:30},(_,i)=>100*Math.pow(1.03,i)));
  check("V4 +3%/day series -> surging", up.label === "surging" && up.changePct > 50, `chg=${up.changePct}`);
  const down = classifyTrajectory(Array.from({length:30},(_,i)=>100*Math.pow(0.97,i)));
  check("V4 -3%/day series -> fading", down.label === "fading" && down.changePct < -20, `chg=${down.changePct}`);
  const dip = classifyTrajectory([100,95,88,80,72,65,60,58,60,64,68,72,76,80,84,88,90,92,94,96,98,100,102,104,106,108,110,112,114,116]);
  check("V4 V-shaped dip -> recovering", dip.label === "recovering", JSON.stringify(dip));
  check("V4 drawdown math on dip", approx(dip.maxDrawdownPct, 42, 1.5), `dd=${dip.maxDrawdownPct}`);
  check("V4 bounce math on dip", approx(dip.bouncePct, (114/58-1)*100, 3), `bounce=${dip.bouncePct}`);
  const mild = classifyTrajectory(Array.from({length:30},(_,i)=>100+Math.sin(i)*8+i*0.2));
  check("V4 mild drift -> holding", mild.label === "holding", JSON.stringify(mild));
  check("V4 short series -> insufficient data", classifyTrajectory([1,2,3]).label === "insufficient data" && classifyTrajectory([]).points === 0);
  check("V4 junk values filtered", classifyTrajectory([100,null,"x",-5,102,104,106,108,110]).points === 6);
  const fuzzOk = (()=>{ for(let i=0;i<200;i++){ const p=Array.from({length:30},()=>Math.random()*100+1); const c=classifyTrajectory(p);
    if(!["surging","recovering","holding","flatlining","fading"].includes(c.label)) return false;
    if(!(c.maxDrawdownPct>=0 && c.maxDrawdownPct<=100)) return false; } return true; })();
  check("V4 fuzz 200 series: labels valid, drawdown in [0,100]", fuzzOk);

  // --- Tier rates + thread generator ---
  const rates = tierAliveRates(universe);
  check("V5 tier rates shape", rates.length === 4 && rates[0].tier.startsWith("Large") && rates[0].n === 2 && rates[0].alivePct === 100, JSON.stringify(rates));
  const thread = buildDailyThread(universe, "live", "Dec 8, 2026 UTC");
  check("V5 thread has exactly 5 posts", thread.length === 5);
  check("V5 every post <= 280 chars", thread.every(p=>p.length<=280), thread.map(p=>p.length).join(","));
  check("V5 post1 headline has alive % + count", /Daily Report/.test(thread[0]) && /%/.test(thread[0]) && /3 tracked/.test(thread[0]), thread[0].slice(0,80));
  check("V5 post2 most alive names SOL first", thread[1].includes("$SOL"), thread[1].slice(0,90));
  check("V5 post3 biggest zombie names WIF", thread[2].includes("$WIF"), thread[2].slice(0,90));
  check("V5 post4 tier insight present", /Size is survival|long tail/i.test(thread[3]));
  check("V5 post5 methodology + link placeholder + tags", /Method:/.test(thread[4]) && thread[4].includes("[dashboard link]") && thread[4].includes("#LongTail"));
  const demoThread = buildDailyThread(universe, "demo", "Dec 8, 2026 UTC");
  check("V5 demo thread labelled DEMO", demoThread[4].includes("DEMO"));
  check("V5 empty-universe thread does not crash", buildDailyThread([], "live", "x").length === 5);
}

// --- Static / safety checks for v2 surface ---
check("W1 market_chart endpoint wired", html.includes("market_chart") && html.includes("days=30"));
check("W2 sequential fetch with delay (rate-limit respect)", html.includes("await sleep(delay)"));
check("W3 trajectory cache present", html.includes("TRAJ_CACHE"));
check("W4 sparkline fallback present", html.includes("sparkline fallback"));
check("W5 both token programs queried", html.includes("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA") && html.includes("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"));
check("W6 zombie holdings flag in UI", html.includes("ZOMBIE HOLDING") && html.includes("zombie holdings"));
check("W7 unscored honesty in UI", html.includes("never given an invented score") || html.includes("Unscored"));
check("W8 sample holdings labelled illustrative", html.includes("SAMPLE holdings preview") && html.includes("illustrative"));
check("W9 daily thread UI + copy-all", html.includes("Daily Survival Report") && html.includes("Copy whole thread"));
check("W10 judges section present", html.includes("how the criteria map to this app") && html.includes("CoinGecko role") && html.includes("Solana role"));
check("W11 loading + empty states present", html.includes("Loading market data") && html.includes("No trajectories yet") && html.includes("No wallet connected"));
check("W12 still no wallet signing calls", !/signTransaction|signMessage|signAndSendTransaction|sendTransaction/.test(html));
check("W13 still no external script CDN, single script", !/<script[^>]+src=/.test(html) && (html.match(/<script>/g)||[]).length === 1);
check("W14 CSV keeps v1 columns + adds trajectory", html.includes("survival_score,band,tier,trajectory_label"));
check("W15 PNG card still wired", html.includes("downloadPNG") && html.includes("1200"));
check("W16 CoinGecko attribution footer + link", html.includes("Data by") && html.includes("https://www.coingecko.com"));
check("W17 attribution on PNG card + CSV", html.includes("Data by CoinGecko · coingecko.com") && html.includes("# Data by CoinGecko"));
check("W18 hero first screen present", html.includes('id="heroAlive"') && html.includes("Most alive") && html.includes("Fading fastest") && html.includes("renderHero"));
check("W19 .env.example exists with placeholder only", (()=>{ try { const e = fs.readFileSync(".env.example","utf8"); return e.includes("COINGECKO_API_KEY=YOUR_COINGECKO_ANALYST_API_KEY_HERE") && !/CG-[A-Za-z0-9]{20,}/.test(e); } catch(_){ return false; } })());
check("W20 screenshots present", ["screenshots/01-summary-card.png","screenshots/02-survival-charts.png","screenshots/03-trajectory-sol.png"].every(p=>fs.existsSync(p)));

console.log(lines.join("\n"));
console.log(`\nTOTAL: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
