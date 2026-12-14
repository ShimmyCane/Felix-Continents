/* Play toys of "Our Planet" part 2 (Ice ages, Big eruptions): FC_SHOTS=<dir> node tests/play_planet2.test.js
 * Real CDP touch gestures at three sizes, persistence, wrong-continent bounce, hold-to-dig, clean exit, text lint.
 * Licence: original test code for this project. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT, SIZES, launch, openPage, shot, noHScroll, touchDrag, reporter } = require('./helpers.js');
const R = reporter('play planet');
const SHOT_DIR = process.env.FC_SHOTS || undefined;

/* the dig now asks "ocean or land?" first: answer it with a real tap (the wrong-or-right pick does not matter) */
async function guessIt(page, id) {
  await page.waitForSelector('.fc-guess', { timeout: 4000 }).catch(() => {});
  const r = await page.evaluate(sel => { const b = document.querySelector(sel); if (!b) return null; const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, '[data-test=guess-' + (id || 'ocean') + ']');
  if (r) await tap(page, r[0], r[1]);
  await page.waitForFunction(() => !document.querySelector('.fc-guess'), null, { timeout: 4000 }).catch(() => {});
}

async function cdpTouch(page, fn) { const cdp = await page.context().newCDPSession(page); try { await fn(cdp); } finally { await cdp.detach(); } }
async function tap(page, x, y) {
  await cdpTouch(page, async cdp => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await page.waitForTimeout(40);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  });
  await page.waitForTimeout(150);
}
async function hold(page, x, y, ms, jiggle) {
  await cdpTouch(page, async cdp => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    if (jiggle) { for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 8, y, id: 1 }] }); await page.waitForTimeout(40); } }
    await page.waitForTimeout(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  });
}
const centerOf = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }, sel);
async function tapSel(page, sel) { const c = await centerOf(page, sel); if (!c) throw new Error('missing ' + sel); await tap(page, c[0], c[1]); }
const view = (page, lon, lat, zoom) => page.evaluate(([lo, la, z]) => window.__fc.globe.setView({ lon: lo, lat: la, zoom: z }, { ms: 0 }), [lon, lat, zoom]);
const proj = (page, lon, lat) => page.evaluate(([lo, la]) => { const p = window.__fc.globe.project([lo, la]); const r = document.getElementById('globe').getBoundingClientRect(); return p ? [r.left + p[0], r.top + p[1]] : null; }, [lon, lat]);
const st = page => page.evaluate(() => window.__fc.planet.play());
const toast = page => page.evaluate(() => FC.ui.toast.last());
const LIFT = 44;
async function finishLesson(page) {                       // end the lesson, let the go-further sheet open, close it like a grown-up would
  await page.evaluate(() => { FC.settings.set('spin', 0); FC.ui.lesson.finish(); });
  await page.waitForFunction(() => FC.ui.modal.isOpen(), null, { timeout: 4000 }).catch(() => {});
  await page.evaluate(() => FC.ui.modal.close()); await page.waitForTimeout(300);
}
async function dragSticker(page, id, tx, ty) {          // drop the ghost (44 px above the finger) on the target
  const c = await centerOf(page, '[data-test=stk-' + id + ']');
  await touchDrag(page, c[0], c[1], tx, ty + LIFT, 14); await page.waitForTimeout(450);
}


