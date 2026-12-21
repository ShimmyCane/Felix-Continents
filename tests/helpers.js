/* Shared headless-browser helpers for Felix Continents tests (Node + Playwright).
 * Usage (from any folder):  node tests/<something>.js
 * Playwright is pre-installed in the cloud container; `require('playwright')` may also work.
 * Screenshots never go into the repo: they go to FC_SHOTS (default: a "shots" folder in the OS temp dir).
 * No test here needs the network: the app has no CDN and no remote data. */
const fs = require('fs');
const os = require('os');
const path = require('path');

let pw;
try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = pw;

const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.env.FC_SHOTS || path.join(os.tmpdir(), 'fc-shots');

const SIZES = {
  ipadLandscape: { width: 1180, height: 820 },
  ipadPortrait: { width: 768, height: 1024 },
  phone: { width: 390, height: 844 }
};

async function launch() {
  return chromium.launch({ args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
}

/* Opens a repo file from file:// in a fresh context. Collects page errors and console errors into `errors`.
 * opts: { touch: bool, dpr: number, query: '?x=1', waitFor: 'window.__fc && window.__fc.ready', timeout: ms } */
async function openPage(browser, file, size, opts = {}) {
  const ctx = await browser.newContext({
    viewport: typeof size === 'string' ? SIZES[size] : size,
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch && (typeof size === 'string' ? size === 'phone' : size.width < 500),
    deviceScaleFactor: opts.dpr || 1
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  page.on('requestfailed', r => {
    const u = r.url();
    if (!u.startsWith('file://') && !u.startsWith('data:')) errors.push('requestfailed: ' + u + ' ' + (r.failure() && r.failure().errorText));
  });
  await page.goto('file://' + path.join(ROOT, file) + (opts.query || ''));
  if (opts.waitFor) await page.waitForFunction(opts.waitFor, null, { timeout: opts.timeout || 15000 });
  return { ctx, page, errors };
}

async function shot(page, name, opts = {}) {
  const dir = opts.dir || SHOTS;
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name.endsWith('.png') ? name : name + '.png');
  await page.screenshot({ path: file, fullPage: !!opts.fullPage });
  return file;
}

/* true when the page does not scroll sideways */
async function noHScroll(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
}

/* Two-finger pinch with real touch events (needs a context made with touch: true). scale > 1 spreads the fingers. */
async function pinch(page, cx, cy, fromGap, toGap, steps = 12) {
  const cdp = await page.context().newCDPSession(page);
  const pts = gap => [{ x: cx - gap / 2, y: cy, id: 1 }, { x: cx + gap / 2, y: cy, id: 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(fromGap) });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(fromGap + (toGap - fromGap) * i / steps) });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/* One-finger drag with real touch events. */
async function touchDrag(page, x0, y0, x1, y1, steps = 12) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps, id: 1 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/* One-finger tap with real touch events. press = ms the finger stays down; settle = ms to wait afterwards. */
async function tap(page, x, y, o = {}) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    await page.waitForTimeout(o.press == null ? 40 : o.press);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally { await cdp.detach(); }
  if (o.settle) await page.waitForTimeout(o.settle);
}

/* Finger held down for `ms` (optionally wiggling sideways), then lifted. */
async function hold(page, x, y, ms, jiggle) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    if (jiggle) for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 8, y, id: 1 }] }); await page.waitForTimeout(40); }
    await page.waitForTimeout(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally { await cdp.detach(); }
}

/* Collects page errors and console errors of a page into the returned array (openPage already does this for its own page). */
function collectErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  return errors;
}

/* Polls `fn` (page-side string or function) until it is truthy. Resolves true, or false after `timeout` ms (never throws),
 * so the assertion that follows reports the failure. Use instead of a fixed sleep before an assertion. */
async function until(page, fn, arg, timeout = 20000) {
  try { await page.waitForFunction(fn, arg, { timeout, polling: 50 }); return true; } catch (e) { return false; }
}

/* tiny assertion reporter: collects results, prints a summary, exits non-zero on failure */
function reporter(title) {
  const rows = [];
  return {
    ok(name, cond, detail = '') { rows.push({ name, pass: !!cond, detail }); },
    eq(name, got, want) { rows.push({ name, pass: JSON.stringify(got) === JSON.stringify(want), detail: 'got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want) }); },
    done() {
      const bad = rows.filter(r => !r.pass);
      console.log('\n== ' + title + ' ==');
      rows.forEach(r => console.log((r.pass ? 'PASS ' : 'FAIL ') + r.name + (r.pass ? '' : '  -> ' + r.detail)));
      console.log(`${rows.length - bad.length}/${rows.length} passed`);
      if (bad.length) process.exitCode = 1;
      return bad.length === 0;
    }
  };
}

module.exports = { ROOT, SHOTS, SIZES, launch, openPage, shot, noHScroll, pinch, touchDrag, tap, hold, collectErrors, until, reporter };
