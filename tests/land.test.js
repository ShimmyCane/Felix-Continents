/* Tests for world 4, Land & Life (js/worlds/land.js, js/data/lessons/land.js).  Run:  FC_SHOTS=<dir> node tests/land.test.js
 * Part 1 (Node vm, no browser): biomeAt on a table of known places, anchors lie in their biome and on land, lesson text lint.
 * Part 2 (Playwright, REAL touch events through CDP) at 1180x820, 768x1024 and 390x844: the whole lesson by touch, hints, the tray, free play,
 * no console or page errors, no sideways scroll, clean exit, switching worlds three times. One browser at a time. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, SIZES, launch, openPage, shot, noHScroll, reporter } = require('./helpers.js');
const R = reporter('land world');

/* ---------------------------------------------------------------- part 1 */
const ctx0 = vm.createContext({}); ctx0.window = ctx0;
['vendor/d3-array.min.js', 'vendor/d3-geo.min.js', 'vendor/topojson-client.min.js', 'js/data/land.js', 'js/data/climate.js', 'js/data/features.js', 'js/data/lessons/land.js', 'js/worlds/land.js']
  .forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx0, { filename: f }));
const W = ctx0.FC.worldLand, d3 = ctx0.d3, land = ctx0.FC.data.landGeo('hi').continents;
const TABLE = { amazon: [[-62, -4], 'rainforest'], congo: [[22, 0], 'rainforest'], borneo: [[114, 1], 'rainforest'], sahara: [[12, 24], 'desert'], gobi: [[105, 43], 'desert'],
  australia: [[134, -25], 'desert'], arabia: [[45, 23], 'desert'], nile: [[31, 27], 'desert'], siberia: [[100, 60], 'taiga'], canada: [[-100, 56], 'taiga'], scandinavia: [[16, 62], 'taiga'],
  lapland: [[26, 68], 'taiga'], antarctica: [[100, -80], 'ice'], greenland: [[-40, 74], 'ice'], serengeti: [[35, -3], 'grass'], sahel: [[0, 13], 'grass'], tibet: [[90, 33], 'tundra'],
  himalaya: [[85, 34], 'tundra'], france: [[2, 47], 'forest'], eastUS: [[-85, 34], 'forest'] };
Object.keys(TABLE).forEach(k => R.eq('biomeAt ' + k, W.biomeAt(TABLE[k][0]), TABLE[k][1]));
R.eq('biomeAt open sea has no biome', W.biomeAt([-150, 0]), null);
W.ORDER.forEach(b => W.ANCHORS[b].forEach(a => {
  R.eq('anchor ' + b + ' ' + a, W.biomeAt(a), b);
  R.ok('anchor ' + b + ' ' + a + ' is on land', land.features.some(f => d3.geoContains(f, a)));
}));
const t0 = Date.now(); for (let i = 0; i < 2000; i++) W.biomeAt([(i * 7) % 360 - 180, ((i * 13) % 160) - 80]);
R.ok('biomeAt is fast (2000 lookups under 2 s)', Date.now() - t0 < 2000, (Date.now() - t0) + ' ms');

const L = ctx0.FC.data.lessons.land;
const lines = L.steps.map(s => s.guide).concat(W.lines());
const BAD = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary|danger-of-death)\b/i;
lines.forEach(t => { R.ok('guide line <= 14 words: ' + t, t.split(/\s+/).length <= 14); R.ok('no forbidden words: ' + t, !BAD.test(t)); });
L.steps.forEach(s => R.ok('speak line has no forbidden words: ' + s.id, !BAD.test(s.speak || '') && !BAD.test(s.hint || '')));
R.ok('vocab at most 5, each say <= 10 words', L.vocab.length <= 5 && L.vocab.every(v => v.say.split(/\s+/).length <= 10));
const links = fs.readFileSync(path.join(ROOT, 'research/04_land_and_life/links.md'), 'utf8');
L.goFurther.forEach(g => R.ok('goFurther url is in links.md: ' + g.url, links.indexOf(g.url) >= 0));
Object.keys(W.INFO).forEach(b => { const i = W.INFO[b]; R.ok('card for ' + b + ' has plants, animals, weather', i.plants.length >= 1 && i.animals.length >= 1 && i.weather.length > 5); });
R.ok('card lines have no forbidden words', Object.keys(W.INFO).every(b => !BAD.test(JSON.stringify(W.INFO[b]))));

