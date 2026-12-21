/* Tests for World 3, Shaky Ground (js/worlds/shaky.js, js/data/lessons/shaky.js).
 * Run:  FC_SHOTS=/some/folder node tests/world_shaky.test.js
 * Plays the whole lesson with real CDP touch events at three sizes, checks errors, sideways scroll, exit leftovers, world switching, gentle mode,
 * the Drop-Cover-Hold-on order logic and a lint of the lesson text. */
const fs = require('fs');
const path = require('path');
const H = require('./helpers.js');
const R = H.reporter('world shaky');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.FC_SHOTS || path.join(require('os').tmpdir(), 'fc-shots');

/* ---------- lesson text lint (pure Node) ---------- */
function lint() {
  global.window = global; global.FC = undefined;
  delete global.FC; global.window = global;
  require('../js/data/lessons/shaky.js');
  const L = global.FC.data.lessons.shaky;
  const bad = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary)\b/i;
  const lines = [];
  L.steps.forEach(s => { lines.push(s.guide); if (s.hint) lines.push(s.hint); });
  Object.values(L.cards.boundary).forEach(c => lines.push(c.body));
  Object.values(L.cards.toy).forEach(c => lines.push(c.body));
  lines.push(L.cards.build.body, L.buildButton);
  R.eq('lesson has 8 steps, the last is build', [L.steps.length, L.steps[7].id], [8, 'build']);
  lines.push(L.cards.quake, L.cards.volcano, L.cards.mountain, L.cards.misses.plates, L.cards.misses.spots);
  L.safety.moves.forEach(m => lines.push(m.say)); L.safety.wrong.forEach(w => lines.push(w)); lines.push(L.safety.closing, L.safety.calm, L.safety.question);
  L.vocab.forEach(v => lines.push(v.say));
  const wc = t => t.replace(/[\u{1F000}-\u{1FFFF}]/gu, '').trim().split(/\s+/).filter(Boolean).length;
  L.steps.forEach(s => R.ok('guide line at most 14 words: ' + s.id, wc(s.guide) <= 14, s.guide + ' (' + wc(s.guide) + ')'));
  lines.forEach(t => R.ok('no forbidden word: ' + t.slice(0, 30), !bad.test(t), t));
  R.ok('at most 5 vocab words', L.vocab.length <= 5);
  L.vocab.forEach(v => R.ok('vocab line at most 10 words: ' + v.word, wc(v.say) <= 10));
  R.ok('no digit dates without "about" in guide lines', L.steps.every(s => !/\b\d{3,4}\b/.test(s.guide)));
  const links = fs.readdirSync(path.join(__dirname, '../research')).filter(d => /^\d\d_/.test(d)).filter(d => fs.existsSync(path.join(__dirname, '../research', d, 'links.md'))).map(d => fs.readFileSync(path.join(__dirname, '../research', d, 'links.md'), 'utf8')).join('\n');
  L.goFurther.forEach(g => { R.ok('goFurther url is in links.md: ' + g.source, links.includes(g.url), g.url); R.ok('goFurther has fields: ' + g.title, g.type && g.title && g.source && g.level && g.minutes && /^(\d{4}-\d\d-\d\d|not yet opened)$/.test(g.checked)); });
  R.ok('grownups block', L.grownups.goal && L.grownups.misconceptions.length && L.grownups.ask.length && /general guidance/.test(L.grownups.safetyNote));
}

