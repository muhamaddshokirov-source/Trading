# XAUUSD Terminal — Nexora

Professional **oltin (XAUUSD) tahlil terminali**: texnik + fundamental tahlil, iqtisodiy kalendar,
sessiya tahlili, kalit darajalar va savdo playbook — hammasi bitta sahifada, UZ/EN.

Sof HTML + CSS + JavaScript. Build yo'q, freymvork yo'q, **grafiklar ham o'zimizning SVG dvigatel**
(shamlar, EMA/Bollinger, MACD, RSI, tooltip, crosshair, resize).

## 🗂 Sahifalar tuzilishi

Har bir bo'lim alohida sahifa — bitta uzun sahifa o'rniga:

| Sahifa | Nima bor |
|---|---|
| `index.html` | Umumiy: shamli grafik, bias, keyingi hodisalar |
| `technical.html` | Konsensus gauge, TF matritsasi, indikator jadvallari |
| `fundamental.html` | 6 drayver, korrelyatsiyalar |
| `calendar.html` | Iqtisodiy kalendar |
| `sessions.html` | Sessiya range'lari |
| `levels.html` | Pivotlar + tuzilma darajalari |
| `playbook.html` | Qoidalar, risk, stsenariylar, samaradorlik |
| `news.html` | Mavzular + sentiment |

Sahifalar `tools/shell.html` dan generatsiya qilinadi:

```bash
python3 tools/build-pages.py            # qayta yig'ish
python3 tools/build-pages.py --sync-shell  # index.html dan shell'ni yangilash
```

> `index.html` ni to'g'ridan-to'g'ri tahrirlagach `--sync-shell` bilan shell'ni yangilang,
> aks holda keyingi build eski shell'dan foydalanadi.

## 📱 Telefonda ochish (QR)

| | Manzil | QR |
|---|---|---|
| **Terminal (asosiy)** | **https://xauusd-terminal-aycq.onrender.com/** | `assets/qr-mobile.png` |
| Bitta fayl (offline) | https://xauusd-terminal-aycq.onrender.com/xauusd-terminal.html | `assets/qr-single.png` |
| Zaxira (githack) | https://raw.githack.com/muhamaddshokirov-source/Trading/arena/e6321f12-trading/index.html | — |

> Render servisi `xauusd-terminal-aycq` nomi bilan yaratilgan (asl `xauusd-terminal` band edi).
> QR kodlar `python3 tools/make-qr.py` bilan qayta yaratiladi.

> Arena preview havolasi (`*.arena.site`) **faqat Arena ichida** ochiladi — telefonda 404 beradi.
> Telefon uchun yuqoridagi public manzillarni yoki QR kodni ishlating.

## 🔗 Live demo

Lokal: `python3 -m http.server 8000` → http://localhost:8000

GitHub CDN: https://raw.githack.com/muhamaddshokirov-source/Trading/arena/e6321f12-trading/index.html

## 📦 Bir faylli versiya (eng oson joylashtirish)

`xauusd-terminal.html` — **174 KB, hamma CSS/JS ichida**. Internet shart emas, server shart emas:

- Faylni yuklab oling → ikki marta bosing → terminal ochiladi (`file://` ham ishlaydi)
- Yoki shu faylni Netlify Drop / Vercel / Render / hosting panelingizga tashlang — bir zumda sayt
- Qayta yasash: `node tools/build-single.mjs`

## 🚀 Deploy (Render — 2 daqiqa)

Sayt to'liq statik: **build buyrug'i yo'q, runtime yo'q** — Render'ning Static Site turiga to'g'ridan-to'g'ri tushadi.

**1-usul — bir bosishda (Blueprint):**
> https://render.com/deploy?repo=https://github.com/muhamaddshokirov-source/Trading

`render.yaml` repoda bor — Render repo'ni o'qib, branch, publish path va header'larni o'zi sozlaydi.

**2-usul — qo'lda (Dashboard):**
1. Render → **New** → **Static Site**
2. Repo: `muhamaddshokirov-source/Trading`, branch: `arena/e6321f12-trading`
3. **Build Command:** *(bo'sh qoldiring)*
4. **Publish Directory:** `.`
5. **Create Static Site** → 2–3 daqiqada URL tayyor: `https://xauusd-terminal-aycq.onrender.com`

Keyingi har `git push` avtomatik deploy bo'ladi (`autoDeploy: true`).

Boshqa variantlar: Netlify (Drag & drop yoki `netlify deploy --prod`), Vercel (`vercel --prod`, Framework: Other, Output: `.`), GitHub Pages (`Settings → Pages → Source: GitHub Actions`).

## Sahifalar

| Bo'lim | Nima bor |
|---|---|
| **01 Umumiy ko'rinish** | Narx tickeri, H1/M5…D1 shamli grafik (EMA20/50/200 + Bollinger + pivot darajalar), MACD va RSI panellari, **Bias dvigateli** (6 omil), keyingi 4 ta hodisa |
| **02 Texnik tahlil** | 6 taymfreym bo'yicha signal kartalari (D1→M5), indikator jadvali (RSI, ADX, ATR, Stochastic, BB, EMA tartibi, pivot holati), tuzilma darajalari |
| **03 Fundamental** | Oltinni boshqaruvchi **6 omil** (vazn + holat + nima kuzatish kerak), 8 ta korrelyatsiya (DXY, real yield, kumush, BTC…) |
| **04 Kalendar** | 10 xil takrorlanuvchi hodisa: vaqt, ta'sir darajasi, **nega muhim** va **qanday savdo qilish** — countdown bilan |
| **05 Sessiyalar** | Asia / London / NY / Late-NY: bugungi range, 20 kunlik o'rtacha, faol sessiya indikatori, o'rtacha range diagrammasi |
| **06 Darajalar** | Klassik pivotlar (R1–R3, S1–S3), sessiya ekstremumlari, 20/50 kunlik va yillik darajalar — narxgacha masofa % bilan |
| **07 Playbook** | 6 ta asosiy qoida, **ATR asosida risk modeli** (entry/stop/target/lot), trigger → harakat matritsasi, savdo oldidan checklist |
| **08 Bozor mavzulari** | Demo headline feed + pozitsiya taqsimoti va xulosa |

Eski trading-journal to'plami `journal/` papkasida saqlanib qolgan (5 sahifa: dashboard, trades,
analytics, journal, pricing) — terminaldan havolalar bor.

