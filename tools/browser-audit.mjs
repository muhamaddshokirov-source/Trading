import { chromium } from 'playwright';
import fs from 'fs';

const URL = 'https://xauusd-terminal-aycq.onrender.com/';
const out = [];

const browser = await chromium.launch();
try {
  for (const vp of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'phone', width: 390, height: 844 }
  ]) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
    page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message.slice(0, 160)));
    page.on('requestfailed', r => errors.push('REQFAIL: ' + r.url().slice(0, 100)));

    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(4000);

    const d = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.reveal')];
      const q = id => { const e = document.getElementById(id); return e ? e.textContent.trim().slice(0, 26) : '(none)'; };
      const box = sel => {
        const e = document.querySelector(sel);
        if (!e) return 'MISSING';
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return `${Math.round(r.width)}x${Math.round(r.height)} op=${cs.opacity}`;
      };
      return {
        cls: document.documentElement.className || '(none)',
        cards: cards.length,
        visible: cards.filter(c => getComputedStyle(c).opacity !== '0').length,
        invisible: cards.filter(c => getComputedStyle(c).opacity === '0')
          .map(c => (c.id || c.className.split(' ')[1] || '?')).slice(0, 6),
        price: q('cpPrice'),
        bias: q('biasScore'),
        gauge: q('sumScore'),
        chart: box('#priceChart'),
        svg: !!document.querySelector('#priceChart svg'),
        biasCard: box('.bias-card'),
        sheet: box('.g-side'),
        scripts: document.querySelectorAll('script').length
      };
    });

    out.push(`--- ${vp.name} ${vp.width}x${vp.height} ---`);
    out.push(`html class   : ${d.cls}`);
    out.push(`reveal cards : ${d.cards}  visible=${d.visible}`);
    if (d.invisible.length) out.push(`INVISIBLE    : ${d.invisible.join(', ')}`);
    out.push(`#priceChart  : ${d.chart}  svg=${d.svg}`);
    out.push(`.bias-card    : ${d.biasCard}`);
    out.push(`.g-side      : ${d.sheet}`);
    out.push(`price/bias   : ${d.price} / ${d.bias}`);
    out.push(`gauge score  : ${d.gauge}`);
    out.push(`errors       : ${errors.length ? errors.slice(0, 4).join(' | ') : 'none'}`);
    out.push('');

    await page.screenshot({ path: `/tmp/shot-${vp.name}.png` });
    await page.close();
  }
} catch (e) {
  out.push('AUDIT FATAL: ' + e.message);
}
await browser.close();
console.log(out.join('\n'));
