/* World "Our Planet" tests (Playwright, headless Chromium, file://, CDP touch events):  FC_SHOTS=<dir> node tests/world_planet.test.js
 * Plays the whole lesson with real touch gestures at three sizes, checks picks, the Find it! game, cleanup on exit, and lints the lesson text.
 * Licence: original test code for this project. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT, SIZES, launch, openPage, shot, noHScroll, pinch, touchDrag, reporter } = require('./helpers.js');
const R = reporter('world planet');
const SHOT_DIR = process.env.FC_SHOTS || undefined;

async function tap(page, x, y) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.waitForTimeout(40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(120);
}
const centerOf = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
async function tapSel(page, sel) { const c = await centerOf(page, sel); if (!c) throw new Error('missing ' + sel); await tap(page, c[0], c[1]); }
const step = page => page.evaluate(() => window.__fc.step());
const waitStep = (page, n) => page.waitForFunction(n => window.__fc.step() === n, n, { timeout: 5000 }).then(() => true, () => false);
const view = (page, lon, lat, zoom) => page.evaluate(([lo, la, z]) => window.__fc.globe.setView({ lon: lo, lat: la, zoom: z }, { ms: 0 }), [lon, lat, zoom]);
const proj = (page, lon, lat) => page.evaluate(([lo, la]) => { const p = window.__fc.globe.project([lo, la]); const r = document.getElementById('globe').getBoundingClientRect(); return p ? [r.left + p[0], r.top + p[1]] : null; }, [lon, lat]);
let tapN = 0;
async function tapPlace(page, lon, lat, zoom) {          // centre the place, then touch it
  await page.waitForTimeout(450); tapN++; await view(page, lon + (tapN % 2 ? 14 : -14), lat, zoom || 1); await page.waitForTimeout(80);
  const p = await proj(page, lon, lat); if (!p) return null; await tap(page, p[0], p[1]); return p;
}
const cardTitle = page => page.evaluate(() => { const c = document.getElementById('infoCard'); return c && !c.hidden ? (c.querySelector('.info-title') || {}).textContent : null; });

async function playLesson(browser, size) {
  const { ctx, page, errors } = await openPage(browser, 'index.html', size, { touch: true, query: '?world=planet', waitFor: 'window.__fc && window.__fc.ready && window.__fc.world() === "planet"' });
  const n = size.width ? size.width + 'x' + size.height : size, key = typeof size === 'string' ? size : n;
  await page.evaluate(() => { FC.settings.set('spin', 0); FC.store.remove('passport'); });
  await page.waitForTimeout(900);
  const ids = await page.evaluate(() => window.__fc.globe._layers.map(l => l.id));
  R.ok(key + ': layers present', ['ocean', 'seaIce', 'land', 'planet-countries', 'labels', 'planet-pins'].every(i => ids.indexOf(i) >= 0), ids.join());
  await shot(page, key + '_1_spin', { dir: SHOT_DIR && path.join(SHOT_DIR) });
  const vp = await page.evaluate(() => [innerWidth, innerHeight]);
  const cx = vp[0] / 2, cy = vp[1] * 0.5;

  /* step 1: a real drag of at least 30 degrees */
  await touchDrag(page, cx - vp[0] * 0.18, cy, cx + vp[0] * 0.18, cy, 14);
  R.ok(key + ': step 1 done by a real drag', await waitStep(page, 1));

  /* step 2: tap each continent at its label point */
  const centers = await page.evaluate(() => FC.data.landGeo('hi').centers);
  for (const id of Object.keys(centers)) {
    const c = centers[id];
    await tapPlace(page, c[0], c[1], 1);
    const got = await page.evaluate(() => { const L = window.__fc.planet.state().tapLog; return L[L.length - 1]; });
    R.eq(key + ': tap ' + id, got, id);
    if (id === 'south-america') await shot(page, key + '_2_meet', { dir: SHOT_DIR });
    if (id === Object.keys(centers)[0]) R.ok(key + ': card for ' + id, !!(await cardTitle(page)));
  }
  R.ok(key + ': step 2 done', await waitStep(page, 2));

  /* step 3: Find it! with seeded targets; one wrong tap, two misses make the right one pulse */
  await page.evaluate(() => window.__fc.planet.setTargets(['south-america', 'africa', 'antarctica', 'asia', 'oceania']));
  await view(page, 10, 20, 1);
  await tapPlace(page, centers['asia'][0], centers['asia'][1], 1);        // wrong
  let toast = await page.evaluate(() => (document.querySelector('.toast') || {}).textContent || '');
  R.ok(key + ': wrong tap says what it was', /That is Asia/.test(toast), toast);
  await tapPlace(page, centers['europe'][0], centers['europe'][1], 1);    // wrong again
  R.ok(key + ': two misses pulse the answer', await page.evaluate(() => window.__fc.planet.game().misses) === 2);
  await shot(page, key + '_3_find', { dir: SHOT_DIR });
  const seq = ['south-america', 'africa', 'antarctica', 'asia', 'oceania'];
  for (let i = 0; i < seq.length; i++) {
    const c = centers[seq[i]];
    await page.waitForTimeout(i ? 1700 : 100);
    await tapPlace(page, c[0], c[1], 1);
    await page.waitForTimeout(150);
    if (process.env.DBG) console.log(key, seq[i], JSON.stringify(await page.evaluate(() => window.__fc.planet.game())), await page.evaluate(() => window.__fc.planet.state().tapLog.slice(-2)));
  }
  const gm = await page.evaluate(() => window.__fc.planet.game());
  R.ok(key + ': game finished after five correct', gm.finished && gm.correct === 5, JSON.stringify(gm));
  R.ok(key + ': step 3 done', await waitStep(page, 3));

  /* step 4: two different oceans */
  await tapPlace(page, -150, 8, 1);
  R.eq(key + ': pacific card', await cardTitle(page), 'Pacific Ocean');
  await tapPlace(page, -32, 20, 1);
  R.eq(key + ': atlantic card', await cardTitle(page), 'Atlantic Ocean');
  await shot(page, key + '_4_oceans', { dir: SHOT_DIR });
  R.ok(key + ': step 4 done', await waitStep(page, 4)); console.log(key, 'step now', await step(page), JSON.stringify(await page.evaluate(() => [window.__fc.planet.game(), FC.ui.lesson.state()])), JSON.stringify(await page.evaluate(() => window.__fc.planet.state())));

  /* step 5: both pole buttons (touch) */
  await tapSel(page, '[data-test=pole-north]'); await page.waitForTimeout(1200);
  R.eq(key + ': north pole card', await cardTitle(page), 'North Pole');
  await shot(page, key + '_5_north', { dir: SHOT_DIR });
  await tapSel(page, '[data-test=pole-south]'); await page.waitForTimeout(1200);
  R.eq(key + ': south pole card', await cardTitle(page), 'South Pole');
  await shot(page, key + '_5_south', { dir: SHOT_DIR });
  R.ok(key + ': step 5 done (marked)', await page.evaluate(() => FC.ui.lesson.state().done[4]));
  await page.evaluate(() => FC.ui.lesson.next()); R.ok(key + ': step 5 next', await waitStep(page, 5));

  /* step 6: pinch (real touch), the zoom button, then a country */
  await view(page, -55, -12, 1); await page.waitForTimeout(100);
  await tap(page, 1, 1);                                     // close the card
  const z0 = await page.evaluate(() => window.__fc.globe.view.zoom);
  await pinch(page, cx, cy, 80, 300, 14); await page.waitForTimeout(400);
  const z1 = await page.evaluate(() => window.__fc.globe.view.zoom);
  R.ok(key + ': pinch zooms in', z1 > z0 * 1.4, z0 + ' -> ' + z1);
  await tapSel(page, '#zoomIn'); await tapSel(page, '#zoomIn'); await page.waitForTimeout(500);
  const z2 = await page.evaluate(() => window.__fc.globe.view.zoom);
  R.ok(key + ': plus button zooms', z2 > z1, z1 + ' -> ' + z2);
  await view(page, -52, -10, 3.2); await page.waitForTimeout(500);
  await shot(page, key + '_6_zoom', { dir: SHOT_DIR });
  const gtxt = await page.evaluate(() => document.getElementById('guideText').textContent);
  R.ok(key + ': guide asks for a country once zoomed', /country/i.test(gtxt), gtxt);
  const bp = await proj(page, -52, -10);
  await tap(page, bp[0], bp[1]);
  R.eq(key + ': country card', await cardTitle(page), 'Brazil');
  await shot(page, key + '_6_country', { dir: SHOT_DIR });
  await page.waitForFunction(() => window.__fc.step() >= 6 || FC.ui.lesson.state().atFinale || FC.ui.lesson.state().finished, null, { timeout: 4000 }).catch(() => {});
  R.ok(key + ': step 6 done, lesson finished or at last step', await page.evaluate(() => { const s = FC.ui.lesson.state(); return s.done[5] === true; }));

  /* free exploring after the last step */
  await page.evaluate(() => FC.ui.lesson.finish());
  await page.waitForTimeout(600);
  await tap(page, 1, 1);
  await view(page, 0, 20, 1); await page.waitForTimeout(100);
  const pf = await proj(page, 20, 5); await tap(page, pf[0], pf[1]);
  R.ok(key + ': free exploring still answers taps', !!(await cardTitle(page)));
  R.ok(key + ': dock still works', await page.evaluate(() => !!document.querySelector('#dock button')));
  await tap(page, 5, 400);                                    // tap elsewhere closes the card
  await page.waitForTimeout(150);
  R.ok(key + ': card closes on a tap elsewhere', !(await cardTitle(page)));
  const cards = await page.evaluate(() => document.querySelectorAll('#infoCard:not([hidden])').length);
  R.ok(key + ': one card at a time', cards <= 1);
  R.ok(key + ': no sideways scroll', await noHScroll(page));
  const st = await page.evaluate(() => window.__fc.globe.stats());
  R.ok(key + ': avg frame sane (' + st.avgFrameMs.toFixed(1) + ' ms)', st.avgFrameMs < 60);
  R.eq(key + ': no console or page errors', errors, []);
  R.eq(key + ': no logged errors', await page.evaluate(() => window.__fc.errors().map(e => e.message || e)), []);
  await ctx.close();
}

