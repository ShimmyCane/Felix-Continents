/* Tests for P3 play toys: Volcano pressure (Shaky Ground) and Plant a seed (Land & Life).
 * Run:  FC_SHOTS=/some/folder node tests/play_p3.test.js
 * Real CDP touch (press and hold, taps) at 1180x820, 768x1024 and 390x844; keyboard and click paths; Gentle and reduced motion;
 * zero console errors; clean exit when the world changes (three round trips). Plus a lint of the new lesson lines (pure Node). */
const fs = require('fs');
const path = require('path');
const H = require('./helpers.js');
const R = H.reporter('play P3');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.FC_SHOTS || path.join(require('os').tmpdir(), 'fc-shots');

function lint() {
  global.window = global; delete global.FC; global.window = global;
  require('../js/data/lessons/shaky.js'); require('../js/data/lessons/land.js');
  const Ls = global.FC.data.lessons.shaky.play.volcano, Ll = global.FC.data.lessons.land.play.seed;
  const bad = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary)\b/i;
  const wc = t => t.replace(/[\u{1F000}-\u{1FFFF}]/gu, '').trim().split(/\s+/).filter(Boolean).length;
  const lines = [Ls.hint, Ls.full, Ls.puff, Ls.find, Ll.on, Ll.sea, Ll.small, Ll.ice];
  Object.values(Ll.plants).forEach(p => { lines.push(p.line); if (p.other) lines.push(p.other); });
  lines.forEach(t => { R.ok('at most 14 words: ' + t, wc(t) <= 14, wc(t)); R.ok('no forbidden word: ' + t.slice(0, 24), !bad.test(t)); });
  R.ok('every biome but ice has a plant', ['tundra', 'taiga', 'forest', 'rainforest', 'grass', 'desert'].every(b => Ll.plants[b] && Ll.plants[b].emoji && Ll.plants[b].line));
  const facts = fs.readFileSync(path.join(__dirname, '../research/04_land_and_life/facts.md'), 'utf8');
  R.ok('facts.md has the P3 plant rows (L-36)', /L-36/.test(facts));
}

async function mkTouch(page) {
  const cdp = await page.context().newCDPSession(page);
  return {
    tap: async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await sleep(40); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(150); },
    down: async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); },
    up: async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(100); },
    drag: async (x0, y0, x1, y1, steps = 12) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
      for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps, id: 1 }] }); await sleep(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
  };
}
const center = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, sel);
const vstate = page => page.evaluate(() => FC.shaky.volcano());
const world = (page, w) => page.evaluate(x => FC.app.go(x), w);
const open = (browser, size, w) => H.openPage(browser, 'index.html', size, { touch: true, query: '?world=' + w, waitFor: 'window.__fc && window.__fc.ready && window.__fc.world() === "' + w + '"' });
const toyHandle = (page, mode, i) => page.evaluate(([m, i]) => { const xs = FC.shaky.toy(), hs = FC.CrossSection._modes[m].handles(xs), q = xs._scr(hs[i].x, hs[i].y), r = xs.canvas.getBoundingClientRect(); return { x: r.left + q.x, y: r.top + q.y, s: xs.s }; }, [mode, i]);

