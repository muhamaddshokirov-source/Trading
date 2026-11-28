/* ============================================================
   Terminal i18n (UZ / EN)
   ============================================================ */
(function () {
  const D = {
    uz: {
      "t.nav.terminal": "Terminal",
      "t.nav.overview": "Umumiy ko'rinish",
      "t.nav.technical": "Texnik tahlil",
      "t.nav.fundamental": "Fundamental",
      "t.nav.calendar": "Kalendar",
      "t.nav.sessions": "Sessiyalar",
      "t.nav.levels": "Darajalar",
      "t.nav.playbook": "Playbook",
      "t.nav.journal": "Jurnal",
      "t.nav.suite": "Trading jurnali (eski)",
      "t.rail.analysis": "Tahlil",
      "t.rail.tools": "Vositalar",
      "t.rail.other": "Boshqa",

      "t.price": "Narx",
      "t.change": "O'zgarish",
      "t.dayRange": "Kunlik range",
      "t.atr": "ATR (D1)",
      "t.bias": "Bias",
      "t.rsi": "RSI (D1)",
      "t.adx": "ADX (D1)",
      "t.vol": "Volatillik",
      "t.live": "Jonli demo",
      "t.updated": "Yangilandi",

      "t.overview": "Umumiy ko'rinish",
      "t.overviewSub": "XAUUSD bo'yicha bir qarashda: narx, bias, indikatorlar va bugungi asosiy hodisalar",
      "t.techTitle": "Texnik tahlil",
      "t.techSub": "Ko'p taymfreymli tuzilma: trend, momentum, volatillik, darajalar",
      "t.fundTitle": "Fundamental tahlil",
      "t.fundSub": "Oltin harakatini boshqaruvchi 6 asosiy omil va ularning og'irligi",
      "t.calTitle": "Iqtisodiy kalendar",
      "t.calSub": "Oltin uchun eng muhim hodisalar — vaqt, ta'sir darajasi va savdo rejasi",
      "t.sessTitle": "Sessiya tahlili",
      "t.sessSub": "Kunlik likvidlik oynalari: qaysi sessiyada range va volatillik yuqori",
      "t.levelsTitle": "Kalit darajalar",
      "t.levelsSub": "Pivotlar, sessiya ekstremumlari va haftalik/oylik darajalar",
      "t.playTitle": "Savdo playbook",
      "t.playSub": "Qoidalar, risk modeli va stsenariy matritsasi",
      "t.newsTitle": "Bozor mavzulari",
      "t.newsSub": "Hozir oltin narxini harakatlantirayotgan asosiy hikoyalar",

      "t.chart.title": "XAUUSD · narx harakati",
      "t.chart.ema": "EMA",
      "t.chart.bb": "Bollinger",
      "t.chart.levels": "Darajalar",
      "t.chart.sessions": "Sessiya",
      "t.chart.pivots": "Pivotlar",
      "t.chart.reset": "Reset",

      "t.bias.title": "Bias dvigateli",
      "t.bias.sub": "6 ta omil bo'yicha vaznli ovoz berish",
      "t.bias.bullish": "Bullish",
      "t.bias.bearish": "Bearish",
      "t.bias.neutral": "Neytral",
      "t.bias.score": "ball",
      "t.bias.action": "Bias asosida",
      "t.bias.rule": "Bias 65% dan yuqori bo'lsa — faqat long. 35% dan past — faqat short. O'rtada — range savdo yoki kutish.",

      "t.drivers.title": "Nimaga bog'liq?",
      "t.drivers.sub": "Oltin narxini boshqaruvchi omillar — og'irlik va joriy holat",
      "t.drivers.weight": "vazn",
      "t.drivers.watch": "Kuzatish kerak:",
      "t.drivers.corr": "korrelyatsiya",
      "t.drivers.bullish": "bullish",
      "t.drivers.bearish": "bearish",
      "t.drivers.neutral": "neytral",
      "t.corr.title": "Korrelyatsiyalar",
      "t.corr.sub": "Oltin bilan bog'liq aktivlar (90 kunlik)",

      "t.cal.next": "Keyingi hodisalar",
      "t.cal.impact": "Ta'sir",
      "t.cal.why": "Nega muhim?",
      "t.cal.how": "Qanday savdo qilish?",
      "t.cal.in": "qoldi",
      "t.cal.today": "Bugun",
      "t.cal.tomorrow": "Ertaga",
      "t.cal.high": "Yuqori",
      "t.cal.medium": "O'rta",
      "t.cal.low": "Past",
      "t.cal.all": "Barchasi",
      "t.cal.onlyHigh": "Faqat yuqori",

      "t.sess.now": "Hozir",
      "t.sess.avg": "O'rtacha",
      "t.sess.current": "Bugungi",
      "t.sess.best": "Eng yaxshi savdo oynasi",
      "t.sess.worst": "Eng past likvidlik",
      "t.sess.note": "London + NY qoplamasi (12:00–16:00 UTC) — eng katta harakatlar shu oynada bo'ladi.",

      "t.levels.pivot": "Kunlik pivot",
      "t.levels.session": "Sessiya darajalari",
      "t.levels.week": "Hafta / oy",
      "t.levels.price": "Joriy narx",
      "t.levels.dist": "masofa",

      "t.play.rules": "Asosiy qoidalar",
      "t.play.risk": "Risk modeli",
      "t.play.scen": "Stsenariy matritsasi",
      "t.play.checklist": "Savdo oldidan checklist",
      "t.play.entry": "Kirish",
      "t.play.stop": "Stop",
      "t.play.target": "Target",
      "t.play.size": "Pozitsiya hajmi",
      "t.play.rr": "R:R",
      "t.play.if": "Agar",
      "t.play.then": "Unda",
      "t.play.riskNote": "1% qoidasi: 10 000$ hisobda 1 savdo uchun maksimal risk 100$. Stop = ATR × 1.5 bo'lsa, lot hajmi shundan kelib chiqadi.",
      "t.play.r1": "Hech qachon 1% dan ko'p risk qilmang",
      "t.play.r2": "Faqat London yoki NY sessiyasida savdo qiling",
      "t.play.r3": "Yuqori ta'sirli yangilikdan 15 daqiqa oldin pozitsiya ochmang",
      "t.play.r4": "H4 tuzilma bilan bir yo'nalishda bo'lmagan savdo — o'tkazib yuboriladi",
      "t.play.r5": "Kunlik 2% zarardan keyin terminalni yoping",
      "t.play.r6": "Har savdoni jurnalga yozing — sabab bilan",

      "t.footer.note": "Bu demo terminal. Narxlar simulyatsiya qilingan, savdo tavsiyasi emas.",
      "t.footer.suite": "Trading jurnali",
      "t.footer.theme": "Ko'rinish",

      "t.osc.macd": "MACD (12,26,9)",
      "t.osc.rsi": "RSI (14)",
      "t.osc.atr": "ATR (14)",
      "t.osc.volume": "Hajm"
    },

    en: {
      "t.nav.terminal": "Terminal",
      "t.nav.overview": "Overview",
      "t.nav.technical": "Technical",
      "t.nav.fundamental": "Fundamental",
      "t.nav.calendar": "Calendar",
      "t.nav.sessions": "Sessions",
      "t.nav.levels": "Levels",
      "t.nav.playbook": "Playbook",
      "t.nav.journal": "Journal",
      "t.nav.suite": "Trading journal (legacy)",
      "t.rail.analysis": "Analysis",
      "t.rail.tools": "Tools",
      "t.rail.other": "Other",

      "t.price": "Price",
      "t.change": "Change",
      "t.dayRange": "Day range",
      "t.atr": "ATR (D1)",
      "t.bias": "Bias",
      "t.rsi": "RSI (D1)",
      "t.adx": "ADX (D1)",
      "t.vol": "Volatility",
      "t.live": "Live demo",
      "t.updated": "Updated",

      "t.overview": "Overview",
      "t.overviewSub": "XAUUSD at a glance: price, bias, indicators and today's key events",
      "t.techTitle": "Technical analysis",
      "t.techSub": "Multi-timeframe structure: trend, momentum, volatility, levels",
      "t.fundTitle": "Fundamental analysis",
      "t.fundSub": "The six drivers behind gold, weighted by current importance",
      "t.calTitle": "Economic calendar",
      "t.calSub": "The events that matter for gold — timing, impact and playbook",
      "t.sessTitle": "Session analysis",
      "t.sessSub": "Daily liquidity windows: where range and volatility live",
      "t.levelsTitle": "Key levels",
      "t.levelsSub": "Pivots, session extremes and weekly/monthly levels",
      "t.playTitle": "Trading playbook",
      "t.playSub": "Rules, risk model and scenario matrix",
      "t.newsTitle": "Market themes",
      "t.newsSub": "What is driving gold right now",

      "t.chart.title": "XAUUSD · price action",
      "t.chart.ema": "EMA",
      "t.chart.bb": "Bollinger",
      "t.chart.levels": "Levels",
      "t.chart.sessions": "Sessions",
      "t.chart.pivots": "Pivots",
      "t.chart.reset": "Reset",

      "t.bias.title": "Bias engine",
      "t.bias.sub": "Weighted vote across six factors",
      "t.bias.bullish": "Bullish",
      "t.bias.bearish": "Bearish",
      "t.bias.neutral": "Neutral",
      "t.bias.score": "score",
      "t.bias.action": "Based on bias",
      "t.bias.rule": "Above 65% — longs only. Below 35% — shorts only. In between — range trading or stand aside.",

      "t.drivers.title": "What drives it?",
      "t.drivers.sub": "The forces behind gold — weight and current state",
      "t.drivers.weight": "weight",
      "t.drivers.watch": "Watch:",
      "t.drivers.corr": "correlation",
      "t.drivers.bullish": "bullish",
      "t.drivers.bearish": "bearish",
      "t.drivers.neutral": "neutral",
      "t.corr.title": "Correlations",
      "t.corr.sub": "Assets linked to gold (90-day)",

      "t.cal.next": "Upcoming events",
      "t.cal.impact": "Impact",
      "t.cal.why": "Why it matters",
      "t.cal.how": "How to trade it",
      "t.cal.in": "left",
      "t.cal.today": "Today",
      "t.cal.tomorrow": "Tomorrow",
      "t.cal.high": "High",
      "t.cal.medium": "Medium",
      "t.cal.low": "Low",
      "t.cal.all": "All",
      "t.cal.onlyHigh": "High only",

      "t.sess.now": "Now",
      "t.sess.avg": "Avg",
      "t.sess.current": "Today",
      "t.sess.best": "Best trading window",
      "t.sess.worst": "Thinnest liquidity",
      "t.sess.note": "The London + NY overlap (12:00–16:00 UTC) produces the largest moves.",

      "t.levels.pivot": "Daily pivot",
      "t.levels.session": "Session levels",
      "t.levels.week": "Week / month",
      "t.levels.price": "Current price",
      "t.levels.dist": "distance",

      "t.play.rules": "Core rules",
      "t.play.risk": "Risk model",
      "t.play.scen": "Scenario matrix",
      "t.play.checklist": "Pre-trade checklist",
      "t.play.entry": "Entry",
      "t.play.stop": "Stop",
      "t.play.target": "Target",
      "t.play.size": "Position size",
      "t.play.rr": "R:R",
      "t.play.if": "If",
      "t.play.then": "Then",
      "t.play.riskNote": "1% rule: on a $10,000 account, max risk per trade is $100. With stop = 1.5 × ATR, lot size follows from that.",
      "t.play.r1": "Never risk more than 1% per trade",
      "t.play.r2": "Trade only during London or NY sessions",
      "t.play.r3": "No position 15 minutes before a high-impact release",
      "t.play.r4": "Skip setups that fight the H4 structure",
      "t.play.r5": "Close the terminal after a 2% daily loss",
      "t.play.r6": "Log every trade with the reason",

      "t.footer.note": "Demo terminal. Prices are simulated and this is not trading advice.",
      "t.footer.suite": "Trading journal",
      "t.footer.theme": "Appearance",

      "t.osc.macd": "MACD (12,26,9)",
      "t.osc.rsi": "RSI (14)",
      "t.osc.atr": "ATR (14)",
      "t.osc.volume": "Volume"
    }
  };

  const KEY = "nexora.term.lang";
  let lang = localStorage.getItem(KEY) || localStorage.getItem("nexora.lang") || "uz";
  if (!D[lang]) lang = "uz";

  function t(k, vars) {
    let s = (D[lang] && D[lang][k]) || D.en[k] || k;
    if (vars) Object.keys(vars).forEach((v) => { s = s.replace(new RegExp("\\{" + v + "\\}", "g"), vars[v]); });
    return s;
  }
  function apply(root) {
    (root || document).querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.getAttribute("data-t")); });
    document.documentElement.setAttribute("lang", lang);
  }
  function set(next) {
    if (!D[next]) return;
    lang = next;
    localStorage.setItem(KEY, lang);
    localStorage.setItem("nexora.lang", lang);
    apply();
    document.dispatchEvent(new CustomEvent("term:lang", { detail: { lang } }));
  }

  window.NX = window.NX || {};
  window.NX.t = t;
  window.NX.termI18n = { t, apply, set, get lang() { return lang; } };
})();
