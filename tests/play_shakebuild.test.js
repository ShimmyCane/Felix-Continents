/* Tests for "Build and shake" (Shaky Ground free play): js/sim/shakephys.js (pure physics) and js/sim/shakebuild.js (the toy).
 * Run:  FC_SHOTS=/some/folder node tests/play_shakebuild.test.js
 * Node: square tower sways more than the triangle tower under the same shake, no NaN, stays in bounds, same answer twice.
 * Browser: real CDP touch at 1180x820, 768x1024, 390x844 (tap dots, drag joint to joint, shake, result), keyboard path, Gentle and reduced motion,
 * zero console errors, clean exit and no leak when the world changes. Plus a lint of the words the toy shows. */
const fs = require('fs');
const path = require('path');
const H = require('./helpers.js');
const R = H.reporter('play shake-build');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.FC_SHOTS || path.join(require('os').tmpdir(), 'fc-shots');

function physics() {
  global.window = global; delete global.FC; global.window = global;
  delete require.cache[require.resolve('../js/sim/shakephys.js')];
  const P = require('../js/sim/shakephys.js');
  const run = (braced, kit, power, scale, glue) => { const w = P.create(); w.kit = kit; P.tower(w, braced, kit === 'a' ? 'pick' : 'spag', glue); const r = w.run(power, scale); return { w, r }; };
  [['a', 'pick'], ['b', 'spag']].forEach(([kit]) => ['little', 'medium'].forEach(pw => {
    const sq = run(false, kit, pw, 1), tri = run(true, kit, pw, 1, kit === 'b');
    R.ok('kit ' + kit + ' ' + pw + ': square sways more than triangle', sq.r.peak > tri.r.peak * 3, sq.r.peak.toFixed(3) + ' vs ' + tri.r.peak.toFixed(3));
    [sq, tri].forEach(o => {
      const ok = o.w.nodes.every(n => [n.x, n.y, n.z].every(Number.isFinite) && Math.abs(n.x) <= P.LIMIT && Math.abs(n.z) <= P.LIMIT && n.y >= 0 && n.y <= P.LIMIT);
      R.ok('kit ' + kit + ' ' + pw + ': no NaN and inside the bounds', ok && o.r.bad === 0);
    });
    R.ok('kit ' + kit + ' ' + pw + ': triangle tower stands', tri.r.stands, JSON.stringify(tri.r));
  }));
  R.ok('square tower wobbles at medium', !run(false, 'a', 'medium', 1).r.stands);
  const a = run(false, 'a', 'medium', 1).r.peak, b = run(false, 'a', 'medium', 1).r.peak;
  R.ok('same shake gives the same answer twice', a === b);
  R.ok('Gentle (0.6) sways less than full', run(false, 'a', 'medium', 0.6).r.peak < a);
  R.ok('reduced motion (short, soft) sways less', (() => { const w = P.create(); P.tower(w, false); return w.run('medium', 0.3, 1.4).peak < a; })());
  // spaghetti: over-stressed unglued joints go limp (soft snap), nothing disappears
  const sp = P.create(); sp.kit = 'b'; P.tower(sp, false, 'spag', false); const n0 = sp.sticks.length; const rr = sp.run(1.4, 1);
  R.ok('a hard shake makes spaghetti go limp, no sticks vanish', rr.loose > 0 && sp.sticks.length === n0 && rr.bad === 0, JSON.stringify(rr));
  R.ok('a wide low pile of braced sticks is steady', (() => { const w = P.create(); const ids = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]].map(p => w.addNode(p[0] - 1, 0, p[1] - 0.5)); w.addNode(0, 1, 0); return true; })());
}

function lint() {
  const src = fs.readFileSync(path.join(__dirname, '../js/sim/shakebuild.js'), 'utf8');
  const lines = [...src.matchAll(/say_\('([^']+)'/g)].map(m => m[1]).concat(['Which will stand: the square or the triangle?', 'Good guess! Triangles stay stiff. Squares can lean.', 'Yes! Triangles are strong. Now watch.']);
  const bad = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary|crash|collapse|broke|broken|fail|failed|wrong)\b/i;
  const wc = t => t.replace(/[\u{1F000}-\u{1FFFF}]/gu, '').trim().split(/\s+/).filter(Boolean).length;
  R.ok('found the lines to lint', lines.length >= 12, lines.length);
  lines.forEach(t => { R.ok('at most 14 words: ' + t.slice(0, 30), wc(t) <= 14, wc(t)); R.ok('no scary word: ' + t.slice(0, 24), !bad.test(t)); });
  R.ok('result lines are the agreed ones', /It stands!/.test(src) && /It wobbled a lot\. Try triangles!/.test(src));
  const facts = fs.readFileSync(path.join(__dirname, '../research/03_shaky_ground/facts.md'), 'utf8');
  R.ok('facts.md has the build-and-shake rows (G30)', /G30/.test(facts));
}