## Nima uchun "aniq" tahlil

- **Ko'p taymfreym kelishuvi**: D1 tuzilma + H4 yo'nalish + H1 kirish. Kartalar avtomatik BULL/BEAR/Neytral beradi.
- **Bias dvigateli** — 6 ta omil vaznli ovoz berish orqali bitta ball (0–100) beradi:
  D1 trend (25), H4 trend (20), D1 RSI (15), MACD hist (15), ADX (10), pivot holati (15).
  `>65% = faqat long`, `<35% = faqat short`.
- **Risk modeli haqiqiy**: stop = 1.5 × ATR(14), target 2R, lot hajmi 1% qoidasidan hisoblanadi.
- **Volatillik konteksti**: ATR foizda, Bollinger kengayishi, ADX trend kuchi — bitta jadvalda.

## Fayl tuzilishi

```
.
├── index.html                  # XAUUSD terminali (8 bo'lim)
├── journal/                    # Trading journal to'plami
│   ├── index.html  trades.html  analytics.html  journal.html  pricing.html
└── assets/
    ├── css/
    │   ├── styles.css          # umumiy dizayn tokenlari
    │   ├── terminal.css        # terminal layout/komponentlar
    │   └── pro.css             # analitik konsol: gauge, matritsa, jadvallar, perf bloklari
    └── js/
        ├── xau-data.js         # narx dvigateli: 400 kunlik D1 + intraday, indikatorlar, pivotlar, eventlar, driverlar
        ├── xau-pro.js          # reyting dvigateli: oscillatorlar, MA, Ichimoku, 5 pivot usuli
        ├── pricechart.js       # shamli grafik + MACD/RSI panellari + gauge
        ├── term-i18n.js        # terminal UZ/EN lug'ati
        ├── terminal.js         # terminal sahifasi logikasi
        ├── terminal-pro.js     # konsol renderi: gauge, TF matritsasi, jadvallar, risk, perf
        ├── i18n.js  data.js  charts.js  shell.js   # journal to'plami
        └── dashboard.js trades.js analytics.js journal.js pricing.js
```

## Analitik konsol (professional naqshlar)

Texnik bo'lim Investing.com / TradingView / Myfxbook tuzilishiga moslashtirilgan:

| Blok | Namuna | Nima qiladi |
|---|---|---|
| Texnik konsensus | Investing.com summary gauge | 20 indikator (12 oscillator + 8 MA) yig'indisi → Strong Sell … Strong Buy, sof ball −100…+100 |
| Ko'p taymfreymli matritsa | TradingView technicals | M5/M15/M30/H1/H4/D1 bo'yicha xarid/sotish soni, bosim bari, moslik foizi |
| Oscillatorlar jadvali | Investing.com | RSI, STOCH, STOCHRSI, MACD, ADX, Williams %R, CCI, ATR, UO, ROC, Bull/Bear, BB %B — qiymat + signal |
| O'rtachalar jadvali | Investing.com | MA5…MA200 Simple va Exponential, Ichimoku, VWMA |
| Pivotlar | 5 usul | Classic, Fibonacci, Camarilla, Woodie, DeMark + eng yaqin daraja |
| Risk xaritasi | ATR sizing | stop masofasi, risk/trade, tavsiya lot, volatillik rejimi |
| Dalillar zanjiri | — | bias nega shunday: trend, pivot, momentum, RSI, volatillik |
| Samaradorlik auditi | Myfxbook diapazonlari | PF, max DD, Sharpe (R), kutilma, recovery factor, Kelly, baho (A–D) |

## Ma'lumot modeli

`xau-data.js` **deterministik seed** (20261128) bilan ishlaydi — har reload'da bir xil tarix.
- 400 kunlik D1 shamlar (regime switching: trend → range, volatillik klasterlari)
- M5…H4 seriyalar D1 bilan **mos** (intraday OHLC har doim kunlik diapazon ichida)
- Indikatorlar: SMA/EMA, RSI, ATR, MACD, Bollinger, Stochastic, ADX — barchasi qo'lda yozilgan
- Pivotlar oldingi kunning H/L/C asosida

Haqiqiy narxga ulash uchun faqat `X.series()` / `X.snapshot()` ni API bilan almashtirish kifoya —
UI kodi o'zgarmaydi.

## Sozlash

```css
:root { --green:#14f0a4; --red:#ff5470; --violet:#8b5cff; --amber:#ffb545; }
```

Savdo qoidalari, risk foizi va checklist `assets/js/terminal.js` → `renderPlaybook()` ichida.
Hodisalar ro'yxati `xau-data.js` → `EVENTS`, fundamental omillar → `DRIVERS`.

## Eslatma

Bu demo: narxlar simulyatsiya qilingan, ma'lumotlar brauzerda saqlanadi. Savdo tavsiyasi emas.
Trading yuqori risk bilan bog'liq.

<!-- pro analysis layer: gauge + multi-timeframe matrix (verified 2026-12-06) -->
# trigger

<!-- reveal fail-open verified 2026-12-06 -->