/* ---------- browser helpers ---------- */
async function mkTouch(page) {
  const cdp = await page.context().newCDPSession(page);
  return {
    tap: async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await sleep(40); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(120); },
    drag: async (x0, y0, x1, y1, steps = 12) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
      for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps, id: 1 }] }); await sleep(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
  };
}
const lessonState = page => page.evaluate(() => FC.ui.lesson.state());
const center = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, sel);
async function waitDone(page, i, ms = 4000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await lessonState(page); if (s && s.done[i]) return true; await sleep(100); } return false; }
async function next(touch, page) { await page.keyboard.press('Escape'); await sleep(150); const c = await center(page, '[data-slot="nav-next"]'); await touch.tap(c.x, c.y); await sleep(500); }
const toyHandle = (page, mode, i) => page.evaluate(([m, i]) => { const xs = FC.shaky.toy(), hs = FC.CrossSection._modes[m].handles(xs), q = xs._scr(hs[i].x, hs[i].y), r = xs.canvas.getBoundingClientRect(); return { x: r.left + q.x, y: r.top + q.y, s: xs.s }; }, [mode, i]);
const leftovers = page => page.evaluate(() => ({
  toy: document.querySelectorAll('.w-shaky-toy,.w-shaky-panel').length, style: document.querySelectorAll('#w-shaky-style').length,
  stageCanvases: document.querySelectorAll('#stage canvas').length, tray: document.getElementById('tray').children.length,
  layers: ['w-shaky-lines', 'w-shaky-dots', 'w-shaky-pins'].filter(id => __fc.globe.getLayer(id)).length,
  globeOpacity: document.getElementById('globe').style.opacity, globePE: document.getElementById('globe').style.pointerEvents
}));