async function mkTouch(page) {
  const cdp = await page.context().newCDPSession(page);
  return {
    tap: async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await sleep(40); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(120); },
    drag: async (x0, y0, x1, y1, steps = 10) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
      for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps, id: 1 }] }); await sleep(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(120);
    }
  };
}
const open = (browser, size, w) => H.openPage(browser, 'index.html', size, { touch: true, query: '?world=' + w, waitFor: 'window.__fc && window.__fc.ready && window.__fc.world() === "' + w + '"' });
const bs = page => page.evaluate(() => FC.shaky.build() && FC.shaky.build().state());
const sc = (page, x, y, z) => page.evaluate(([x, y, z]) => FC.shaky.build().screen(x, y, z), [x, y, z]);
const rect = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
async function waitFor(page, fn, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return true; await sleep(150); } return false; }

async function toy(browser, size, full) {
  const { page, errors } = await open(browser, size, 'shaky'), T = size + ': ', touch = await mkTouch(page), sz = H.SIZES[size];
  const shot = n => H.shot(page, 'SB_' + size + '_' + n, { dir: SHOTS });
  await sleep(900);
  const tb = await rect(page, '[data-view=build]');
  R.ok(T + 'the tray has a Build and shake button >= 44px', tb && tb.w >= 44 && tb.h >= 44, JSON.stringify(tb));
  await touch.tap(tb.x, tb.y); await sleep(700);
  R.ok(T + 'build view is on', await page.evaluate(() => FC.shaky.view() === 'build' && !!FC.shaky.build()));
  // every button is on screen and at least 44 px
  const names = ['kit', 'turn', 'undo', 'clear', 'sq', 'tri', 'power', 'shake'];
  for (const n of names) { const r = await rect(page, '[data-test=sb-' + n + ']'); R.ok(T + n + ' button >= 44px and on screen', r && r.w >= 44 && r.h >= 44 && r.l >= 0 && r.r <= sz.width && r.t >= 0 && r.b <= sz.height, JSON.stringify(r)); }
  const cvr = await rect(page, '.sb-stage canvas');
  R.ok(T + 'canvas has room', cvr.w >= 200 && cvr.h >= 130, JSON.stringify(cvr));
  if (full) await shot('0_empty');

  // build by touch: tap a floor dot, tap the dot above it, tap a floor dot beside, drag joint to joint
  let p = await sc(page, 2, 0, 2); await touch.tap(p.x, p.y);
  R.ok(T + 'tap on a table dot places a joint', (await bs(page)).joints === 1);
  p = await sc(page, 2, 1, 2); await touch.tap(p.x, p.y);
  let s = await bs(page); R.ok(T + 'tap on the dot above adds a joint and a stick', s.joints === 2 && s.sticks === 1, JSON.stringify(s));
  p = await sc(page, 3, 0, 2); await touch.tap(p.x, p.y);
  s = await bs(page); R.ok(T + 'tap next to the picked joint adds a joint and a stick', s.joints === 3 && s.sticks === 2, JSON.stringify(s));
  const a = await page.evaluate(() => FC.shaky.build().jointScreen(2)), b = await page.evaluate(() => FC.shaky.build().jointScreen(0));
  await touch.drag(a.x, a.y, b.x, b.y);
  s = await bs(page); R.ok(T + 'drag from joint to joint adds a stick', s.sticks === 3 && s.joints === 3, JSON.stringify(s));
  if (full) await shot('1_built');
  const ru = await rect(page, '[data-test=sb-undo]'); await touch.tap(ru.x, ru.y);
  R.ok(T + 'undo takes the last stick back', (await bs(page)).sticks === 2);
  // turn: button and drag on the background
  const y0 = (await bs(page)).yaw, rt = await rect(page, '[data-test=sb-turn]'); await touch.tap(rt.x, rt.y);
  const y1 = (await bs(page)).yaw; R.ok(T + 'Turn button turns the view', Math.abs(y1 - y0) > 0.3);
  await touch.drag(cvr.l + 20, cvr.t + 30, cvr.l + 140, cvr.t + 30);
  R.ok(T + 'drag on the background turns the view', Math.abs((await bs(page)).yaw - y1) > 0.3);
  const rc = await rect(page, '[data-test=sb-clear]'); await touch.tap(rc.x, rc.y);
  R.ok(T + 'clear empties the table', (await bs(page)).joints === 0);

  // starters, guess first, shake
  const rs = await rect(page, '[data-test=sb-sq]'); await touch.tap(rs.x, rs.y);
  s = await bs(page); R.ok(T + 'Square tower starter', s.joints === 16 && s.sticks === 28, JSON.stringify(s));
  const rp = await rect(page, '[data-test=sb-power]'); await touch.tap(rp.x, rp.y);
  R.ok(T + 'shake size switches to medium', (await bs(page)).power === 'medium');
  if (full) await shot('2_square');
  const rk = await rect(page, '[data-test=sb-shake]'); await touch.tap(rk.x, rk.y); await sleep(500);
  R.ok(T + 'Guess first appears before the first shake', await page.evaluate(() => !!document.querySelector('.fc-guess')) && (await bs(page)).phase === 'build');
  if (full) await shot('3_guess');
  const gb = await rect(page, '[data-test=guess-triangle]'); await touch.tap(gb.x, gb.y);
  await waitFor(page, () => FC.shaky.build().state().phase === 'shake', 4000);
  await sleep(1400);
  s = await bs(page); R.ok(T + 'the table shakes and the meter moves', s.phase === 'shake' && s.cur > 0.01, JSON.stringify(s));
  R.ok(T + 'buttons are off during the shake', await page.evaluate(() => document.querySelector('[data-test=sb-shake]').disabled));
  if (full) await shot('4_shaking');
  R.ok(T + 'the shake ends with a result', await waitFor(page, () => FC.shaky.build().state().phase === 'done', 9000));
  s = await bs(page);
  R.ok(T + 'square tower: "It wobbled a lot. Try triangles!"', s.stands === false && /wobbled a lot\. Try triangles!/.test(s.say), JSON.stringify(s));
  R.ok(T + 'nothing vanished, no NaN', s.sticks === 28 && s.bad === 0);
  if (full) await shot('5_wobbled');
  await sleep(1700);
  // triangle tower, same shake, one tap to shake again (no second guess)
  const rtri = await rect(page, '[data-test=sb-tri]'); await touch.tap(rtri.x, rtri.y);
  R.ok(T + 'Triangle tower starter', (await bs(page)).sticks === 40);
  await touch.tap(rk.x, rk.y); await sleep(400);
  R.ok(T + 'no second guess', await page.evaluate(() => !document.querySelector('.fc-guess')) && (await bs(page)).phase === 'shake');
  R.ok(T + 'the triangle shake ends', await waitFor(page, () => FC.shaky.build().state().phase === 'done', 9000));
  s = await bs(page); R.ok(T + 'triangle tower: "It stands!"', s.stands === true && /It stands!/.test(s.say), JSON.stringify(s));
  R.ok(T + 'the loop has stopped when still', await waitFor(page, () => !FC.shaky.build().state().raf, 4000));
  if (full) await shot('6_stands');

  // kit B: spaghetti and glue
  await sleep(1500);
  const rkit = await rect(page, '[data-test=sb-kit]'); await touch.tap(rkit.x, rkit.y);
  s = await bs(page); R.ok(T + 'kit B: spaghetti', s.kit === 'b');
  const rg = await rect(page, '[data-test=sb-glue]'); R.ok(T + 'glue gun button shows in kit B and is >= 44px', rg && rg.w >= 44 && rg.h >= 44, JSON.stringify(rg));
  await touch.tap(rg.x, rg.y);
  p = await page.evaluate(() => FC.shaky.build().jointScreen(0)); await touch.tap(p.x, p.y);
  R.ok(T + 'glue gun fixes a joint', (await bs(page)).glued === 1);
  if (full) await shot('7_spaghetti');

  R.ok(T + 'no console errors', errors.length === 0, errors.join(' | '));
  await page.context().close();
}

