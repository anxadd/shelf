// Browser check for Carrel: opens every main screen at phone, laptop and phone-sideways sizes, takes pictures,
// and walks the back gesture. The deeper data checks live in test/run.mjs. Runs only on claude/ branches.
import { serve, browser, open, shot, check, done, PHONE, LAPTOP, PHONE_LANDSCAPE } from './harness.mjs';
import { setTimeout as wait } from 'node:timers/promises';

const srv = await serve('.');
const b = await browser();
const ready = async p => { await p.waitForSelector('body.ready'); for (let i = 0; i < 200; i++) { const n = await p.evaluate(async () => (await import('/js/store.js')).S.books.length).catch(() => 0); if (n >= 3) break; await wait(100); } await wait(1500); };
const inReader = async p => { await p.waitForFunction(() => document.body.dataset.mode === 'reader' && !document.body.classList.contains('going'), null, { timeout: 60000 }); await wait(1200); };
const onShelf = p => p.waitForFunction(() => document.body.dataset.mode === 'shelf' && !document.body.classList.contains('going'), null, { timeout: 60000 });
const tap = (p, q) => p.evaluate(q => document.querySelector(q).click(), q);
const at = p => p.evaluate(() => [document.body.dataset.at, history.state?.carrel || 0, document.querySelector('#panel').hidden ? '' : document.querySelector('#panel h2').textContent].join(' ').trim());
// Controls lying outside the screen
const overflow = p => p.evaluate(() => { const out = []; for (const e of document.querySelectorAll('button')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('[hidden]') || e.closest('#list,.tray,.tabs,.cards,.thumbs,#panel-b,.rows,.dots')) continue; if (r.right > innerWidth + 2 || r.left < -2 || r.bottom > innerHeight + 2 || r.top < -2) out.push(e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30) || e.id); } return out.slice(0, 6); });

// A small book to work with, made inside the page
const addBook = p => p.evaluate(async () => { if (!window.PDFLib) await new Promise(ok => { const s = document.createElement('script'); s.src = 'vendor/pdf-lib.min.js'; s.onload = ok; document.head.append(s); }); const L = window.PDFLib, d = await L.PDFDocument.create(), f = await d.embedFont(L.StandardFonts.TimesRoman); for (let i = 0; i < 12; i++) { const pg = d.addPage([420, 594]); pg.drawText('Chapter ' + (i + 1), { x: 40, y: 520, size: 22, font: f }); for (let l = 0; l < 22; l++) pg.drawText('Kirchhoff says the currents meeting at a node add up to zero, line ' + (l + 1), { x: 40, y: 480 - l * 19, size: 11, font: f }); } const books = await import('/js/books.js'), file = new File([await d.save()], 'Circuit notes.pdf', { type: 'application/pdf' }), bk = await books.addPdf(file, file.name, { title: 'Circuit notes' }); (await import('/js/home.js')).refresh(bk.id); return bk.id; });
const scribble = async (p, fx = .2, fy = .55) => { const [x, y] = await p.evaluate(async ([fx, fy]) => { const B3 = await import('/js/book3.js'); return B3.proj(B3.shown().filter(Boolean)[0], fx, fy); }, [fx, fy]); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 24; i++) await p.mouse.move(x + i * 6, y + Math.sin(i / 3) * 14); await p.mouse.up(); };

