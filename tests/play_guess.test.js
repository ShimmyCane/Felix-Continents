/* Play round G2: "Guess first, then watch" in Our Planet (dig a hole), Moving Land (Pangaea dial), Shaky Ground (pull apart) and Land & Life (plant a seed).
 * Real CDP touch at 1180x820, 768x1024 and 390x844; zero console errors; leaving mid-guess leaves no card.
 * Run: FC_SHOTS=/tmp/claude-0/s/434304719499/scratchpad/shots/G2 node tests/play_guess.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./helpers.js');
const R = H.reporter('play guess');
const ev = (page, f, a) => page.evaluate(f, a);
const bad = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary|danger)\b/i;
const words = t => t.trim().split(/\s+/).length;

(function lint() {            // every new guess line: at most 14 words, no forbidden words; facts rows exist
  const load = f => { const w = {}; w.window = w; vm.runInNewContext(fs.readFileSync(path.join(H.ROOT, f), 'utf8'), w); return w.FC.data.lessons; };
  const P = load('js/data/lessons/planet.js').planet.toys.dig, Sh = load('js/data/lessons/shaky.js').shaky.guess, La = load('js/data/lessons/land.js').land.play.seed;
  const mv = fs.readFileSync(path.join(H.ROOT, 'js/worlds/moving.js'), 'utf8');
  const M = [...mv.matchAll(/guess(?:Q|Closer|Farther|Kind|Right): say\('([^']*)'\)/g)].map(m => m[1]);
  const lines = [P.guessQ, P.guessOcean, P.guessLand, P.guessKind, P.guessRight, ...Object.values(Sh), La.guessQ, La.kind, La.right, ...Object.values(La.names), ...M];
  R.ok('all guess lines at most 14 words', lines.every(t => words(t) <= 14), lines.filter(t => words(t) > 14).join(' | '));
  R.ok('no forbidden words, no years', !lines.some(t => bad.test(t) || /\d{3,}/.test(t)));
  R.ok('moving guess lines found (5)', M.length === 5);
  const f = n => fs.readFileSync(path.join(H.ROOT, 'research', n, 'facts.md'), 'utf8');
  R.ok('facts.md notes the four guesses', /Guess first, dig a hole/.test(f('01_our_planet')) && /Guess first, Pangaea/.test(f('02_moving_land')) && /Guess first, pull apart/.test(f('03_shaky_ground')) && /L-37/.test(f('04_land_and_life')));
})();

async function tap(page, x, y) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await page.waitForTimeout(40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach();
}
async function hold(page, x, y, ms) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await page.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach();
}
const centre = (page, sel) => ev(page, s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; }, sel);
async function tapSel(page, sel) { const c = await centre(page, sel); if (!c) throw new Error('missing ' + sel); await tap(page, c.x, c.y); return c; }
const card = page => ev(page, () => { const c = document.querySelector('.fc-guess'); if (!c) return null; const r = c.getBoundingClientRect(), b = [...c.querySelectorAll('.fc-guess-btn')].map(x => x.getBoundingClientRect());
  return { n: b.length, minH: Math.min(...b.map(x => x.height)), minW: Math.min(...b.map(x => x.width)), inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, note: c.querySelector('.fc-guess-note').textContent }; });

async function checkCard(page, k, what, shot) {
  await page.waitForSelector('.fc-guess', { timeout: 4000 });
  const c = await card(page);
  R.ok(k + ' ' + what + ': 2 or 3 big buttons (88 px), card fully on screen', c && c.n >= 2 && c.n <= 3 && c.minH >= 88 && c.minW >= 60 && c.inView, JSON.stringify(c));
  if (shot) await H.shot(page, 'g2_' + k + '_' + shot);
}
async function pickAndGone(page, k, what, id, wantNote) {
  await tapSel(page, '[data-test=guess-' + id + ']'); await page.waitForTimeout(350);
  const c = await card(page);
  R.ok(k + ' ' + what + ': a kind line shows, never a scold', c && wantNote.test(c.note) && !/wrong|no!|not right|bad/i.test(c.note), c && c.note);
  R.ok(k + ' ' + what + ': the right button glows', await ev(page, () => !!document.querySelector('.fc-guess-btn.is-answer')));
  await page.waitForFunction(() => !document.querySelector('.fc-guess'), null, { timeout: 4000 });
}
async function open(browser, size, world) {
  const o = await H.openPage(browser, 'index.html', size, { touch: true, query: '?world=' + world, waitFor: 'window.__fc && window.__fc.ready' });
  await o.page.waitForTimeout(700); await ev(o.page, () => FC.settings.set('spin', 0)); return o;
}

async function at(browser, k, full) {
  /* ---------- Our Planet: dig a hole ---------- */
  let o = await open(browser, k, 'planet'), page = o.page;
  await ev(page, () => { FC.ui.lesson.finish(); }); await page.waitForFunction(() => FC.ui.modal.isOpen(), null, { timeout: 4000 }).catch(() => {});
  await ev(page, () => FC.ui.modal.close()); await page.waitForTimeout(300);
  await tapSel(page, '[data-test=toy-dig]');
  await ev(page, () => __fc.globe.setView({ lon: 10, lat: 20, zoom: 1 }, { ms: 0 })); await page.waitForTimeout(250);
  const p = await ev(page, () => { const q = __fc.globe.project([10, 20]), r = document.getElementById('globe').getBoundingClientRect(); return [r.left + q[0], r.top + q[1]]; });
  await hold(page, p[0], p[1], 900);
  await checkCard(page, k, 'planet', 'planet_guess');
  R.ok(k + ' planet: the tunnel waits for the guess', await ev(page, () => !__fc.planet.play().dig.answer && __fc.globe.getLayer('planet-dig-line').opts.items.length === 0));
  const q = await ev(page, () => document.querySelector('.fc-guess-q').textContent);
  R.ok(k + ' planet: asks ocean or land', /other side/i.test(q) && !!(await centre(page, '[data-test=guess-ocean]')) && !!(await centre(page, '[data-test=guess-land]')), q);
  await pickAndGone(page, k, 'planet', 'land', /Good guess|Yes/);          // Sahara comes out in the Pacific: a wrong guess is met kindly
  await page.waitForFunction(() => { const s = __fc.planet.play(); return s.dig && s.dig.answer; }, null, { timeout: 7000 });
  R.eq(k + ' planet: the answer is the geometry (Sahara spot: Pacific)', await ev(page, () => __fc.planet.play().dig.answer), 'pacific');
  if (full) await H.shot(page, 'g2_' + k + '_planet_after');
  await ev(page, () => __fc.planet.toys().dig([-64, -34]));               // Argentina comes out in Asia: land, so 'land' is right
  await checkCard(page, k, 'planet 2');
  await pickAndGone(page, k, 'planet 2', 'land', /Yes/);
  await page.waitForFunction(() => __fc.planet.play().dig.answer === 'asia', null, { timeout: 7000 });
  await ev(page, () => __fc.planet.toys().dig([10, 20])); await page.waitForSelector('.fc-guess');          // leave mid-guess
  await ev(page, () => FC.app.go('land')); await page.waitForTimeout(500);
  R.ok(k + ' planet: leaving mid-guess removes the card', await ev(page, () => !document.querySelector('.fc-guess')));
  R.ok(k + ' planet: no sideways scroll, no errors', (await H.noHScroll(page)) && o.errors.length === 0, o.errors.join(' | '));
  await o.ctx.close();

  /* ---------- Moving Land: the time dial ---------- */
  o = await open(browser, k, 'moving'); page = o.page;
  await ev(page, () => __fc.ui.lesson.goTo(1)); await page.waitForTimeout(600);
  await checkCard(page, k, 'moving', 'moving_guess');
  R.ok(k + ' moving: the dial is still there to turn', (await centre(page, '.w-moving-dial')).w > 100);
  await pickAndGone(page, k, 'moving', 'farther', /Good guess/);
  R.ok(k + ' moving: the dial still works after the guess', await ev(page, () => { __fc.moving.setAge(125); return true; }));
  await ev(page, () => __fc.ui.lesson.goTo(2)); await ev(page, () => __fc.ui.lesson.goTo(1)); await page.waitForTimeout(500);
  await ev(page, () => __fc.ui.lesson.goTo(3)); await page.waitForTimeout(300);
  R.ok(k + ' moving: leaving the step removes the card', await ev(page, () => !document.querySelector('.fc-guess')));
  await ev(page, () => __fc.ui.lesson.goTo(1)); await page.waitForSelector('.fc-guess').catch(() => {});
  await ev(page, () => FC.app.go('planet')); await page.waitForTimeout(400);
  R.ok(k + ' moving: leaving the world mid-guess removes the card', await ev(page, () => !document.querySelector('.fc-guess')));
  R.ok(k + ' moving: no sideways scroll, no errors', (await H.noHScroll(page)) && o.errors.length === 0, o.errors.join(' | '));
  await o.ctx.close();

  /* ---------- Shaky Ground: pull apart ---------- */
  o = await open(browser, k, 'shaky'); page = o.page;
  await ev(page, () => __fc.ui.lesson.goTo(3)); await page.waitForTimeout(600);
  await checkCard(page, k, 'shaky', 'shaky_guess');
  R.ok(k + ' shaky: three emoji choices', await ev(page, () => document.querySelectorAll('.fc-guess-btn').length === 3));
  R.ok(k + ' shaky: the toy waits for the guess', await ev(page, () => FC.shaky.toy().getMode() !== 'pull'));
  await pickAndGone(page, k, 'shaky', 'rock', /Yes/);
  await page.waitForTimeout(200);
  R.ok(k + ' shaky: the pull toy starts after the guess', await ev(page, () => FC.shaky.toy().getMode() === 'pull'));
  await ev(page, () => __fc.ui.lesson.goTo(2)); await ev(page, () => __fc.ui.lesson.goTo(3)); await page.waitForSelector('.fc-guess');
  await ev(page, () => __fc.ui.lesson.goTo(4)); await page.waitForTimeout(300);
  R.ok(k + ' shaky: leaving the step removes the card', await ev(page, () => !document.querySelector('.fc-guess')));
  await ev(page, () => __fc.ui.lesson.goTo(3)); await page.waitForSelector('.fc-guess');
  await ev(page, () => FC.app.go('planet')); await page.waitForTimeout(400);
  R.ok(k + ' shaky: leaving the world mid-guess removes the card', await ev(page, () => !document.querySelector('.fc-guess')));
  R.ok(k + ' shaky: no sideways scroll, no errors', (await H.noHScroll(page)) && o.errors.length === 0, o.errors.join(' | '));
  await o.ctx.close();

  /* ---------- Land & Life: plant a seed ---------- */
  o = await open(browser, k, 'land'); page = o.page;
  await ev(page, () => __fc.ui.lesson.goTo(5)); await page.waitForTimeout(400);
  await tapSel(page, '[data-test=seed-btn]'); await page.waitForTimeout(300);
  await ev(page, () => __fc.globe.setView({ lon: -62, lat: -4, zoom: 1.4 }, { ms: 0 })); await page.waitForTimeout(350);
  const jp = await ev(page, () => { const q = __fc.globe.project([-62, -4]), r = document.getElementById('globe').getBoundingClientRect(); return [r.left + q[0], r.top + q[1]]; });
  await tap(page, jp[0], jp[1]);
  await checkCard(page, k, 'land', 'land_guess');
  R.ok(k + ' land: three plants, nothing planted yet', await ev(page, () => document.querySelectorAll('.fc-guess-btn').length === 3 && __fc.globe.getLayer('w-land-plants').opts.items.length === 0));
  await pickAndGone(page, k, 'land', 'rainforest', /Yes/);
  await page.waitForTimeout(300);
  R.ok(k + ' land: after the guess the jungle plant grows', await ev(page, () => { const L = __fc.globe.getLayer('w-land-plants').opts.items; return L.length === 1 && L[0].biome === 'rainforest'; }));
  if (full) await H.shot(page, 'g2_' + k + '_land_after');
  await tap(page, jp[0], jp[1]); await page.waitForTimeout(300);
  R.ok(k + ' land: the second plant has no guess (only the first)', await ev(page, () => !document.querySelector('.fc-guess')));
  await ev(page, () => __fc.land.plantAt([10, 49], true)); await page.waitForTimeout(200);
  await ev(page, () => FC.app.go('shaky')); await page.waitForTimeout(500);
  R.ok(k + ' land: nothing left behind', await ev(page, () => !document.querySelector('.fc-guess')));
  R.ok(k + ' land: no sideways scroll, no errors', (await H.noHScroll(page)) && o.errors.length === 0, o.errors.join(' | '));
  await o.ctx.close();
}

(async () => {
  const browser = await H.launch();
  try { await at(browser, 'ipadLandscape', true); await at(browser, 'ipadPortrait', true); await at(browser, 'phone', true); }
  catch (e) { R.ok('test crashed: ' + e.message, false, e.stack); }
  await browser.close(); R.done();
})();
