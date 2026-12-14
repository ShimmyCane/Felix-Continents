/* Cities layer tests (Playwright, headless Chromium, file://, real CDP touch): FC_SHOTS=<dir> node tests/cities_layer.test.js
 * Checks: nothing at zoom 1, a few names past the zoom threshold (at most 15, no overlaps), a real touch tap opens a card with the name and
 * the continent, the Cities switch in the drawer, the 'quiet' lesson setting, zero errors, at three sizes. Licence: original test code. */
const { SIZES, launch, openPage, shot, reporter } = require('./helpers.js');
const R = reporter('cities layer');

async function tap(page, x, y) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.waitForTimeout(40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(200);
}
const view = (page, lon, lat, zoom) => page.evaluate(([lo, la, z]) => window.__fc.globe.setView({ lon: lo, lat: la, zoom: z }, { ms: 0 }), [lon, lat, zoom]).then(() => page.waitForTimeout(150));
const shown = page => page.evaluate(() => { window.__fc.globe.requestRender(); return new Promise(r => setTimeout(r, 120)).then(() => { const l = window.__fc.globe.getLayer('cities'); return l ? l._shown.map(s => ({ id: s.c.id, name: s.c.name, continent: s.c.continent, x: s.x, y: s.y })) : null; }); });
const cardTitle = page => page.evaluate(() => { const c = document.getElementById('infoCard'); return c && !c.hidden ? { t: (c.querySelector('.info-title') || {}).textContent, b: c.textContent } : null; });

(async () => {
  const browser = await launch();
  for (const size of Object.keys(SIZES)) {
    const T = size + ': ';
    const { ctx, page, errors } = await openPage(browser, 'index.html', size, { touch: true, waitFor: 'window.__fc && window.__fc.ready' });
    await page.waitForTimeout(500);
    await page.evaluate(() => { window.__fc.globe.setAutoSpin(false); });
    R.ok(T + 'cities layer is installed', await page.evaluate(() => !!window.__fc.globe.getLayer('cities')));
    R.ok(T + 'setting defaults to on', await page.evaluate(() => FC.settings.S.cities === 1));
    await view(page, 10, 45, 1);
    R.eq(T + 'none shown at zoom 1', (await shown(page)).length, 0);
    await view(page, 10, 45, 3.4);
    let s = await shown(page);
    R.ok(T + 'some cities shown past the threshold (' + s.length + ')', s.length >= 2);
    R.ok(T + 'at most 15 shown', s.length <= 15);
    R.ok(T + 'dots do not sit on top of each other', s.every((a, i) => s.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > 8)));
    await shot(page, 'cities-' + size);
    // real touch tap on a city dot
    const target = s[0], box = await page.evaluate(() => { const r = document.getElementById('globe').getBoundingClientRect(); return [r.left, r.top]; });
    await tap(page, box[0] + target.x, box[1] + target.y);
    const c = await cardTitle(page);
    R.ok(T + 'tap opens a card named ' + target.name, !!c && c.t === target.name, JSON.stringify(c));
    const cname = await page.evaluate(id => FC.theme.continents[FC.data.cities.filter(x => x.id === id)[0].continent].name, target.id);
    R.ok(T + 'card names the continent (' + cname + ')', !!c && c.b.indexOf(cname) >= 0);
    await page.evaluate(() => FC.ui.card.hide());
    // switch off in settings
    await page.evaluate(() => FC.settings.set('cities', 0)); await page.waitForTimeout(100);
    R.eq(T + 'Cities off: none shown', (await shown(page)).length, 0);
    R.ok(T + 'drawer has the Cities switch', await page.evaluate(() => !!document.querySelector('.seg[data-key="cities"]')));
    await page.evaluate(() => FC.settings.set('cities', 1)); await page.waitForTimeout(100);
    R.ok(T + 'Cities on again: shown', (await shown(page)).length >= 2);
    // quiet lesson
    await page.evaluate(() => { FC.ui.lesson.quiet = () => true; }); await page.waitForTimeout(100);
    R.eq(T + 'quiet lesson: none shown', (await shown(page)).length, 0);
    await page.evaluate(() => { delete FC.ui.lesson.quiet; });
    // other continents too
    await view(page, -60, -15, 3.4); s = await shown(page);
    R.ok(T + 'South America shows names (' + s.map(x => x.name).join(', ') + ')', s.length >= 2 && s.every(x => x.continent === 'south-america' || x.continent === 'north-america'));
    R.eq(T + 'no errors', errors.length, 0, errors.join(' | '));
    R.eq(T + 'app log is clean', await page.evaluate(() => (window.__fc.errors ? window.__fc.errors().length : 0)), 0);
    await ctx.close();
  }
  await browser.close();
  R.done();
})().catch(e => { console.error(e); process.exit(1); });