// ---- Phone ----
{
  const p = await open(b, srv.url, PHONE, 'phone'); await ready(p); await shot(p, 'phone-shelf');
  check(p.errors.length === 0, 'phone: no errors on load'); const o = await overflow(p); check(!o.length, 'phone: shelf controls on screen ' + o.join(', '));
  await addBook(p); await wait(1200); await tap(p, '[data-k=add]'); await wait(500); await shot(p, 'phone-add'); await p.goBack(); await wait(600); check(await at(p) === 'shelf 0', 'phone: back closes the add sheet: ' + await at(p));
  await tap(p, '[data-k=room]'); await wait(500); await shot(p, 'phone-settings'); await p.goBack(); await wait(600);
  await tap(p, '#p-open'); await inReader(p); await shot(p, 'phone-reader');
  await p.keyboard.press('p'); await scribble(p); await wait(500); await shot(p, 'phone-ink');
  await tap(p, '#rack [data-t=pen]'); await wait(400); await shot(p, 'phone-pen-options'); await p.goBack(); await wait(500); check((await at(p)).startsWith('book 1'), 'phone: back closes pen options, book stays: ' + await at(p));
  await tap(p, '#r-look'); await wait(500); await shot(p, 'phone-view-panel'); await p.click('text=Edit pages, compress, export'); await wait(500); await shot(p, 'phone-tools');
  await p.click('#panel .tile:has-text("Edit pages")'); await p.waitForSelector('#bench .tile', { timeout: 30000 }); await wait(1500); await shot(p, 'phone-bench'); const o2 = await overflow(p); check(!o2.length, 'phone: page editor fits ' + o2.join(', '));
  await p.goBack(); await inReader(p); check(await at(p) === 'book 1', 'phone: back from the page editor returns to the book: ' + await at(p));
  await p.goBack(); await onShelf(p); await wait(600); check(await at(p) === 'shelf 0', 'phone: back from the book returns to the shelf: ' + await at(p));
  // Normal mode
  await tap(p, '#mode'); await wait(1500); await shot(p, 'phone-normal-list'); await p.evaluate(() => [...document.querySelectorAll('#list .vol > button')].find(b => b.textContent.includes('Circuit')).click()); await inReader(p); await wait(1000); await shot(p, 'phone-normal-reader');
  await p.evaluate(() => document.querySelector('#scroll').scrollBy(0, 1600)); await wait(1200); await shot(p, 'phone-normal-scrolled'); check(await p.evaluate(async () => (await import('/js/doc.js')).B.at) > 1, 'phone: scrolling moves through the pages');
  await p.goBack(); await onShelf(p); await wait(500); check(await at(p) === 'shelf 0', 'phone normal: back to the list: ' + await at(p)); await tap(p, '#mode'); await wait(1200);
  check(p.errors.length === 0, 'phone: no errors after the walk ' + p.errors.slice(0, 3).join(' | '));
  await p.context().close();
}
// ---- Laptop ----
{
  const p = await open(b, srv.url, LAPTOP, 'laptop'); await ready(p); await addBook(p); await wait(1500); await shot(p, 'laptop-shelf');
  await tap(p, '[data-k=library]'); await wait(700); await shot(p, 'laptop-library'); await p.goBack(); await wait(500);
  await tap(p, '#p-open'); await inReader(p); await shot(p, 'laptop-reader'); await p.keyboard.press('h'); await scribble(p, .15, .3); await p.keyboard.press('p'); await scribble(p, .15, .7); await wait(600); await shot(p, 'laptop-ink');
  await p.keyboard.press('v'); await tap(p, '#more'); await wait(400); await shot(p, 'laptop-toolbox'); await p.keyboard.press('Escape'); await wait(300);
  await p.keyboard.press('w'); await wait(2500); await shot(p, 'laptop-scroll'); await p.keyboard.press('w'); await wait(2500);
  await p.goBack(); await onShelf(p); await wait(600);
  await tap(p, '[data-k=tools]'); await wait(500); await shot(p, 'laptop-tools'); await p.click('#panel .tile:has-text("Join PDFs")'); await wait(300); await p.click('#panel .row >> nth=0'); await p.click('#panel .row >> nth=1'); await p.click('#panel .btn.go'); await p.waitForSelector('#bench .tile', { timeout: 30000 }); await wait(1800); await shot(p, 'laptop-join');
  await p.goBack(); await wait(800); check(await at(p) === 'shelf 0', 'laptop: back from joining: ' + await at(p));
  await tap(p, '[data-k=log]'); await wait(500); await shot(p, 'laptop-reading-log'); await p.goBack(); await wait(400);
  await tap(p, '[data-k=tools]'); await wait(400); await p.click('#panel .tile:has-text("Pictures to PDF")'); await wait(500); await shot(p, 'laptop-pics-panel'); await p.goBack(); await wait(300); await p.goBack(); await wait(300);
  // Cleaning up a photo of a sheet: a made-up photo with a lamp's tint and a shadow, before and after
  await p.evaluate(async () => { const W = await import('/js/work.js'), mk = () => { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const g = c.getContext('2d'), gr = g.createRadialGradient(300, 200, 50, 500, 400, 1100); gr.addColorStop(0, '#f1e2bb'); gr.addColorStop(.7, '#a8936a'); gr.addColorStop(1, '#4f4430'); g.fillStyle = gr; g.fillRect(0, 0, 1200, 900); g.fillStyle = '#26221e'; g.font = '34px serif'; ['3. Find the current in each branch', 'of the circuit using Kirchhoff\'s laws.', 'R1 = 4 ohm, R2 = 6 ohm, E = 12 V', '', '4. Define resonance in an RLC circuit', 'and derive the resonant frequency.'].forEach((t, i) => g.fillText(t, 70, 120 + i * 70)); g.strokeStyle = '#26221e'; g.lineWidth = 4; g.strokeRect(700, 560, 300, 200); return c; }; const a = mk(), b = W.cleanPage(mk()), box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:99;background:#222;display:flex;gap:12px;padding:12px'; for (const c of [a, b]) { c.style.cssText = 'width:calc(50% - 6px);height:auto;align-self:center'; box.append(c); } document.body.append(box); }); await wait(300); await shot(p, 'laptop-photo-cleanup'); await p.evaluate(() => document.body.lastElementChild.remove());
  check(p.errors.length === 0, 'laptop: no errors ' + p.errors.slice(0, 3).join(' | '));
  await p.context().close();
}
// ---- Phone sideways ----
{
  const p = await open(b, srv.url, PHONE_LANDSCAPE, 'land'); await ready(p); await addBook(p); await wait(1500); await shot(p, 'land-shelf'); await tap(p, '#p-open'); await inReader(p); await shot(p, 'land-reader');
  const o = await overflow(p); check(!o.length, 'sideways: reader controls on screen ' + o.join(', ')); await p.goBack(); await onShelf(p);
  check(p.errors.length === 0, 'sideways: no errors');
  await p.context().close();
}
// ---- A narrow Android phone, with undo showing ----
{
  const p = await open(b, srv.url, { ...PHONE, width: 360, height: 740 }, 'small'); await ready(p); await addBook(p); await wait(1500); await tap(p, '#p-open'); await inReader(p); await p.keyboard.press('p'); await scribble(p); await wait(500); await shot(p, 'small-ink');
  const o = await overflow(p); check(!o.length, 'narrow phone: tool bar fits ' + o.join(', ')); await p.goBack(); await onShelf(p);
  await p.context().close();
}
// ---- Tap sweep: every control tapped once on a phone, nothing else may happen ----
await (await import('./taps.mjs')).default(b, srv.url);
await b.close();
srv.stop();
done();
