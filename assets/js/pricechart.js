/* ============================================================
   Price chart engine — candles + overlays + oscillator panes
   ============================================================ */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const F = window.NX.fmt;

  function el(tag, attrs, text) {
    const n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach((k) => n.setAttribute(k, attrs[k]));
    if (text != null) n.textContent = text;
    return n;
  }
  function clear(host) { while (host.firstChild) host.removeChild(host.firstChild); }

  let tipEl = null;
  function tip() {
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "tooltip"; document.body.appendChild(tipEl); }
    return tipEl;
  }
  function showTip(html, x, y) {
    const t = tip();
    t.innerHTML = html;
    const half = 110;
    t.style.left = Math.min(Math.max(x, half), window.innerWidth - half) + "px";
    t.style.top = Math.max(y, 90) + "px";
    t.classList.add("show");
  }
  function hideTip() { if (tipEl) tipEl.classList.remove("show"); }

  const fmtPrice = (v) => (v == null ? "—" : v.toFixed(2));

  /* ======================= candles ======================= */
  function priceChart(host, cfg) {
    const render = () => {
      const W = Math.max(1, Math.round(host.clientWidth || 0)) || 900;
      const H = Math.max(1, Math.round(host.clientHeight || 0)) || 460;
      const narrow = W < 560;
      const pad = { t: 12, r: narrow ? 52 : 74, b: 22, l: 8 };
      const fs = narrow ? 8.5 : 10;
      const bars = cfg.bars || [];
      if (bars.length < 3) { clear(host); return; }

      const visible = bars.slice(-cfg.limit);
      const n = visible.length;
      const innerW = W - pad.l - pad.r;
      const innerH = H - pad.t - pad.b;
      const bw = Math.max(1.4, (innerW / n) * 0.66);

      // ---- y domain: include overlays & levels so nothing is clipped
      let lo = Math.min(...visible.map((b) => b.l));
      let hi = Math.max(...visible.map((b) => b.h));
      (cfg.overlays || []).forEach((ov) => {
        const slice = ov.values.slice(-cfg.limit).filter((v) => v != null);
        if (slice.length) { lo = Math.min(lo, ...slice); hi = Math.max(hi, ...slice); }
      });
      (cfg.levels || []).forEach((lv) => {
        if (lv.value > lo * 0.94 && lv.value < hi * 1.06) { lo = Math.min(lo, lv.value); hi = Math.max(hi, lv.value); }
      });
      const padY = (hi - lo) * 0.06;
      lo -= padY; hi += padY;

      const x = (i) => pad.l + (i + 0.5) * (innerW / n);
      const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * innerH;

      const svg = el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` });

      // ---- grid + price axis
      const ticks = 6;
      for (let i = 0; i <= ticks; i++) {
        const v = lo + ((hi - lo) * i) / ticks;
        const yy = y(v);
        svg.appendChild(el("line", { x1: pad.l, x2: W - pad.r, y1: yy, y2: yy, stroke: "rgba(255,255,255,.045)", "stroke-dasharray": "2 6" }));
        svg.appendChild(el("text", { x: W - pad.r + 6, y: yy + 3, fill: "#5d6577", "font-size": String(fs), "font-family": "Inter, sans-serif" }, v.toFixed(0)));
      }

      // ---- time axis
      const labelEvery = Math.max(1, Math.ceil(n / (narrow ? 4 : 8)));
      visible.forEach((b, i) => {
        if (i % labelEvery !== 0) return;
        const lbl = cfg.tf === "D1" ? F.date(b.date, "md") : (b.time || "");
        svg.appendChild(el("text", { x: x(i), y: H - 6, fill: "#5d6577", "font-size": String(narrow ? 8 : 9.5), "text-anchor": "middle", "font-family": "Inter, sans-serif" }, lbl));
      });

      // ---- horizontal levels (labels only where they won't collide)
      const levelList = (cfg.levels || []).filter((lv) => lv.value >= lo && lv.value <= hi);
      const labelYs = [];
      levelList.forEach((lv, idx) => {
        const yy = y(lv.value);
        svg.appendChild(el("line", {
          x1: pad.l, x2: W - pad.r, y1: yy, y2: yy,
          stroke: lv.color, "stroke-width": lv.strong ? 1.3 : 1,
          "stroke-dasharray": lv.dashed === false ? "none" : "5 5", opacity: lv.opacity || 0.6
        }));
        const wants = lv.strong || !narrow || idx === 0;
        const collides = labelYs.some((ly) => Math.abs(ly - yy) < (narrow ? 26 : 14));
        if (!wants || collides) return;
        labelYs.push(yy);
        svg.appendChild(el("text", {
          x: pad.l + 4, y: yy - 4, fill: lv.color, "font-size": String(narrow ? 8.5 : 9.5),
          "font-weight": "600", opacity: ".95", "font-family": "Inter, sans-serif"
        }, `${lv.label} ${lv.value.toFixed(narrow ? 0 : 2)}`));
      });

      // ---- candles
      const upC = "#14f0a4", dnC = "#ff5470";
      visible.forEach((b, i) => {
        const cx = x(i);
        const isUp = b.c >= b.o;
        const col = isUp ? upC : dnC;
        svg.appendChild(el("line", { x1: cx, x2: cx, y1: y(b.h), y2: y(b.l), stroke: col, "stroke-width": Math.max(1, bw * 0.16), opacity: ".95" }));
        const yo = y(b.o), yc = y(b.c);
        const top = Math.min(yo, yc);
        const hgt = Math.max(1.1, Math.abs(yc - yo));
        svg.appendChild(el("rect", {
          x: cx - bw / 2, y: top, width: bw, height: hgt,
          fill: isUp ? col : col, opacity: isUp ? ".9" : ".85", rx: bw > 3 ? 1 : 0
        }));
      });

      // ---- overlays (EMA / BB)
      (cfg.overlays || []).forEach((ov) => {
        const vals = ov.values.slice(-cfg.limit);
        let d = "", started = false;
        vals.forEach((v, i) => {
          if (v == null) return;
          d += (started ? "L" : "M") + x(i).toFixed(2) + " " + y(v).toFixed(2) + " ";
          started = true;
        });
        if (!d) return;
        if (ov.fillBand && ov.values2) {
          const v2 = ov.values2.slice(-cfg.limit);
          let back = "";
          for (let i = v2.length - 1; i >= 0; i--) {
            if (v2[i] == null) continue;
            back += "L" + x(i).toFixed(2) + " " + y(v2[i]).toFixed(2) + " ";
          }
          svg.appendChild(el("path", { d: d + back + "Z", fill: ov.color, opacity: ".06" }));
        }
        svg.appendChild(el("path", {
          d, fill: "none", stroke: ov.color, "stroke-width": ov.width || 1.4,
          "stroke-dasharray": ov.dashed ? "4 4" : "none", opacity: ov.opacity || 0.9
        }));
      });

      // ---- last price marker
      const lastBar = visible[n - 1];
      const ly = y(lastBar.c);
      const up = lastBar.c >= lastBar.o;
      svg.appendChild(el("line", { x1: pad.l, x2: W - pad.r, y1: ly, y2: ly, stroke: up ? upC : dnC, "stroke-width": ".8", "stroke-dasharray": "2 3", opacity: ".55" }));
      const tagW = narrow ? 46 : 68;
      svg.appendChild(el("rect", { x: W - pad.r + 2, y: ly - 8, width: tagW, height: 16, rx: 3, fill: up ? "rgba(20,240,164,.18)" : "rgba(255,84,112,.18)", stroke: up ? upC : dnC, "stroke-width": ".8" }));
      svg.appendChild(el("text", { x: W - pad.r + 2 + tagW / 2, y: ly + 3.5, fill: up ? upC : dnC, "font-size": String(narrow ? 8.5 : 10.5), "font-weight": "700", "text-anchor": "middle", "font-family": "Inter, sans-serif" }, lastBar.c.toFixed(narrow ? 0 : 2)));

      // ---- crosshair layer
      const crossV = el("line", { x1: 0, x2: 0, y1: pad.t, y2: pad.t + innerH, stroke: "rgba(255,255,255,.28)", "stroke-dasharray": "3 3", opacity: "0" });
      const crossH = el("line", { x1: pad.l, x2: W - pad.r, y1: 0, y2: 0, stroke: "rgba(255,255,255,.28)", "stroke-dasharray": "3 3", opacity: "0" });
      svg.appendChild(crossV); svg.appendChild(crossH);
      const hoverTag = el("rect", { x: W - pad.r + 2, y: 0, width: tagW, height: 15, rx: 3, fill: "rgba(255,255,255,.14)", opacity: "0" });
      const hoverTxt = el("text", { x: W - pad.r + 2 + tagW / 2, y: 11, fill: "#eaf0f7", "font-size": String(narrow ? 8.5 : 10), "text-anchor": "middle", opacity: "0", "font-family": "Inter, sans-serif" }, "");
      svg.appendChild(hoverTag); svg.appendChild(hoverTxt);

      const hit = el("rect", { x: pad.l, y: pad.t, width: innerW, height: innerH, fill: "transparent" });
      hit.style.cursor = "crosshair";
      hit.addEventListener("mousemove", (ev) => {
        const rect = svg.getBoundingClientRect();
        const scale = W / rect.width;
        const mx = (ev.clientX - rect.left) * scale;
        const my = (ev.clientY - rect.top) * scale;
        const idx = Math.max(0, Math.min(n - 1, Math.round((mx - pad.l) / (innerW / n) - 0.5)));
        const b = visible[idx];
        const cx = x(idx);
        crossV.setAttribute("x1", cx); crossV.setAttribute("x2", cx); crossV.setAttribute("opacity", "1");
        crossH.setAttribute("y1", my); crossH.setAttribute("y2", my); crossH.setAttribute("opacity", ".6");
        const pv = lo + (1 - (my - pad.t) / innerH) * (hi - lo);
        hoverTag.setAttribute("y", my - 8); hoverTag.setAttribute("opacity", "1");
        hoverTxt.setAttribute("y", my + 3.5); hoverTxt.setAttribute("opacity", "1");
        hoverTxt.textContent = pv.toFixed(2);

        const dir = b.c >= b.o ? "#14f0a4" : "#ff5470";
        showTip(
          `<div style="color:#8b94a7">${cfg.tf === "D1" ? b.date : b.date + " " + (b.time || "")}</div>` +
          `<div style="display:grid;grid-template-columns:auto auto;gap:2px 12px;margin-top:4px;font-size:11px">` +
          `<span style="color:#5d6577">O</span><span>${fmtPrice(b.o)}</span>` +
          `<span style="color:#5d6577">H</span><span>${fmtPrice(b.h)}</span>` +
          `<span style="color:#5d6577">L</span><span>${fmtPrice(b.l)}</span>` +
          `<span style="color:#5d6577">C</span><b style="color:${dir}">${fmtPrice(b.c)}</b>` +
          `<span style="color:#5d6577">Range</span><span>${(b.h - b.l).toFixed(2)}</span>` +
          `</div>`,
          ev.clientX, ev.clientY
        );
        if (cfg.onHover) cfg.onHover(idx, b);
      });
      hit.addEventListener("mouseleave", () => {
        crossV.setAttribute("opacity", "0"); crossH.setAttribute("opacity", "0");
        hoverTag.setAttribute("opacity", "0"); hoverTxt.setAttribute("opacity", "0");
        hideTip();
      });
      svg.appendChild(hit);

      clear(host);
      host.appendChild(svg);
    };

    render();
    if (host._ro) host._ro.disconnect();
    host._ro = new ResizeObserver(() => {
      if (host.clientWidth && host.clientWidth !== host._w) { host._w = host.clientWidth; render(); }
    });
    host._w = host.clientWidth;
    host._ro.observe(host);
    host._render = render;
  }

  /* ======================= oscillator ======================= */
  function oscillator(host, cfg) {
    const render = () => {
      const W = host.clientWidth || 400;
      const H = host.clientHeight || 96;
      const pad = { t: 8, r: 34, b: 4, l: 4 };
      const values = (cfg.lines || []).map((l) => l.values);
      const allVals = values.flat().filter((v) => v != null);
      if (!allVals.length) { clear(host); return; }

      let lo = cfg.min != null ? cfg.min : Math.min(...allVals);
      let hi = cfg.max != null ? cfg.max : Math.max(...allVals);
      if (hi - lo < 1e-6) { hi += 1; lo -= 1; }
      const n = values[0].length;
      const innerW = W - pad.l - pad.r;
      const innerH = H - pad.t - pad.b;
      const x = (i) => pad.l + (i + 0.5) * (innerW / n);
      const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * innerH;

      const svg = el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` });

      (cfg.bands || []).forEach((b) => {
        const yy = y(b.value);
        svg.appendChild(el("line", { x1: pad.l, x2: W - pad.r, y1: yy, y2: yy, stroke: "rgba(255,255,255,.11)", "stroke-dasharray": "3 4" }));
        if (b.label) svg.appendChild(el("text", { x: W - pad.r + 5, y: yy + 3, fill: "#5d6577", "font-size": "8.5", "font-family": "Inter, sans-serif" }, b.label));
      });

      if (cfg.zeroLine) {
        const yy = y(0);
        svg.appendChild(el("line", { x1: pad.l, x2: W - pad.r, y1: yy, y2: yy, stroke: "rgba(255,255,255,.14)" }));
      }

      // histogram (MACD)
      if (cfg.histogram) {
        const bars = cfg.histogram.slice(-n);
        const bw = Math.max(1, (innerW / n) * 0.6);
        bars.forEach((v, i) => {
          if (v == null) return;
          const yy0 = y(0), yy1 = y(v);
          svg.appendChild(el("rect", {
            x: x(i) - bw / 2, y: Math.min(yy0, yy1), width: bw, height: Math.max(.8, Math.abs(yy1 - yy0)),
            fill: v >= 0 ? "#14f0a4" : "#ff5470", opacity: ".55"
          }));
        });
      }

      (cfg.lines || []).forEach((line) => {
        let d = "", started = false;
        line.values.forEach((v, i) => {
          if (v == null) return;
          d += (started ? "L" : "M") + x(i).toFixed(2) + " " + y(v).toFixed(2) + " ";
          started = true;
        });
        if (d) svg.appendChild(el("path", { d, fill: "none", stroke: line.color, "stroke-width": 1.35, opacity: ".95" }));
      });

      // last value tag
      const main = cfg.lines && cfg.lines[0];
      if (main) {
        const lv = [...main.values].reverse().find((v) => v != null);
        if (lv != null) {
          const yy = y(lv);
          svg.appendChild(el("rect", { x: W - pad.r + 1, y: yy - 7, width: 30, height: 14, rx: 2, fill: main.color + "26" }));
          svg.appendChild(el("text", { x: W - pad.r + 16, y: yy + 3.5, fill: main.color, "font-size": "9", "text-anchor": "middle", "font-family": "Inter, sans-serif" }, lv.toFixed(1)));
        }
      }

      clear(host);
      host.appendChild(svg);
    };
    render();
    if (host._ro) host._ro.disconnect();
    host._ro = new ResizeObserver(() => {
      if (host.clientWidth && host.clientWidth !== host._w) { host._w = host.clientWidth; render(); }
    });
    host._w = host.clientWidth;
    host._ro.observe(host);
    host._render = render;
  }

  /* ======================= mini gauge ======================= */
  function gauge(host, cfg) {
    clear(host);
    const W = 104, H = 104, r = 42, sw = 9;
    const C = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(100, cfg.value));
    const col = pct >= 65 ? "#14f0a4" : pct <= 35 ? "#ff5470" : "#ffb545";
    const svg = el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` });
    svg.appendChild(el("circle", { cx: W / 2, cy: H / 2, r, fill: "none", stroke: "rgba(255,255,255,.07)", "stroke-width": sw }));
    svg.appendChild(el("circle", {
      cx: W / 2, cy: H / 2, r, fill: "none", stroke: col, "stroke-width": sw,
      "stroke-linecap": "round",
      "stroke-dasharray": `${(pct / 100) * C} ${C}`,
      transform: `rotate(-90 ${W / 2} ${H / 2})`,
      style: `filter: drop-shadow(0 0 6px ${col}88)`
    }));
    host.appendChild(svg);
  }

  window.NX = window.NX || {};
  window.NX.pricechart = { priceChart, oscillator, gauge, hideTip };
})();
