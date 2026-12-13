/* World "Sun, Wind & Rain": full lesson with real touch gestures at three sizes, clean exit, desert logic, text lint.
 * Run:  FC_SHOTS=/tmp/claude-0/s/434304719499/scratchpad/shots/W5 node tests/world_weather.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./helpers.js');
const R = H.reporter('world weather');

/* ---------- text lint (no browser) ---------- */
(function lint() {
  const src = fs.readFileSync(path.join(H.ROOT, 'js/data/lessons/weather.js'), 'utf8');
  const win = { }; win.window = win; vm.runInNewContext(src, win);
  const L = win.FC.data.lessons.weather;
  const lines = [].concat(L.steps.map(s => s.guide), Object.values(L.strings).filter(v => typeof v === 'string'), L.vocab.map(v => v.say));
  const words = t => t.trim().split(/\s+/).length;
  const bad = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary|danger)\b/i;
  R.ok('every guide line is at most 14 words', L.steps.every(s => words(s.guide) <= 14), L.steps.map(s => words(s.guide)).join(','));
  R.ok('every card and toast line is at most 14 words', Object.entries(L.strings).every(([k, v]) => typeof v !== 'string' || words(v) <= 14));
  R.ok('vocab at most 5 and at most 10 words', L.vocab.length <= 5 && L.vocab.every(v => words(v.say) <= 10));
  R.ok('no forbidden words', !lines.concat(L.steps.map(s => s.speak)).some(t => bad.test(t)));
  R.ok('no dates without about', !lines.some(t => /\b\d{3,}\b/.test(t)));
  const links = fs.readFileSync(path.join(H.ROOT, 'research/05_sun_wind_rain/links.md'), 'utf8');
  R.ok('every goFurther URL is in links.md', L.goFurther.every(g => links.includes(g.url)), L.goFurther.filter(g => !links.includes(g.url)).map(g => g.url).join(' '));
})();

async function cdpTap(page, x, y) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.waitForTimeout(40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}
const ev = (page, f, a) => page.evaluate(f, a);
const st = page => ev(page, () => FC.weatherWorld && FC.weatherWorld.state());
const idx = page => ev(page, () => __fc.step());
async function waitStep(page, n) { await page.waitForFunction(i => __fc.step() === i, n, { timeout: 6000 }); }
async function projectTap(page, lon, lat) {
  const p = await ev(page, ll => __fc.globe.project(ll), [lon, lat]);
  if (!p) throw new Error('not visible ' + lon + ',' + lat);
  await cdpTap(page, p[0], p[1]);
}
async function findVisible(page, pts) {
  for (const ll of pts) { const p = await ev(page, q => __fc.globe.project(q), ll); if (p && p[0] > 80 && p[0] < 1000) return ll; }
  return null;
}

