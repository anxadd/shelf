// Tap sweep for Carrel: on a phone (and phone sideways), every control is tapped once
// with real touch, and nothing else than what the control is for may happen.
import { open, shot, check, PHONE, PHONE_LANDSCAPE } from './harness.mjs';
import { tapSweep, keyboardCheck, freshReset } from './tapsweep.mjs';
import { setTimeout as wait } from 'node:timers/promises';

const ready = async (p) => { await p.waitForSelector('body.ready'); for (let i = 0; i < 200; i++) { const n = await p.evaluate(async () => (await import('/js/store.js')).S.books.length).catch(() => 0); if (n >= 3) break; await wait(100); } await wait(1200); };
const inReader = (p) => p.waitForFunction(() => document.body.dataset.mode === 'reader' && !document.body.classList.contains('going'), null, { timeout: 60000 }).then(() => wait(1000));
// A small book to read, made inside the page (same as run.mjs)
const addBook = (p) => p.evaluate(async () => { if (!window.PDFLib) await new Promise(ok => { const s = document.createElement('script'); s.src = 'vendor/pdf-lib.min.js'; s.onload = ok; document.head.append(s); }); const L = window.PDFLib, d = await L.PDFDocument.create(), f = await d.embedFont(L.StandardFonts.TimesRoman); for (let i = 0; i < 6; i++) { const pg = d.addPage([420, 594]); pg.drawText('Chapter ' + (i + 1), { x: 40, y: 520, size: 22, font: f }); for (let l = 0; l < 22; l++) pg.drawText('Kirchhoff says the currents meeting at a node add up to zero, line ' + (l + 1), { x: 40, y: 480 - l * 19, size: 11, font: f }); } const books = await import('/js/books.js'), file = new File([await d.save()], 'Circuit notes.pdf', { type: 'application/pdf' }), bk = await books.addPdf(file, file.name, { title: 'Circuit notes' }); (await import('/js/home.js')).refresh(bk.id); return bk.id; }).then(() => wait(1000));
const allow = (c, type, what) => {
  if (type === 'focus' && /search|find|rename|title|name|note|add|new|paste|go to a page|seek/i.test(c.label + ' ' + what) && !/^Library$/.test(c.label)) return 'opens a box to type in';
  if (type === 'scroll' && /#list/.test(what) && /^Details of/.test(c.label)) return 'the details panel opens beside the list and the list reflows';
  if (type === 'scroll' && /#panel-b/.test(what) && /Edit pages|Replace|Back/.test(c.label)) return 'a different panel opens in its place, from its top';
  if (type === 'scroll' && /#scroll/.test(what) && /^(Previous|Next) page$/.test(c.label)) return 'turning the page is what these do';
  return null;
};

export default async function taps(b, url) {
  for (const [vp, tag, max] of [[PHONE, 'taps phone', 150], [PHONE_LANDSCAPE, 'taps sideways', 70]]) {
    const p = await open(b, url, vp, tag);
    const shelf = await freshReset(p, url, ready, { dbs: ['carrel'], keep: ['carrel-boot'], seed: addBook });
    await tapSweep(p, tag + ' shelf', { reset: shelf, allow, depth: 1, max });
    const reader = async (q) => { await shelf(q); await q.tap('#p-open'); await inReader(q); };
    await tapSweep(p, tag + ' reader', { reset: reader, allow, depth: 1, max });
    const normal = async (q) => { await shelf(q); await q.tap('#mode'); await wait(1300); };
    await tapSweep(p, tag + ' normal list', { reset: normal, allow, depth: 1, max: Math.round(max / 2) });
    await keyboardCheck(p, tag + ' keyboard', { reset: shelf });
    await keyboardCheck(p, tag + ' keyboard reader', { reset: reader });
    await shot(p, tag.replace(' ', '-'));
    check(p.errors.length === 0, `${tag}: no errors ${p.errors.slice(0, 2).join(' | ')}`);
    await p.context().close();
  }
}
