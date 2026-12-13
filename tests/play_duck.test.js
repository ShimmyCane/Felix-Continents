/* Play round, Sun Wind & Rain: guess helper (FC.ui.guess) and the rubber duck current, with real touch.
 * Run: FC_SHOTS=/tmp/claude-0/s/434304719499/scratchpad/shots/P4 node tests/play_duck.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const H = require('./helpers.js');
const R = H.reporter('play duck');
const ev = (page, f, a) => page.evaluate(f, a);

(function lint() {
  const win = {}; win.window = win; vm.runInNewContext(fs.readFileSync(path.join(H.ROOT, 'js/data/lessons/weather.js'), 'utf8'), win);
  const L = win.FC.data.lessons.weather, bad = /\b(die|died|dead|death|kill|killed|disaster|destroy|destroyed|scary|danger)\b/i;
  const strs = Object.entries(L.strings).filter(([k, v]) => typeof v === 'string').map(([k, v]) => v);
  R.ok('all new strings at most 14 words', strs.every(t => t.trim().split(/\s+/).length <= 14));
  R.ok('no forbidden words, no bare numbers', !strs.some(t => bad.test(t) || /\d{3,}/.test(t)));
  const links = fs.readFileSync(path.join(H.ROOT, 'research/05_sun_wind_rain/links.md'), 'utf8');
  R.ok('goFurther URLs in links.md', L.goFurther.every(g => links.includes(g.url)));
  const C = {}; C.window = C; vm.runInNewContext(fs.readFileSync(path.join(H.ROOT, 'js/data/currents.js'), 'utf8'), C);
  R.ok('currents file has source + CC0 and 6 loops that close', C.FC.data.currents.meta.licence === 'CC0' && C.FC.data.currents.loops.length === 6 && C.FC.data.currents.loops.every(l => l.pts[0][0] === l.pts[l.pts.length - 1][0] && l.pts[0][1] === l.pts[l.pts.length - 1][1]));
})();

async function tap(page, x, y) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await page.waitForTimeout(40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach();
}
async function tapEl(page, sel) { const r = await ev(page, s => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, h: b.height, w: b.width }; }, sel); await tap(page, r.x, r.y); return r; }

async function at(browser, size, full) {
  const { ctx, page, errors } = await H.openPage(browser, 'index.html', size, { touch: true, query: '?world=weather', waitFor: 'window.__fc && window.__fc.ready' });
  await page.waitForTimeout(700);
  // guess before the rain toy, wrong answer first
  await ev(page, () => __fc.ui.lesson.goTo(2)); await page.waitForTimeout(500);
  R.ok(size + ': guess card shown and the toy waits', await ev(page, () => !!document.querySelector('.fc-guess') && !document.querySelector('.w-weather-toy')));
  const sz = await ev(page, () => [...document.querySelectorAll('.fc-guess-btn')].map(b => b.getBoundingClientRect().height));
  R.ok(size + ': guess buttons at least 88px tall', sz.length === 2 && sz.every(h => h >= 88), sz.join(','));
  if (full) await H.shot(page, `p4_${size}_guess_rain`);
  await tapEl(page, '[data-test=guess-wind]'); await page.waitForTimeout(300);
  const note = await ev(page, () => ({ t: document.querySelector('.fc-guess-note').textContent, ans: document.querySelector('.is-answer .fc-guess-label').textContent }));
  R.ok(size + ': wrong guess shows the right answer kindly', /Good guess/.test(note.t) && note.ans === 'Far side', JSON.stringify(note));
  if (full) await H.shot(page, `p4_${size}_guess_wrong`);
  await page.waitForTimeout(1700);
  R.ok(size + ': guess gone, toy starts', await ev(page, () => !document.querySelector('.fc-guess') && !!document.querySelector('.w-weather-toy')));
  // jump to the close step
  await ev(page, () => __fc.ui.lesson.goTo(4)); await page.waitForTimeout(600);
  const b = await tapEl(page, '[data-test=duck-btn]');
  R.ok(size + ': duck button 68px', b.h >= 67 && b.w >= 67, b.w + 'x' + b.h);
  await page.waitForTimeout(300);
  R.ok(size + ': duck guess shown', await ev(page, () => !!document.querySelector('[data-test=guess-loop]')));
  await tapEl(page, '[data-test=guess-loop]'); await page.waitForTimeout(400);
  R.ok(size + ': right guess is kind too', await ev(page, () => /Yes/.test(document.querySelector('.fc-guess-note').textContent)));
  await page.waitForTimeout(1700);
  R.ok(size + ': drop mode on after the guess', await ev(page, () => FC.weatherWorld.state().dropMode));
  // tap land first (should not drop), then the sea
  await ev(page, () => __fc.globe.setView({ lon: -30, lat: 25, zoom: 1 }, { ms: 0 })); await page.waitForTimeout(300);
  const land = await ev(page, () => __fc.globe.project([-100, 40])), sea = await ev(page, () => __fc.globe.project([-45, 30]));
  if (land && land[0] > 60) { await tap(page, land[0], land[1]); await page.waitForTimeout(200); R.ok(size + ': tapping land does not drop the duck', await ev(page, () => !FC.weatherWorld.state().duck)); }
  await tap(page, sea[0], sea[1]); await page.waitForTimeout(500);
  let d = await ev(page, () => FC.weatherWorld.state().duck);
  R.ok(size + ': duck dropped by a touch in the sea', d && d.out, JSON.stringify(d));
  if (full) await H.shot(page, `p4_${size}_duck_start`);
  await page.waitForTimeout(2500);
  const d2 = await ev(page, () => FC.weatherWorld.state().duck);
  R.ok(size + ': duck moved and has a trail', d2.dist > 3 && d2.trail > 2 && d2.loop === 'North Atlantic gyre', JSON.stringify(d2));
  // faster button, then wait for the cards
  await tapEl(page, '[data-test=duck-fast]');
  await page.waitForFunction(() => FC.weatherWorld.state().cards >= 2, null, { timeout: 15000 }).catch(() => {});
  const s = await ev(page, () => FC.weatherWorld.state());
  R.ok(size + ': loop card and real-story card appear', s.cards === 2, 'cards ' + s.cards);
  if (full) await H.shot(page, `p4_${size}_duck_trail`);
  // keyboard-free alternative: new duck then Drop for me
  await tapEl(page, '[data-test=duck-again]'); await page.waitForTimeout(300);
  await tapEl(page, '[data-test=duck-random]'); await page.waitForTimeout(600);
  R.ok(size + ': drop-for-me button works', await ev(page, () => FC.weatherWorld.state().duck.out));
  R.ok(size + ': no sideways scroll', await H.noHScroll(page));
  R.eq(size + ': no console errors', errors, []);
  await ctx.close();
}

async function cleanup(browser) {
  const { ctx, page, errors } = await H.openPage(browser, 'index.html', 'ipadLandscape', { touch: true, query: '?world=planet', waitFor: 'window.__fc && window.__fc.ready' });
  for (let i = 0; i < 3; i++) {
    await ev(page, () => FC.app.go('weather')); await page.waitForTimeout(400);
    await ev(page, () => __fc.ui.lesson.goTo(4)); await page.waitForTimeout(400);
    await tapEl(page, '[data-test=duck-btn]'); await page.waitForTimeout(300);
    await ev(page, () => document.querySelector('[data-test=guess-straight]').click()); await page.waitForTimeout(1600);
    await ev(page, () => document.querySelector('[data-test=duck-random]').click()); await page.waitForTimeout(300);
    await ev(page, () => FC.app.go('planet')); await page.waitForTimeout(400);
    const n = await ev(page, () => ({ g: document.querySelectorAll('.fc-guess').length, l: !!__fc.globe.getLayer('w-weather-duck'), tray: document.getElementById('tray').children.length, st: FC.weatherWorld }));
    R.ok('cleanup round ' + (i + 1), n.g === 0 && !n.l && n.tray === 0 && !n.st, JSON.stringify(n));
  }
  // guess cancelled when leaving mid-guess
  await ev(page, () => FC.app.go('weather')); await page.waitForTimeout(400);
  await ev(page, () => __fc.ui.lesson.goTo(2)); await page.waitForTimeout(400);
  await ev(page, () => FC.app.go('planet')); await page.waitForTimeout(400);
  R.ok('leaving mid-guess removes the card', await ev(page, () => document.querySelectorAll('.fc-guess').length === 0 && document.querySelectorAll('.w-weather-toy').length === 0));
  // keys 1-3
  await ev(page, () => { window.__r = null; FC.ui.guess({ question: 'q', options: [{ id: 'a', emoji: '1', label: 'A' }, { id: 'b', emoji: '2', label: 'B' }, { id: 'c', emoji: '3', label: 'C' }], answer: 'c' }).then(r => window.__r = r); });
  await page.keyboard.press('2'); await page.waitForTimeout(1800);
  R.ok('key 2 picks B; wrong is not correct', await ev(page, () => window.__r && window.__r.choice === 'b' && window.__r.correct === false));
  R.eq('cleanup: no errors', errors, []);
  await ctx.close();
}

(async () => {
  const browser = await H.launch();
  try { await at(browser, 'ipadLandscape', true); await at(browser, 'ipadPortrait', true); await at(browser, 'phone', true); await cleanup(browser); }
  catch (e) { R.ok('test crashed: ' + e.message, false, e.stack); }
  await browser.close(); R.done();
})();
