/* ============================================================
   XAUUSD — Synthetic-but-realistic market data engine
   Deterministic (seeded): the same bars on every reload.
   ============================================================ */
(function () {
  const SEED = 20261128;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(rnd) {
    let u = 0, v = 0;
    while (u === 0) u = rnd();
    while (v === 0) v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* ------------------------- 1. daily bars ------------------------- */
  const DAYS = 400; // ~ 19 months of trading days
  const TF_MINUTES = { M5: 5, M15: 15, M30: 30, H1: 60, H4: 240, D1: 1440 };

  function buildDaily() {
    const rnd = mulberry32(SEED);
    const bars = [];
    const today = new Date();
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    start.setUTCDate(start.getUTCDate() - Math.ceil(DAYS * 1.45));

    let price = 2016;
    let drift = 0.55;      // $/day trend drift
    let vol = 0.0085;      // daily sigma
    let d = new Date(start);
    let n = 0;

    while (n < DAYS) {
      const dow = d.getUTCDay();
      if (dow !== 0 && dow !== 6) {
        // regime switching: trend → range → trend (typical gold behaviour)
        if (rnd() < 0.035) drift = -drift * (0.55 + rnd() * 0.7);
        if (rnd() < 0.02) vol = Math.min(0.017, Math.max(0.0055, vol * (0.7 + rnd() * 0.8)));
        // volatility clusters (news weeks)
        const shock = rnd() < 0.05 ? 1 + rnd() * 1.6 : 1;

        const ret = gauss(rnd) * vol * shock + drift / price;
        const open = price;
        const close = Math.max(1500, open * (1 + ret));
        const wickUp = Math.abs(gauss(rnd)) * vol * 0.75 * open * shock;
        const wickDn = Math.abs(gauss(rnd)) * vol * 0.75 * open * shock;
        const high = Math.max(open, close) + wickUp;
        const low = Math.min(open, close) - wickDn;
        const rangeVol = Math.abs(close - open) / Math.max(1, high - low);
        const volMult = 0.7 + rangeVol * 1.4 + rnd() * 0.6;

        bars.push({
          t: d.getTime(),
          date: d.toISOString().slice(0, 10),
          o: +open.toFixed(2),
          h: +high.toFixed(2),
          l: +low.toFixed(2),
          c: +close.toFixed(2),
          v: Math.round(140000 * volMult * shock)
        });
        price = close;
        n++;
      }
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return bars;
  }

  const DAILY = buildDaily();
  const LAST = DAILY[DAILY.length - 1];

  /* ----------------------- 2. intraday bars ----------------------- */
  // Each intraday series is generated from its parent daily bar so that
  // OHLC(lower tf) is always consistent with OHLC(higher tf).
  function buildIntraday(tfKey) {
    const minutes = TF_MINUTES[tfKey];
    const barsPerDay = Math.round(1440 / minutes);
    const rnd = mulberry32(SEED + minutes * 7919);
    const out = [];

    DAILY.slice(-60).forEach((day) => {
      const sub = [];
      const step = (day.c - day.o) / barsPerDay;
      let px = day.o;
      let hi = day.o, lo = day.o;
      const dayRange = day.h - day.l;
      for (let i = 0; i < barsPerDay; i++) {
        const noise = gauss(rnd) * dayRange * 0.10;
        const o = px;
        let c = px + step + noise;
        // keep inside the daily envelope
        const up = day.h - (day.c - day.o) * (i / barsPerDay);
        const dn = day.l - (day.c - day.o) * (i / barsPerDay);
        c = Math.min(day.h, Math.max(day.l, c));
        const h = Math.min(day.h, Math.max(o, c) + Math.abs(gauss(rnd)) * dayRange * 0.06);
        const l = Math.max(day.l, Math.min(o, c) - Math.abs(gauss(rnd)) * dayRange * 0.06);
        sub.push({
          t: day.t + minutes * 60000 * i,
          date: day.date,
          time: new Date(day.t + minutes * 60000 * i).toISOString().slice(11, 16),
          o: +o.toFixed(2), h: +h.toFixed(2), l: +l.toFixed(2), c: +c.toFixed(2),
          v: Math.round((day.v / barsPerDay) * (0.55 + rnd() * 1.1))
        });
        px = c;
        hi = Math.max(hi, h); lo = Math.min(lo, l);
      }
      // snap the last bar of the day exactly to the daily close
      if (sub.length) {
        sub[sub.length - 1].c = day.c;
        sub[sub.length - 1].h = Math.max(sub[sub.length - 1].h, day.c);
        sub[sub.length - 1].l = Math.min(sub[sub.length - 1].l, day.c);
      }
      out.push(...sub);
    });
    return out;
  }

  const SERIES = {
    M5: buildIntraday("M5"),
    M15: buildIntraday("M15"),
    M30: buildIntraday("M30"),
    H1: buildIntraday("H1"),
    H4: buildIntraday("H4"),
    D1: DAILY
  };

  /* ------------------------- 3. indicators ------------------------- */
  function sma(vals, n) {
    const out = [];
    let sum = 0;
    for (let i = 0; i < vals.length; i++) {
      sum += vals[i];
      if (i >= n) sum -= vals[i - n];
      out.push(i >= n - 1 ? sum / n : null);
    }
    return out;
  }
  function ema(vals, n) {
    const k = 2 / (n + 1);
    const out = [];
    let prev = null;
    vals.forEach((v, i) => {
      if (i === n - 1) {
        let s = 0;
        for (let j = 0; j < n; j++) s += vals[j];
        prev = s / n;
      } else if (i >= n) {
        prev = v * k + prev * (1 - k);
      }
      out.push(prev);
    });
    return out;
  }
  function rsi(closes, n = 14) {
    const out = [null];
    let gain = 0, loss = 0;
    for (let i = 1; i < closes.length; i++) {
      const d = closes[i] - closes[i - 1];
      const g = Math.max(0, d), l = Math.max(0, -d);
      if (i <= n) {
        gain += g; loss += l;
        if (i === n) {
          gain /= n; loss /= n;
          out.push(loss === 0 ? 100 : 100 - 100 / (1 + gain / loss));
        } else out.push(null);
      } else {
        gain = (gain * (n - 1) + g) / n;
        loss = (loss * (n - 1) + l) / n;
        out.push(loss === 0 ? 100 : 100 - 100 / (1 + gain / loss));
      }
    }
    return out;
  }
  function atr(bars, n = 14) {
    const trs = bars.map((b, i) => {
      if (!i) return b.h - b.l;
      const pc = bars[i - 1].c;
      return Math.max(b.h - b.l, Math.abs(b.h - pc), Math.abs(b.l - pc));
    });
    const out = [];
    let prev = null;
    trs.forEach((tr, i) => {
      if (i === n - 1) {
        prev = trs.slice(0, n).reduce((a, b) => a + b, 0) / n;
        out.push(prev);
      } else if (i >= n) {
        prev = (prev * (n - 1) + tr) / n;
        out.push(prev);
      } else out.push(null);
    });
    return out;
  }
  function macd(closes, fast = 12, slow = 26, sig = 9) {
    const ef = ema(closes, fast), es = ema(closes, slow);
    const line = closes.map((_, i) => (ef[i] != null && es[i] != null ? ef[i] - es[i] : null));
    const clean = line.map((v) => (v == null ? 0 : v));
    const signal = ema(clean, sig).map((v, i) => (line[i] == null ? null : v));
    const hist = line.map((v, i) => (v == null || signal[i] == null ? null : v - signal[i]));
    return { line, signal, hist };
  }
  function bollinger(closes, n = 20, mult = 2) {
    const mid = sma(closes, n);
    const upper = [], lower = [];
    for (let i = 0; i < closes.length; i++) {
      if (mid[i] == null) { upper.push(null); lower.push(null); continue; }
      const slice = closes.slice(i - n + 1, i + 1);
      const m = mid[i];
      const sd = Math.sqrt(slice.reduce((a, b) => a + (b - m) ** 2, 0) / n);
      upper.push(m + mult * sd);
      lower.push(m - mult * sd);
    }
    return { mid, upper, lower };
  }
  function stoch(bars, k = 14, d = 3) {
    const ks = bars.map((b, i) => {
      if (i < k - 1) return null;
      const slice = bars.slice(i - k + 1, i + 1);
      const hh = Math.max(...slice.map((x) => x.h));
      const ll = Math.min(...slice.map((x) => x.l));
      return hh === ll ? 50 : ((b.c - ll) / (hh - ll)) * 100;
    });
    const clean = ks.map((v) => (v == null ? 50 : v));
    return { k: ks, d: sma(clean, d).map((v, i) => (ks[i] == null ? null : v)) };
  }
  function adx(bars, n = 14) {
    const plusDM = [], minusDM = [], trs = [];
    bars.forEach((b, i) => {
      if (!i) { plusDM.push(0); minusDM.push(0); trs.push(b.h - b.l); return; }
      const up = b.h - bars[i - 1].h;
      const dn = bars[i - 1].l - b.l;
      plusDM.push(up > dn && up > 0 ? up : 0);
      minusDM.push(dn > up && dn > 0 ? dn : 0);
      const pc = bars[i - 1].c;
      trs.push(Math.max(b.h - b.l, Math.abs(b.h - pc), Math.abs(b.l - pc)));
    });
    const smooth = (arr) => {
      const out = []; let prev = null;
      arr.forEach((v, i) => {
        if (i === n - 1) { prev = arr.slice(0, n).reduce((a, b) => a + b, 0); out.push(prev); }
        else if (i >= n) { prev = prev - prev / n + v; out.push(prev); }
        else out.push(null);
      });
      return out;
    };
    const tr = smooth(trs), p = smooth(plusDM), m = smooth(minusDM);
    const pdi = tr.map((t, i) => (t ? (100 * p[i]) / t : null));
    const mdi = tr.map((t, i) => (t ? (100 * m[i]) / t : null));
    const dx = pdi.map((v, i) => (v != null && mdi[i] != null && v + mdi[i] ? (100 * Math.abs(v - mdi[i])) / (v + mdi[i]) : null));
    const clean = dx.map((v) => (v == null ? 0 : v));
    const adxVals = smooth(clean).map((v, i) => (dx[i] == null ? null : v / n));
    return { adx: adxVals, pdi, mdi };
  }

  /* ---------------------- 4. pivot levels ---------------------- */
  function pivots(bar) {
    const pp = (bar.h + bar.l + bar.c) / 3;
    const r1 = 2 * pp - bar.l, s1 = 2 * pp - bar.h;
    const r2 = pp + (bar.h - bar.l), s2 = pp - (bar.h - bar.l);
    const r3 = bar.h + 2 * (pp - bar.l), s3 = bar.l - 2 * (bar.h - pp);
    return {
      pp: +pp.toFixed(2), r1: +r1.toFixed(2), r2: +r2.toFixed(2), r3: +r3.toFixed(2),
      s1: +s1.toFixed(2), s2: +s2.toFixed(2), s3: +s3.toFixed(2),
      dayHigh: bar.h, dayLow: bar.l
    };
  }

  /* ---------------------- 5. computed frame ---------------------- */
  function frame(tfKey) {
    const bars = SERIES[tfKey] || SERIES.H1;
    const closes = bars.map((b) => b.c);
    const ema20 = ema(closes, 20), ema50 = ema(closes, 50), ema200 = ema(closes, 200);
    const { line: macdLine, signal: macdSig, hist } = macd(closes);
    const bb = bollinger(closes, 20, 2);
    const rsiV = rsi(closes, 14);
    const atrV = atr(bars, 14);
    const st = stoch(bars, 14, 3);
    const ad = adx(bars, 14);
    return { tf: tfKey, bars, ema20, ema50, ema200, macdLine, macdSig, hist, bb, rsi: rsiV, atr: atrV, stoch: st, adx: ad };
  }

  const last = (arr) => {
    for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null) return arr[i];
    return null;
  };
  const prev = (arr, back = 1) => {
    let seen = 0;
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i] != null) { if (seen === back) return arr[i]; seen++; }
    }
    return null;
  };

  /* ---------------------- 6. snapshot ---------------------- */
  function snapshot() {
    const d1 = frame("D1"), h4 = frame("H4"), h1 = frame("H1");
    const price = LAST.c;
    const prevClose = DAILY[DAILY.length - 2].c;
    const chg = price - prevClose;
    const chgPct = (chg / prevClose) * 100;
    const dayBar = LAST;

    const rsiD1 = last(d1.rsi), rsiH4 = last(h4.rsi), rsiH1 = last(h1.rsi);
    const atrD1 = last(d1.atr), atrH1 = last(h1.atr);
    const macdHistD1 = last(d1.hist), macdHistH4 = last(h4.hist);
    const adxD1 = last(d1.adx.adx), adxH4 = last(h4.adx.adx);

    // session ranges (Asia / London / NY) derived from H1
    const sessionsOf = (date) => {
      const dayBars = h1.bars.filter((b) => b.date === date);
      const pick = (from, to) => dayBars.filter((b) => Number(b.time.slice(0, 2)) >= from && Number(b.time.slice(0, 2)) < to);
      const stat = (arr, label, hours) => {
        if (!arr.length) return { label, hours, high: null, low: null, range: null, avg: null };
        const high = Math.max(...arr.map((b) => b.h));
        const low = Math.min(...arr.map((b) => b.l));
        return { label, hours, high: +high.toFixed(2), low: +low.toFixed(2), range: +(high - low).toFixed(2), avg: null };
      };
      return [
        stat(pick(0, 7), "Asia", "00–07 UTC"),
        stat(pick(7, 12), "London", "07–12 UTC"),
        stat(pick(12, 17), "New York", "12–17 UTC"),
        stat(pick(17, 24), "Late NY", "17–24 UTC")
      ];
    };

    // average session ranges over last 20 sessions
    const dateList = [...new Set(h1.bars.map((b) => b.date))].slice(-20);
    const sessSums = {};
    dateList.forEach((dt) => {
      sessionsOf(dt).forEach((s) => {
        if (s.range == null) return;
        sessSums[s.label] = sessSums[s.label] || { sum: 0, n: 0 };
        sessSums[s.label].sum += s.range;
        sessSums[s.label].n++;
      });
    });

    const sessions = sessionsOf(LAST.date).map((s) => ({
      ...s,
      avg: sessSums[s.label] ? +(sessSums[s.label].sum / sessSums[s.label].n).toFixed(2) : null
    }));

    const pivot = pivots(DAILY[DAILY.length - 2]);

    // swing levels from D1
    const recent = DAILY.slice(-60);
    const swingHigh = Math.max(...recent.map((b) => b.h));
    const swingLow = Math.min(...recent.map((b) => b.l));
    const hi20 = Math.max(...DAILY.slice(-20).map((b) => b.h));
    const lo20 = Math.min(...DAILY.slice(-20).map((b) => b.l));
    const hi50 = Math.max(...DAILY.slice(-50).map((b) => b.h));
    const lo50 = Math.min(...DAILY.slice(-50).map((b) => b.l));

    return {
      symbol: "XAUUSD",
      price,
      prevClose,
      chg,
      chgPct,
      dayBar,
      dayRange: +(dayBar.h - dayBar.l).toFixed(2),
      atrD1,
      atrH1,
      atrPct: atrD1 ? (atrD1 / price) * 100 : 0,
      rsi: { d1: rsiD1, h4: rsiH4, h1: rsiH1 },
      adx: { d1: adxD1, h4: adxH4 },
      macdHist: { d1: macdHistD1, h4: macdHistH4 },
      ema: {
        d1_20: last(d1.ema20), d1_50: last(d1.ema50), d1_200: last(d1.ema200),
        h4_20: last(h4.ema20), h4_50: last(h4.ema50),
        h1_20: last(h1.ema20), h1_50: last(h1.ema50), h1_200: last(h1.ema200)
      },
      bb: { upper: last(d1.bb.upper), mid: last(d1.bb.mid), lower: last(d1.bb.lower) },
      stoch: { k: last(h4.stoch.k), d: last(h4.stoch.d) },
      sessions,
      pivot,
      levels: { hi20, lo20, hi50, lo50, swingHigh, swingLow },
      updatedAt: new Date().toISOString()
    };
  }

  /* ---------------------- 7. events calendar ---------------------- */
  // Recurring, real-world schedule for gold (times in UTC).
  const EVENTS = [
    {
      id: "cpi", name: { uz: "AQSh CPI (inflyatsiya)", en: "US CPI (inflation)" },
      impact: "high", time: "13:30", weekday: 2, freq: "monthly",
      why: { uz: "Inflyatsiya Fed siyosatini belgilaydi → real foiz stavkasi → oltin. Kutilganidan yuqori CPI = oltin uchun bosim.", en: "Inflation drives Fed policy → real yields → gold. CPI above consensus pressures gold." },
      playbook: { uz: "E'lon oldidan pozitsiya ochmang. Reaksiya odatda 15–30 daqiqada shakllanadi, keyin qaytish (mean reversion) ehtimoli yuqori.", en: "Don't hold a position into the print. The reaction usually settles in 15–30 min, then mean-reversion often follows." },
      tags: ["USD", "yields"]
    },
    {
      id: "nfp", name: { uz: "AQSh NFP (bandlik)", en: "US NFP (payrolls)" },
      impact: "high", time: "13:30", weekday: 5, freq: "monthly",
      why: { uz: "Bandlik bozori Fed'ning tezligini ko'rsatadi. Kuchli NFP = USD mustahkamlanadi = oltin bosim ostida.", en: "Labour market strength sets the Fed's pace. Strong NFP = stronger USD = gold under pressure." },
      playbook: { uz: "Birinchi 5 daqiqada spred kengayadi, slippage yuqori. Breakout'ni tasdiqlash uchun kutish yaxshiroq.", en: "Spreads widen and slippage spikes in the first 5 minutes. Wait for a breakout confirmation." },
      tags: ["USD", "rates"]
    },
    {
      id: "fomc", name: { uz: "FOMC qarori + matbuot anjumani", en: "FOMC decision + presser" },
      impact: "high", time: "18:00", weekday: 3, freq: "8 weeks",
      why: { uz: "Foiz stavkasi va dot-plot oltinning o'rtacha muddatli trendini belgilaydi.", en: "Policy rate and dot-plot set gold's medium-term trend." },
      playbook: { uz: "Qaror 18:00, matbuot 18:30. Eng katta harakat ko'pincha Powell gapirayotganda bo'ladi.", en: "Statement at 18:00, presser at 18:30. The biggest move often comes during Powell's remarks." },
      tags: ["Fed", "rates"]
    },
    {
      id: "ppi", name: { uz: "AQSh PPI", en: "US PPI" },
      impact: "medium", time: "13:30", weekday: 4, freq: "monthly",
      why: { uz: "Ishlab chiqarish inflyatsiyasi CPI uchun oldindan signal.", en: "Producer inflation is a leading signal for CPI." },
      playbook: { uz: "Odatda kichik reaksiya; trend davom etish ehtimoli yuqori.", en: "Usually a muted reaction; trend continuation is more likely." },
      tags: ["USD"]
    },
    {
      id: "retail", name: { uz: "AQSh chakana savdo", en: "US retail sales" },
      impact: "medium", time: "13:30", weekday: 3, freq: "monthly",
      why: { uz: "Iste'mol talabining barometri — USD sezgirligi.", en: "A barometer of consumer demand — USD sensitive." },
      playbook: { uz: "Kutilmadan katta farq bo'lsa USD bilan bir yo'nalishda savdo qiling.", en: "On a big surprise, trade in the USD direction." },
      tags: ["USD"]
    },
    {
      id: "jobless", name: { uz: "Haftalik ishsizlik arizalari", en: "Weekly jobless claims" },
      impact: "low", time: "13:30", weekday: 4, freq: "weekly",
      why: { uz: "Mehnat bozorining haftalik puls ko'rsatkichi.", en: "Weekly pulse of the labour market." },
      playbook: { uz: "Kamdan-kam katta harakat beradi — faqat kutilmagan sakrashda e'tibor bering.", en: "Rarely moves the market — only note big surprises." },
      tags: ["USD"]
    },
    {
      id: "pmi", name: { uz: "ISM / PMI (sanoat)", en: "ISM / PMI (manufacturing)" },
      impact: "medium", time: "15:00", weekday: 1, freq: "monthly",
      why: { uz: "50 dan past/yuqori — iqtisodiy momentum, Fed kutishlariga ta'sir.", en: "Above/below 50 signals momentum and shifts Fed expectations." },
      playbook: { uz: "Sessiya o'rtasida chiqadi — London likvidligi bilan to'qnashadi.", en: "Prints mid-session and collides with London liquidity." },
      tags: ["USD"]
    },
    {
      id: "ecb", name: { uz: "ECB qarori", en: "ECB decision" },
      impact: "medium", time: "12:15", weekday: 4, freq: "6 weeks",
      why: { uz: "EUR/USD orqali dollar indeksiga, demak oltinga ta'sir qiladi.", en: "Moves EUR/USD → dollar index → gold." },
      playbook: { uz: "Oltin reaksiyasi odatda DXY orqali kechikib keladi.", en: "Gold's reaction usually arrives with a lag via DXY." },
      tags: ["EUR", "DXY"]
    },
    {
      id: "cbot", name: { uz: "COMEX oltin ochilishi (NY)", en: "COMEX gold open (NY)" },
      impact: "medium", time: "13:20", weekday: 1, freq: "daily",
      why: { uz: "Fyuchers bozori ochilishi bilan likvidlik va volatillik sakraydi.", en: "Futures open brings a liquidity and volatility jump." },
      playbook: { uz: "Sessiya ochilishidagi range ko'pincha kunlik yo'nalishni belgilaydi.", en: "The opening range often sets the day's direction." },
      tags: ["liquidity"]
    },
    {
      id: "lbma", name: { uz: "LBMA narx fiksatsiyasi (AM/PM)", en: "LBMA gold fix (AM/PM)" },
      impact: "low", time: "15:00", weekday: 1, freq: "daily",
      why: { uz: "Jismoniy bozor hisob-kitoblari — qisqa spayklar bo'ladi.", en: "Physical market settlement — brief spikes." },
      playbook: { uz: "Fiksatsiya atrofida 5–10 daqiqalik sun'iy harakatlarga ishonmang.", en: "Ignore artificial 5–10 minute moves around the fix." },
      tags: ["physical"]
    }
  ];

  /* ---------------------- 8. fundamental drivers ---------------------- */
  const DRIVERS = [
    {
      id: "real-yields",
      title: { uz: "Real foiz stavkalari (TIPS)", en: "Real yields (TIPS)" },
      weight: 30,
      state: "bearish",
      value: "1.88%",
      change: "+0.12",
      summary: {
        uz: "10 yillik real daromadlilik o'sishi oltin uchun eng kuchli bosim omili: foizsiz aktivga nisbatan imkoniyat xarajati oshadi.",
        en: "Rising 10y real yields are the single strongest headwind for gold: the opportunity cost of holding a non-yielding asset increases."
      },
      watch: { uz: "10y TIPS daromadliligi 1.75% dan pastga tushsa — oltin uchun kuchli bullish trigger.", en: "A break below 1.75% on 10y TIPS is a strong bullish trigger for gold." },
      corr: -0.82
    },
    {
      id: "dxy",
      title: { uz: "Dollar indeksi (DXY)", en: "Dollar index (DXY)" },
      weight: 22,
      state: "bearish",
      value: "104.6",
      change: "+0.34",
      summary: {
        uz: "Oltin dollarda narxlanadi: DXY o'ssa, oltin boshqa valyutalarda qimmatlashadi va talab pasayadi.",
        en: "Gold is priced in dollars: a stronger DXY makes it more expensive in other currencies and dampens demand."
      },
      watch: { uz: "DXY 104.0 dan pastga tushishi (oylik support) — oltin uchun ijobiy.", en: "DXY losing the 104.00 monthly support is constructive for gold." },
      corr: -0.74
    },
    {
      id: "fed",
      title: { uz: "Fed siyosati va kutishlar", en: "Fed policy & expectations" },
      weight: 18,
      state: "neutral",
      value: "3.75–4.00%",
      change: "2 cuts priced",
      summary: {
        uz: "Bozor keyingi 12 oyda 2 marta pasaytirishni narxlayapti. Kutilmalar yumshasa — oltin uchun qulay muhit.",
        en: "The market prices two cuts over the next 12 months. Dovish repricing creates a supportive backdrop for gold."
      },
      watch: { uz: "CME FedWatch: mart uchrashuvi uchun 25bp pasaytirish ehtimoli 60% dan oshsa — bullish.", en: "CME FedWatch: a >60% probability of a 25bp cut in March is bullish." },
      corr: -0.68
    },
    {
      id: "cb-gold",
      title: { uz: "Markaziy banklar oltin xaridi", en: "Central bank gold buying" },
      weight: 14,
      state: "bullish",
      value: "1 037 t / yil",
      change: "+6.2% YoY",
      summary: {
        uz: "Markaziy banklar (asosan EM) zaxiralarini diversifikatsiya qilmoqda — bu narxga sezgir bo'lmagan barqaror talab.",
        en: "Central banks (mostly EM) continue diversifying reserves — price-insensitive, structural demand."
      },
      watch: { uz: "WGC choraklik hisoboti: 300 t dan yuqori xarid — tizimli qo'llab-quvvatlash.", en: "WGC quarterly report: buying above 300t is systemic support." },
      corr: 0.45
    },
    {
      id: "geopolitics",
      title: { uz: "Geosiyosat va xavfdan qochish", en: "Geopolitics & risk-off" },
      weight: 10,
      state: "bullish",
      value: "Elevated",
      change: "+",
      summary: {
        uz: "Harbiy mojarolar va savdo tarif shovqinlari xavfsiz boshpana talabini oshiradi — spayklar tez, lekin barqaror emas.",
        en: "Conflicts and tariff noise raise safe-haven demand — spikes are fast but rarely durable."
      },
      watch: { uz: "VIX 20 dan yuqoriga chiqishi bilan birga DXY pasaysa — klassik risk-off oltin setup.", en: "VIX above 20 together with falling DXY is the classic risk-off gold setup." },
      corr: 0.55
    },
    {
      id: "etf",
      title: { uz: "ETF oqimlari (GLD)", en: "ETF flows (GLD)" },
      weight: 6,
      state: "neutral",
      value: "−4.1 t",
      change: "5-day",
      summary: {
        uz: "G'arb investitsiya talabining indikatori. Oqimlar ijobiyga aylansa, trend davom etadi.",
        en: "A gauge of Western investment demand. Positive flows confirm continuation."
      },
      watch: { uz: "5 kunlik oqim +10 t dan oshsa — momentum tasdiqlanadi.", en: "Five-day flows above +10t confirm momentum." },
      corr: 0.62
    }
  ];

  /* ---------------------- 9. correlations ---------------------- */
  const CORRELATIONS = [
    { pair: "XAUUSD ↔ DXY", value: -0.74, note: { uz: "Kuchli teskari bog'liqlik", en: "Strong inverse link" } },
    { pair: "XAUUSD ↔ US10Y real", value: -0.82, note: { uz: "Eng kuchli driver", en: "Strongest driver" } },
    { pair: "XAUUSD ↔ USDJPY", value: -0.58, note: { uz: "Risk sentiment proxy", en: "Risk sentiment proxy" } },
    { pair: "XAUUSD ↔ SPX", value: 0.21, note: { uz: "Zaif, likvidlik orqali", en: "Weak, via liquidity" } },
    { pair: "XAUUSD ↔ BTC", value: 0.34, note: { uz: "Deganish aktivlar", en: "Debasement assets" } },
    { pair: "XAUUSD ↔ Silver", value: 0.86, note: { uz: "Oltin/kumush nisbati", en: "Gold/silver ratio" } },
    { pair: "XAUUSD ↔ Oil", value: 0.18, note: { uz: "Inflyatsiya kanali", en: "Inflation channel" } },
    { pair: "XAUUSD ↔ Copper", value: 0.27, note: { uz: "Global o'sish signali", en: "Global growth signal" } }
  ];

  /* ---------------------- 10. technical playbook ---------------------- */
  function bias() {
    const s = snapshot();
    const vote = (label, value, weight, bullishIf) => {
      const bull = typeof bullishIf === "function" ? bullishIf(value) : value > bullishIf;
      return { label, value, weight, bull };
    };
    const items = [
      vote("D1 trend (EMA50/200)", `${s.ema.d1_50 > s.ema.d1_200 ? "bullish" : "bearish"}`, 25, s.ema.d1_50 > s.ema.d1_200),
      vote("H4 trend (EMA20/50)", `${s.ema.h4_20 > s.ema.h4_50 ? "bullish" : "bearish"}`, 20, s.ema.h4_20 > s.ema.h4_50),
      vote("D1 RSI", s.rsi.d1 ? s.rsi.d1.toFixed(1) : "—", 15, s.rsi.d1 > 50),
      vote("D1 MACD hist", s.macdHist.d1 ? s.macdHist.d1.toFixed(2) : "—", 15, s.macdHist.d1 > 0),
      vote("ADX (trend kuchi)", s.adx.d1 ? s.adx.d1.toFixed(1) : "—", 10, s.adx.d1 > 20),
      vote("Narx vs D1 pivot", `PP ${s.pivot.pp.toFixed(2)}`, 15, s.price > s.pivot.pp)
    ];
    const total = items.reduce((a, b) => a + b.weight, 0);
    const score = items.reduce((a, b) => a + (b.bull ? b.weight : 0), 0);
    const pct = Math.round((score / total) * 100);
    const verdict = pct >= 65 ? "bullish" : pct <= 35 ? "bearish" : "neutral";
    return { items, score: pct, verdict, price: s.price };
  }

  window.NX = window.NX || {};
  window.NX.xau = {
    SEED,
    TF: Object.keys(TF_MINUTES),
    daily: () => DAILY.slice(),
    series: (tf) => (SERIES[tf] || SERIES.H1).slice(),
    frame,
    snapshot,
    bias,
    events: () => EVENTS.slice(),
    drivers: () => DRIVERS.slice(),
    correlations: () => CORRELATIONS.slice(),
    indicators: { sma, ema, rsi, atr, macd, bollinger, stoch, adx },
    last,
    prev
  };
})();