(async () => {
  const browser = await launch();
  try {
    for (const s of ['ipadLandscape', 'ipadPortrait', 'phone']) await playLesson(browser, s);

    /* picks: Panama / Suez cuts, poles, Arctic */
    {
      const { ctx, page, errors } = await openPage(browser, 'index.html', 'ipadLandscape', { touch: false, query: '?world=planet', waitFor: 'window.__fc && window.__fc.ready' });
      const picks = await page.evaluate(() => {
        const g = window.__fc.globe, out = {};
        const at = (name, lon, lat, z) => { g.setView({ lon, lat, zoom: z || 1 }, { ms: 0 }); const p = g.project([lon, lat]); const r = p && g.pick(p[0], p[1]); out[name] = r ? (r.continent || r.ocean) + '|' + (r.country ? r.country.name : '') : 'none'; };
        at('colombia', -73, 4, 2); at('panama', -80.2, 8.6, 4); at('sinai', 33.8, 29.5, 4); at('egypt-west', 30, 27, 3);
        at('north-pole', 0, 88, 1); at('south-pole', 0, -88, 1); at('arctic', 0, 85, 1); at('greenland', -40, 72, 1); at('antarctica', 30, -80, 1);
        return out;
      });
      R.ok('colombia is south-america', /^south-america/.test(picks.colombia), picks.colombia);
      R.ok('panama is north-america', /^north-america/.test(picks.panama), picks.panama);
      R.ok('sinai is asia (or africa if D1 kept Sinai with Egypt)', /^(asia|africa)/.test(picks.sinai), picks.sinai);
      R.ok('west of the canal is africa', /^africa/.test(picks['egypt-west']), picks['egypt-west']);
      R.ok('north pole is the arctic ocean', /^arctic/.test(picks['north-pole']), picks['north-pole']);
      R.ok('south pole is antarctica', /^antarctica/.test(picks['south-pole']), picks['south-pole']);
      R.ok('white cap counts as arctic', /^arctic/.test(picks.arctic), picks.arctic);
      R.ok('greenland is north-america', /^north-america/.test(picks.greenland), picks.greenland);
      console.log('picks', JSON.stringify(picks));

      /* borders setting lowers the country minZoom; exit cleans up; three world switches */
      await page.evaluate(() => FC.settings.set('borders', 1));
      R.eq('borders setting lowers minZoom', await page.evaluate(() => window.__fc.globe.getLayer('planet-countries').opts.minZoom), 1);
      await page.evaluate(() => FC.settings.set('borders', 0));
      const base = await page.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, styles: document.querySelectorAll('style').length }));
      for (let i = 0; i < 3; i++) {
        await page.evaluate(() => FC.app.go('moving')); await page.waitForTimeout(250);
        const left = await page.evaluate(() => ({
          layers: window.__fc.globe._layers.map(l => l.id).filter(id => /^planet/.test(id)), style: !!document.getElementById('w-planet-style'),
          hook: !!window.__fc.planet, chip: !!document.querySelector('.w-planet-find,.w-planet-poles'), card: !document.getElementById('infoCard').hidden,
          listeners: ['tap', 'dragstart', 'dragend', 'viewchange', 'zoomend'].map(t => (window.__fc.globe._ev[t] || []).length).reduce((a, b) => a + b, 0)
        }));
        R.ok('leftovers after exit #' + (i + 1), left.layers.length === 0 && !left.style && !left.hook && !left.chip && !left.card, JSON.stringify(left));
        await page.evaluate(() => FC.app.go('planet')); await page.waitForTimeout(250);
        R.eq('planet reopens (#' + (i + 1) + ')', await page.evaluate(() => window.__fc.world() + ':' + window.__fc.step()), 'planet:0');
      }
      const after = await page.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, styles: document.querySelectorAll('style').length }));
      R.eq('no extra canvases or styles after switching', after, base);
      R.eq('no errors while switching', errors, []);
      await ctx.close();
    }

    /* graceful: lesson text missing does not throw */
    {
      const { ctx, page, errors } = await openPage(browser, 'index.html', 'ipadLandscape', { query: '?world=moving', waitFor: 'window.__fc && window.__fc.ready' });
      await page.evaluate(() => { delete FC.data.lessons.planet; FC.app.go('planet'); });
      await page.waitForTimeout(300);
      R.eq('missing lesson: no page errors', errors.filter(e => /pageerror/.test(e)), []);
      R.ok('missing lesson: friendly line', await page.evaluate(() => /not ready/.test(document.getElementById('guideText').textContent)));
      await ctx.close();
    }
  } finally { await browser.close(); }

  /* lesson text lint (Node only) */
  {
    const sandbox = { window: {} }; sandbox.window.FC = {}; vm.createContext(sandbox);
    vm.runInContext('var window = this; window.FC = {};', sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data/lessons/planet.js'), 'utf8'), sandbox);
    const L = sandbox.FC.data.lessons.planet, bad = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary|danger-of-death)\b/i;
    const lines = [];
    L.steps.forEach(s => { lines.push(s.guide); if (s.zoomed) lines.push(s.zoomed); if (s.hint) lines.push(s.hint); if (s.speak) lines.push(s.speak); });
    Object.values(L.cards.continents).forEach(c => lines.push(c.fact));
    Object.values(L.cards.poles).forEach(c => lines.push(c.body));
    lines.push(L.after.text); lines.push(L.cards.free, L.cards.miss.continent, L.cards.miss.ocean, L.cards.miss.none, L.cards.right.continent, L.cards.right.last);
    L.vocab.forEach(v => lines.push(v.say));
    const guide = L.steps.map(s => s.guide).concat(L.steps.filter(s => s.zoomed).map(s => s.zoomed));
    R.ok('every guide line is 14 words or fewer', guide.every(t => t.split(/\s+/).length <= 14), guide.join(' | '));
    R.ok('every child line is 14 words or fewer', lines.every(t => t.split(/\s+/).length <= 14), lines.filter(t => t.split(/\s+/).length > 14).join(' | '));
    R.ok('no forbidden words', lines.every(t => !bad.test(t)), lines.filter(t => bad.test(t)).join(' | '));
    R.ok('at most 5 vocab words', L.vocab.length <= 5);
    let links = ''; fs.readdirSync(path.join(ROOT, 'research')).forEach(d => { const f = path.join(ROOT, 'research', d, 'links.md'); if (fs.existsSync(f)) links += fs.readFileSync(f, 'utf8'); });
    R.ok('every goFurther URL appears in research/*/links.md', L.goFurther.every(l => links.indexOf(l.url) >= 0), L.goFurther.filter(l => links.indexOf(l.url) < 0).map(l => l.url).join());
    R.ok('goFurther entries have type, level, minutes, checked', L.goFurther.every(l => l.type && l.level && l.minutes && /^(\d{4}-\d\d-\d\d|not yet opened)$/.test(l.checked)));
    R.ok('dates in text say about', lines.concat(L.grownups.misconceptions).every(t => !/\b(1[0-9]{3}|20[0-9]{2})\b/.test(t) || /about/i.test(t)));
  }
  R.done();
})().catch(e => { console.error(e); process.exit(1); });