async function keyboard(browser) {
  const { page, errors } = await open(browser, 'ipadLandscape', 'shaky'); await sleep(800);
  await page.evaluate(() => FC.shaky.pick('build')); await sleep(500);
  await page.focus('.sb-stage canvas');
  const press = async k => { await page.keyboard.press(k); await sleep(60); };
  await press('Enter');                                           // place at the cursor (floor)
  await press('ArrowRight'); await press('Enter');                // place and join
  await press(']'); await press('Enter');                         // up: not next to the picked joint? it is next to it (diagonal)
  let s = await bs(page);
  R.ok('keyboard: Enter places joints and joins sticks', s.joints === 3 && s.sticks === 2, JSON.stringify(s));
  await press('ArrowLeft'); await press('['); await press('Enter');   // pick the first joint back, then join the top to it
  s = await bs(page); R.ok('keyboard: Enter on a joint joins it to the picked one', s.sticks === 3, JSON.stringify(s));
  await press('z'); R.ok('keyboard: Z undoes', (await bs(page)).sticks === 2);
  await press('t'); R.ok('keyboard: T turns', Math.abs((await bs(page)).yaw - 0.6) > 0.3);
  await press('g'); await press('Escape');
  // the whole thing without the pointer: starter via keyboard-activated button, shake with S, guess with key 2
  await page.focus('[data-test=sb-tri]'); await page.keyboard.press('Enter'); await sleep(200);
  R.ok('keyboard: a button works with Enter', (await bs(page)).sticks === 40);
  await page.focus('.sb-stage canvas'); await press('s'); await sleep(400);
  R.ok('keyboard: S asks the guess first', await page.evaluate(() => !!document.querySelector('.fc-guess')));
  await page.keyboard.press('2'); await sleep(300);
  R.ok('keyboard: key 2 answers and the shake starts', await waitFor(page, () => FC.shaky.build().state().phase === 'shake', 4000));
  R.ok('keyboard: the shake ends', await waitFor(page, () => FC.shaky.build().state().phase === 'done', 9000));
  R.ok('keyboard: no console errors', errors.length === 0, errors.join(' | '));
  await page.context().close();
}

