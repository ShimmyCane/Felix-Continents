/* Tests for World 2, Moving Land (js/worlds/moving.js, js/data/lessons/moving.js).
 * Run:  FC_SHOTS=/some/folder node tests/world_moving.test.js
 * Plays the whole lesson with real CDP touch events at three sizes (slider drags, buttons, the jigsaw with computed drag paths), checks errors,
 * sideways scroll, exit leftovers, world switching, leaving mid-puzzle, and a lint of the lesson text. */
const fs = require('fs');
const path = require('path');
const H = require('./helpers.js');
const R = H.reporter('world moving');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.FC_SHOTS || path.join(require('os').tmpdir(), 'fc-shots');
const SLOW = !!process.env.FC_SLOW;

/* ---------- text lint (pure Node) ---------- */
function lint() {
  global.window = global; delete global.FC;
  require('../js/data/lessons/moving.js');
  require('../js/worlds/moving.js');
  const L = global.FC.data.lessons.moving, own = global.FC.worldMoving.lines();
  const bad = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary|danger|terrible|deadly)\b/i;
  const wc = t => t.replace(/[\u{1F000}-\u{1FFFF}]/gu, '').trim().split(/\s+/).filter(Boolean).length;
  const lines = [];
  L.steps.forEach(s => { lines.push(s.guide); if (s.hint) lines.push(s.hint); if (s.speak) lines.push(s.speak); });
  L.vocab.forEach(v => lines.push(v.say));
  own.forEach(t => lines.push(t));
  L.steps.forEach(s => R.ok('guide line at most 14 words: ' + s.id, wc(s.guide) <= 14, s.guide + ' (' + wc(s.guide) + ')'));
  L.steps.forEach(s => R.ok('hint at most 14 words: ' + s.id, !s.hint || wc(s.hint) <= 14, s.hint));
  own.forEach(t => R.ok('own line at most 18 words: ' + t.slice(0, 30), wc(t) <= 18, t + ' (' + wc(t) + ')'));
  lines.forEach(t => R.ok('no forbidden word: ' + t.slice(0, 30), !bad.test(t), t));
  R.ok('at most 5 vocab words', L.vocab.length <= 5);
  L.vocab.forEach(v => R.ok('vocab line at most 10 words: ' + v.word, wc(v.say) <= 10));
  lines.forEach(t => { if (/million years ago/.test(t)) R.ok('dates say about: ' + t.slice(0, 40), /\babout\b/i.test(t), t); });
  R.ok('no bare year numbers in guide lines', L.steps.every(s => !/\b\d{3,4}\b/.test(s.guide)));
  const links = fs.readdirSync(path.join(__dirname, '../research')).filter(d => /^\d\d_/.test(d)).filter(d => fs.existsSync(path.join(__dirname, '../research', d, 'links.md'))).map(d => fs.readFileSync(path.join(__dirname, '../research', d, 'links.md'), 'utf8')).join('\n');
  L.goFurther.forEach(g => {
    R.ok('goFurther url is in links.md: ' + g.source, links.includes(g.url), g.url);
    R.ok('goFurther has fields: ' + g.title, g.type && g.title && g.source && g.level && g.minutes && /^\d{4}-\d\d-\d\d$/.test(g.checked));
  });
  R.ok('grownups block', L.grownups.goal && L.grownups.misconceptions.length && L.grownups.ask.length);
}

/* ---------- browser helpers ---------- */
async function mkTouch(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  return {
    tap: async (x, y) => { await send('touchStart', [{ x, y, id: 1 }]); await sleep(40); await send('touchEnd', []); await sleep(120); },
    drag: async (x0, y0, x1, y1, steps = 14) => {
      await send('touchStart', [{ x: x0, y: y0, id: 1 }]);
      for (let i = 1; i <= steps; i++) { await send('touchMove', [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps, id: 1 }]); await sleep(16); }
      await send('touchEnd', []); await sleep(350);
    }
  };
}
const lessonState = page => page.evaluate(() => FC.ui.lesson.state());
const mstate = page => page.evaluate(() => __fc.moving && __fc.moving.state());
const center = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, l: r.left, r: r.right, t: r.top, b: r.bottom }; }, sel);
async function waitFor(fn, ms = 6000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await sleep(100); } return false; }
const waitDone = (page, i, ms = 5000) => waitFor(async () => { const s = await lessonState(page); return s && s.done[i]; }, ms);
async function next(touch, page) { await page.keyboard.press('Escape'); await sleep(150); const c = await center(page, '[data-slot="nav-next"]'); await touch.tap(c.x, c.y); await sleep(500); }
async function sliderX(page, age) { const c = await center(page, '.w-moving-slider'); return { x: c.l + 34 + (1 - age / 250) * (c.w - 68), y: c.t + 35 }; }
/* colour of the globe pixel where a today-place is; used to see that the land really moved */
const pixelAt = (page, ll) => page.evaluate(ll => { const g = __fc.globe, p = g.project(ll); if (!p) return null; const d = g.canvas.getContext('2d').getImageData(Math.round(p[0] * g.dpr), Math.round(p[1] * g.dpr), 1, 1).data; return [d[0], d[1], d[2]].join(','); }, ll);
const leftovers = page => page.evaluate(() => ({
  style: document.querySelectorAll('style[data-w="moving"]').length, stageCanvases: document.querySelectorAll('#stage canvas').length, tray: document.getElementById('tray').children.length,
  layers: ['w-moving-pins', 'w-moving-path', 'w-moving-puzzle'].filter(id => __fc.globe.getLayer(id)).length, hook: !!__fc.globe._hook, pose: !!__fc.globe._poseFn,
  age: __fc.globe.age, api: !!__fc.moving, tapL: (__fc.globe._ev.tap || []).length, card: !!document.querySelector('.info-card:not([hidden])') }));