/* ---------------------------------------------------------------- part 2 */
async function tapPx(page, x, y) {
  await page.waitForTimeout(450);                           // no accidental double-tap
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.waitForTimeout(40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(120);
}
async function view(page, lon, lat, zoom) { await page.evaluate(([a, b, z]) => __fc.globe.setView({ lon: a, lat: b, zoom: z }, { ms: 0 }), [lon, lat, zoom || 1]); await page.waitForTimeout(80); }
async function tapLL(page, lon, lat, zoom) {
  await page.keyboard.press('Escape');                       // close any card so it cannot sit on the target          // spin the place to the middle, then a real touch tap on it
  await view(page, lon, lat, zoom);
  const p = await page.evaluate(([a, b]) => { const q = __fc.globe.project([a, b]), r = document.getElementById('globe').getBoundingClientRect(); return q ? [r.left + q[0], r.top + q[1]] : null; }, [lon, lat]);
  if (!p) throw new Error('place not visible ' + lon + ',' + lat);
  await tapPx(page, p[0], p[1]);
}
const st = page => page.evaluate(() => __fc.land && __fc.land.state());
const stepOf = page => page.evaluate(() => __fc.step());
async function waitStep(page, n) { await page.waitForFunction(k => __fc.step() === k, n, { timeout: 4000 }); }

async function lesson(browser, sizeName) {
  const { ctx, page, errors } = await openPage(browser, 'index.html', sizeName, { touch: true, query: '?world=land', waitFor: 'window.__fc && window.__fc.ready && __fc.world() === "land"' });
  const T = sizeName + ': ';
  const dir = process.env.FC_SHOTS;
  const sh = async n => { if (dir) await shot(page, 'land_' + sizeName + '_' + n); };
  await page.evaluate(() => { FC.settings.set('spin', 0); FC.settings.set('sound', 0); });
  await page.waitForTimeout(500);
  R.ok(T + 'world is land, step 0', (await page.evaluate(() => __fc.world())) === 'land' && (await stepOf(page)) === 0);
  R.ok(T + 'layers: ocean, land, biomes, highlight, pins; no labels or countries', await page.evaluate(() => { const ids = __fc.globe._layers.map(l => l.id); return ['ocean', 'land', 'biomes', 'biomes-hi'].every(i => ids.indexOf(i) >= 0) && ids.indexOf('labels') < 0 && ids.indexOf('countries') < 0; }));
  /* tray */
  const tr = await page.evaluate(() => { const bs = [...document.querySelectorAll('.w-land-b')].map(b => b.getBoundingClientRect()), t = document.getElementById('tray').getBoundingClientRect();
    return { n: bs.length, minW: Math.min(...bs.map(r => r.width)), minH: Math.min(...bs.map(r => r.height)), maxRight: Math.max(...bs.map(r => r.right)), minLeft: Math.min(...bs.map(r => r.left)), trayR: t.right, trayTop: t.top, vw: innerWidth, sw: document.getElementById('tray').scrollWidth, cw: document.getElementById('tray').clientWidth }; });
  R.ok(T + 'seven biome buttons plus mountains, all 48 px or more and inside the screen', tr.n === 8 && tr.minW >= 48 && tr.minH >= 48 && tr.maxRight <= tr.vw && tr.minLeft >= 0, JSON.stringify(tr));
  R.ok(T + 'tray does not scroll sideways', tr.sw <= tr.cw + 1, JSON.stringify(tr));
  await sh('0_colours');
  /* step 0: tap a colour (Sahara) */
  await tapLL(page, 12, 24, 1);
  R.eq(T + 'tap on land gives a biome card', (await st(page)).cards, 1);
  R.ok(T + 'the card shows plants, animals and weather', await page.evaluate(() => /Plants/.test(document.getElementById('infoCard').textContent) && /Weather/.test(document.getElementById('infoCard').textContent)));
  R.ok(T + 'the tapped colour lights up (highlight layer)', await page.evaluate(() => { const l = __fc.globe.getLayer('biomes-hi'); return l.visible && l.opts.only[0] === 'desert'; }));
  await sh('1_card');
  await waitStep(page, 1); R.ok(T + 'step 0 done by real tap', true);
  /* step 1: three finds, with a wrong tap and the hint after two misses */
  await tapLL(page, 12, 24, 1);                                  // desert, wrong (want jungle)
  R.eq(T + 'wrong tap: miss counted, still step 1', [(await st(page)).miss, await stepOf(page)], [1, 1]);
  R.ok(T + 'toast names what was tapped', await page.evaluate(() => /That is desert/.test(document.querySelector('.toast') ? document.querySelector('.toast').textContent : '')));
  await tapLL(page, 12, 24, 1);
  R.ok(T + 'after two misses the right answer pulses', await page.evaluate(() => { const l = __fc.globe.getLayer('w-land-hint'); return l.visible && l.opts.items.length === 1 && l.opts.items[0].pulse; }));
  await sh('2_hint');
  await tapLL(page, 22, 0, 1.4);                                 // jungle (Congo)
  R.eq(T + 'jungle found, now round 2', (await st(page)).idx, 1);
  R.ok(T + 'guide text updates to the desert', await page.evaluate(() => /desert/.test(document.getElementById('guide').textContent)));
  await tapLL(page, 12, 24, 1.4);                                // desert
  await tapLL(page, -40, 74, 1.2);                               // ice
  await waitStep(page, 2); R.ok(T + "step 1 done", true);
  /* step 2: mountain */
  await page.waitForTimeout(1000);
  R.ok(T + 'mountain pins are on', (await st(page)).mountains === true);
  await sh('3_mountain');
  await tapLL(page, 37.36, -3.07, 2);                            // Kilimanjaro
  R.eq(T + 'mountain pin tap counted', (await st(page)).mountainTaps, 1);
  { const ct = await page.evaluate(() => document.getElementById('infoCard').textContent + '|hidden=' + document.getElementById('infoCard').hidden); R.ok(T + 'Kilimanjaro card shows the height from facts.md', /5,895/.test(ct), ct); }
  await sh('4_mountain_card');
  await waitStep(page, 3); R.ok(T + 'step 2 done', true);
  /* step 3: plain */
  await page.waitForTimeout(900);
  await tapLL(page, 12, 24, 1);                                  // desert: not a plain
  R.eq(T + 'plain step waits for grass', await stepOf(page), 3);
  await tapLL(page, 0, 13, 1.3);
  await waitStep(page, 4); R.ok(T + 'step 3 done on flatlands', true);
  await sh('5_plain');
  /* step 4: match, by tray and by globe */
  await page.waitForFunction(() => /monkey/.test(document.getElementById('guide').textContent), null, { timeout: 5000 });
  await sh('6_match');
  await page.click('.w-land-b[data-biome="ice"]');               // wrong for the monkey
  R.eq(T + 'match: wrong answer counted', (await st(page)).miss, 1);
  await page.click('.w-land-b[data-biome="rainforest"]');
  R.eq(T + 'match: monkey home found', (await st(page)).idx, 1);
  await page.waitForFunction(() => /camel/.test(document.getElementById('guide').textContent), null, { timeout: 4000 });
  await tapLL(page, 12, 24, 1.3);
  await page.waitForFunction(() => /penguin/.test(document.getElementById('guide').textContent), null, { timeout: 4000 });
  await page.click('.w-land-b[data-biome="ice"]');
  await page.waitForFunction(() => /reindeer/.test(document.getElementById('guide').textContent), null, { timeout: 4000 });
  await tapLL(page, -110, 70, 1.3);
  await waitStep(page, 5); R.ok(T + 'step 4 done after four right homes', true);
  await sh('7_bridge');
  /* the end: Finish, stamp, Next world */
  await page.evaluate(() => document.querySelector('[data-slot="nav-next"]').click());
  await page.waitForFunction(() => FC.ui.passport.has('land'), null, { timeout: 3000 });
  R.ok(T + 'finished: star stamp', true);
  await page.waitForTimeout(600); await page.keyboard.press('Escape');
  await page.evaluate(() => { const m = document.querySelector('.modal-root'); });
  /* free play still works after the lesson */
  await page.evaluate(() => FC.ui.goFurther && document.querySelector('.modal-root') && document.querySelector('.modal-root').querySelector('[aria-label="Close"]') && document.querySelector('.modal-root').querySelector('[aria-label="Close"]').click());
  await page.waitForTimeout(300);
  await page.click('.w-land-b[data-biome="taiga"]', { force: true });
  await page.waitForTimeout(1000);
  const fp = await page.evaluate(() => ({ sel: __fc.land.state().sel, only: __fc.globe.getLayer('biomes-hi').opts.only[0], v: __fc.globe.view }));
  R.ok(T + 'free play: button lights taiga and flies to Siberia or Canada', fp.sel === 'taiga' && fp.only === 'taiga' && (Math.abs(fp.v.lon - 100) < 15 || Math.abs(fp.v.lon + 100) < 15), JSON.stringify(fp));
  await sh('8_free_taiga');
  R.ok(T + 'no sideways scroll', await noHScroll(page));
  const perf = await page.evaluate(() => __fc.globe.stats());
  R.ok(T + 'frame time sane (' + perf.avgFrameMs.toFixed(1) + ' ms avg)', perf.avgFrameMs < 40, JSON.stringify(perf));
  R.eq(T + 'zero console and page errors', errors, []);
  R.eq(T + 'no errors in the app error list', await page.evaluate(() => __fc.errors().map(e => e.msg || e.message || e)), []);
  await ctx.close();
}

async function exits(browser) {
  const { ctx, page, errors } = await openPage(browser, 'index.html', 'ipadLandscape', { touch: true, query: '?world=planet', waitFor: 'window.__fc && window.__fc.ready' });
  const snap = () => page.evaluate(() => ({ layers: __fc.globe._layers.map(l => l.id).join(), taps: (__fc.globe._ev.tap || []).length, tray: document.getElementById('tray').children.length, styles: document.querySelectorAll('style[data-w]').length,
    card: !document.getElementById('infoCard').hidden, hook: !!__fc.land, canvases: document.querySelectorAll('canvas').length, ov: document.getElementById('stageOverlay').children.length }));
  const base = await snap();
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => FC.app.go('land')); await page.waitForTimeout(300);
    const inside = await snap();
    if (i === 0) R.ok('inside land: tap listener, tray, style present', inside.taps >= 1 && inside.tray > 0 && inside.styles === 1 && inside.hook, JSON.stringify([base, inside]));
    await page.evaluate(() => FC.app.go(['moving', 'weather', 'planet'][0])); await page.waitForTimeout(250);
    await page.evaluate(() => FC.app.go('land')); await page.waitForTimeout(200);
    await page.evaluate(() => FC.app.go('planet')); await page.waitForTimeout(300);
    const after = await snap();
    R.eq('after leaving land (round ' + (i + 1) + '): layers, listeners, tray, styles, card, hook, canvases', after, base);
  }
  R.eq('no errors while switching worlds', errors, []);
  await ctx.close();
}

(async () => {
  const browser = await launch();
  try {
    for (const s of ['ipadLandscape', 'ipadPortrait', 'phone']) await lesson(browser, s);
    await exits(browser);
  } catch (e) { R.ok('test crashed: ' + (e && e.stack || e), false); }
  await browser.close();
  R.done();
})();