async function lessonAt(browser, size, full) {
  const { ctx, page, errors } = await H.openPage(browser, 'index.html', size, { touch: true, query: '?world=weather', waitFor: 'window.__fc && window.__fc.ready' });
  const tag = size;
  await page.waitForTimeout(900);
  R.eq(tag + ': world is weather', await ev(page, () => __fc.world()), 'weather');
  R.ok(tag + ': biomeAt works', await ev(page, () => FC.weatherWorld.biomeAt([-60, -5]) === 'rainforest' && FC.weatherWorld.biomeAt([15, 23]) === 'desert'));
  await H.shot(page, `w5_${tag}_1_rays`);
  // step 1: tap middle, then a pole
  const mid = await findVisible(page, [[10, 0], [0, 0], [25, 5], [40, 0]]);
  await projectTap(page, mid[0], mid[1]);
  await page.waitForTimeout(300);
  R.ok(tag + ': strong card shown', await ev(page, () => /Straight rays/.test(document.getElementById('infoCard').textContent)));
  if (full) await H.shot(page, `w5_${tag}_1b_card`);
  let s = await st(page); R.ok(tag + ': middle tap counted, pole not yet', s.tapMiddle && !s.tapPole);
  // slider by touch (free tool)
  const box = await ev(page, () => { const r = document.querySelector('[data-test=sun-slider]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  R.ok(tag + ': slider hit area is tall enough', box.h >= 48, JSON.stringify(box));
  await H.touchDrag(page, box.x + box.w / 2, box.y + box.h / 2, box.x + box.w - 6, box.y + box.h / 2, 8);
  s = await st(page); R.ok(tag + ': slider by touch moved the Sun line by 15+ degrees', s.sunLat >= 15, 'lat ' + s.sunLat);
  R.ok(tag + ': sunlight layer lat follows', await ev(page, () => __fc.globe.getLayer('sunlight').opts.lat >= 15));
  await H.touchDrag(page, box.x + box.w - 6, box.y + box.h / 2, box.x + box.w / 2, box.y + box.h / 2, 8);
  await page.waitForTimeout(150);
  const pole = await findVisible(page, [[10, 70], [10, 75], [0, 70], [30, 72], [-20, 70]]);
  await ev(page, () => document.getElementById('infoCard').hidden = true);
  await projectTap(page, pole[0], pole[1]);
  await waitStep(page, 1);
  R.ok(tag + ': step 1 done by taps, moved to step 2', true);
  // sunlight pixel difference: day side vs night side
  if (full) {
    const diff = await ev(page, () => { const c = document.getElementById('globe'), g = c.getContext('2d'), d = window.devicePixelRatio || 1, p = __fc.globe.project([__fc.globe.view.lon - 70, 0]), q = __fc.globe.project([__fc.globe.view.lon + 70, 0]);
      if (!p || !q) return -1; const a = g.getImageData(p[0] * d, p[1] * d, 1, 1).data, b = g.getImageData(q[0] * d, q[1] * d, 1, 1).data; return Math.abs(a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); });
    R.ok(tag + ': day side and night side pixels differ', diff !== 0, 'diff ' + diff);
  }
  // step 2: biomes
  await page.waitForTimeout(1200);
  await H.shot(page, `w5_${tag}_2_zones`);
  R.ok(tag + ': biomes layer present', await ev(page, () => !!__fc.globe.getLayer('biomes')));
  const hotPts = [[-60, -3], [-65, 0], [20, 22], [15, 24], [25, 20], [-50, -5], [110, 0], [24, -1], [10, 18]];
  const coldPts = [[-40, 72], [-45, 75], [20, 80], [0, 80], [50, 70], [100, 72], [10, -75], [20, -78]];
  async function tapBiome(list, want, key) {
    for (const ll of list) {
      const p = await ev(page, q => __fc.globe.project(q), ll);
      if (!p || p[0] < 60 || p[1] < 120 || p[1] > 650) continue;
      const b = await ev(page, q => FC.weatherWorld.biomeAt(q), ll), land = await ev(page, q => !!(__fc.globe.pick(...__fc.globe.project(q)) || {}).continent, ll);
      if (!land || !want.includes(b)) continue;
      await cdpTap(page, p[0], p[1]); await page.waitForTimeout(250);
      const s = await st(page); if (s[key]) return ll;
    }
    return null;
  }
  await ev(page, () => __fc.globe.setView({ lon: 15, lat: 25, zoom: 1 }, { ms: 0 }));
  await page.waitForTimeout(300);
  let h = await tapBiome(hotPts, ['rainforest', 'desert'], 'tapHot');
  if (!h) { await ev(page, () => __fc.globe.setView({ lon: -60, lat: 0, zoom: 1 }, { ms: 0 })); await page.waitForTimeout(200); h = await tapBiome(hotPts, ['rainforest', 'desert'], 'tapHot'); }
  R.ok(tag + ': tap on a hot place counted', !!h);
  await ev(page, () => __fc.globe.setView({ lon: 0, lat: 50, zoom: 1 }, { ms: 0 }));
  await page.waitForTimeout(300);
  let c = await tapBiome(coldPts, ['ice', 'tundra'], 'tapCold');
  if (!c) { await ev(page, () => __fc.globe.setView({ lon: 20, lat: -45, zoom: 1 }, { ms: 0 })); await page.waitForTimeout(200); c = await tapBiome(coldPts, ['ice', 'tundra'], 'tapCold'); }
  R.ok(tag + ': tap on a cold place counted', !!c);
  await waitStep(page, 2);
  // step 3: guess first, then the toy
  await page.waitForTimeout(500);
  await page.click('[data-test=guess-wind]'); await page.waitForTimeout(1900);
  s = await st(page); R.ok(tag + ': toy canvas exists', s.toyCanvas && s.toy.mode === 'rain');
  await H.shot(page, `w5_${tag}_3_toy_start`);
  const tb = await ev(page, () => { const r = document.querySelector('[data-test=toy]').getBoundingClientRect(), g = document.getElementById('guide').getBoundingClientRect(), b = document.getElementById('bottom').getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom, gb: g.bottom, gr: g.right, bt: b.top, vw: innerWidth, vh: innerHeight }; });
  R.ok(tag + ': toy stays on screen and above the dock', tb.l >= 0 && tb.r <= tb.vw && tb.b <= tb.bt + 1 && tb.t >= 40, JSON.stringify(tb));
  const pushBtn = await ev(page, () => { const r = document.querySelector('[data-test=push]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height }; });
  R.ok(tag + ': push button is 68px or taller', pushBtn.h >= 67, 'h ' + pushBtn.h);
  // real drag on the glove: the handle is drawn on the canvas, so find it by trying a drag up from the peak x
  const cb = { x: tb.l, y: tb.t, w: tb.r - tb.l, h: tb.b - tb.t };
  let p0 = (await st(page)).toy.progress;
  for (const fx of [0.5, 0.52, 0.48, 0.55]) {
    for (const fy of [0.3, 0.38, 0.45]) {
      if ((await st(page)).toy.progress > 0.05) break;
      await H.touchDrag(page, cb.x + cb.w * fx, cb.y + cb.h * fy, cb.x + cb.w * fx, cb.y + cb.h * (fy - 0.25), 10);
    }
  }
  const dragged = (await st(page)).toy.progress;
  R.ok(tag + ': dragging the glove with a finger raises the mountain (best effort)', dragged > p0, 'p ' + dragged);
  for (let i = 0; i < 6 && (await idx(page)) === 2; i++) { await cdpTap(page, pushBtn.x, pushBtn.y); await page.waitForTimeout(350); }
  s = await st(page);
  R.ok(tag + ': toy progress at least 0.7 by touch', s.toy ? s.toy.progress >= 0.7 || (await idx(page)) > 2 : true, 'p ' + (s.toy && s.toy.progress));
  await page.waitForTimeout(500);
  await H.shot(page, `w5_${tag}_3b_toy_done`);
  await waitStep(page, 3);
  s = await st(page); R.ok(tag + ': toy removed after the step', !s.toyCanvas && (await ev(page, () => document.querySelectorAll('.w-weather-toy').length)) === 0);
  // step 4: desert
  await page.waitForTimeout(400);
  await H.shot(page, `w5_${tag}_4_desert`);
  R.ok(tag + ': biomes layer has no desert shown before the guess', await ev(page, () => { const l = __fc.globe.getLayer('biomes'); return !l || l.opts.alpha === 0; }));
  await ev(page, () => __fc.globe.setView({ lon: 20, lat: 20, zoom: 1 }, { ms: 0 }));
  await page.waitForTimeout(250);
  // two wrong guesses reveal; pick land that is not desert (Europe woods / Amazon)
  const wrong = [[10, 50], [25, 55], [-60, -3], [30, 60]];
  let n = 0;
  for (const ll of wrong) {
    const p = await ev(page, q => __fc.globe.project(q), ll);
    if (!p || p[0] < 60) continue;
    const b = await ev(page, q => FC.weatherWorld.biomeAt(q), ll);
    if (b === 'desert') continue;
    await cdpTap(page, p[0], p[1]); await page.waitForTimeout(400); n++;
    if (n === 1) { s = await st(page); R.ok(tag + ': first miss does not reveal', !s.revealed && s.misses === 1); }
    if (n >= 2) break;
  }
  s = await st(page);
  R.ok(tag + ': two misses reveal the deserts', s.revealed, JSON.stringify(s));
  await page.waitForTimeout(300);
  if (full) await H.shot(page, `w5_${tag}_4b_revealed`);
  await waitStep(page, 4);
  await page.waitForTimeout(700);
  await H.shot(page, `w5_${tag}_5_close`);
  R.ok(tag + ': closing step still lets the sun slider and taps work', await ev(page, () => !!document.querySelector('[data-test=sun-slider]') && !!__fc.globe.getLayer('sunlight')));
  R.ok(tag + ': no sideways scroll', await H.noHScroll(page));
  R.eq(tag + ': no console or page errors', errors, []);
  await ctx.close();
}

async function desertGuess(browser) {
  // desert logic without the lesson: found at once on a real desert tap
  const { ctx, page, errors } = await H.openPage(browser, 'index.html', 'ipadLandscape', { touch: true, query: '?world=weather', waitFor: 'window.__fc && window.__fc.ready' });
  await page.waitForTimeout(600);
  await ev(page, () => __fc.ui.lesson.goTo(3));
  await page.waitForTimeout(600);
  await ev(page, () => __fc.globe.setView({ lon: 15, lat: 23, zoom: 1.6 }, { ms: 0 }));
  await page.waitForTimeout(300);
  const ll = await ev(page, () => { const pts = [[15, 23], [20, 25], [10, 22], [12, 28], [25, 24]]; return pts.find(q => FC.weatherWorld.biomeAt(q) === 'desert' && __fc.globe.project(q)); });
  R.ok('sahara point is a desert in the biome data', !!ll);
  if (ll) { await projectTap(page, ll[0], ll[1]); await page.waitForTimeout(1300); R.eq('a desert tap finishes the step', await idx(page), 4); }
  R.eq('desert test: no errors', errors, []);
  await ctx.close();
}

async function exitTest(browser) {
  const { ctx, page, errors } = await H.openPage(browser, 'index.html', 'ipadLandscape', { touch: true, query: '?world=planet', waitFor: 'window.__fc && window.__fc.ready' });
  const base = await ev(page, () => ({ layers: __fc.globe.stats ? Object.keys(__fc.globe.stats().drawn || {}).length : 0, canv: document.querySelectorAll('canvas').length, style: document.querySelectorAll('style[data-world]').length, tray: document.getElementById('tray').children.length }));
  for (let i = 0; i < 3; i++) {
    await ev(page, () => FC.app.go('weather')); await page.waitForTimeout(500);
    await ev(page, () => __fc.ui.lesson.goTo(2)); await page.waitForTimeout(500);
    await page.click('[data-test=guess-far]'); await page.waitForTimeout(1900);
    R.ok('exit round ' + (i + 1) + ': toy canvas present while in step 3', await ev(page, () => document.querySelectorAll('.w-weather-toy').length === 1));
    await ev(page, () => FC.app.go('planet')); await page.waitForTimeout(400);
    const now = await ev(page, () => ({ canv: document.querySelectorAll('canvas').length, style: document.querySelectorAll('style[data-world]').length, tray: document.getElementById('tray').children.length, toy: document.querySelectorAll('.w-weather-toy').length,
      sun: !!__fc.globe.getLayer('sunlight'), bands: !!__fc.globe.getLayer('w-weather-bands'), biomes: !!__fc.globe.getLayer('biomes'), state: FC.weatherWorld, slider: document.querySelectorAll('.w-weather-sun').length, card: document.getElementById('infoCard').hidden }));
    R.ok('exit round ' + (i + 1) + ': nothing left behind', now.canv === base.canv && now.style === 0 && now.tray === 0 && !now.toy && !now.sun && !now.bands && !now.biomes && !now.state && !now.slider && now.card, JSON.stringify(now));
  }
  await ev(page, () => FC.app.go('weather')); await page.waitForTimeout(400);
  R.ok('lesson is back at step 1 after re-entering', (await idx(page)) === 0);
  R.eq('exit test: no errors', errors, []);
  await ctx.close();
}

(async () => {
  const browser = await H.launch();
  try {
    await lessonAt(browser, 'ipadLandscape', true);
    await lessonAt(browser, 'ipadPortrait', false);
    await lessonAt(browser, 'phone', false);
    await desertGuess(browser);
    await exitTest(browser);
    // performance at 1180x820
    const { ctx, page } = await H.openPage(browser, 'index.html', 'ipadLandscape', { touch: false, query: '?world=weather', waitFor: 'window.__fc && window.__fc.ready' });
    await page.waitForTimeout(2500);
    const avg = await ev(page, () => __fc.globe.stats().avgFrameMs);
    await ev(page, () => FC.app.go('planet')); await page.waitForTimeout(2500); const base = await ev(page, () => __fc.globe.stats().avgFrameMs);
    console.log('avg frame ms weather ' + avg + ' vs planet ' + base);
    R.ok('weather frame cost is at most 3x the planet world (software rendering)', avg <= Math.max(3 * base, 12), 'avg ' + avg + ' base ' + base);
    await ctx.close();
  } catch (e) { R.ok('test crashed: ' + e.message, false, e.stack); }
  await browser.close();
  R.done();
})();
