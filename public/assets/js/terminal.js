/* ============================================================
   XAUUSD Terminal — page logic
   ============================================================ */
(function () {
  const X = window.NX.xau;
  const PC = window.NX.pricechart;
  const C = window.NX.chart;
  const F = window.NX.fmt;
  const t = (k, v) => window.NX.t(k, v);
  const lang = () => window.NX.termI18n.lang;
  const L = (obj) => (typeof obj === "string" ? obj : obj[lang()] || obj.uz || obj.en || "");
  const $ = (id) => document.getElementById(id);

  const state = {
    tf: "H1",
    limit: { M5: 180, M15: 160, M30: 140, H1: 130, H4: 120, D1: 150 },
    extras: true,
    impact: "all",
    chart: null
  };

  const money = (v, d) => (v == null ? "—" : v.toFixed(d == null ? 2 : d));
  const signed = (v, d) => (v == null ? "—" : (v >= 0 ? "+" : "") + v.toFixed(d == null ? 2 : d));
  const cls = (v) => (v > 0 ? "pos" : v < 0 ? "neg" : "muted");

  /* ====================== ticker ====================== */
  function renderTicker() {
    const s = X.snapshot();
    const b = X.bias();
    const hi = s.levels.hi20, lo = s.levels.lo20;
    const pos = ((s.price - lo) / (hi - lo)) * 100;
    const items = [
      { hero: true, k: "XAUUSD", v: money(s.price), chg: `${signed(s.chg)} (${signed(s.chgPct)}%)`, live: true },
      { k: "Bias", v: `${b.score}%`, chg: t("t.bias." + b.verdict) },
      { k: t("t.dayRange"), v: money(s.dayRange), chg: `${s.dayBar.l.toFixed(2)} – ${s.dayBar.h.toFixed(2)}` },
      { k: t("t.atr"), v: money(s.atrD1), chg: `${s.atrPct.toFixed(2)}%` },
      { k: "RSI D1", v: money(s.rsi.d1, 1), chg: s.rsi.d1 > 70 ? "overbought" : s.rsi.d1 < 30 ? "oversold" : "neutral" },
      { k: "ADX D1", v: money(s.adx.d1, 1), chg: s.adx.d1 > 25 ? "trending" : "ranging" },
      { k: "20d position", v: `${pos.toFixed(0)}%`, chg: `${lo.toFixed(0)} – ${hi.toFixed(0)}` },
      { k: "DXY", v: "104.6", chg: "+0.34" },
      { k: "US10Y real", v: "1.88%", chg: "+0.12" }
    ];
    $("ticker").innerHTML = items.map((i) => `
      <div class="tick ${i.hero ? "hero" : ""}">
        ${i.live ? '<span class="live-dot"></span>' : ""}
        <span class="k">${i.k}</span>
        <span class="v">${i.v}</span>
        <span class="chg dim">${i.chg}</span>
      </div>`).join("");
  }

  /* ====================== chart ====================== */
  function overlaysFor(fr) {
    const n = fr.bars.length;
    const emaOv = [
      { values: fr.ema20, color: "#35d0ff", width: 1.3, label: "EMA20" },
      { values: fr.ema50, color: "#ffb545", width: 1.3, label: "EMA50" },
      { values: fr.ema200, color: "#8b5cff", width: 1.5, label: "EMA200" }
    ];
    const bbOv = [
      { values: fr.bb.upper, color: "#8b94a7", dashed: true, opacity: .5 },
      { values: fr.bb.lower, color: "#8b94a7", dashed: true, opacity: .5, fillBand: true, values2: fr.bb.upper }
    ];
    return state.extras ? emaOv.concat(bbOv) : [];
  }

  function isPhone() { return window.matchMedia("(max-width: 820px)").matches; }

  function renderChart() {
    const fr = X.frame(state.tf);
    const s = X.snapshot();
    const requested = isPhone() ? Math.round(state.limit[state.tf] * 0.55) : state.limit[state.tf];
    const limit = Math.min(requested, fr.bars.length);
    const levels = state.extras ? [
      { label: "R1", value: s.pivot.r1, color: "#ff5470" },
      { label: "PP", value: s.pivot.pp, color: "#eaf0f7", strong: true },
      { label: "S1", value: s.pivot.s1, color: "#14f0a4" },
      { label: "20d H", value: s.levels.hi20, color: "#8b5cff" },
      { label: "20d L", value: s.levels.lo20, color: "#8b5cff" }
    ] : [];

    state.chart = PC.priceChart($("priceChart"), {
      bars: fr.bars,
      tf: state.tf,
      limit,
      overlays: overlaysFor(fr),
      levels
    });

    const lastBar = fr.bars[fr.bars.length - 1];
    $("cpPrice").textContent = money(lastBar.c);
    $("cpPrice").className = "p " + cls(lastBar.c - lastBar.o);
    $("cpChange").innerHTML = `<span class="${cls(s.chg)}">${signed(s.chg)} (${signed(s.chgPct)}%)</span>`;
    $("cpOhlc").innerHTML = [
      ["O", lastBar.o], ["H", lastBar.h], ["L", lastBar.l], ["C", lastBar.c]
    ].map(([k, v]) => `<span>${k} <b>${money(v)}</b></span>`).join("") +
      `<span>${state.tf === "D1" ? lastBar.date : lastBar.date + " " + (lastBar.time || "")}</span>`;

    // RSI + MACD panes
    const n = limit;
    const rsiVals = fr.rsi.slice(-n);
    const macdVals = fr.macdLine.slice(-n);
    const sigVals = fr.macdSig.slice(-n);
    const histVals = fr.hist.slice(-n);

    PC.oscillator($("macdPane"), {
      lines: [
        { values: macdVals, color: "#35d0ff" },
        { values: sigVals, color: "#ffb545" }
      ],
      histogram: histVals,
      zeroLine: true,
      min: null, max: null
    });
    PC.oscillator($("rsiPane"), {
      lines: [{ values: rsiVals, color: "#8b5cff" }],
      bands: [{ value: 70, label: "70" }, { value: 50, label: "" }, { value: 30, label: "30" }],
      min: 0, max: 100
    });

    const lastRsi = X.last(fr.rsi);
    $("rsiVal").textContent = money(lastRsi, 1);
    $("rsiVal").className = lastRsi > 70 ? "neg" : lastRsi < 30 ? "pos" : "";
    const lastHist = X.last(fr.hist);
    $("macdVal").textContent = (lastHist >= 0 ? "+" : "") + money(lastHist, 2);
    $("macdVal").className = cls(lastHist);

    // level strip
    $("levelStrip").innerHTML = [
      { label: "PP", v: s.pivot.pp, c: "#eaf0f7" },
      { label: "R1", v: s.pivot.r1, c: "#ff5470" },
      { label: "R2", v: s.pivot.r2, c: "#ff5470" },
      { label: "S1", v: s.pivot.s1, c: "#14f0a4" },
      { label: "S2", v: s.pivot.s2, c: "#14f0a4" },
      { label: "20d H", v: s.levels.hi20, c: "#8b5cff" },
      { label: "20d L", v: s.levels.lo20, c: "#8b5cff" }
    ].map((l) => `<span class="level-pill"><i style="background:${l.c}"></i>${l.label} <b>${money(l.v)}</b></span>`).join("");
  }

  /* ====================== bias ====================== */
  function renderBias() {
    const b = X.bias();
    PC.gauge($("biasDial").querySelector("svg") ? $("biasDial") : $("biasDial"), { value: b.score });
    // keep the text overlay
    const dial = $("biasDial");
    dial.querySelector("svg").style.position = "absolute";
    dial.insertAdjacentHTML("beforeend", "");
    if (!dial.querySelector(".val")) dial.innerHTML += '<div class="val"><b id="biasScore">—</b><span>' + t("t.bias.score") + "</span></div>";
    $("biasScore") && ($("biasScore").textContent = b.score + "%");

    const v = $("biasVerdict");
    v.textContent = t("t.bias." + b.verdict);
    v.className = "bias-verdict " + b.verdict;
    $("biasHint").textContent = b.verdict === "bullish"
      ? (lang() === "uz" ? "Tuzilma yuqoriga — faqat long setup qidiring" : "Structure is up — hunt longs only")
      : b.verdict === "bearish"
        ? (lang() === "uz" ? "Tuzilma pastga — faqat short setup qidiring" : "Structure is down — hunt shorts only")
        : (lang() === "uz" ? "Aniqlik yo'q — range savdo yoki kutish" : "No edge — range trade or stand aside");

    $("biasVotes").innerHTML = b.items.map((i) => `
      <div class="vote">
        <span>${i.label}</span>
        <b>${i.value}</b>
        <i class="${i.bull ? "b" : "s"}">${i.bull ? "BULL" : "BEAR"}</i>
      </div>`).join("");
  }

  /* ====================== events ====================== */
  function eventDates(ev, horizonDays) {
    // Build the next N occurrences of a recurring event (based on refresh date).
    const out = [];
    const now = new Date();
    const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    let cursor = new Date(base);
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    let guard = 0;
    while (out.length < horizonDays && guard++ < 600) {
      if (cursor.getUTCDay() === ev.weekday) {
        const [hh, mm] = ev.time.split(":").map(Number);
        const occ = new Date(cursor);
        occ.setUTCHours(hh, mm, 0, 0);
        if (occ >= new Date(now.getTime() - 86400000)) {
          let include = true;
          if (ev.freq === "monthly") include = cursor.getUTCDate() <= 7 || ev.id === "cpi";
          if (ev.freq === "8 weeks") include = Math.floor(cursor.getTime() / 86400000) % 56 < 7;
          if (ev.freq === "6 weeks") include = Math.floor(cursor.getTime() / 86400000) % 42 < 7;
          if (include) out.push(occ);
        }
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return out;
  }

  function upcomingEvents(limit) {
    const now = Date.now();
    const all = [];
    X.events().forEach((ev) => {
      eventDates(ev, 4).forEach((d) => {
        if (d.getTime() > now - 3600000) all.push({ ev, at: d });
      });
    });
    all.sort((a, b) => a.at - b.at);
    return all.slice(0, limit || 40);
  }

  function countdown(at) {
    const ms = at.getTime() - Date.now();
    if (ms < 0) return { txt: t("t.sess.now"), soon: false };
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    if (h >= 48) return { txt: `${Math.floor(h / 24)}d ${h % 24}h`, soon: false };
    if (h >= 1) return { txt: `${h}h ${m}m`, soon: h < 3 };
    return { txt: `${m}m`, soon: true };
  }

  function dayLabel(at) {
    const now = new Date();
    const d0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const diff = Math.round((Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()) - d0) / 86400000);
    if (diff === 0) return t("t.cal.today");
    if (diff === 1) return t("t.cal.tomorrow");
    return at.toLocaleDateString(lang() === "uz" ? "en-GB" : "en-US", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" });
  }

  function renderNextEvents() {
    const list = upcomingEvents(4);
    $("eventCount").textContent = upcomingEvents(99).length;
    $("nextEventSub").textContent = lang() === "uz" ? "Eng yaqin 4 ta muhim e'lon" : "Next 4 market-moving releases";
    $("nextEvents").innerHTML = list.map(({ ev, at }) => {
      const cd = countdown(at);
      return `<div class="event-row" data-ev="${ev.id}" style="grid-template-columns:1fr auto;padding:9px 10px">
        <div>
          <h4 style="margin-bottom:1px">${L(ev.name)}</h4>
          <div class="when" style="font-size:10.5px">${dayLabel(at)} · ${at.toISOString().slice(11, 16)} UTC</div>
        </div>
        <div style="text-align:right">
          <span class="impact ${ev.impact}">${t("t.cal." + ev.impact)}</span>
          <div class="countdown ${cd.soon ? "soon" : ""}" style="margin-top:4px"><b>${cd.txt}</b></div>
        </div>
      </div>`;
    }).join("");
  }

  function renderCalendar() {
    const list = upcomingEvents(14).filter((x) => state.impact === "all" || x.ev.impact === "high");
    $("eventList").innerHTML = list.map(({ ev, at }, i) => {
      const cd = countdown(at);
      return `<div class="event-row" data-ev="${ev.id}">
        <div class="when"><b>${at.toISOString().slice(11, 16)}</b>${dayLabel(at)}</div>
        <div class="impact-cell"><span class="impact ${ev.impact}">${t("t.cal." + ev.impact)}</span></div>
        <div>
          <h4>${L(ev.name)}</h4>
          <div class="tags">${(ev.tags || []).map((x) => `<span class="pill" style="font-size:9.5px">${x}</span>`).join("")}</div>
        </div>
        <div class="countdown ${cd.soon ? "soon" : ""}">${cd.txt}<br><span class="dim" style="font-size:9.5px">${t("t.cal.in")}</span></div>
        <div class="event-detail">
          <div><span class="k">${t("t.cal.why")}:</span> ${L(ev.why)}</div>
          <div style="margin-top:6px"><span class="k">${t("t.cal.how")}:</span> ${L(ev.playbook)}</div>
        </div>
      </div>`;
    }).join("");

    document.querySelectorAll("#eventList .event-row").forEach((row) => {
      row.addEventListener("click", () => row.classList.toggle("open"));
    });
  }

  /* ====================== drivers ====================== */
  function renderDrivers() {
    const drivers = X.drivers();
    $("driverGrid").innerHTML = drivers.map((d) => `
      <div class="driver reveal in">
        <div class="driver-top">
          <h4>${L(d.title)}</h4>
          <span class="badge ${d.state === "bullish" ? "green" : d.state === "bearish" ? "red" : "amber"}" style="font-size:9.5px">${t("t.drivers." + d.state)}</span>
        </div>
        <div class="val-row">
          <span class="val">${d.value}</span>
          <span class="dim" style="font-size:10.5px">${d.change}</span>
        </div>
        <div class="corr-bar">
          <span>${t("t.drivers.weight")} ${d.weight}%</span>
          <span class="corr-track"><i style="left:0;width:${d.weight * 3}%;background:linear-gradient(90deg,rgba(20,240,164,.5),#14f0a4)"></i></span>
        </div>
        <p>${L(d.summary)}</p>
        <div class="watch"><b>${t("t.drivers.watch")}</b> ${L(d.watch)}</div>
      </div>`).join("");

    const corr = X.correlations();
    $("corrGrid").innerHTML = corr.map((c) => {
      const w = Math.abs(c.value) * 50;
      const left = c.value < 0 ? 50 - w : 50;
      const col = c.value < 0 ? "#ff5470" : "#14f0a4";
      return `<div>
        <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:5px">
          <span>${c.pair}</span>
          <b class="${c.value < 0 ? "neg" : "pos"}">${c.value.toFixed(2)}</b>
        </div>
        <div class="corr-track" style="height:6px"><i style="left:${left}%;width:${w}%;background:${col}"></i></div>
        <div class="dim" style="font-size:10px;margin-top:3px">${L(c.note)}</div>
      </div>`;
    }).join("");
  }

  /* ====================== technical cards ====================== */
  function tfSignal(tfKey) {
    const fr = X.frame(tfKey);
    const price = fr.bars[fr.bars.length - 1].c;
    const e20 = X.last(fr.ema20), e50 = X.last(fr.ema50), e200 = X.last(fr.ema200);
    const rsiV = X.last(fr.rsi), hist = X.last(fr.hist), adxV = X.last(fr.adx.adx);
    let score = 0;
    score += price > e20 ? 1 : -1;
    score += e20 > e50 ? 1 : -1;
    if (e200 != null) score += e50 > e200 ? 1 : -1;
    score += rsiV > 50 ? 1 : -1;
    score += hist > 0 ? 1 : -1;
    const verdict = score >= 2 ? "bullish" : score <= -2 ? "bearish" : "neutral";
    return { tfKey, price, e20, e50, e200, rsiV, hist, adxV, score, verdict };
  }

  function renderTechCards() {
    const tfs = ["D1", "H4", "H1", "M30", "M15", "M5"];
    $("tfCards").innerHTML = tfs.map((k) => {
      const s = tfSignal(k);
      return `<div class="card reveal in" style="padding:14px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
          <b style="font-size:12.5px">${k}</b>
          <span class="badge ${s.verdict === "bullish" ? "green" : s.verdict === "bearish" ? "red" : "amber"}" style="font-size:9.5px">${t("t.bias." + s.verdict)}</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr auto;gap:3px 8px;font-size:11px">
          <span class="dim">EMA20</span><b class="num">${money(s.e20)}</b>
          <span class="dim">EMA50</span><b class="num">${money(s.e50)}</b>
          <span class="dim">EMA200</span><b class="num">${money(s.e200)}</b>
          <span class="dim">RSI14</span><b class="num ${s.rsiV > 70 ? "neg" : s.rsiV < 30 ? "pos" : ""}">${money(s.rsiV, 1)}</b>
          <span class="dim">MACD hist</span><b class="num ${cls(s.hist)}">${signed(s.hist, 2)}</b>
          <span class="dim">ADX</span><b class="num">${money(s.adxV, 1)}</b>
        </div>
      </div>`;
    }).join("");
  }

  function renderIndicators() {
    const fr = X.frame(state.tf);
    const s = X.snapshot();
    const rsiV = X.last(fr.rsi), adxV = X.last(fr.adx.adx), atrV = X.last(fr.atr);
    const stochK = X.last(fr.stoch.k);
    const bbU = X.last(fr.bb.upper), bbL = X.last(fr.bb.lower), bbM = X.last(fr.bb.mid);
    const price = fr.bars[fr.bars.length - 1].c;
    const rows = [
      ["RSI(14)", money(rsiV, 1), rsiV > 70 ? (lang() === "uz" ? "Overbought — ehtiyot" : "Overbought — caution") : rsiV < 30 ? (lang() === "uz" ? "Oversold — imkoniyat" : "Oversold — opportunity") : (lang() === "uz" ? "Neytral zona" : "Neutral zone"), rsiV > 70 ? "neg" : rsiV < 30 ? "pos" : ""],
      ["ADX(14)", money(adxV, 1), adxV > 25 ? (lang() === "uz" ? "Kuchli trend" : "Strong trend") : (lang() === "uz" ? "Trend zaif / range" : "Weak trend / range"), adxV > 25 ? "pos" : "muted"],
      ["ATR(14)", money(atrV, 2), `${((atrV / price) * 100).toFixed(2)}% ${lang() === "uz" ? "kunlik harakat" : "of price"}`, ""],
      ["Stochastic", money(stochK, 1), stochK > 80 ? (lang() === "uz" ? "Yuqori zona" : "Upper zone") : stochK < 20 ? (lang() === "uz" ? "Pastki zona" : "Lower zone") : "—", ""],
      ["Bollinger", `${money(bbL, 0)} – ${money(bbU, 0)}`, price > bbU ? (lang() === "uz" ? "Tashqarida — kengayish" : "Outside upper band") : price < bbL ? (lang() === "uz" ? "Pastda — kengayish" : "Outside lower band") : (lang() === "uz" ? "Kanal ichida" : "Inside channel"), price > bbU ? "neg" : price < bbL ? "pos" : ""],
      ["EMA tartibi", `${fr.ema20 && fr.ema50 && X.last(fr.ema20) > X.last(fr.ema50) ? "20>50" : "20<50"}`, X.last(fr.ema50) > X.last(fr.ema200) ? (lang() === "uz" ? "50>200 — bullish tuzilma" : "50>200 — bullish structure") : (lang() === "uz" ? "50<200 — bearish tuzilma" : "50<200 — bearish structure"), X.last(fr.ema50) > X.last(fr.ema200) ? "pos" : "neg"],
      ["Pivot holati", money(s.pivot.pp), price > s.pivot.pp ? (lang() === "uz" ? "PP dan yuqorida — kun bullish" : "Above PP — bullish day") : (lang() === "uz" ? "PP dan pastda — kun bearish" : "Below PP — bearish day"), price > s.pivot.pp ? "pos" : "neg"]
    ];
    $("indTitle").textContent = (lang() === "uz" ? "Indikatorlar · " : "Indicators · ") + state.tf;
    $("indSub").textContent = lang() === "uz" ? "Joriy taymfreym bo'yicha hisoblangan qiymatlar" : "Values computed on the selected timeframe";
    $("indTable").innerHTML = rows.map(([k, v, note, c]) => `
      <div class="stat-row" style="padding:8px 0">
        <span style="min-width:104px">${k}</span>
        <b class="num ${c}" style="min-width:84px;text-align:right">${v}</b>
        <span class="dim" style="flex:1;text-align:right;font-size:10.5px">${note}</span>
      </div>`).join("");
  }

  function renderStructureLevels() {
    const s = X.snapshot();
    const price = s.price;
    const items = [
      ["20d High", s.levels.hi20, "#8b5cff"],
      ["20d Low", s.levels.lo20, "#8b5cff"],
      ["60d Swing H", s.levels.swingHigh, "#ff5470"],
      ["60d Swing L", s.levels.swingLow, "#14f0a4"],
      ["BB upper", s.bb.upper, "#8b94a7"],
      ["BB lower", s.bb.lower, "#8b94a7"],
      ["EMA200 D1", s.ema.d1_200, "#35d0ff"],
      ["EMA50 D1", s.ema.d1_50, "#ffb545"]
    ];
    $("structLevels").innerHTML = items.map(([name, v, c]) => {
      const dist = ((v - price) / price) * 100;
      return `<div class="lvl">
        <i class="marker" style="background:${c}"></i>
        <span class="name">${name}</span>
        <span class="px">${money(v)}</span>
        <span class="dist ${dist > 0 ? "neg" : "pos"}">${signed(dist, 1)}%</span>
      </div>`;
    }).join("");
  }

  /* ====================== sessions ====================== */
  function renderSessions() {
    const s = X.snapshot();
    const hour = new Date().getUTCHours();
    const windows = { Asia: [0, 7], London: [7, 12], "New York": [12, 17], "Late NY": [17, 24] };
    $("utcClock").innerHTML = `<i class="dot"></i>${new Date().toISOString().slice(11, 16)} UTC`;
    $("sessGrid").innerHTML = s.sessions.map((z) => {
      const w = windows[z.label] || [0, 0];
      const active = hour >= w[0] && hour < w[1];
      const pctOfAvg = z.avg && z.range ? Math.round((z.range / z.avg) * 100) : null;
      return `<div class="sess ${active ? "active" : ""}">
        <h5>${z.label} ${active ? `<span class="badge green" style="font-size:8.5px;padding:1px 5px">${t("t.sess.now")}</span>` : ""}</h5>
        <div class="hrs">${z.hours}</div>
        <div class="rng">${z.range != null ? money(z.range, 1) + " $" : "—"}</div>
        <div class="avg">${t("t.sess.avg")} ${z.avg != null ? money(z.avg, 1) : "—"}${pctOfAvg != null ? ` · ${pctOfAvg}%` : ""}</div>
      </div>`;
    }).join("");

    $("sessChartTitle").textContent = lang() === "uz" ? "Sessiyalar bo'yicha o'rtacha range (20 kun)" : "Average range by session (20 days)";
    $("sessChartSub").textContent = lang() === "uz" ? "Qaysi oynada harakat kattaroq — risk va targetni shunga moslang" : "Where the movement is — size your risk and targets accordingly";
    C.bars($("sessChart"), {
      items: s.sessions.map((z) => ({ label: z.label, value: z.avg || 0, color: z.avg === Math.max(...s.sessions.map((x) => x.avg || 0)) ? "#14f0a4" : "#35d0ff" })),
      height: 220,
      barWidth: 46,
      tipValue: (it) => it.value.toFixed(1) + " USD"
    });
  }

  /* ====================== levels ====================== */
  function renderLevels() {
    const s = X.snapshot();
    const price = s.price;
    const p = s.pivot;
    $("priceBadge").innerHTML = `<i class="dot"></i>${money(price)}`;
    $("pivotSub").textContent = lang() === "uz" ? "Oldingi kun asosida (klassik)" : "Based on previous day (classic)";
    $("pivotList").innerHTML = [
      ["R3", p.r3], ["R2", p.r2], ["R1", p.r1], ["PP", p.pp], ["S1", p.s1], ["S2", p.s2], ["S3", p.s3]
    ].map(([k, v], i) => {
      const dist = ((v - price) / price) * 100;
      const col = i < 3 ? "#ff5470" : i === 3 ? "#eaf0f7" : "#14f0a4";
      return `<div class="lvl"><i class="marker" style="background:${col}"></i><span class="name">${k}</span><span class="px">${money(v)}</span><span class="dist ${dist > 0 ? "neg" : "pos"}">${signed(dist, 1)}%</span></div>`;
    }).join("");

    $("sesLvlSub").textContent = lang() === "uz" ? "Bugungi sessiya ekstremumlari" : "Today's session extremes";
    $("sesLvlList").innerHTML = s.sessions.map((z) => `
      <div class="lvl">
        <i class="marker" style="background:#35d0ff"></i>
        <span class="name">${z.label}</span>
        <span class="px">${z.high != null ? money(z.low, 0) + " – " + money(z.high, 0) : "—"}</span>
        <span class="dist">${z.range != null ? money(z.range, 1) : ""}</span>
      </div>`).join("");

    $("weekSub").textContent = lang() === "uz" ? "Katta taymfreym darajalar" : "Higher timeframe levels";
    $("weekList").innerHTML = [
      ["20 kunlik High", s.levels.hi20], ["20 kunlik Low", s.levels.lo20],
      ["50 kunlik High", s.levels.hi50], ["50 kunlik Low", s.levels.lo50],
      ["Yillik ekstremum (H)", Math.max(...X.daily().slice(-250).map((b) => b.h))],
      ["Yillik ekstremum (L)", Math.min(...X.daily().slice(-250).map((b) => b.l))]
    ].map(([k, v]) => {
      const dist = ((v - price) / price) * 100;
      return `<div class="lvl"><i class="marker" style="background:#8b5cff"></i><span class="name">${k}</span><span class="px">${money(v)}</span><span class="dist ${dist > 0 ? "neg" : "pos"}">${signed(dist, 1)}%</span></div>`;
    }).join("");
  }

  /* ====================== playbook ====================== */
  function renderPlaybook() {
    const rules = ["t.play.r1", "t.play.r2", "t.play.r3", "t.play.r4", "t.play.r5", "t.play.r6"];
    $("rulesList").innerHTML = rules.map((r, i) => `
      <div class="check-row">
        <span style="display:flex;gap:9px;align-items:flex-start">
          <span class="sect-num" style="width:18px;height:18px;font-size:9.5px;flex:0 0 18px">${i + 1}</span>
          <span>${t(r)}</span>
        </span>
      </div>`).join("");

    const s = X.snapshot();
    const atr = s.atrD1 || 25;
    const stop = atr * 1.5;
    const price = s.price;
    const st = window.NX.xau.frame(state.tf);
    const priceTf = st.bars[st.bars.length - 1].c;
    const long = priceTf > (X.last(st.ema50) || price);
    const entry = price;
    const sl = long ? price - stop : price + stop;
    const tp = long ? price + stop * 2 : price - stop * 2;
    const riskUsd = 100;
    const size = riskUsd / stop;

    $("riskBox").innerHTML = `
      <div class="play-card">
        <h4>${t("t.play.entry")} · ${long ? "LONG" : "SHORT"}</h4>
        <p>${money(entry)} <span class="dim">(${state.tf} · EMA50 ${long ? "ustida" : "ostida"})</span></p>
      </div>
      <div class="play-card" style="border-color:rgba(255,84,112,.5)">
        <h4>${t("t.play.stop")} · 1.5 × ATR(14)</h4>
        <p>${money(sl)} <span class="dim">(${money(Math.abs(entry - sl))} ≈ ${((Math.abs(entry - sl) / price) * 100).toFixed(2)}%)</span></p>
      </div>
      <div class="play-card">
        <h4>${t("t.play.target")} · 2R</h4>
        <p>${money(tp)} <span class="dim">(${t("t.play.rr")} 1:2</span>)</p>
      </div>
      <div class="play-card">
        <h4>${t("t.play.size")} · $10,000 · risk 1%</h4>
        <p>${size.toFixed(2)} oz <span class="dim">= $${riskUsd} / ${money(stop)}</span></p>
      </div>
      <p class="dim" style="font-size:11px;line-height:1.6;margin:14px 0 0">${t("t.play.riskNote")}</p>`;

    const rows = [
      ["DXY 104.00 dan pastga tushsa", "XAU long — dollar zaiflashuvi", "up"],
      ["DXY 105.50 dan yuqoriga chiqsa", "XAU short — dollar kuchayishi", "dn"],
      ["CPI kutilmadan past (cooling)", "XAU long — real stavka pasayadi", "up"],
      ["CPI kutilmadan yuqori (hot)", "XAU short — Fed hawkish", "dn"],
      ["Real yield 1.75% dan pastga", "Strukturaviy long — trend davom etadi", "up"],
      ["Geosiyosiy shok / VIX > 20", "Tez long spike, keyin qaytish — trailing stop", "up"],
      ["Narx 20d High dan yuqorida + ADX > 25", "Breakout long, stop ATR ostida", "up"],
      ["Narx 20d Low dan pastda", "Breakdown short, target keyingi support", "dn"]
    ];
    $("scenSub").textContent = lang() === "uz" ? "Qaysi trigger qanday harakatga olib keladi" : "Which trigger leads to which move";
    $("scenTable").innerHTML = `
      <thead><tr><th>${t("t.play.if")}</th><th>${t("t.play.then")}</th><th>${t("t.bias.action")}</th></tr></thead>
      <tbody>${rows.map(([a, b, dir]) => `
        <tr>
          <td>${a}</td>
          <td>${b}</td>
          <td class="${dir === "up" ? "arrow-up" : "arrow-dn"}">${dir === "up" ? "▲ LONG" : "▼ SHORT"}</td>
        </tr>`).join("")}</tbody>`;

    const checks = lang() === "uz"
      ? ["HTF (D1/H4) yo'nalishini tekshirdim", "Setup nomlangan va rejada bor", "Stop ATR asosida, risk ≤ 1%", "Target kamida 1:2 R:R", "Yangilik vaqti yaqin emas", "Kayfiyat xotirjam, tilt yo'q"]
      : ["Checked HTF (D1/H4) direction", "Setup is named and in my plan", "Stop is ATR-based, risk ≤ 1%", "Target is at least 1:2 R:R", "No high-impact news imminent", "Calm state, no tilt"];
    $("checklist").innerHTML = `<div class="g2">` + checks.map((c, i) => `
      <label class="check-row" style="cursor:pointer">
        <span style="display:flex;gap:9px;align-items:center">
          <input type="checkbox" class="rule-cb" data-chk="${i}">
          <span>${c}</span>
        </span>
      </label>`).join("") + `</div>`;
    document.querySelectorAll("[data-chk]").forEach((cb) => {
      cb.addEventListener("change", () => {
        try { localStorage.setItem("nexora.xau.checklist", JSON.stringify([...document.querySelectorAll("[data-chk]")].map((x) => x.checked))); } catch (e) {}
      });
    });
    try {
      const saved = JSON.parse(localStorage.getItem("nexora.xau.checklist") || "[]");
      document.querySelectorAll("[data-chk]").forEach((cb, i) => { cb.checked = !!saved[i]; });
    } catch (e) {}
  }

  /* ====================== news / sentiment ====================== */
  const NEWS = [
    { t: "09:42", h: { uz: "Fed a'zosi: inflyatsiya hali barqaror emas", en: "Fed official: inflation is not yet anchored" }, p: { uz: "Hawkish ohang — real stavkalar yuqori qoladi, oltin uchun bosim.", en: "Hawkish tone — real yields stay high, pressure on gold." }, s: "Reuters" },
    { t: "09:10", h: { uz: "Markaziy banklar oltin xaridini davom ettirmoqda", en: "Central banks keep buying gold" }, p: { uz: "WGC: uchinchi chorakda 337 tonna xarid — rekordga yaqin.", en: "WGC: 337t bought in Q3 — close to record pace." }, s: "WGC" },
    { t: "08:35", h: { uz: "DXY 104.60 da ushlanib turibdi", en: "DXY holds at 104.60" }, p: { uz: "Dollar indeksi qarshilikda — oltin uchun qisqa muddatli tayanch.", en: "Dollar index stalled at resistance — short-term support for gold." }, s: "Bloomberg" },
    { t: "07:58", h: { uz: "Fyuchers bozorida net long pozitsiyalar kamaydi", en: "Futures net longs trimmed" }, p: { uz: "CFTC: spetsifikatorlar long pozitsiyani 4% ga qisqartirdi.", en: "CFTC: speculators cut longs by 4%." }, s: "CFTC" },
    { t: "07:20", h: { uz: "Geosiyosiy xavf: xavfsiz boshpana talabi", en: "Geopolitical risk: safe-haven bid" }, p: { uz: "Mojaro kengayishi xavfi oltinni ushlab turibdi, lekin spike barqaror emas.", en: "Escalation risk supports gold, but spikes are not durable." }, s: "FT" }
  ];

  function renderNews() {
    $("newsFeed").innerHTML = NEWS.map((n) => `
      <div class="feed-item">
        <div class="t">${n.t}</div>
        <div>
          <h5>${L(n.h)}</h5>
          <p>${L(n.p)}</p>
          <span class="src">${n.s}</span>
        </div>
      </div>`).join("");

    const b = X.bias();
    const retailLong = 62 + Math.round(Math.sin(new Date().getUTCDate()) * 8);
    $("sentSub").textContent = lang() === "uz" ? "Lavozim taqsimoti va bias" : "Positioning and bias";
    $("sentBox").innerHTML = `
      <div class="stat-rows" style="margin-top:0">
        <div class="stat-row"><span>${lang() === "uz" ? "Chakana long" : "Retail long"}</span><b class="pos">${retailLong}%</b></div>
        <div class="stat-row"><span>${lang() === "uz" ? "Chakana short" : "Retail short"}</span><b class="neg">${100 - retailLong}%</b></div>
        <div class="stat-row"><span>${lang() === "uz" ? "Institutsional bias" : "Institutional bias"}</span><b class="${b.verdict === "bearish" ? "neg" : "pos"}">${t("t.bias." + b.verdict)}</b></div>
        <div class="stat-row"><span>ETF oqimi (5d)</span><b class="neg">−4.1 t</b></div>
        <div class="stat-row"><span>${lang() === "uz" ? "Xulosa" : "Takeaway"}</span><b class="dim" style="font-weight:500;max-width:190px;text-align:right;font-size:11px">${
          retailLong > 60
            ? (lang() === "uz" ? "Ko'pchilik long — kontrarian ehtiyotkorlik" : "Crowd is long — contrarian caution")
            : (lang() === "uz" ? "Pozitsiyalar balanslangan" : "Positioning is balanced")
        }</b></div>
      </div>`;
  }

  /* ====================== nav spy ====================== */
  function initSpy() {
    const sections = [...document.querySelectorAll("section.sect")].map((s) => s.id);
    const links = [...document.querySelectorAll("[data-spy]")];
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const id = en.target.id;
        links.forEach((l) => l.classList.toggle("on", l.dataset.spy === id));
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    sections.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  /* ====================== boot ====================== */
  function renderAll() {
    renderTicker();
    renderChart();
    renderBias();
    renderNextEvents();
    renderTechCards();
    renderIndicators();
    renderStructureLevels();
    renderDrivers();
    renderCalendar();
    renderSessions();
    renderLevels();
    renderPlaybook();
    renderNews();
    window.NX.termI18n.apply();
    document.querySelectorAll("#langSwitch button").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang()));
  }

  function initMobileNav() {
    const burger = $("navBurger");
    const links = $("navLinks");
    if (!burger || !links) return;
    burger.addEventListener("click", () => {
      const open = links.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    links.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => {
      links.classList.remove("open");
      burger.setAttribute("aria-expanded", "false");
    }));
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderAll();
    initSpy();
    initMobileNav();

    document.querySelectorAll("#langSwitch button").forEach((b) => {
      b.addEventListener("click", () => { window.NX.termI18n.set(b.dataset.lang); renderAll(); });
    });

    document.querySelectorAll("#tfGroup button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#tfGroup button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        state.tf = b.dataset.tf;
        renderChart();
        renderIndicators();
      });
    });

    document.querySelectorAll("#impactFilter button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#impactFilter button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        state.impact = b.dataset.impact;
        renderCalendar();
      });
    });

    setInterval(() => { renderTicker(); renderNextEvents(); }, 30000);

    let wasPhone = isPhone();
    let rt;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const nowPhone = isPhone();
        if (nowPhone !== wasPhone) { wasPhone = nowPhone; renderChart(); }
      }, 180);
    });
    document.querySelectorAll(".year").forEach((el) => { el.textContent = new Date().getFullYear(); });
  });
})();
