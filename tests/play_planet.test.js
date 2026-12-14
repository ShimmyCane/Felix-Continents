/* Play toys of "Our Planet" (sticker book, dig a hole): FC_SHOTS=<dir> node tests/play_planet.test.js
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
  await page.evaluate(() => { FC.settings.set('spin', 0); FC.store.remove('passport'); FC.store.remove('planet.stickers'); });
  await page.reload(); await page.waitForFunction('window.__fc && window.__fc.ready && window.__fc.world() === "planet"'); await page.waitForTimeout(600);
  R.eq(k + ': no toy buttons before the lesson ends', await page.evaluate(() => !!document.querySelector('[data-test=toy-stickers]')), false);
  await finishLesson(page);
  R.ok(k + ': toy buttons in the tray after the lesson', await page.evaluate(() => !!document.querySelector('[data-test=toy-stickers]') && !!document.querySelector('[data-test=toy-dig]')));
  const bb = await centerOf(page, '[data-test=toy-dig]'); R.ok(k + ': toy buttons are at least 48 px', bb[2] >= 48 && bb[3] >= 48, bb.join());

  /* ---- sticker book ---- */
  await tapSel(page, '[data-test=toy-stickers]');
  R.eq(k + ': sticker mode', (await st(page)).mode, 'stickers');
  const stk = await page.evaluate(() => Array.from(document.querySelectorAll('.w-pp-stk')).map(b => { const r = b.getBoundingClientRect(); return [r.width, r.height, r.bottom <= innerHeight, r.right <= innerWidth + 1]; }));
  R.ok(k + ': 7 stickers, each at least 48 px and on screen', stk.length === 7 && stk.every(s => s[0] >= 48 && s[1] >= 48 && s[2] && s[3]), JSON.stringify(stk));
  const centers = await page.evaluate(() => FC.data.landGeo('hi').centers);
  await view(page, centers.africa[0] - 12, centers.africa[1], 1); await page.waitForTimeout(150);
  await shot(page, k + '_s1_tray', { dir: SHOT_DIR });
  let p = await proj(page, centers.africa[0], centers.africa[1]);
  await dragSticker(page, 'africa', p[0], p[1]);
  let s = await st(page);
  R.ok(k + ': africa sticker placed by a real drag', !!s.stickers.africa && s.placed === 1, JSON.stringify(s.stickers));
  R.ok(k + ': a kind yes line', /Yes!/.test(await toast(page)), await toast(page));
  R.ok(k + ': africa sticker is on a pin item and saved', await page.evaluate(() => window.__fc.globe.getLayer('planet-stickers').opts.items.length === 1 && !!FC.store.get('planet.stickers', {}).africa));
  await shot(page, k + '_s2_placed', { dir: SHOT_DIR });

  /* wrong continent: Asia onto Africa bounces back with a kind line and nothing is saved */
  await dragSticker(page, 'asia', p[0], p[1]);
  s = await st(page);
  R.ok(k + ': asia sticker did not stay on africa', !s.stickers.asia && s.placed === 1);
  R.ok(k + ': kind miss line', /That is Africa\. Try again!/.test(await toast(page)), await toast(page));
  R.eq(k + ': ghost is gone after the bounce', await page.evaluate(() => document.querySelectorAll('.w-pp-ghost').length), 0);
  /* ocean miss */
  await view(page, -150, 0, 1); await page.waitForTimeout(150);
  p = await proj(page, -150, 0);
  await dragSticker(page, 'asia', p[0], p[1]);
  R.ok(k + ': ocean miss line', /Pacific/.test(await toast(page)), await toast(page));
  /* off the globe: silent return */
  const before = (await st(page)).placed;
  await dragSticker(page, 'asia', 3, 100);
  R.eq(k + ': dropping off the globe changes nothing', (await st(page)).placed, before);

  /* tap the animal, then tap the continent (no drag needed) */
  await view(page, centers.europe[0] - 10, centers.europe[1], 1); await page.waitForTimeout(150);
  await tapSel(page, '[data-test=stk-europe]');
  R.eq(k + ': tap arms the sticker', (await st(page)).armed, 'europe');
  R.ok(k + ': middle button shows when armed', await page.evaluate(() => !document.querySelector('[data-test=stk-middle]').hidden));
  p = await proj(page, centers.europe[0], centers.europe[1]);
  await tap(page, p[0], p[1]);
  s = await st(page);
  R.ok(k + ': europe placed by tap', !!s.stickers.europe && s.armed === null && s.placed === 2, JSON.stringify(s));
  /* keyboard-ish alternative: arm, then put it in the middle */
  await view(page, centers.asia[0], centers.asia[1], 1); await page.waitForTimeout(150);
  await tapSel(page, '[data-test=stk-asia]'); await tapSel(page, '[data-test=stk-middle]');
  R.ok(k + ': asia placed with the middle button', !!(await st(page)).stickers.asia);
  /* tapping a placed sticker on the globe says what it is */
  p = await proj(page, s.stickers.europe[0], s.stickers.europe[1]);
  await view(page, s.stickers.europe[0], s.stickers.europe[1], 1); await page.waitForTimeout(150);
  p = await proj(page, s.stickers.europe[0], s.stickers.europe[1]);
  await tapSel(page, '[data-test=toy-stickers]');             // leave the mode
  await tap(page, p[0], p[1]);
  R.ok(k + ': tapping a sticker names its continent', /Europe/.test(await toast(page)), await toast(page));

  /* persistence over a reload */
  await page.reload(); await page.waitForFunction('window.__fc && window.__fc.ready && window.__fc.world() === "planet"'); await page.waitForTimeout(600);
  R.ok(k + ': stickers survive a reload', await page.evaluate(() => { const s = window.__fc.planet.play(); return s && s.placed === 3 && window.__fc.globe.getLayer('planet-stickers').opts.items.length === 3; }));
  R.ok(k + ': a returning child gets the toys at once', await page.evaluate(() => { try { return !!window.__fc.planet.toys() && FC.ui.passport.has('planet') ? !!document.querySelector('[data-test=toy-dig]') : true; } catch (e) { return false; } }));

  /* ---- dig a hole ---- */
  await page.evaluate(() => FC.settings.set('spin', 0)); if (!(await page.evaluate(() => !!document.querySelector('[data-test=toy-dig]')))) await finishLesson(page);
  await tapSel(page, '[data-test=toy-dig]');
  R.eq(k + ': dig mode', (await st(page)).mode, 'dig');
  await view(page, 10, 20, 1); await page.waitForTimeout(150);
  p = await proj(page, 10, 20);
  await tap(page, p[0], p[1]);                                   // a quick tap only explains
  R.ok(k + ': a quick tap explains (no hole)', /pressing/i.test(await toast(page)) && !(await st(page)).dig, await toast(page));
  /* moving the finger spins the globe and digs nothing */
  const v0 = await page.evaluate(() => window.__fc.globe.view.lon);
  await hold(page, p[0], p[1], 700, true); await page.waitForTimeout(300);
  R.ok(k + ': moving cancels the dig', !(await st(page)).dig);
  R.eq(k + ': ring is gone after cancel', await page.evaluate(() => document.querySelectorAll('.w-pp-ring').length), 0);
  await view(page, 10, 20, 1); await page.waitForTimeout(150); p = await proj(page, 10, 20);
  await hold(page, p[0], p[1], 900, false);
  await page.waitForTimeout(400);
  R.ok(k + ': a guess card asks before the tunnel', await page.evaluate(() => !!document.querySelector('.fc-guess') && !window.__fc.planet.play().dig.answer));
  await guessIt(page, 'land');   // a wrong guess is fine: Sahara comes out in the Pacific
  await shot(page, k + '_d1_flying', { dir: SHOT_DIR });
  await page.waitForFunction(() => { const s = window.__fc.planet.play(); return s && s.dig && s.dig.answer; }, null, { timeout: 6000 }).catch(() => {});
  s = await st(page);
  const dg = s.dig;
  R.ok(k + ': a hole was dug where I pressed', dg && Math.abs(dg.from[0] - 10) < 12 && Math.abs(dg.from[1] - 20) < 12, JSON.stringify(dg));
  R.ok(k + ': exit is the opposite point', dg && Math.abs(dg.to[1] + dg.from[1]) < 0.01 && Math.abs(Math.abs(dg.to[0] - dg.from[0]) - 180) < 0.01, JSON.stringify(dg));
  R.eq(k + ': Sahara comes out in the Pacific', dg && dg.answer, 'pacific');
  R.ok(k + ': kind answer line', /come out in the Pacific Ocean!/.test(await toast(page)), await toast(page));
  R.ok(k + ': tunnel line and two pins exist', await page.evaluate(() => window.__fc.globe.getLayer('planet-dig-line').opts.items.length === 1 && window.__fc.globe.getLayer('planet-dig-pins').opts.items.length === 2));
  R.ok(k + ': the globe turned to the exit', await page.evaluate(() => Math.abs(window.__fc.globe.view.lon - (-170)) < 25));
  await shot(page, k + '_d2_exit', { dir: SHOT_DIR });
  /* a land answer: Pacific ocean pressed at the far side, Atlantic Ocean at (-30, 0) lands in the Indian Ocean; Sydney-ish lands in the Atlantic; try Atlantic Africa */
  await page.evaluate(() => window.__fc.planet.toys().dig([-100, 40])); await guessIt(page);   // USA, antipode in the Indian Ocean
  await page.waitForFunction(() => { const s = window.__fc.planet.play(); return s.dig && s.dig.answer; }, null, { timeout: 6000 }).catch(() => {});
  R.eq(k + ': USA comes out in the Indian Ocean', (await st(page)).dig.answer, 'indian');
  await page.evaluate(() => window.__fc.planet.toys().dig([-64, -34])); await guessIt(page, 'land');   // Argentina, antipode in China
  await page.waitForFunction(() => { const s = window.__fc.planet.play(); return s.dig && s.dig.answer === 'asia'; }, null, { timeout: 6000 }).catch(() => {});
  R.eq(k + ': Argentina comes out in Asia', (await st(page)).dig.answer, 'asia');
  R.ok(k + ': land line', /come out in Asia!/.test(await toast(page)), await toast(page));
  await shot(page, k + '_d3_land', { dir: SHOT_DIR });
  await tapSel(page, '[data-test=dig-fill]');
  R.eq(k + ': fill it in clears the tunnel', await page.evaluate(() => window.__fc.globe.getLayer('planet-dig-pins').opts.items.length + window.__fc.globe.getLayer('planet-dig-line').opts.items.length), 0);
  await tapSel(page, '[data-test=dig-middle]'); await guessIt(page);
  await page.waitForFunction(() => { const s = window.__fc.planet.play(); return s.dig && s.dig.answer; }, null, { timeout: 6000 }).catch(() => {});
  R.ok(k + ': the middle button digs too', !!(await st(page)).dig);
  R.ok(k + ': no sideways scroll', await noHScroll(page));

  /* ---- clean exit, three round trips ---- */
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => FC.app.go('land')); await page.waitForTimeout(300);
    const left = await page.evaluate(() => ({
      layers: window.__fc.globe._layers.map(l => l.id).filter(id => /^planet/.test(id)), hook: !!window.__fc.globe._hook,
      dom: document.querySelectorAll('.w-pp-ghost,.w-pp-ring,.w-pp-toys,.w-pp-panel').length, planet: !!window.__fc.planet
    }));
    R.ok(k + ': nothing left after exit #' + (i + 1), left.layers.length === 0 && !left.hook && left.dom === 0 && !left.planet, JSON.stringify(left));
    await page.evaluate(() => FC.app.go('planet')); await page.waitForTimeout(300);
    R.ok(k + ': toys come back after round trip #' + (i + 1), await page.evaluate(() => window.__fc.planet.play().placed === 3));
  }
  R.eq(k + ': zero console and page errors', errors, []);
  await ctx.close();
}

(async () => {
  const browser = await launch();
  try { for (const key of ['ipadLandscape', 'ipadPortrait', 'phone']) await run(browser, key); } finally { await browser.close(); }
  /* text lint for the toys */
  const sandbox = { window: {} }; sandbox.window.FC = {}; vm.createContext(sandbox);
  vm.runInContext('var window = this; window.FC = {};', sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data/lessons/planet.js'), 'utf8'), sandbox);
  const T = sandbox.FC.data.lessons.planet.toys, bad = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary|danger-of-death)\b/i;
  const lines = [].concat(Object.values(T.stickers), Object.values(T.dig), [T.stickersBtn, T.digBtn]);
  R.ok('toy lines are 14 words or fewer', lines.every(t => t.split(/\s+/).length <= 14), lines.join(' | '));
  R.ok('toy lines have no forbidden words', lines.every(t => !bad.test(t)));
  R.ok('toy lines have no years without "about"', lines.every(t => !/\b(1[0-9]{3}|20[0-9]{2})\b/.test(t)));
  R.done();
})().catch(e => { console.error(e); process.exit(1); });
