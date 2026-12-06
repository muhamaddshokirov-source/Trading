import { chromium } from 'playwright';

const BASE = process.env.BASE || 'https://xauusd-terminal-aycq.onrender.com';
const PAGES = ['index','technical','fundamental','calendar','sessions','levels','playbook','news'];
const out = [];
const browser = await chromium.launch();
let bad = 0;

try {
  for (const vp of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'phone', width: 390, height: 844 }
  ]) {
    out.push(`===== ${vp.name} ${vp.width}x${vp.height} =====`);
    for (const p of PAGES) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
      page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message.slice(0, 120)));
      page.on('requestfailed', r => errors.push('REQFAIL: ' + r.url().slice(-40)));

      try {
        await page.goto(`${BASE}/${p}.html`, { waitUntil: 'domcontentloaded', timeout: 90000 });
        await page.waitForTimeout(2500);
        const d = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('.reveal')];
          const q = id => { const e = document.getElementById(id); return e ? e.textContent.trim().slice(0, 22) : null; };
          return {
            sections: document.querySelectorAll('section.sect').length,
            cards: cards.length,
            hidden: cards.filter(c => getComputedStyle(c).opacity === '0').length,
            height: document.body.scrollHeight,
            active: (document.querySelector('.nav-links a.on') || {}).textContent || '(none)',
            rail: !!document.querySelector('.rail'),
            price: q('cpPrice'),
            gauge: q('sumScore')
          };
        });
        const ok = d.hidden === 0 && d.sections === 1 && errors.length === 0;
        if (!ok) bad++;
        out.push(
          `${ok ? 'OK  ' : 'FAIL'} ${p.padEnd(12)} sec=${d.sections} cards=${String(d.cards).padStart(2)} ` +
          `hidden=${d.hidden} h=${d.height} active="${d.active}" price=${d.price || '-'} gauge=${d.gauge || '-'}` +
          (errors.length ? ` ERR: ${errors.slice(0, 2).join(' / ')}` : '')
        );
        if (vp.name === 'desktop' && ['index', 'technical'].includes(p)) {
          await page.screenshot({ path: `/tmp/pg-${p}.png` });
        }
      } catch (e) {
        bad++;
        out.push(`FAIL ${p.padEnd(12)} ${e.message.slice(0, 100)}`);
      }
      await page.close();
    }
    out.push('');
  }
} catch (e) {
  out.push('AUDIT FATAL: ' + e.message);
  bad++;
}
await browser.close();
out.push(bad === 0 ? 'RESULT: all pages pass' : `RESULT: ${bad} failing checks`);
console.log(out.join('\n'));