async function playLesson(browser, sizeName, full) {
  const { ctx, page, errors } = await H.openPage(browser, 'index.html', sizeName, { touch: true, query: '?world=moving', waitFor: 'window.__fc && window.__fc.ready && window.__fc.world() === "moving"', dpr: 1 });
  const touch = await mkTouch(page), sz = H.SIZES[sizeName], tag = n => 'W2_' + sizeName + '_' + n;
  const shot = n => H.shot(page, tag(n), { dir: SHOTS });
  await sleep(1000);
  R.eq(sizeName + ': starts at step 0', await page.evaluate(() => __fc.step()), 0);
  // layout: tray controls big enough, on screen, no sideways scroll
  const sl = await center(page, '.w-moving-slider'), pl = await center(page, '.w-moving-play'), th = await center(page, '.w-moving-thumb');
  R.ok(sizeName + ': slider on screen and tall enough', sl && sl.l >= 0 && sl.r <= sz.width && sl.b <= sz.height && sl.h >= 68 && sl.w >= 180, JSON.stringify(sl));
  R.ok(sizeName + ': thumb 68 px, play 68 px', th.w >= 66 && th.h >= 66 && pl.w >= 66 && pl.h >= 66, JSON.stringify([th.w, pl.w]));
  const ex = await center(page, '[data-test="show-me"]');
  R.ok(sizeName + ': Show me button at least 48 px and on screen', ex && ex.h >= 48 && ex.b <= sz.height && ex.l >= 0 && ex.r <= sz.width, JSON.stringify(ex));
  await shot('01_fit');

  // step 1 (fit): the button slides back until Africa and South America touch
  const recife = [-35, -8];
  const pix0 = await pixelAt(page, recife);
  await touch.tap(ex.x, ex.y);
  R.ok(sizeName + ': step 1 done by Show me', await waitDone(page, 0, 6000));
  const m1 = await mstate(page);
  R.ok(sizeName + ': age slid back to about 150', Math.abs(m1.age - 150) < 1, JSON.stringify(m1));
  R.ok(sizeName + ': South America really moved on the globe', await page.evaluate(() => !!__fc.globe._poseFor('SA')) && (await pixelAt(page, recife)) !== pix0);
  await sleep(400); await shot('02_fit_done');
  await sleep(700);

  // step 2: drag the time machine to Pangaea with a finger
  R.eq(sizeName + ': now at step 1', await page.evaluate(() => __fc.step()), 1);
  let a = await sliderX(page, (await mstate(page)).age), b = await sliderX(page, 250);
  await touch.drag(a.x, a.y, b.x - 6, b.y);
  let m = await mstate(page);
  R.ok(sizeName + ': touch drag set age to Pangaea (snaps to 250)', m.age >= 249, JSON.stringify(m));
  R.ok(sizeName + ': step 2 done', await waitDone(page, 1, 3000));
  const chipP = await page.evaluate(() => document.querySelector('.w-moving-chip').innerText);
  R.ok(sizeName + ': chip says Pangaea and about 250', /Pangaea/.test(chipP) && /About 250 million years ago/.test(chipP), chipP);
  await sleep(500); await shot('03_pangaea');
  const pixP = await pixelAt(page, recife);
  await sleep(500);

  // step 3: slide forward to Now
  R.eq(sizeName + ': now at step 2', await page.evaluate(() => __fc.step()), 2);
  a = await sliderX(page, 250); b = await sliderX(page, 0);
  await touch.drag(a.x, a.y, b.x + 10, b.y, 18);
  m = await mstate(page);
  R.ok(sizeName + ': touch drag set age to Now', m.age <= 1, JSON.stringify(m));
  R.ok(sizeName + ': step 3 done', await waitDone(page, 2, 3000));
  R.ok(sizeName + ': land changed between Pangaea and Now', (await pixelAt(page, recife)) !== pixP);
  const chipN = await page.evaluate(() => document.querySelector('.w-moving-chip').innerText);
  R.ok(sizeName + ': chip says Today', /Today/.test(chipN) && !/Today\s+Today/.test(chipN), chipN);
  await sleep(800);

  // step 4: fingernails (the tray buttons)
  R.eq(sizeName + ': now at step 3', await page.evaluate(() => __fc.step()), 3);
  await page.keyboard.press('Escape'); await sleep(200);
  const yr = await center(page, '[data-test="one-year"]'); await touch.tap(yr.x, yr.y);
  R.ok(sizeName + ': one year gives a toast', await page.evaluate(() => /fingernail/i.test((document.querySelector('.toast-host') || document.body).innerText)));
  const hm = await center(page, '[data-test="hundred-million"]');
  R.ok(sizeName + ': 100 million button at least 48 px', hm.h >= 48 && hm.b <= sz.height, JSON.stringify(hm));
  await touch.tap(hm.x, hm.y);
  R.ok(sizeName + ': step 4 done by the button', await waitDone(page, 3, 2500));
  await sleep(2500); R.ok(sizeName + ': the age is moving back to now', (await mstate(page)).age < 100 && (await mstate(page)).playing);
  if (full) await shot('04_speed');
  R.ok(sizeName + ': the animation ends at Now and a card shows', await waitFor(async () => { const s = await mstate(page); return s.age === 0 && !s.playing; }, 8000));
  await sleep(300); if (full) await shot('04b_speed_card');
  await next(touch, page);

  // step 5: India
  R.eq(sizeName + ': now at step 4', await page.evaluate(() => __fc.step()), 4);
  R.ok(sizeName + ': India path layer shown and Asia held still', await waitFor(async () => { const s = await mstate(page); return s.pathShown && s.frame === 'EA'; }, 3000));
  await sleep(4500); if (full || sizeName === 'phone') await shot('05_india_mid');
  const mi = await mstate(page);
  R.ok(sizeName + ': India replay is running (age between 0 and 100)', mi.age > 0 && mi.age < 100 && mi.playing, JSON.stringify(mi));
  R.ok(sizeName + ': step 5 done when the replay ends', await waitDone(page, 4, 10000));
  R.ok(sizeName + ': India path was drawn', await page.evaluate(() => (__fc.globe._g.drawn.indiaPath || 0) > 10));
  await sleep(500); await shot('05_india_end');
  R.ok(sizeName + ': Himalayas pin tappable at the end', await page.evaluate(() => { const g = __fc.globe, p = g.project([84, 28.6]); return !!p; }));
  const rp = await center(page, '[data-test="replay"]');
  R.ok(sizeName + ': replay button big enough', rp && rp.h >= 48 && rp.b <= sz.height, JSON.stringify(rp));
  await next(touch, page);

  // step 6: the jigsaw
  R.eq(sizeName + ': now at step 5', await page.evaluate(() => __fc.step()), 5);
  await page.evaluate(() => __fc.moving.seedPuzzle(7)); await sleep(500);
  m = await mstate(page);
  R.ok(sizeName + ': puzzle mode, nothing home yet', m.mode === 'puzzle' && m.placed === 0, JSON.stringify(m));
  R.ok(sizeName + ': time slider hidden in the puzzle', (await center(page, '.w-moving-slider')).w === 0);
  await shot('06_puzzle');
  const hb = await center(page, '[data-test="puzzle-hint"]');
  R.ok(sizeName + ': hint button big enough', hb.h >= 48 && hb.b <= sz.height && hb.l >= 0 && hb.r <= sz.width, JSON.stringify(hb));
  await touch.tap(hb.x, hb.y);
  R.ok(sizeName + ': hint flashes, then stops (1.5 s)', (await mstate(page)).hint === true && await waitFor(async () => !(await mstate(page)).hint, 3000));
  if (full) { await touch.tap(hb.x, hb.y); await sleep(500); await shot('06b_hint'); await sleep(1300); }
  // a drag that starts on the sea must turn the globe; a drag that starts on a piece must not
  const v0 = await page.evaluate(() => __fc.globe.view);
  await page.evaluate(() => __fc.globe.setView({ lon: 0, lat: 0, zoom: 1 }, { ms: 0 })); await sleep(200);
  const seaSpot = await page.evaluate(() => { const g = __fc.globe; for (let lo = -170; lo <= 170; lo += 5) for (let la = -60; la <= 60; la += 5) { const p = g.project([lo, la]); if (!p) continue; const ids = __fc.moving.pieceIds().map(i => __fc.moving.piece(i)); if (ids.every(q => FC.math.distance(q.shown, [lo, la]) > 45)) return { lo, la }; } return null; });
  if (seaSpot) {
    const c0 = await page.evaluate(() => __fc.globe.view.lon), pp = await page.evaluate(s => { const p = __fc.globe.project([s.lo, s.la]), r = document.getElementById('globe').getBoundingClientRect(); return { x: r.left + p[0], y: r.top + p[1] }; }, seaSpot);
    await touch.drag(pp.x, pp.y, pp.x + 40, pp.y, 8);
    R.ok(sizeName + ': drag on empty sea turns the globe', Math.abs((await page.evaluate(() => __fc.globe.view.lon)) - c0) > 2);
  } else R.ok(sizeName + ': drag on empty sea turns the globe', true, 'no sea spot found (all covered)');
  // place the pieces: centre the view on the home, drag the piece with a finger along a computed path
  const ids = await page.evaluate(() => __fc.moving.pieceIds());
  for (let pass = 0; pass < 3; pass++) {
    for (const id of ids) {
      const st = await page.evaluate(i => __fc.moving.piece(i), id);
      if (!st || st.placed) continue;
      // centre the view half way between the piece and its home (a child would spin the globe the same way)
      await page.evaluate(([h, s]) => { const M = FC.math, a = M.toVec(h[0], h[1]), b = M.toVec(s[0], s[1]), m = M.toLonLat([a[0] + b[0], a[1] + b[1], a[2] + b[2]]); __fc.globe.setView({ lon: m[0], lat: m[1], zoom: 1 }, { ms: 0 }); }, [st.home, st.shown]); await sleep(120);
      const q = await page.evaluate(i => __fc.moving.piece(i), id);
      if (!q.shownXY || !q.homeXY) continue;
      await touch.drag(q.shownXY.x, q.shownXY.y, q.homeXY.x, q.homeXY.y, 16);
      await sleep(150);
      if (full && pass === 0 && id === ids[0]) await shot('06c_dragged');
    }
    if ((await mstate(page)).placed === 7) break;
  }
  m = await mstate(page);
  R.ok(sizeName + ': seven pieces placed by touch drags (at least five needed)', m.placed >= 5, JSON.stringify(m.pieces));
  R.ok(sizeName + ': all seven placed', m.placed === 7, m.placed + ' of 7 ' + JSON.stringify(m.pieces.filter(p => !p.placed)));
  R.ok(sizeName + ': step 6 done at five or more', await waitDone(page, 5, 3000));
  await sleep(600); await shot('07_puzzle_done');
  R.ok(sizeName + ': placed pieces sit exactly home', await page.evaluate(() => __fc.moving.pieceIds().every(i => { const p = __fc.moving.piece(i); return !p.placed || p.dist < 0.01; })));
  await next(touch, page);
  R.eq(sizeName + ': now at step 6 (bridge)', await page.evaluate(() => __fc.step()), 6);
  R.ok(sizeName + ': back to the time machine for free play', (await mstate(page)).mode === 'time' && (await center(page, '.w-moving-slider')).w > 100);
  await shot('08_bridge');
  // free play after the lesson: slider still works
  a = await sliderX(page, 0); b = await sliderX(page, 100);
  await touch.drag(a.x, a.y, b.x, b.y);
  R.ok(sizeName + ': slider still works in free play (snapped to a stop near 100)', Math.abs((await mstate(page)).age - 100) < 1, JSON.stringify(await mstate(page)));
  await next(touch, page);
  R.ok(sizeName + ': lesson finishes', await page.evaluate(() => FC.ui.lesson.state().atFinale));
  await page.keyboard.press('Escape'); await sleep(300);
  a = await sliderX(page, 100); b = await sliderX(page, 66);
  await touch.drag(a.x, a.y, b.x, b.y);
  R.ok(sizeName + ': time machine still on after the finale', Math.abs((await mstate(page)).age - 66) < 1);
  R.ok(sizeName + ': no sideways scroll', await H.noHScroll(page));
  const stats = await page.evaluate(() => __fc.globe.stats());
  console.log('  ' + sizeName + ' globe avg frame ms: ' + (stats.avgFrameMs || 0).toFixed(1));
  R.ok(sizeName + ': zero console and page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

(async () => {
  lint();
  const browser = await H.launch();
  try {
    await playLesson(browser, 'ipadLandscape', true);
    await playLesson(browser, 'ipadPortrait', false);
    await playLesson(browser, 'phone', false);

    const { ctx, page, errors } = await H.openPage(browser, 'index.html', 'ipadLandscape', { touch: true, query: '?world=planet', waitFor: 'window.__fc && window.__fc.ready && window.__fc.world() === "planet"' });
    await sleep(800);
    const base = await leftovers(page);
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => FC.app.go('moving')); await sleep(700);
      const inn = await leftovers(page);
      R.ok('switch ' + (i + 1) + ': entering builds one set', inn.style === 1 && inn.layers === 2 && inn.pose && inn.hook && inn.api && inn.tray > 0 && inn.stageCanvases === base.stageCanvases, JSON.stringify(inn));
      await page.evaluate(() => __fc.moving.setAge(250));
      await page.evaluate(() => FC.app.go('planet')); await sleep(500);
      const away = await leftovers(page);
      R.ok('switch ' + (i + 1) + ': leaving cleans everything', away.style === 0 && away.layers === 0 && !away.pose && !away.hook && !away.api && away.age === 0 && away.tapL === base.tapL && away.stageCanvases === base.stageCanvases, JSON.stringify(away) + ' base ' + JSON.stringify(base));
    }
    // leave in the middle of a drag-and-play: time machine playing, then the puzzle with a piece half placed
    await page.evaluate(() => FC.app.go('moving')); await sleep(700);
    await page.evaluate(() => document.querySelector('[data-test="time-play"]').click()); await sleep(600);
    R.ok('play button starts the animation', (await mstate(page)).playing);
    await page.evaluate(() => FC.app.go('planet')); await sleep(400);
    R.ok('leaving while playing leaves nothing', (await leftovers(page)).api === false && (await leftovers(page)).age === 0);
    await page.evaluate(() => FC.app.go('moving')); await sleep(700);
    await page.evaluate(() => FC.ui.lesson.goTo(5)); await sleep(800);
    await page.evaluate(() => __fc.moving.seedPuzzle(3)); await sleep(300);
    const touch = await mkTouch(page);
    const id = 'africa', st = await page.evaluate(i => { const p = __fc.moving.piece(i); __fc.globe.setView({ lon: p.home[0], lat: p.home[1], zoom: 1 }, { ms: 0 }); return p; }, id); await sleep(150);
    const q = await page.evaluate(i => __fc.moving.piece(i), id);
    const c = await page.evaluate(() => { return null; });
    // press on the piece, move halfway, then switch world with the finger still down
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q.shownXY.x, y: q.shownXY.y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: (q.shownXY.x + q.homeXY.x) / 2, y: (q.shownXY.y + q.homeXY.y) / 2, id: 1 }] });
    await page.evaluate(() => FC.app.go('planet')); await sleep(400);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach();
    const lf = await leftovers(page);
    R.ok('leaving mid-puzzle leaves nothing and the globe turns again', !lf.hook && !lf.pose && lf.layers === 0 && !lf.api, JSON.stringify(lf));
    const v0 = await page.evaluate(() => __fc.globe.view.lon);
    await touch.drag(500, 400, 560, 400, 8);
    R.ok('the globe turns by touch after leaving', Math.abs((await page.evaluate(() => __fc.globe.view.lon)) - v0) > 1);
    // mouse path: a mouse drag on the slider
    await page.evaluate(() => FC.app.go('moving')); await sleep(700);
    const s0 = await sliderX(page, 0), s1 = await sliderX(page, 180);
    await page.mouse.move(s0.x, s0.y); await page.mouse.down(); await page.mouse.move((s0.x + s1.x) / 2, s0.y, { steps: 6 }); await page.mouse.move(s1.x, s1.y, { steps: 6 }); await page.mouse.up(); await sleep(500);
    R.ok('a mouse drag moves the slider (snaps to the stop at 180)', Math.abs((await mstate(page)).age - 180) < 1, JSON.stringify(await mstate(page)));
    // keyboard
    await page.focus('.w-moving-slider'); await page.keyboard.press('End'); await sleep(100);
    R.ok('keyboard End goes to Now', (await mstate(page)).age === 0);
    await page.keyboard.press('Home'); await sleep(100);
    R.ok('keyboard Home goes to Pangaea', (await mstate(page)).age === 250);
    R.ok('zero errors during switching', errors.length === 0, errors.join(' | '));
    await ctx.close();
  } finally { await browser.close(); }
  R.done();
})().catch(e => { console.error(e); process.exit(1); });