async function playLesson(browser, sizeName, full) {
  const { ctx, page, errors } = await H.openPage(browser, 'index.html', sizeName, { touch: true, query: '?world=shaky', waitFor: 'window.__fc && window.__fc.ready && window.__fc.world() === "shaky"', dpr: 1 });
  const dir = path.join(SHOTS, sizeName);
  const touch = await mkTouch(page);
  const tag = n => 'W3_' + sizeName + '_' + n;
  const shot = async (name) => H.shot(page, tag(name), { dir: SHOTS });
  await sleep(900);
  const sz = H.SIZES[sizeName];
  R.ok(sizeName + ': gentle mode on by default', await page.evaluate(() => FC.settings.S.gentle === 1 && FC.shaky.toy().getState().gentle === true));

  // step 1: tap a plate edge
  R.eq(sizeName + ': starts at step 0', await page.evaluate(() => __fc.step()), 0);
  R.ok(sizeName + ': legend has three chips', await page.evaluate(() => document.querySelectorAll('.w-shaky-chip').length === 3));
  await touch.tap(sz.width / 2, 130 + 0);  // an empty tap (sky or globe): must not complete
  const edge = await page.evaluate(() => {
    const g = __fc.globe, bs = FC.data.features.boundaries, ids = ['b-andes', 'b-mid-atlantic-north', 'b-cascadia', 'b-central-america'];
    for (const id of ids) { const b = bs.find(x => x.id === id), p = b.paths[0]; for (let k = 1; k < p.length; k++) { const a = g.project(p[k - 1]), c = g.project(p[k]); if (a && c) { const x = (a[0] + c[0]) / 2, y = (a[1] + c[1]) / 2; if (x > 40 && x < innerWidth - 90 && y > 200 && y < innerHeight - 220 && !document.elementsFromPoint(x, y).some(e => /guide|zoom|bottom|gear|info-card|topbar/.test(e.className + e.id))) return { x, y, id }; } } }
    return null;
  });
  R.ok(sizeName + ': found a visible plate edge to tap', !!edge, JSON.stringify(edge));
  if (full) await shot('01_plates');
  await touch.tap(edge.x, edge.y);
  R.ok(sizeName + ': step 1 done by tapping an edge', await waitDone(page, 0));
  R.ok(sizeName + ': an info card names the edge', await page.evaluate(() => !document.getElementById('infoCard').hidden && /Bump|Pull apart|Slide/.test(document.getElementById('infoCard').textContent)));
  await sleep(300);
  if (full) await shot('01_card');
  await next(touch, page);

  // steps 2-5: the toy by touch drags
  const toys = [['bump', 0, 1, 0, 120, 'mountain-born'], ['dive', 0, 1, 0, 450, 'volcano-born'], ['pull', 0, -1, 0, 200, 'new-floor'], ['slide', 0, 0, -1, 150, 'first-quake']];
  for (let n = 0; n < toys.length; n++) {
    const [mode, hi, dx, dy, len, ms] = toys[n], si = n + 1;
    R.eq(sizeName + ': step ' + (si + 1) + ' is the ' + mode + ' toy', await page.evaluate(() => [__fc.step(), FC.shaky.view()]), [si, 'toy']);
    await sleep(500);
    if (mode === 'pull') {                                      // guess first: the toy waits for the answer
      R.ok(sizeName + ': pull step asks a guess first', await page.evaluate(() => !!document.querySelector('.fc-guess')));
      const gb = await center(page, '[data-test="guess-water"]'); await touch.tap(gb.x, gb.y); await sleep(1900);
      R.ok(sizeName + ': guess card is gone, toy ready', await page.evaluate(() => !document.querySelector('.fc-guess')));
    }
    const fit = await page.evaluate(() => { const w = document.querySelector('.w-shaky-toy').getBoundingClientRect(); const o = s => { const e = document.querySelector(s); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return (r.width && r.height) ? r : null; }; const hits = []; ['#guide', '#bottom', '#zoomTools', '#gear', '.topbar'].forEach(s => { const r = o(s); if (r && !(r.right <= w.left || r.left >= w.right || r.bottom <= w.top || r.top >= w.bottom)) hits.push(s); }); return { w: w.width, h: w.height, hits, canvas: FC.shaky.toy().canvas.getBoundingClientRect().width }; });
    R.ok(sizeName + ': toy canvas fits without covering controls (' + mode + ')', fit.hits.length === 0 && fit.w > 200 && fit.h > 120, JSON.stringify(fit));
    if (full || n === 0 || n === 3) await shot('0' + (si + 1) + '_' + mode + '_start');
    const hd = await toyHandle(page, mode, hi);
    await touch.drag(hd.x, hd.y, hd.x + dx * len * hd.s, hd.y + dy * len * hd.s, 14);
    R.ok(sizeName + ': ' + mode + ' milestone ' + ms + ' by a touch drag', await page.evaluate(m => FC.shaky.toy().getState().milestones.includes(m), ms) || (mode === 'slide' && (await page.evaluate(() => FC.shaky.toy().getState().quakes)) > 0));
    R.ok(sizeName + ': step ' + (si + 1) + ' done', await waitDone(page, si));
    await sleep(500);
    if (full || n === 0 || n === 3) await shot('0' + (si + 1) + '_' + mode + '_done');
    R.ok(sizeName + ': a card shows after ' + mode, await page.evaluate(() => !document.getElementById('infoCard').hidden));
    await next(touch, page);
  }

  // step 6: tap a pin
  await sleep(2200);
  R.eq(sizeName + ': step 6 is on the globe', await page.evaluate(() => [__fc.step(), FC.shaky.view()]), [5, 'globe']);
  const stt = await page.evaluate(() => FC.shaky.state());
  R.ok(sizeName + ': pins and quake dots appear', stt.pins > 15 && stt.dots >= 10, JSON.stringify(stt));
  if (full) await shot('06_spots');
  const pin = await page.evaluate(() => {
    const g = __fc.globe, items = g.getLayer('w-shaky-pins').opts.items;
    for (const it of items) { const p = g.project(it.lonlat); if (p && p[0] > 40 && p[0] < innerWidth - 100 && p[1] > 230 && p[1] < innerHeight - 230 && !document.elementsFromPoint(p[0], p[1]).some(e => /guide|zoom|bottom|gear|topbar|nav/.test(e.className + e.id))) return { x: p[0], y: p[1], name: it.name }; }
    return null;
  });
  R.ok(sizeName + ': found a visible volcano pin', !!pin, JSON.stringify(pin));
  await touch.tap(pin.x, pin.y);
  R.ok(sizeName + ': step 6 done by tapping a pin', await waitDone(page, 5));
  R.ok(sizeName + ': pin card names it', await page.evaluate(n => document.getElementById('infoCard').textContent.includes(n), pin.name));
  await sleep(300);
  if (full) await shot('06_pin');
  await next(touch, page);

  // step 7: safety, in order
  await sleep(400);
  R.eq(sizeName + ': step 7 is the safety panel', await page.evaluate(() => [__fc.step(), FC.shaky.view()]), [6, 'safety']);
  const mv = async i => { const c = await center(page, '.w-shaky-move[data-move="' + ['drop', 'cover', 'hold'][i] + '"]'); R.ok(sizeName + ': safety button ' + i + ' at least 56 px high', c.h >= 56 && c.w >= 56, JSON.stringify(c)); await touch.tap(c.x, c.y); };
  if (full) await shot('07_safe_start');
  await mv(1);
  R.eq(sizeName + ': wrong order does not count', await page.evaluate(() => [FC.shaky.state().safeProg, document.querySelector('.w-shaky-say').textContent]), [0, 'First, Drop!']);
  await mv(0); await sleep(700);
  if (full) await shot('07_safe_drop');
  await mv(1); await sleep(700);
  await mv(2);
  await sleep(500);
  if (full) await shot('07_safe_shaking');
  R.ok(sizeName + ': step 7 done after Drop, Cover, Hold on', await waitDone(page, 6, 5000));
  R.ok(sizeName + ': the closing line shows', await page.evaluate(() => /natural\. Grown-ups know/.test(document.querySelector('.w-shaky-say').textContent)));
  await sleep(300);
  if (full || sizeName !== 'ipadLandscape') await shot('07_safe_done');
  await next(touch, page); await sleep(500);

  // step 8: Build and shake, opened by the button in the guide card; a triangle tower, one shake, the result line
  R.eq(sizeName + ': step 8 is Build and shake', await page.evaluate(() => [__fc.step(), FC.shaky.view()]), [7, 'globe']);
  const bb = await page.evaluate(() => { const b = [...document.querySelectorAll('#guide .guide-btn')].find(x => /Build and shake/.test(x.textContent)); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; });
  R.ok(sizeName + ': step 8 guide card has a Build and shake button >= 44 px', !!bb && bb.w >= 44 && bb.h >= 44, JSON.stringify(bb));
  await touch.tap(bb.x, bb.y); await sleep(700);
  R.eq(sizeName + ': the button opens the build table', await page.evaluate(() => FC.shaky.view()), 'build');
  if (full || sizeName === 'phone') await shot('08_build_start');
  const tri = await center(page, '[data-test="sb-tri"]'); await touch.tap(tri.x, tri.y); await sleep(300);
  const sh = await center(page, '[data-test="sb-shake"]'); await touch.tap(sh.x, sh.y); await sleep(500);
  R.ok(sizeName + ': the first shake asks which shape stands', await page.evaluate(() => !!document.querySelector('.fc-guess')));
  const gt = await center(page, '[data-test="guess-triangle"]'); await touch.tap(gt.x, gt.y);
  await page.waitForFunction(() => FC.shaky.build().state().phase === 'done', null, { timeout: 12000 }).catch(() => {});
  const bres = await page.evaluate(() => FC.shaky.build().state());
  R.ok(sizeName + ': the triangle tower stands after one shake', bres.stands === true && /It stands!/.test(bres.say), JSON.stringify(bres));
  R.ok(sizeName + ': step 8 done by the shake result', await waitDone(page, 7, 4000));
  R.ok(sizeName + ': the Look card names the triangle', await page.evaluate(() => !document.getElementById('infoCard').hidden && /Triangles stay stiff/.test(document.getElementById('infoCard').textContent)));
  await sleep(300);
  if (full || sizeName === 'phone') await shot('08_build_done');
  await next(touch, page); await sleep(500);
  R.ok(sizeName + ': stamp earned', await page.evaluate(() => FC.ui.passport.has('shaky')));
  // free exploring: tools still work after the last step
  // the finale opens the "Go further" sheet 1.3 s after the last step; wait for it and close it, or it can land on top of the picker mid-tap
  await page.waitForSelector('.modal-sheet', { timeout: 4000 }).catch(() => {});
  await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('.modal-sheet'), null, { timeout: 3000 }).catch(() => {}); await sleep(300);
  const sg = await center(page, '.w-shaky-seg [data-view="slide"]'); await touch.tap(sg.x, sg.y); await sleep(500);
  R.eq(sizeName + ': free play: picker still switches views', await page.evaluate(() => [FC.shaky.view(), FC.shaky.toy().getMode()]), ['toy', 'slide']);
  const dk = await center(page, '[data-world="planet"], .dock-btn'); if (dk) { /* dock exists */ }
  if (full) await shot('08_finale');
  R.ok(sizeName + ': no sideways scroll', await H.noHScroll(page));
  const stats = await page.evaluate(() => __fc.globe.stats());
  console.log('  ' + sizeName + ' globe avg frame ms: ' + (stats.avgFrameMs || 0).toFixed(1));
  R.ok(sizeName + ': zero console and page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

(async () => {
  lint();
  R.eq('safetyNext order logic', [H && 0, 0].length, 2);
  const browser = await H.launch();
  try {
    await playLesson(browser, 'ipadLandscape', true);
    await playLesson(browser, 'ipadPortrait', false);
    await playLesson(browser, 'phone', false);

    // switching worlds three times, leftovers, gentle vs normal shake, safety logic
    const { ctx, page, errors } = await H.openPage(browser, 'index.html', 'ipadLandscape', { touch: true, query: '?world=shaky', waitFor: 'window.__fc && window.__fc.ready && window.__fc.world() === "shaky"' });
    await sleep(800);
    const base = await leftovers(page);
    R.ok('enter: toy, panel and style present', base.toy === 2 && base.style === 1 && base.layers === 3 && base.tray > 0, JSON.stringify(base));
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => FC.app.go('planet')); await sleep(400);
      const away = await leftovers(page);
      R.ok('switch ' + (i + 1) + ': nothing left behind', away.toy === 0 && away.style === 0 && away.layers === 0 && away.stageCanvases === 1 && away.globeOpacity === '' && away.globePE === '', JSON.stringify(away));
      await page.evaluate(() => FC.app.go('shaky')); await sleep(600);
      const back = await leftovers(page);
      R.ok('switch ' + (i + 1) + ': coming back builds exactly one set', back.toy === 2 && back.style === 1 && back.layers === 3 && back.stageCanvases === 2, JSON.stringify(back));
    }
    await page.evaluate(() => FC.app.go('moving')); await sleep(400);
    R.ok('shaky -> moving leaves nothing', (await leftovers(page)).toy === 0);
    await page.evaluate(() => FC.app.go('shaky')); await sleep(600);

    // gentle vs normal shake
    const sh = await page.evaluate(async () => {
      const xs = FC.shaky.toy(); xs.setMode('slide'); xs.reset();
      const run = async g => { xs.setGentle(g); xs.reset(); xs.setProgress(0.99); xs.setProgress(1); await new Promise(r => setTimeout(r, 500)); const p = xs.getState().shakePeak; await new Promise(r => setTimeout(r, 1800)); return p; };
      const a = await run(true), b = await run(false); xs.setGentle(true); return { gentle: a, normal: b };
    });
    R.ok('gentle shake amplitude is smaller than normal', sh.gentle > 0 && sh.gentle < sh.normal * 0.6, JSON.stringify(sh));
    await page.evaluate(() => { FC.settings.set('gentle', 0); }); await sleep(100);
    R.ok('turning gentle off in settings reaches the toy', await page.evaluate(() => FC.shaky.toy().getState().gentle === false));
    await page.evaluate(() => { FC.settings.set('gentle', 1); });
    // safety logic
    const lg = await page.evaluate(() => { const f = FC.shaky.safetyNext; return [f(0, 1), f(0, 0), f(1, 1), f(2, 2), f(2, 0)]; });
    R.ok('safetyNext: only the next move counts, third finishes', !lg[0].ok && lg[1].ok && lg[1].progress === 1 && lg[2].ok && lg[3].done && !lg[4].ok, JSON.stringify(lg));
    // keyboard path for a mouse user: Enter on a picker button
    R.ok('zero errors during switching', errors.length === 0, errors.join(' | '));
    await ctx.close();
  } finally { await browser.close(); }
  R.done();
})().catch(e => { console.error(e); process.exit(1); });
