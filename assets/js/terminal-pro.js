/* ============================================================
   XAUUSD Terminal — Pro analysis console (rendering)
   Gauge + multi-timeframe matrix + oscillator/MA/pivot tables
   + risk map + evidence list. Data layer: assets/js/xau-pro.js
   ============================================================ */
(function () {
  const X = window.NX.xau;
  const P = window.NX.pro;

  const H = {
    lang: () => window.NX.termI18n.lang,
    t: (k) => window.NX.t(k),
    $: (id) => document.getElementById(id),
    money: (v, d) => (v == null ? "—" : Number(v).toFixed(d == null ? 2 : d)),
    // Uzbek/English label pairs
    L: (uz, en) => (window.NX.termI18n.lang === "uz" ? uz : en)
  };

  const VERDICT_KEY = {
    strongBuy: "sb", buy: "b", neutral: "n", sell: "s", strongSell: "ss"
  };
  const VERDICT_T = {
    strongBuy: "t.pro.strongBuy", buy: "t.buy", neutral: "t.neutral",
    sell: "t.sell", strongSell: "t.pro.strongSell"
  };

  const proState = { tab: "osc", tf: "D1" };

  /* ---------- summary gauge (semi-circular, Investing.com style) ---------- */
  function renderGauge(sum) {
    if (!document.getElementById("sumGauge")) return;
    const svg = H.$("sumGauge");
    if (!svg) return;
    const W = 240, Hh = 150, cx = W / 2, cy = 132, r = 96;
    const A0 = Math.PI, A1 = 2 * Math.PI;          // 180deg sweep: left -> right
    const segs = [
      { from: 0.00, to: 0.20, color: "#ff5470" },  // strong sell
      { from: 0.20, to: 0.40, color: "#a8384f" },  // sell
      { from: 0.40, to: 0.60, color: "#3a3f4d" },  // neutral
      { from: 0.60, to: 0.80, color: "#1f9e74" },  // buy
      { from: 0.80, to: 1.00, color: "#14f0a4" }   // strong buy
    ];
    const pt = (f, rr) => {
      const a = A0 + (A1 - A0) * f;
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
    };
    const arc = (f0, f1, rr, w, color) => {
      const [x0, y0] = pt(f0, rr), [x1, y1] = pt(f1, rr);
      const large = f1 - f0 > 0.5 ? 1 : 0;
      return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${rr} ${rr} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}"
        fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="butt"/>`;
    };
    // normalize score (-100..100) -> 0..1
    const frac = Math.max(0, Math.min(1, (sum.score + 100) / 200));

    let out = `<g>`;
    segs.forEach((s) => {
      out += arc(s.from + 0.004, s.to - 0.004, r, 17, s.color);
    });
    // ticks
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      const [x0, y0] = pt(f, r - 15), [x1, y1] = pt(f, r - 20);
      out += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}"
        stroke="rgba(255,255,255,${i % 5 === 0 ? 0.34 : 0.14})" stroke-width="${i % 5 === 0 ? 1.6 : 1}"/>`;
    }
    // needle
    const [nx, ny] = pt(frac, r - 8);
    const [bx, by] = pt(frac, 16);
    out += `<line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}"
      stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity="0.95"/>`;
    out += `<circle cx="${cx}" cy="${cy}" r="6.5" fill="#0a0c12" stroke="#fff" stroke-width="2.2"/>`;
    out += `</g>`;
    svg.innerHTML = out;

    const pill = H.$("sumPill");
    pill.className = "vpill " + VERDICT_KEY[sum.verdict];
    pill.textContent = H.t(VERDICT_T[sum.verdict]);

    H.$("sumScore").textContent = (sum.score >= 0 ? "+" : "") + sum.score.toFixed(0);
    H.$("sumScore").style.color = sum.score > 8 ? "var(--green)" : sum.score < -8 ? "var(--red)" : "var(--muted)";
    H.$("sumBuy").textContent = sum.buy;
    H.$("sumNeutral").textContent = sum.neutral;
    H.$("sumSell").textContent = sum.sell;
    const meter = H.$("sumMeter");
    if (meter) meter.style.left = (frac * 100).toFixed(1) + "%";
  }

  /* ---------- consensus brief text ---------- */
  function renderBrief(a) {
    if (!document.getElementById("sumBrief")) return;
    const el = H.$("sumBrief");
    if (!el) return;
    const s = a.summary;
    const net = s.buy - s.sell;
    const strength = Math.abs(s.score) > 45 ? (H.lang() === "uz" ? "kuchli" : "strong")
      : Math.abs(s.score) > 15 ? (H.lang() === "uz" ? "o'rtacha" : "moderate")
        : (H.lang() === "uz" ? "zaif" : "weak");
    const uz = `Haftalik konsensus: <b>${s.buy}</b> indikator xarid, <b>${s.sell}</b> sotish, <b>${s.neutral}</b> neytral. ` +
      `Sof signal ${net >= 0 ? "+" : ""}${net} — <b>${strength}</b> ${H.t(VERDICT_T[s.verdict])} moyilligi. ` +
      `${s.score > 0 ? "Xarid" : "Sotish"} bosimi ${Math.abs(s.score).toFixed(0)}% nisbatda.`;
    const en = `Weekly consensus: <b>${s.buy}</b> indicators buy, <b>${s.sell}</b> sell, <b>${s.neutral}</b> neutral. ` +
      `Net signal ${net >= 0 ? "+" : ""}${net} — <b>${strength}</b> ${H.t(VERDICT_T[s.verdict])} bias. ` +
      `${s.score > 0 ? "Buy" : "Sell"} pressure at ${Math.abs(s.score).toFixed(0)}%.`;
    el.innerHTML = H.lang() === "uz" ? uz : en;
    if (s.buy + s.sell === 0) {
      el.innerHTML = H.L("Bozor range holatida — aniq signal yo'q. Breakout kutiladi.",
        "Market is range-bound — no clear signal. Wait for breakout.");
    }
  }

  /* ---------- multi-timeframe matrix ---------- */
  const TF_ORDER = ["M5", "M15", "M30", "H1", "H4", "D1"];

  function renderMatrix() {
    if (!document.getElementById("tfMatrix")) return;
    const el = H.$("tfMatrix");
    if (!el) return;
    const head = `<div class="matrix-row head">
        <span>TF</span>
        <span class="pxcol">${H.L("Narx", "Price")}</span>
        <span class="c">${H.t("t.pro.buy")} / ${H.t("t.pro.sell")}</span>
        <span>${H.L("Bosim", "Pressure")}</span>
        <span class="r">${H.L("Ball", "Score")}</span>
      </div>`;

    const livePrice = X.snapshot().price;
    let align = 0;
    const rows = TF_ORDER.map((tf) => {
      const s = P.analysis(tf).summary;
      const score = s.score;
      if (score > 0) align++; else if (score < 0) align--;
      const buyW = (s.buy + s.sell) === 0 ? 33 : (s.buy / (s.buy + s.sell)) * 100;
      return `<div class="matrix-row">
        <span class="tfname">${tf}</span>
        <span class="pxcol px">${H.money(livePrice)}</span>
        <span class="c">
          <span class="pos" style="font-weight:600">${s.buy}</span><span class="dim"> / </span>
          <span class="neg" style="font-weight:600">${s.sell}</span>
        </span>
        <span class="biasbar">
          <i class="b" style="width:${buyW.toFixed(0)}%"></i><i class="s" style="width:${(100 - buyW).toFixed(0)}%"></i>
        </span>
        <span class="score ${score > 8 ? "pos" : score < -8 ? "neg" : "dim"}">${score >= 0 ? "+" : ""}${score.toFixed(0)}</span>
      </div>`;
    }).join("");

    el.innerHTML = head + rows;

    const cons = H.$("matrixConsensus");
    if (cons) {
      const a = P.analysis(proState.tf);
      cons.innerHTML = `<span class="vpill ${VERDICT_KEY[a.summary.verdict]}">${H.t(VERDICT_T[a.summary.verdict])}</span>
        <span class="dim" style="margin-left:8px">${proState.tf}</span>`;
    }
    const al = H.$("matrixAlign");
    if (al) {
      const n = TF_ORDER.length;
      const pct = (align / n) * 100;
      let label;
      if (align >= 5) label = H.L("Yuqori taymfreymlar bilan to'liq mos", "Fully aligned with higher timeframes");
      else if (align >= 3) label = H.L("Ko'pchilik bullish — trend davom etishi mumkin", "Majority bullish — trend continuation likely");
      else if (align <= -5) label = H.L("Barcha taymfreymlarda bearish", "Bearish across all timeframes");
      else if (align <= -3) label = H.L("Ko'pchilik bearish — bosim pastga", "Majority bearish — downward pressure");
      else label = H.L("Aralash signal — yo'nalish noaniq", "Mixed signals — direction unclear");
      al.innerHTML = `${label} <span class="dim">(${align >= 0 ? "+" : ""}${align}/${n} · ${pct.toFixed(0)}%)</span>`;
    }
  }

  /* ---------- tables ---------- */
  function oscTable(a) {
    const rows = a.osc.map((r) => {
      const v = typeof r.value === "number" ? H.money(r.value, Math.abs(r.value) < 10 ? 2 : 1) : r.value;
      return `<tr>
        <td class="iname">${r.name}</td>
        <td class="r num">${v}</td>
        <td class="c"><span class="act ${r.action}">${H.t("t." + r.action)}</span></td>
        <td class="note">${r.note || ""}</td>
      </tr>`;
    }).join("");
    const s = a.oscSummary;
    return `<div class="osc-scroll"><table class="tbl">
      <thead><tr>
        <th>${H.L("Indikator", "Indicator")}</th>
        <th class="r">${H.L("Qiymat", "Value")}</th>
        <th class="c">${H.L("Signal", "Action")}</th>
        <th>${H.L("Izoh", "Note")}</th>
      </tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td colspan="4">
        ${H.L("Oscillator xulosasi", "Oscillator summary")}:
        <b class="pos">${s.buy} ${H.t("t.buy")}</b> ·
        <b style="color:var(--muted)">${s.neutral} ${H.t("t.neutral")}</b> ·
        <b class="neg">${s.sell} ${H.t("t.sell")}</b>
        <span class="dim"> — ${H.t(VERDICT_T[s.verdict])}</span>
      </td></tr></tfoot>
    </table></div>`;
  }

  function maTable(a) {
    const rows = a.mas.map((r) => `<tr>
      <td class="iname">${r.label ? r.label : "MA" + r.period}</td>
      <td class="r num">${H.money(r.simple)}</td>
      <td class="c"><span class="act ${r.simpleAction}">${H.t("t." + r.simpleAction)}</span></td>
      <td class="r num">${H.money(r.exp)}</td>
      <td class="c"><span class="act ${r.expAction}">${H.t("t." + r.expAction)}</span></td>
    </tr>`).join("");
    const s = a.maSummary;
    return `<div class="ma-scroll"><table class="tbl">
      <thead><tr>
        <th>${H.L("Period", "Period")}</th>
        <th class="r">SMA</th><th class="c">${H.L("Signal", "Action")}</th>
        <th class="r">EMA</th><th class="c">${H.L("Signal", "Action")}</th>
      </tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td colspan="5">
        ${H.L("O'rtacha xulosasi", "MA summary")}:
        <b class="pos">${s.buy}</b> / <b style="color:var(--muted)">${s.neutral}</b> / <b class="neg">${s.sell}</b>
        <span class="dim"> — ${H.t(VERDICT_T[s.verdict])}</span>
      </td></tr></tfoot>
    </table></div>`;
  }

  function pivTable() {
    const daily = X.daily();
    const prev = daily[daily.length - 2];
    const piv = P.pivotsAll(prev);
    const modes = [
      ["classic", "Classic"], ["fibonacci", "Fibonacci"], ["camarilla", "Camarilla"],
      ["woodie", "Woodie"], ["demark", "DeMark"]
    ];
    const price = X.snapshot().price;
    const cells = modes.map(([key, name]) => {
      const p = piv[key];
      const keys = ["r3", "r2", "r1", "pp", "s1", "s2", "s3"].filter((k) => p[k] != null);
      const rows = keys.map((k) => `<div class="row ${k}">
        <span>${k === "pp" ? "PP" : k.toUpperCase()}</span>
        <span>${H.money(p[k])}</span>
      </div>`).join("");
      const near = keys.reduce((best, k) => (Math.abs(p[k] - price) < Math.abs(p[best] - price) ? k : best), keys[0]);
      return `<div class="piv-card">
        <h4>${name}</h4>${rows}
        <div class="row" style="margin-top:6px;border-top:1px solid var(--stroke);padding-top:6px">
          <span class="dim" style="font-size:10px">${H.L("Eng yaqin", "Nearest")}</span>
          <span class="dim" style="font-size:10px">${near === "pp" ? "PP" : near.toUpperCase()} · ${H.money(p[near])}</span>
        </div>
      </div>`;
    }).join("");
    return `<div class="piv-grid">${cells}</div>
      <div style="padding:0 12px 12px" class="dim">
        ${H.L("Daraja oldingi kunlik shamdan (H/L/C) hisoblanadi. Camarilla breakout, Fibonacci bo'linish, Woodie intraday uchun.",
          "Levels derived from the previous daily candle (H/L/C). Camarilla for breakouts, Fibonacci for retracements, Woodie for intraday.")}
      </div>`;
  }

  function renderProBody() {
    const body = H.$("proBody");
    if (!body) return;
    const a = P.analysis(proState.tf);
    if (proState.tab === "osc") body.innerHTML = oscTable(a);
    else if (proState.tab === "ma") body.innerHTML = maTable(a);
    else body.innerHTML = pivTable();
  }

  /* ---------- risk map ---------- */
  function renderRisk() {
    if (!document.getElementById("riskGrid")) return;
    const grid = H.$("riskGrid");
    if (!grid) return;
    const s = X.snapshot();
    const a = P.analysis("D1");
    const price = s.price;
    const atr = s.atrD1;
    // volatility-adjusted position sizing: 0.5% risk per trade on 10k account
    const riskPerTrade = 10000 * 0.005;
    const stopDist = atr * 1.5;
    const lots = riskPerTrade / (stopDist * 100); // XAUUSD: 1 lot = $100 per $1 move
    const cells = [
      [H.L("ATR (D1)", "ATR (D1)"), H.money(atr), `${((atr / price) * 100).toFixed(2)}% ${H.L("narxdan", "of price")}`],
      [H.L("Stop masofasi", "Stop distance"), H.money(stopDist), `1.5 × ATR`],
      [H.L("Risk / trade", "Risk per trade"), "$" + H.money(riskPerTrade, 0), `0.5% × $10 000`],
      [H.L("Tavsiya lot", "Suggested lots"), lots.toFixed(2), H.L("XAUUSD, $100/pt", "XAUUSD, $100/pt")],
      [H.L("Kunlik range", "Daily range"), H.money(s.dayRange), `${H.money(s.dayBar.l)} – ${H.money(s.dayBar.h)}`],
      [H.L("Volatillik rejimi", "Volatility regime"), s.atrPct > 1.6 ? H.L("Yuqori", "High") : s.atrPct > 0.9 ? H.L("Normal", "Normal") : H.L("Past", "Low"),
        `${s.adx.d1 > 25 ? H.L("trend", "trending") : H.L("range", "ranging")} · ADX ${H.money(s.adx.d1, 1)}`]
    ];
    grid.innerHTML = cells.map(([k, v, sub]) => `<div class="risk-cell">
      <div class="k">${k}</div><div class="v">${v}</div><div class="s">${sub}</div>
    </div>`).join("");
  }

  /* ---------- evidence list (why the bias) ---------- */
  function renderEvidence() {
    if (!document.getElementById("evidenceList")) return;
    const el = H.$("evidenceList");
    if (!el) return;
    const s = X.snapshot();
    const a = P.analysis("D1");
    const a4 = P.analysis("H4");
    const price = s.price;

    const item = (dir, title, detail) => `<div class="stat-row" style="align-items:flex-start;padding:10px 0;gap:10px">
      <span style="font-size:13px;line-height:1.35;margin-top:1px">${dir === "bull" ? "▲" : dir === "bear" ? "▼" : "●"}</span>
      <div style="flex:1">
        <div style="font-weight:600;font-size:12px">${title}</div>
        <div class="dim" style="font-size:10.5px;line-height:1.5;margin-top:2px">${detail}</div>
      </div>
    </div>`;

    const items = [];
    // trend
    const e50 = s.ema.d1_50, e200 = s.ema.d1_200;
    items.push(e50 > e200
      ? item("bull", H.L("D1 trend yuqoriga", "D1 trend up"), `EMA50 ${H.money(e50)} > EMA200 ${H.money(e200)} — ${H.L("tuzilma bullish", "bullish structure")}`)
      : item("bear", H.L("D1 trend pastga", "D1 trend down"), `EMA50 ${H.money(e50)} < EMA200 ${H.money(e200)} — ${H.L("tuzilma bearish", "bearish structure")}`));
    // price vs pivot
    items.push(price > s.pivot.pp
      ? item("bull", H.L("Pivot ustida", "Above pivot"), `${H.L("Narx", "Price")} ${H.money(price)} > PP ${H.money(s.pivot.pp)}` +
        ` — ${H.L("kun ichida xaridorlar ustun", "buyers in control intraday")}`)
      : item("bear", H.L("Pivot ostida", "Below pivot"), `${H.L("Narx", "Price")} ${H.money(price)} < PP ${H.money(s.pivot.pp)}` +
        ` — ${H.L("kun ichida sotuvchilar ustun", "sellers in control intraday")}`));
    // momentum
    items.push(a4.summary.score > 15
      ? item("bull", H.L("H4 momentum musbat", "H4 momentum positive"), `H4 ${H.t("t.buy")} ${a4.summary.buy} / ${H.t("t.sell")} ${a4.summary.sell} · ${a4.summary.score.toFixed(0)}%`)
      : a4.summary.score < -15
        ? item("bear", H.L("H4 momentum manfiy", "H4 momentum negative"), `H4 ${H.t("t.buy")} ${a4.summary.buy} / ${H.t("t.sell")} ${a4.summary.sell} · ${a4.summary.score.toFixed(0)}%`)
        : item("flat", H.L("H4 momentum neytral", "H4 momentum neutral"), `H4 ${a4.summary.score.toFixed(0)}% — ${H.L("yo'nalish yo'q", "no direction")}`));
    // RSI regime
    items.push(s.rsi.d1 > 65
      ? item("bear", "RSI overbought", `D1 RSI ${H.money(s.rsi.d1, 1)} — ${H.L("qisqa muddatli tuzatish xavfi", "correction risk")}`)
      : s.rsi.d1 < 35
        ? item("bull", "RSI oversold", `D1 RSI ${H.money(s.rsi.d1, 1)} — ${H.L("sakrash ehtimoli", "bounce potential")}`)
        : item("flat", H.L("RSI neytral", "RSI neutral"), `D1 RSI ${H.money(s.rsi.d1, 1)} — ${H.L("momentum uchun joy bor", "room for momentum")}`));
    // volatility
    items.push(s.adx.d1 > 25
      ? item("bull", H.L("Trend kuchli", "Trend strength"), `ADX ${H.money(s.adx.d1, 1)} > 25 — ${H.L("trendli bozor, breakout ishlaydi", "trending market, breakouts work")}`)
      : item("flat", H.L("Range bozor", "Range market"), `ADX ${H.money(s.adx.d1, 1)} < 25 — ${H.L("chegaralarda savdo afzal", "fade the edges")}`));

    el.innerHTML = items.join("");
  }

  /* ---------- performance audit (Myfxbook metric bands) ---------- */
  function renderPerf() {
    if (!document.getElementById("perfGrid")) return;
    const grid = H.$("perfGrid");
    if (!grid || !window.NX.data) return;
    const st = window.NX.data.stats(window.NX.data.trades());
    const uz = H.lang() === "uz";

    // metric bands sourced from Myfxbook conventions
    const band = (v, good, warn, invert) => {
      if (v == null || !isFinite(v)) return "warn";
      if (invert) return v <= good ? "good" : v <= warn ? "warn" : "bad";
      return v >= good ? "good" : v >= warn ? "warn" : "bad";
    };

    const sd = st.avgR ? Math.abs(st.avgR) : 0;
    // Sharpe-ish: mean R / stdev R (per-trade)
    const rs = st.trades.map((x) => x.r);
    const mean = rs.reduce((a, b) => a + b, 0) / (rs.length || 1);
    const variance = rs.reduce((a, b) => a + (b - mean) ** 2, 0) / (rs.length || 1);
    const sharpe = variance > 0 ? mean / Math.sqrt(variance) : 0;
    const recovery = st.maxDdPct > 0 ? (st.net / 10000 * 100) / st.maxDdPct : 0;
    const expR = st.avgR;
    const kelly = st.winRate > 0
      ? (st.winRate / 100) - ((1 - st.winRate / 100) / (st.avgWin && st.avgLoss ? st.avgWin / st.avgLoss : 1))
      : 0;

    const cells = [
      {
        k: uz ? "Profit Factor" : "Profit Factor", v: st.profitFactor.toFixed(2),
        band: band(st.profitFactor, 1.3, 1.1),
        m: uz ? ">1.30 yaxshi · >2.00 tekshir" : ">1.30 good · >2.00 verify"
      },
      {
        k: uz ? "Maks. drawdown" : "Max drawdown", v: st.maxDdPct.toFixed(1) + "%",
        band: band(st.maxDdPct, 15, 25, true),
        m: uz ? "<15% xavfsiz · >25% xavfli" : "<15% safe · >25% risky"
      },
      {
        k: uz ? "Sharpe (R)" : "Sharpe (R)", v: (sharpe >= 0 ? "" : "") + sharpe.toFixed(2),
        band: band(sharpe, 1.0, 0.5),
        m: uz ? ">1.0 professional (200+ trade)" : ">1.0 professional (200+ trades)"
      },
      {
        k: uz ? "Kutilma (R)" : "Expectancy (R)", v: (expR >= 0 ? "+" : "") + expR.toFixed(2) + "R",
        band: band(expR, 0.2, 0.05),
        m: uz ? "har trade o'rtacha natija" : "average result per trade"
      },
      {
        k: uz ? "Recovery Factor" : "Recovery factor", v: recovery.toFixed(2),
        band: band(recovery, 2.0, 1.0),
        m: uz ? "foyda / maks. drawdown" : "net profit / max DD"
      },
      {
        k: uz ? "G'alaba darajasi" : "Win rate", v: st.winRate.toFixed(1) + "%",
        band: band(st.winRate, 50, 40),
        m: `${st.n} ${uz ? "trade" : "trades"} · ${st.avgR >= 0 ? "+" : ""}${st.avgR.toFixed(2)}R ${uz ? "o'rtacha" : "avg"}`
      },
      {
        k: uz ? "Kelly ulushi" : "Kelly fraction", v: (kelly * 100).toFixed(1) + "%",
        band: band(kelly * 100, 10, 2),
        m: uz ? "optimal risk chegarasi" : "optimal risk ceiling"
      },
      {
        k: uz ? "Sof natija" : "Net result", v: "$" + st.net.toFixed(0),
        band: st.net > 0 ? "good" : "bad",
        m: `$${st.grossProfit.toFixed(0)} − $${st.grossLoss.toFixed(0)}`
      }
    ];

    grid.innerHTML = cells.map((c) => `<div class="perf-cell ${c.band}">
      <div class="k"><span>${c.k}</span><span class="dot"></span></div>
      <div class="v">${c.v}</div>
      <div class="m">${c.m}</div>
    </div>`).join("");

    const goods = cells.filter((c) => c.band === "good").length;
    const bads = cells.filter((c) => c.band === "bad").length;
    const grade = bads === 0 && goods >= 6 ? "A" : bads <= 1 && goods >= 4 ? "B" : bads <= 2 ? "C" : "D";
    const pill = H.$("perfGrade");
    if (pill) {
      pill.className = "vpill " + (grade === "A" ? "sb" : grade === "B" ? "b" : grade === "C" ? "n" : "s");
      pill.textContent = uz ? `Baholash: ${grade}` : `Grade: ${grade}`;
    }
    const note = H.$("perfNote");
    if (note) {
      note.innerHTML = uz
        ? `${goods}/8 metrika yashil zonada. Sharpe va kutilma 200+ trade bilan ishonchli bo'ladi — bu demo kitob ${st.n} trade asosida. ` +
          `Kelly ulushi ${(kelly * 100).toFixed(1)}% dan oshmasligi kerak; amalda uning 1/4 qismi ishlatiladi.`
        : `${goods}/8 metrics in the green. Sharpe and expectancy stabilise with 200+ trades — this demo book uses ${st.n}. ` +
          `Never exceed ${(kelly * 100).toFixed(1)}% Kelly; in practice trade a quarter of it.`;
    }
  }

  /* ---------- public API ---------- */
  function guarded(name, fn) {
    try { fn(); } catch (e) {
      if (window.console && console.warn) console.warn("[pro:" + name + "]", e.message);
    }
  }

  // Section pages carry only the blocks they own: the gauge lives on
  // technical.html, the performance audit on playbook.html, and so on.
  function renderAll() {
    const d1 = P.analysis("D1");
    guarded("gauge", () => renderGauge(d1.summary));
    guarded("brief", () => renderBrief(d1));
    guarded("matrix", () => renderMatrix());
    guarded("body", () => renderProBody());
    guarded("risk", () => renderRisk());
    guarded("evidence", () => renderEvidence());
    guarded("perf", () => renderPerf());
  }

  function init() {
    document.querySelectorAll("[data-ptab]").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("[data-ptab]").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        proState.tab = b.dataset.ptab;
        renderProBody();
      });
    });
    document.querySelectorAll("[data-ptf]").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("[data-ptf]").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        proState.tf = b.dataset.ptf;
        renderProBody();
        renderMatrix();
      });
    });
  }

  window.NX.proUI = { renderAll, init, state: proState };
})();