async function shakyPlay(browser, size, full) {
  const { ctx, page, errors } = await open(browser, size, 'shaky');
  const T = size + ': ', touch = await mkTouch(page), sz = H.SIZES[size];
  const shot = n => H.shot(page, 'P3_shaky_' + size + '_' + n, { dir: SHOTS });
  await sleep(900);
  // the dive toy: make a volcano by a real drag, then the hold button appears
  await page.evaluate(() => FC.ui.lesson.goTo(2)); await sleep(800);
  R.ok(T + 'no hold button before the volcano exists', await page.evaluate(() => !document.querySelector('.p3-hit').classList.contains('is-on')));
  const hd = await toyHandle(page, 'dive', 0);
  await touch.drag(hd.x, hd.y, hd.x + 450 * hd.s, hd.y, 16);
  await sleep(900);
  R.ok(T + 'a volcano grew in the toy', await page.evaluate(() => FC.shaky.toy().volcano === true));
  R.ok(T + 'hold button shows', await page.evaluate(() => document.querySelector('.p3-hit').classList.contains('is-on')));
  const hb = await center(page, '.p3-hit');
  R.ok(T + 'hold button is at least 44 px', hb.w >= 44 && hb.h >= 44, JSON.stringify(hb));
  R.ok(T + 'hold button is on the screen', hb.x > 0 && hb.x < sz.width && hb.y > 60 && hb.y < sz.height, JSON.stringify(hb));
  if (full) await shot('01_toy_before');
  await touch.down(hb.x, hb.y); await sleep(1300);
  let v = await vstate(page);
  R.ok(T + 'steam gauge rises while holding', v.pressing && v.level > 0.2 && v.gaugeOn, JSON.stringify(v));
  if (full) await shot('02_toy_holding');
  await sleep(1400);
  v = await vstate(page); R.ok(T + 'gauge stops at full, nothing breaks', v.level === 1 && v.pressing, JSON.stringify(v));
  if (full) await shot('03_toy_full');
  await touch.up(); await sleep(250);
  v = await vstate(page);
  R.ok(T + 'let go puffs gas and ash', !v.pressing && v.puffs === 1 && v.liveEls > 2 && !v.gaugeOn && v.lastAsh > 0, JSON.stringify(v));
  R.ok(T + 'gentle mode: small puff', v.lastGas <= 4, JSON.stringify(v));
  if (full) await shot('04_toy_puff');
  await sleep(2600);
  R.eq(T + 'puff elements clean themselves up', (await vstate(page)).liveEls, 0);
  // a short hold gives a small puff
  await touch.down(hb.x, hb.y); await sleep(300); await touch.up(); await sleep(200);
  v = await vstate(page); R.ok(T + 'a short hold gives a small puff', v.puffs === 2 && v.last < 0.4, JSON.stringify(v));
  // normal (not gentle): bigger puff
  await page.evaluate(() => FC.settings.set('gentle', 0));
  await touch.down(hb.x, hb.y); await sleep(2600); await touch.up(); await sleep(200);
  const vN = await vstate(page); R.ok(T + 'Gentle off: more puffs than Gentle on', vN.lastGas > v.lastGas && vN.lastGas >= 6, JSON.stringify(vN));
  await page.evaluate(() => FC.settings.set('gentle', 1)); await sleep(2600);
  // reduced motion: one soft puff, no ash, no CSS animation
  await page.evaluate(() => FC.settings.set('reduceMotion', 1));
  await touch.down(hb.x, hb.y); await sleep(900); await touch.up(); await sleep(150);
  const rm = await page.evaluate(() => { const p = document.querySelector('.p3-puff'); return { st: FC.shaky.volcano(), anim: p && p.style.animation, jig: document.querySelector('.p3-gauge').classList.contains('p3-shake') }; });
  R.ok(T + 'reduced motion: a single fading puff and no ash', rm.st.lastAsh === 0 && rm.st.liveEls === 1 && /none/.test(rm.anim) && !rm.jig, JSON.stringify(rm));
  if (full) await shot('05_toy_reduced');
  await sleep(1200);
  await sleep(1400);
  R.eq(T + 'reduced puff faded away', (await vstate(page)).liveEls, 0);
  await page.evaluate(() => FC.settings.set('reduceMotion', 0));
  // keyboard: Space holds, release lets go
  await page.focus('.p3-hit'); await page.keyboard.down('Space'); await sleep(700);
  R.ok(T + 'keyboard Space builds steam', (await vstate(page)).pressing);
  await page.keyboard.up('Space'); await sleep(150);
  R.ok(T + 'keyboard release puffs', !(await vstate(page)).pressing);
  const n0 = (await vstate(page)).puffs;
  await page.evaluate(() => document.querySelector('.p3-hit').click()); await sleep(1300);   // a plain click (no press): an automatic short hold
  R.eq(T + 'plain click puffs once by itself', (await vstate(page)).puffs, n0 + 1);
  await sleep(2300);

  // the globe: volcano pins appear in the spots step
  await page.evaluate(() => FC.ui.lesson.goTo(5)); await sleep(2600);
  R.ok(T + 'steam button shows on the globe', await page.evaluate(() => document.querySelector('.p3-steam').classList.contains('is-on')));
  const sb = await center(page, '.p3-steam'); R.ok(T + 'steam button at least 44 px', sb.w >= 44 && sb.h >= 44, JSON.stringify(sb));
  const pin = await page.evaluate(() => {
    const g = __fc.globe, items = g.getLayer('w-shaky-pins').opts.items;
    for (const it of items) { if (it.kind !== 'volcano') continue; const p = g.project(it.lonlat); if (p && p[0] > 40 && p[0] < innerWidth - 100 && p[1] > 230 && p[1] < innerHeight - 230 && !document.elementsFromPoint(p[0], p[1]).some(e => /guide|zoom|bottom|gear|topbar|nav/.test(e.className + e.id))) return { x: p[0], y: p[1], name: it.name }; }
    return null;
  });
  R.ok(T + 'found a visible volcano pin', !!pin, JSON.stringify(pin));
  const pBefore = (await vstate(page)).puffs;
  await touch.tap(pin.x, pin.y); await sleep(300);
  R.ok(T + 'a quick tap still opens the card (no puff)', await page.evaluate(n => !document.getElementById('infoCard').hidden && document.getElementById('infoCard').textContent.includes(n), pin.name) && (await vstate(page)).puffs === pBefore);
  await page.keyboard.press('Escape'); await sleep(200);
  await touch.down(pin.x, pin.y); await sleep(1100);
  v = await vstate(page);
  R.ok(T + 'hold on a volcano pin builds steam on the globe', v.pressing && v.level > 0.15 && v.gaugeOn, JSON.stringify(v));
  const gp = await page.evaluate(() => { const r = document.querySelector('.p3-gauge').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  R.ok(T + 'gauge is on screen', gp.x >= 0 && gp.x + gp.w <= sz.width && gp.y >= 0, JSON.stringify(gp));
  if (full) await shot('06_globe_holding');
  await touch.up(); await sleep(300);
  v = await vstate(page); R.ok(T + 'release on the globe puffs', !v.pressing && v.puffs === pBefore + 1 && v.liveEls > 0, JSON.stringify(v));
  if (full) await shot('07_globe_puff');
  await sleep(1200);
  R.ok(T + 'card opens after the puff and step 6 is done', await page.evaluate(() => !document.getElementById('infoCard').hidden && FC.ui.lesson.state().done[5]));
  await page.keyboard.press('Escape'); await sleep(2200);
  // holding and then dragging away does not puff; the globe turns
  const lon0 = await page.evaluate(() => __fc.globe.view.lon);
  await touch.drag(pin.x, pin.y, pin.x + 90, pin.y, 10); await sleep(300);
  v = await vstate(page); R.ok(T + 'a drag from a volcano turns the globe and puffs nothing', !v.pressing && v.puffs === pBefore + 1 && (await page.evaluate(() => __fc.globe.view.lon)) !== lon0, JSON.stringify(v));
  // the steam button by touch: nearest volcano on the front
  await page.evaluate(() => __fc.globe.setView({ lon: 140, lat: 35, zoom: 1 }, { ms: 0 })); await sleep(300);
  const sb2 = await center(page, '.p3-steam');
  await touch.down(sb2.x, sb2.y); await sleep(700);
  v = await vstate(page); R.ok(T + 'steam button holds by touch', v.pressing && v.level > 0.1, JSON.stringify(v));
  await touch.up(); await sleep(250);
  R.ok(T + 'steam button puffs on release', (await vstate(page)).puffs === pBefore + 2);
  await sleep(1200); await page.keyboard.press('Escape');
  R.ok(T + 'no sideways scroll', await H.noHScroll(page));
  R.ok(T + 'zero console and page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

async function landPlay(browser, size, full) {
  const { ctx, page, errors } = await open(browser, size, 'land');
  const T = size + ': ', touch = await mkTouch(page), sz = H.SIZES[size];
  const shot = n => H.shot(page, 'P3_land_' + size + '_' + n, { dir: SHOTS });
  await sleep(900);
  const sbtn = await center(page, '[data-test="seed-btn"]');
  R.ok(T + 'plant button at least 44 px', sbtn && sbtn.w >= 44 && sbtn.h >= 44, JSON.stringify(sbtn));
  await touch.tap(sbtn.x, sbtn.y); await sleep(300);
  R.ok(T + 'plant mode is on', await page.evaluate(() => __fc.land.state().seedOn));
  R.ok(T + 'a "Here" button appears', !!(await center(page, '[data-test="seed-here"]')).w);
  // fly to a place and tap its centre with a finger
  const places = [
    ['jungle', -62, -4, 'rainforest', '🌴'], ['woods', 10, 49, 'forest', '🌳'], ['cold woods', 100, 60, 'taiga', '🌲'],
    ['flatlands', 35, -3, 'grass', '🌾'], ['tundra', -110, 70, 'tundra', '🌿'], ['Sahara', 12, 24, 'desert', '🌿']
  ];
  let planted = 0;
  for (const [name, lon, lat, biome, emoji] of places) {
    await page.evaluate(([lo, la]) => __fc.globe.setView({ lon: lo, lat: la, zoom: 1.4 }, { ms: 0 }), [lon, lat]); await sleep(350);
    const pt = await page.evaluate(([lo, la]) => { const p = __fc.globe.project([lo, la]), g = document.getElementById('globe').getBoundingClientRect(); if (!p) return null; const x = g.left + p[0], y = g.top + p[1]; const top = document.elementFromPoint(x, y); return { x, y, top: top && top.id }; }, [lon, lat]);
    R.ok(T + name + ': the place is on the globe and not covered', pt && pt.top === 'globe', JSON.stringify(pt));
    if (!pt || pt.top !== 'globe') continue;
    await touch.tap(pt.x, pt.y); await sleep(250);
    const gb = await center(page, '[data-test="guess-' + biome + '"]');   // the first plant asks "what grows here?" first
    if (gb && gb.w) { await touch.tap(gb.x, gb.y); await sleep(1900); }
    const s = await page.evaluate(() => { const L = __fc.globe.getLayer('w-land-plants').opts.items; return { n: L.length, last: L[L.length - 1] && L[L.length - 1].biome, st: __fc.land.state().seedLast }; });
    planted++;
    R.ok(T + name + ': a plant for the ' + biome, s.n === planted && s.last === biome, JSON.stringify(s));
    await sleep(1300);
    R.eq(T + name + ': grown to ' + emoji, await page.evaluate(() => { const L = __fc.globe.getLayer('w-land-plants').opts.items; const it = L[L.length - 1]; return it.emoji; }), emoji);
    if (full && name === 'jungle') await shot('01_jungle');
    if (full && name === 'cold woods') await shot('02_taiga');
  }
  R.ok(T + 'a kind line shows after planting', await page.evaluate(() => /\S/.test(FC.ui.toast.last())), await page.evaluate(() => FC.ui.toast.last()));
  // the sea: a kind hint, no plant
  await page.evaluate(() => __fc.globe.setView({ lon: -35, lat: 15, zoom: 1.2 }, { ms: 0 })); await sleep(350);
  const sea = await page.evaluate(() => { const p = __fc.globe.project([-35, 15]), g = document.getElementById('globe').getBoundingClientRect(); return { x: g.left + p[0], y: g.top + p[1] }; });
  await touch.tap(sea.x, sea.y); await sleep(250);
  R.ok(T + 'over the sea: "seeds need land" and no plant', await page.evaluate(n => FC.ui.toast.last() === 'Seeds need land. Try the land!' && __fc.globe.getLayer('w-land-plants').opts.items.length === n, planted), await page.evaluate(() => FC.ui.toast.last()));
  if (full) await shot('03_sea_hint');
  // ice: too cold
  await page.evaluate(() => __fc.globe.setView({ lon: 100, lat: -80, zoom: 1.4 }, { ms: 0 })); await sleep(350);
  const ice = await page.evaluate(() => { const p = __fc.globe.project([100, -80]), g = document.getElementById('globe').getBoundingClientRect(); return p && { x: g.left + p[0], y: g.top + p[1] }; });
  if (ice) { await touch.tap(ice.x, ice.y); await sleep(250); R.ok(T + 'ice: too cold, no plant', await page.evaluate(n => /too cold/.test(FC.ui.toast.last()) && __fc.globe.getLayer('w-land-plants').opts.items.length === n, planted)); }
  // the Here button: plants at the middle of the globe, no gesture needed
  await page.evaluate(() => __fc.globe.setView({ lon: 22, lat: 0, zoom: 1.2 }, { ms: 0 })); await sleep(300);
  const hb = await center(page, '[data-test="seed-here"]'); await touch.tap(hb.x, hb.y); await sleep(300);
  R.eq(T + 'Here plants in the middle', await page.evaluate(() => __fc.globe.getLayer('w-land-plants').opts.items.length), planted + 1);
  if (full) await shot('04_planted');
  // pure mapping checks through the world's own function
  const map = await page.evaluate(() => {
    const f = (lo, la) => FC.worldLand.seedAt([lo, la], false), pick = (r) => r.kind + ':' + (r.biome || '') + ':' + (r.emoji || '');
    return { cactus: pick(f(-110, 28)), saharaShrub: pick(f(12, 24)), oakEurope: pick(f(10, 49)), sea: pick(f(-35, 15)), antarctica: pick(f(100, -80)) };
  });
  R.ok(T + 'cactus only in the Americas (Arizona gets one)', /plant:desert:🌵/.test(map.cactus), JSON.stringify(map));
  R.ok(T + 'no cactus in the Sahara (a shrub)', /plant:desert:🌿/.test(map.saharaShrub));
  R.ok(T + 'oak in Europe', /plant:forest:🌳/.test(map.oakEurope));
  R.ok(T + 'sea has no plant', /^sea/.test(map.sea) && /^ice/.test(map.antarctica));
  // clear
  const cb = await center(page, '[data-test="seed-clear"]'); R.ok(T + 'clear button shows and is at least 44 px', cb && cb.w >= 44 && cb.h >= 44, JSON.stringify(cb));
  await touch.tap(cb.x, cb.y); await sleep(200);
  R.eq(T + 'clear removes the plants', await page.evaluate(() => __fc.globe.getLayer('w-land-plants').opts.items.length), 0);
  // reduced motion: the plant shows at once
  await page.evaluate(() => FC.settings.set('reduceMotion', 1));
  const hb2 = await center(page, '[data-test="seed-here"]');
  await touch.tap(hb2.x, hb2.y); await sleep(120);
  R.ok(T + 'reduced motion: the grown plant shows at once', await page.evaluate(() => { const it = __fc.globe.getLayer('w-land-plants').opts.items[0]; return it && it.emoji !== '🌱' && it.size === 38; }));
  await page.evaluate(() => FC.settings.set('reduceMotion', 0));
  // a lesson step turns plant mode off, and taps then give the colour card again
  await page.evaluate(() => FC.ui.lesson.goTo(1)); await sleep(500);
  R.ok(T + 'a lesson step turns plant mode off', await page.evaluate(() => !__fc.land.state().seedOn));
  R.ok(T + 'no sideways scroll', await H.noHScroll(page));
  R.ok(T + 'zero console and page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

const leftovers = page => page.evaluate(() => ({
  fx: document.querySelectorAll('.p3-fx').length, hit: document.querySelectorAll('.p3-hit').length, steam: document.querySelectorAll('.p3-steam').length,
  live: FC.p3.live(), hook: !!__fc.globe._hook, tray: document.getElementById('tray').children.length,
  layers: ['w-shaky-lines', 'w-shaky-dots', 'w-shaky-pins'].filter(id => __fc.globe.getLayer(id)).length
}));

(async () => {
  lint();
  const browser = await H.launch();
  try {
    await shakyPlay(browser, 'ipadLandscape', true);
    await shakyPlay(browser, 'ipadPortrait', false);
    await shakyPlay(browser, 'phone', false);
    await landPlay(browser, 'ipadLandscape', true);
    await landPlay(browser, 'ipadPortrait', false);
    await landPlay(browser, 'phone', false);

    const { ctx, page, errors } = await open(browser, 'ipadLandscape', 'shaky');
    await sleep(800);
    const base = await leftovers(page);
    R.ok('enter shaky: one hold button, one steam button, hook set', base.hit === 1 && base.steam === 1 && base.fx === 1 && base.live === 1 && base.hook, JSON.stringify(base));
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => FC.app.go('land')); await sleep(500);
      const a = await leftovers(page);
      R.ok('switch ' + (i + 1) + ' to land: nothing of Shaky left', a.hit === 0 && a.steam === 0 && a.fx === 0 && a.live === 0 && !a.hook && a.layers === 0, JSON.stringify(a));
      await page.evaluate(() => FC.app.go('planet')); await sleep(400);
      const b = await leftovers(page);
      R.ok('switch ' + (i + 1) + ' to planet: nothing left', b.hit === 0 && b.fx === 0 && b.live === 0 && b.layers === 0, JSON.stringify(b));
      await page.evaluate(() => FC.app.go('shaky')); await sleep(600);
      const c = await leftovers(page);
      R.ok('switch ' + (i + 1) + ': back to shaky builds exactly one set', c.hit === 1 && c.steam === 1 && c.fx === 1 && c.live === 1, JSON.stringify(c));
    }
    // leave in the middle of a hold
    await page.evaluate(() => FC.ui.lesson.goTo(5)); await sleep(2600);
    await page.evaluate(() => { const it = __fc.globe.getLayer('w-shaky-pins').opts.items.find(i => i.kind === 'volcano'); FC.p3.__t = it; });
    await page.evaluate(() => { document.querySelector('.p3-steam').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, bubbles: true, button: 0 })); });
    await sleep(300);
    await page.evaluate(() => FC.app.go('land')); await sleep(500);
    const mid = await leftovers(page); R.ok('leaving mid-hold leaves nothing', mid.fx === 0 && mid.live === 0 && mid.hit === 0, JSON.stringify(mid));
    await page.evaluate(() => FC.app.go('planet')); await sleep(300);
    R.ok('zero errors during switching', errors.length === 0, errors.join(' | '));
    await ctx.close();
  } finally { await browser.close(); }
  R.done();
})().catch(e => { console.error(e); process.exit(1); });
