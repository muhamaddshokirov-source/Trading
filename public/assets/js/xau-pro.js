/* ============================================================
   XAUUSD Pro Analytics — indicator & rating engine
   Modelled on the structure used by Investing.com / TradingView:
     - oscillators table (name, value, action)
     - moving averages table (simple vs exponential, 12 rows)
     - aggregated summary: Strong Sell … Strong Buy
     - pivot modes: Classic, Fibonacci, Camarilla, Woodie, DeMark
     - Myfxbook-style performance metrics
   ============================================================ */
(function () {
  const X = window.NX.xau;
  const I = X.indicators;

  /* ---------------- extra indicators ---------------- */
  function rollingMax(arr, n) {
    const out = new Array(arr.length).fill(null);
    const dq = [];
    for (let i = 0; i < arr.length; i++) {
      while (dq.length && arr[dq[dq.length - 1]] <= arr[i]) dq.pop();
      dq.push(i);
      if (dq[0] <= i - n) dq.shift();
      if (i >= n - 1) out[i] = arr[dq[0]];
    }
    return out;
  }
  function rollingMin(arr, n) {
    const out = new Array(arr.length).fill(null);
    const dq = [];
    for (let i = 0; i < arr.length; i++) {
      while (dq.length && arr[dq[dq.length - 1]] >= arr[i]) dq.pop();
      dq.push(i);
      if (dq[0] <= i - n) dq.shift();
      if (i >= n - 1) out[i] = arr[dq[0]];
    }
    return out;
  }

  // Williams %R
  function williamsR(bars, n = 14) {
    const highs = rollingMax(bars.map((b) => b.h), n);
    const lows = rollingMin(bars.map((b) => b.l), n);
    return bars.map((b, i) => {
      if (highs[i] == null) return null;
      const hh = highs[i], ll = lows[i];
      return hh === ll ? -50 : ((hh - b.c) / (hh - ll)) * -100;
    });
  }

  // CCI
  function cci(bars, n = 20) {
    const tp = bars.map((b) => (b.h + b.l + b.c) / 3);
    const smaTp = I.sma(tp, n);
    return tp.map((v, i) => {
      if (i < n - 1) return null;
      const slice = tp.slice(i - n + 1, i + 1);
      const md = slice.reduce((a, b) => a + Math.abs(b - smaTp[i]), 0) / n;
      return md === 0 ? 0 : (v - smaTp[i]) / (0.015 * md);
    });
  }

  // Stochastic RSI
  function stochRsi(closes, n = 14) {
    const r = I.rsi(closes, n);
    const out = [];
    for (let i = 0; i < r.length; i++) {
      if (i < n * 2 || r[i] == null) { out.push(null); continue; }
      const slice = r.slice(i - n + 1, i + 1).filter((v) => v != null);
      const mn = Math.min(...slice), mx = Math.max(...slice);
      out.push(mx === mn ? 50 : ((r[i] - mn) / (mx - mn)) * 100);
    }
    return out;
  }

  // Rate of change %
  function roc(closes, n = 12) {
    return closes.map((v, i) => (i < n ? null : ((v - closes[i - n]) / closes[i - n]) * 100));
  }

  // Ultimate Oscillator (7,14,28)
  function ultimate(bars) {
    const bp = [], tr = [];
    bars.forEach((b, i) => {
      const pc = i ? bars[i - 1].c : b.o;
      bp.push(b.c - Math.min(b.l, pc));
      tr.push(Math.max(b.h, pc) - Math.min(b.l, pc));
    });
    const sum = (arr, n, i) => arr.slice(Math.max(0, i - n + 1), i + 1).reduce((a, b) => a + b, 0);
    return bars.map((_, i) => {
      if (i < 28) return null;
      const a1 = sum(bp, 7, i) / (sum(tr, 7, i) || 1);
      const a2 = sum(bp, 14, i) / (sum(tr, 14, i) || 1);
      const a3 = sum(bp, 28, i) / (sum(tr, 28, i) || 1);
      return 100 * ((4 * a1 + 2 * a2 + a3) / 7);
    });
  }

  // Bull/Bear power (Elder)
  function bullBear(bars, n = 13) {
    const bp = bars.map((b) => b.h - I.ema([b.c], 2)[0]);
    const bull = I.ema(bars.map((b) => b.h - (I.ema([b.c], 2)[0] || b.c)), n);
    const bear = I.ema(bars.map((b) => b.l - (I.ema([b.c], 2)[0] || b.c)), n);
    return bars.map((_, i) => (bull[i] == null || bear[i] == null ? null : bull[i] + bear[i]));
  }

  // Ichimoku (9, 26, 52)
  function ichimoku(bars) {
    const hs = bars.map((b) => b.h), ls = bars.map((b) => b.l);
    const mid = (n) => {
      const hi = rollingMax(hs, n), lo = rollingMin(ls, n);
      return hi.map((h, i) => (h == null || lo[i] == null ? null : (h + lo[i]) / 2));
    };
    const ten = mid(9), kij = mid(26), sB = mid(52);
    const sA = ten.map((v, i) => (v == null || kij[i] == null ? null : (v + kij[i]) / 2));
    return { tenkan: ten, kijun: kij, senkouA: sA, senkouB: sB };
  }

  // VWMA (volume weighted)
  function vwma(bars, n = 20) {
    return bars.map((_, i) => {
      if (i < n - 1) return null;
      const s = bars.slice(i - n + 1, i + 1);
      const pv = s.reduce((a, b) => a + b.c * b.v, 0);
      const vv = s.reduce((a, b) => a + b.v, 0);
      return vv ? pv / vv : null;
    });
  }

  /* ---------------- pivots ---------------- */
  function pivotsAll(bar) {
    const { h, l, c } = bar;
    const pp = (h + l + c) / 3;
    const range = h - l;
    const r2 = +(pp + range);
    const s2 = +(pp - range);
    return {
      classic: {
        pp: pp, r1: 2 * pp - l, r2: pp + range, r3: h + 2 * (pp - l),
        s1: 2 * pp - h, s2: pp - range, s3: l - 2 * (h - pp)
      },
      fibonacci: {
        pp: pp, r1: pp + 0.382 * range, r2: pp + 0.618 * range, r3: pp + range,
        s1: pp - 0.382 * range, s2: pp - 0.618 * range, s3: pp - range
      },
      camarilla: {
        r3: c + range * 1.1 / 4, r2: c + range * 1.1 / 6, r1: c + range * 1.1 / 12,
        s1: c - range * 1.1 / 12, s2: c - range * 1.1 / 6, s3: c - range * 1.1 / 4,
        pp: pp
      },
      woodie: (function () {
        const wpp = (h + l + 2 * c) / 4;
        return {
          pp: wpp, r1: 2 * wpp - l, r2: wpp + range, r3: h + 2 * (wpp - l),
          s1: 2 * wpp - h, s2: wpp - range, s3: l - 2 * (h - wpp)
        };
      })(),
      demark: (function () {
        const x = c > bar.o ? 2 * h + l + c : c < bar.o ? 2 * l + h + c : h + l + 2 * c;
        return { pp: x / 4, r1: x / 2 - l, s1: x / 2 - h };
      })()
    };
  }

  /* ---------------- ratings ---------------- */
  // Investing.com-style: value vs thresholds -> Buy / Sell / Neutral
  function actionFrom(value, buyAbove, sellBelow) {
    if (value == null) return "neutral";
    if (value >= buyAbove) return "buy";
    if (value <= sellBelow) return "sell";
    return "neutral";
  }

  function oscillators(fr) {
    const closes = fr.bars.map((b) => b.c);
    const last = X.last;
    const rows = [];
    const push = (name, value, action, note) => rows.push({ name, value, action, note: note || "" });

    const rsiV = last(fr.rsi);
    push("RSI(14)", rsiV, rsiV == null ? "neutral" : rsiV > 70 ? "sell" : rsiV < 30 ? "buy" : actionFrom(rsiV, 55, 45),
      rsiV > 70 ? "overbought" : rsiV < 30 ? "oversold" : "");

    const stK = last(fr.stoch.k), stD = last(fr.stoch.d);
    push("STOCH(9,6)", stK, stK == null ? "neutral" : stK > 80 ? "sell" : stK < 20 ? "buy" : "neutral",
      stK > 80 ? "overbought" : stK < 20 ? "oversold" : "");

    const sr = last(stochRsi(closes));
    push("STOCHRSI(14)", sr, sr == null ? "neutral" : sr > 80 ? "sell" : sr < 20 ? "buy" : "neutral");

    const macdH = last(fr.hist), macdL = last(fr.macdLine);
    push("MACD(12,26)", macdL, macdH > 0 ? "buy" : macdH < 0 ? "sell" : "neutral");

    const adxV = last(fr.adx.adx);
    push("ADX(14)", adxV, adxV > 25 ? (last(fr.adx.pdi) > last(fr.adx.mdi) ? "buy" : "sell") : "neutral",
      adxV > 25 ? "trending" : "ranging");

    const wr = last(williamsR(fr.bars));
    push("Williams %R", wr, wr == null ? "neutral" : wr > -20 ? "sell" : wr < -80 ? "buy" : "neutral");

    const cciV = last(cci(fr.bars));
    push("CCI(14)", cciV, cciV == null ? "neutral" : cciV > 100 ? "sell" : cciV < -100 ? "buy" : "neutral");

    const atrV = last(fr.atr);
    push("ATR(14)", atrV, "neutral", atrV > 1 ? "high volatility" : "normal");

    const uo = last(ultimate(fr.bars));
    push("Ultimate Osc", uo, uo == null ? "neutral" : uo > 70 ? "sell" : uo < 30 ? "buy" : "neutral");

    const rc = last(roc(closes));
    push("ROC", rc, rc == null ? "neutral" : rc > 0 ? "buy" : "sell");

    const bbv = last(bullBear(fr.bars));
    push("Bull/Bear Power", bbv, bbv == null ? "neutral" : bbv > 0 ? "buy" : "sell");

    const price = fr.bars[fr.bars.length - 1].c;
    const bbU = last(fr.bb.upper), bbL = last(fr.bb.lower);
    push("BB %B", price > bbU ? ">1" : price < bbL ? "<0" : "0.5", price > bbU ? "sell" : price < bbL ? "buy" : "neutral");

    return rows;
  }

  function movingAverages(fr) {
    const closes = fr.bars.map((b) => b.c);
    const price = closes[closes.length - 1];
    const periods = [5, 10, 20, 50, 100, 200];
    const rows = periods.map((p) => {
      const s = X.last(I.sma(closes, p));
      const e = X.last(I.ema(closes, p));
      return {
        period: p,
        simple: s, simpleAction: s == null ? "neutral" : price > s ? "buy" : "sell",
        exp: e, expAction: e == null ? "neutral" : price > e ? "buy" : "sell"
      };
    });
    const ich = ichimoku(fr.bars);
    const tenkan = X.last(ich.tenkan), kijun = X.last(ich.kijun);
    const senA = X.last(ich.senkouA), senB = X.last(ich.senkouB);
    rows.push({
      period: "Ichimoku",
      simple: kijun, simpleAction: kijun == null ? "neutral" : price > kijun ? "buy" : "sell",
      exp: senA, expAction: senA == null ? "neutral" : price > senA && price > senB ? "buy" : "sell",
      label: "Tenkan/Kijun"
    });
    const vw = X.last(vwma(fr.bars, 20));
    rows.push({
      period: "VWMA",
      simple: vw, simpleAction: vw == null ? "neutral" : price > vw ? "buy" : "sell",
      exp: null, expAction: "neutral"
    });
    return rows;
  }

  function summarize(rows) {
    let buy = 0, sell = 0, neutral = 0;
    rows.forEach((r) => {
      if (Array.isArray(r.actions)) {
        r.actions.forEach((a) => { if (a === "buy") buy++; else if (a === "sell") sell++; else neutral++; });
      } else {
        if (r.action === "buy") buy++;
        else if (r.action === "sell") sell++;
        else neutral++;
      }
    });
    const score = buy + sell === 0 ? 0 : ((buy - sell) / (buy + sell)) * 100;
    let verdict = "neutral";
    if (score >= 60) verdict = "strongBuy";
    else if (score >= 20) verdict = "buy";
    else if (score <= -60) verdict = "strongSell";
    else if (score <= -20) verdict = "sell";
    return { buy, sell, neutral, score, verdict, total: buy + sell + neutral };
  }

  const CACHE = {};
  function analysis(tfKey) {
    if (CACHE[tfKey]) return CACHE[tfKey];
    const fr = X.frame(tfKey);
    const osc = oscillators(fr);
    const mas = movingAverages(fr);
    const maRows = mas.map((m) => ({ actions: [m.simpleAction, m.expAction] }));
    const oscSummary = summarize(osc);
    const maSummary = summarize(maRows);
    const totalBuy = oscSummary.buy + maSummary.buy;
    const totalSell = oscSummary.sell + maSummary.sell;
    const totalNeutral = oscSummary.neutral + maSummary.neutral;
    const score = totalBuy + totalSell === 0 ? 0 : ((totalBuy - totalSell) / (totalBuy + totalSell)) * 100;
    let verdict = "neutral";
    if (score >= 50 && totalBuy >= 8) verdict = "strongBuy";
    else if (score >= 20) verdict = "buy";
    else if (score <= -50 && totalSell >= 8) verdict = "strongSell";
    else if (score <= -20) verdict = "sell";
    const result = {
      tf: tfKey, osc, mas, oscSummary, maSummary,
      summary: { buy: totalBuy, sell: totalSell, neutral: totalNeutral, score, verdict }
    };
    CACHE[tfKey] = result;
    return result;
  }

  window.NX = window.NX || {};
  window.NX.pro = {
    analysis,
    oscillators,
    movingAverages,
    pivotsAll,
    indicators: { williamsR, cci, stochRsi, roc, ultimate, bullBear, ichimoku, vwma }
  };
})();