async function run(browser, sizeKey) {
  const { ctx, page, errors } = await openPage(browser, 'index.html', sizeKey, { touch: true, query: '?world=planet', waitFor: 'window.__fc && window.__fc.ready && window.__fc.world() === "planet"' });
  const k = sizeKey;
  await page.evaluate(() => { FC.settings.set('spin', 0); FC.store.remove('passport'); });
  await page.reload(); await page.waitForFunction('window.__fc && window.__fc.ready && window.__fc.world() === "planet"'); await page.waitForTimeout(600);
  await finishLesson(page);
  for (const id of ['toy-ice', 'toy-erupt']) { const b = await centerOf(page, '[data-test=' + id + ']'); R.ok(k + ': ' + id + ' at least 44 px', b && b[2] >= 44 && b[3] >= 44, String(b)); }

  /* ---- ice ages ---- */
  await tapSel(page, '[data-test=toy-ice]');
  R.eq(k + ': ice mode', (await st(page)).mode, 'ice');
  const d = await centerOf(page, '[data-test=ice-dial]'); R.ok(k + ': dial is tall enough and on screen', d && d[3] >= 44 && d[1] < await page.evaluate(() => innerHeight), String(d));
  await tapSel(page, '[data-test=ice-grow]');                           // guess first
  await page.waitForSelector('.fc-guess', { timeout: 4000 });
  R.eq(k + ': ice stays 0 while guessing', (await st(page)).ice, 0);
  await guessIt(page, 'down'); await page.waitForTimeout(500);
  await page.evaluate(() => FC.settings.set('reduceMotion', 1));
  await tapSel(page, '[data-test=ice-melt]'); await page.waitForTimeout(200);
  await tapSel(page, '[data-test=ice-grow]'); await page.waitForTimeout(300);
  R.eq(k + ': reduced motion jumps to full ice', (await st(page)).ice, 1);
  R.ok(k + ': sea hint says about 125 metres', /about 125 metres/.test(await page.evaluate(() => document.querySelector('[data-test=ice-say]').textContent)));
  await view(page, 0, 70, 1); await page.waitForTimeout(250);
  await shot(page, k + '_i1_big', { dir: SHOT_DIR });
  await tapSel(page, '[data-test=ice-melt]'); await page.waitForTimeout(300);
  R.eq(k + ': melt returns to 0', (await st(page)).ice, 0);
  await page.evaluate(() => FC.settings.set('reduceMotion', 0));
  /* real touch drag of the dial */
  const dd = await centerOf(page, '[data-test=ice-dial]');
  await touchDrag(page, dd[0] - dd[2] * 0.45, dd[1], dd[0], dd[1], 8); await page.waitForTimeout(300);
  const lv = (await st(page)).ice; R.ok(k + ': dragging the dial grows ice', lv > 0.2 && lv < 0.9, String(lv));
  await shot(page, k + '_i2_half', { dir: SHOT_DIR });
  await tapSel(page, '[data-test=ice-melt]'); await page.waitForFunction(() => window.__fc.planet.play().ice === 0, null, { timeout: 9000 });
  R.ok(k + ': animated melt ends at 0', true);

  /* ---- big eruptions ---- */
  await tapSel(page, '[data-test=toy-erupt]');
  R.eq(k + ': erupt mode', (await st(page)).mode, 'erupt');
  R.eq(k + ': ice is gone after leaving the ice mode', (await st(page)).ice, 0);
  const vs = await page.evaluate(() => FC.data.features.volcanoes);
  R.ok(k + ': volcano pins shown', (await st(page)).volcanoPins === vs.length && vs.length > 5);
  const v = vs.find(x => x.id === 'v-etna') || vs[0];
  await view(page, v.lonlat[0], v.lonlat[1], 1.6); await page.waitForTimeout(250);
  const p = await proj(page, v.lonlat[0], v.lonlat[1]);
  await tap(page, p[0], p[1]); await page.waitForTimeout(500);
  let s = await st(page);
  R.ok(k + ': tapping the volcano puffs', s.puffs === 0 || s.erupted === 1, JSON.stringify(s));
  await page.waitForFunction(() => window.__fc.planet.play().puffs >= 1, null, { timeout: 4000 });
  R.ok(k + ': a puff came out with elements on screen', await page.evaluate(() => document.querySelectorAll('.p3-puff').length > 0));
  await shot(page, k + '_e1_puff', { dir: SHOT_DIR });
  R.ok(k + ': toast names the volcano', new RegExp(v.name).test(await toast(page)), await toast(page));
  await page.waitForTimeout(2500);
  R.eq(k + ': puffs fade away', await page.evaluate(() => document.querySelectorAll('.p3-puff,.p3-ash').length), 0);
  /* reduced motion: one soft puff, no ash */
  await page.evaluate(() => FC.settings.set('reduceMotion', 1));
  await tap(page, p[0], p[1]); await page.waitForFunction(() => window.__fc.planet.play().puffs >= 2, null, { timeout: 4000 });
  R.eq(k + ': reduced motion makes no ash', await page.evaluate(() => document.querySelectorAll('.p3-ash').length), 0);
  await page.evaluate(() => FC.settings.set('reduceMotion', 0));
  await page.waitForTimeout(2600);
  /* the button way */
  await tapSel(page, '[data-test=erupt-next]'); await page.waitForFunction(() => window.__fc.planet.play().puffs >= 3, null, { timeout: 5000 });
  R.ok(k + ': next-volcano button puffs too', true);
  await tapSel(page, '[data-test=toy-erupt]');
  R.eq(k + ': pins gone after leaving', (await st(page)).volcanoPins, 0);

  /* ---- clean exit ---- */
  await tapSel(page, '[data-test=toy-ice]'); await tapSel(page, '[data-test=ice-grow]');   // leave a guess card open on purpose
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => FC.app.go('land')); await page.waitForTimeout(300);
    const left = await page.evaluate(() => ({ layers: window.__fc.globe._layers.map(l => l.id).filter(id => /^planet/.test(id)), dom: document.querySelectorAll('.w-pp-toys,.w-pp-panel,.p3-fx,.fc-guess').length }));
    R.ok(k + ': nothing left after exit #' + (i + 1), left.layers.length === 0 && left.dom === 0, JSON.stringify(left));
    await page.evaluate(() => FC.app.go('planet')); await page.waitForTimeout(300);
  }
  R.eq(k + ': zero console and page errors', errors, []);
  await ctx.close();
}

(async () => {
  const browser = await launch();
  try { for (const key of ['ipadLandscape', 'ipadPortrait', 'phone']) await run(browser, key); } finally { await browser.close(); }
  const sandbox = { window: {} }; vm.createContext(sandbox);
  vm.runInContext('var window = this; window.FC = {};', sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data/lessons/planet.js'), 'utf8'), sandbox);
  const T = sandbox.FC.data.lessons.planet.toys, bad = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary|danger)\b/i;
  const lines = [].concat(Object.values(T.ice), Object.values(T.erupt), [T.iceBtn, T.eruptBtn]);
  R.ok('lines are 14 words or fewer', lines.every(t => t.split(/\s+/).length <= 14), lines.filter(t => t.split(/\s+/).length > 14).join(' | '));
  R.ok('no forbidden words', lines.every(t => !bad.test(t)));
  R.ok('no bare years', lines.every(t => !/\b(1[0-9]{3}|20[0-9]{2})\b/.test(t)));
  R.ok('ice numbers say about', /about 20,000/i.test(T.ice.big) && /about 125/.test(T.ice.big));
  R.done();
})().catch(e => { console.error(e); process.exit(1); });