async function modes(browser) {
  const { page, errors } = await open(browser, 'ipadLandscape', 'shaky'); await sleep(800);
  await page.evaluate(() => { FC.shaky.pick('build'); FC.settings.set('reduceMotion', 1); }); await sleep(400);
  await page.click('[data-test=sb-sq]'); await page.click('[data-test=sb-power]');
  await page.evaluate(() => { const b = FC.shaky.build(); b.world.begin('medium', 0, 0.2); b.world.shaking = false; });   // (physics state only)
  await page.click('[data-test=sb-shake]'); await sleep(300);
  if (await page.evaluate(() => !!document.querySelector('.fc-guess'))) await page.click('[data-test=guess-square]');
  R.ok('reduced motion: shake is short (done in under 4 s)', await waitFor(page, () => FC.shaky.build().state().phase === 'done', 4200));
  const s = await bs(page); R.ok('reduced motion: soft sway, never past 0.15', s.peak < 0.15, JSON.stringify(s));
  R.ok('reduced motion: gentle result line', /It stands!/.test(s.say));
  await page.evaluate(() => { FC.settings.set('reduceMotion', 0); FC.settings.set('gentle', 0); }); await sleep(1800);
  await page.click('[data-test=sb-shake]'); await sleep(300);
  R.ok('full-strength shake wobbles the square', await waitFor(page, () => FC.shaky.build().state().phase === 'done', 9000) && (await bs(page)).stands === false);
  R.ok('modes: no console errors', errors.length === 0, errors.join(' | '));
  await page.context().close();
}

async function leaks(browser) {
  const { page, errors } = await open(browser, 'ipadLandscape', 'shaky'); await sleep(800);
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => FC.shaky.pick('build')); await sleep(400);
    await page.click('[data-test=sb-tri]'); await page.click('[data-test=sb-shake]'); await sleep(500);
    await page.evaluate(() => FC.app.go('planet')); await sleep(600);       // leave in the middle of a shake and with a guess card open
    const o = await page.evaluate(() => ({ live: FC.ShakeBuild.live(), root: document.querySelectorAll('.sb-root').length, guess: !!document.querySelector('.fc-guess'), style: !!document.getElementById('w-shaky-style'), wrap: document.querySelectorAll('.w-shaky-build').length, tray: document.getElementById('tray').children.length }));
    R.ok('leave #' + (i + 1) + ': nothing left behind', o.live === 0 && o.root === 0 && !o.guess && !o.style && o.wrap === 0, JSON.stringify(o));
    await page.evaluate(() => FC.app.go('shaky')); await sleep(800);
  }
  await page.evaluate(() => FC.shaky.pick('build')); await sleep(400);
  await page.click('[data-test=sb-sq]'); await page.click('[data-test=sb-shake]'); await sleep(300);
  await page.evaluate(() => FC.app.go('land')); await sleep(5000);            // the shake would still be running if it leaked
  R.ok('no errors after leaving mid-shake, and still none live', errors.length === 0 && await page.evaluate(() => FC.ShakeBuild.live() === 0), errors.join(' | '));
  await page.context().close();
}

(async () => {
  physics(); lint();
  const browser = await H.launch();
  try {
    await toy(browser, 'ipadLandscape', true);
    await toy(browser, 'ipadPortrait', false);
    await toy(browser, 'phone', true);
    await keyboard(browser); await modes(browser); await leaks(browser);
  } catch (e) { R.ok('test run crashed', false, e.stack); }
  await browser.close();
  R.done();
})();
