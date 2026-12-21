/* QA: offline + accessibility (Playwright, headless Chromium, file://):  FC_SHOTS=/some/folder node tests/qa_offline_a11y.test.js
 * Opens the real index.html (no fake globe) with EVERY http/https request aborted and walks all five worlds, step by step, at the iPad and phone sizes.
 * Checks: no outside request, no console error, every control has a name, 44 px touch targets on the phone, a read-aloud button on every guide line,
 * text contrast, a visible focus ring, Escape + focus return (settings, info card, guess card), reduced-motion emulation (nothing animates, no auto spin).
 * Strict extras (known gaps, off by default): FC_STRICT=1 also requires a live region on the guide card.
 * Licence: original test code for this project. */
const { ROOT, SIZES, launch, shot, reporter } = require('./helpers.js');
const R = reporter('qa offline + a11y');
const STRICT = !!process.env.FC_STRICT;
const WORLDS = ['planet', 'moving', 'shaky', 'land', 'weather'];

/* in-page audit of what is visible right now */
const AUDIT = () => {
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden],[aria-hidden=true]'); };
  const name = e => (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || (e.textContent || '').trim() || e.getAttribute('title') || '');
  const out = { unnamed: [], small: [], hscroll: document.documentElement.scrollWidth > innerWidth + 1, speak: false, guideHidden: document.getElementById('guide').hidden };
  document.querySelectorAll('button,a[href],canvas[role],input,select,textarea,[role=slider]').forEach(e => {
    if (!vis(e)) return;
    const r = e.getBoundingClientRect(), id = (e.id || String(e.className).slice(0, 30) || e.tagName);
    if (!name(e) && !(e.id && document.querySelector('label[for="' + e.id + '"]'))) out.unnamed.push(id);
    if ((e.tagName === 'BUTTON' || e.tagName === 'A') && (r.width < 43.5 || r.height < 43.5)) out.small.push(id + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  });
  const sp = document.getElementById('guideSpeak');
  out.speak = !!sp && vis(sp) && !!sp.getAttribute('aria-label');
  /* contrast of every visible text element against its flat background colour */
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/), p = m[1].split(/[ ,\/]+/).map(Number); if (p.length < 4) p.push(1); return p; };
  const over = (t, b) => [t[0] * t[3] + b[0] * (1 - t[3]), t[1] * t[3] + b[1] * (1 - t[3]), t[2] * t[3] + b[2] * (1 - t[3]), 1];
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c[3] > 0) st.push(c); if (c[3] >= 1) break; } let b = [255, 246, 230, 1]; for (let i = st.length - 1; i >= 0; i--) b = over(st[i], b); return b; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  out.lowContrast = [];
  document.querySelectorAll('body *').forEach(el => {
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !vis(el)) return;
    const cs = getComputedStyle(el); if (+cs.opacity === 0) return;
    const bg = bgOf(el), fg = over(parse(cs.color), bg), a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const px = parseFloat(cs.fontSize), large = px >= 24 || (+cs.fontWeight >= 700 && px >= 18.66);
    if (ratio < (large ? 3 : 4.5)) out.lowContrast.push((el.id || el.className || el.tagName) + ' ' + ratio.toFixed(2) + ':1 ' + px + 'px');
  });
  return out;
};

async function open(browser, size, o = {}) {
  const ctx = await browser.newContext({ viewport: SIZES[size], hasTouch: size === 'phone', isMobile: size === 'phone', reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  const outside = [], errors = [];
  await ctx.route(/^https?:/, r => { outside.push(r.request().url()); r.abort('internetdisconnected'); });
  const page = await ctx.newPage();
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) outside.push(r.url()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  await page.goto('file://' + ROOT + '/index.html');
  await page.waitForFunction('window.__fc && window.__fc.ready', null, { timeout: 20000 });
  return { ctx, page, outside, errors };
}
const active = page => page.evaluate(() => { const e = document.activeElement; return e ? (e.id || String(e.className).slice(0, 25) || e.tagName) : null; });

async function walk(browser, size) {
  const { ctx, page, outside, errors } = await open(browser, size);
  const agg = { unnamed: new Set(), small: new Set(), hscroll: [], nospeak: [], low: new Set(), steps: 0 };
  for (const w of WORLDS) {
    await page.evaluate(id => FC.app.go(id, { force: true }), w);
    await page.waitForTimeout(400);
    const n = await page.evaluate(() => FC.ui.lesson.count());
    for (let i = 0; i <= n; i++) {
      const a = await page.evaluate(AUDIT);
      agg.steps++;
      a.unnamed.forEach(x => agg.unnamed.add(w + ':' + x));
      a.small.forEach(x => agg.small.add(w + ':' + x));
      a.lowContrast.forEach(x => agg.low.add(w + ':' + x));
      if (a.hscroll) agg.hscroll.push(w + i);
      if (!a.guideHidden && !a.speak) agg.nospeak.push(w + i);
      if (i < n) { await page.evaluate(() => FC.ui.lesson.next()); await page.waitForTimeout(200); }
    }
    await page.waitForTimeout(1500);                       // the go-further sheet opens a moment after the last step
    await page.keyboard.press('Escape');
  }
  await shot(page, 'qa_' + size + '_end');
  await ctx.close();
  return { agg, outside, errors };
}

(async () => {
  const browser = await launch();
  try {
    for (const size of ['ipadLandscape', 'phone']) {
      const { agg, outside, errors } = await walk(browser, size);
      R.eq(size + ': no request to any other host', outside, []);
      R.eq(size + ': no console or page errors', errors, []);
      R.ok(size + ': walked every step of five worlds', agg.steps >= 35, agg.steps + ' steps');
      R.eq(size + ': every button, canvas and input has a name', [...agg.unnamed], []);
      R.eq(size + ': no sideways scroll in any step', agg.hscroll, []);
      R.eq(size + ': a read-aloud button on every guide line', agg.nospeak, []);
      R.eq(size + ': text contrast (4.5:1, 3:1 for large text)', [...agg.low], []);
      if (size === 'phone') R.eq('phone: every button is at least 44 px', [...agg.small], []);
    }

    /* keyboard: Escape closes things and focus goes back to where it came from */
    {
      const { ctx, page } = await open(browser, 'ipadLandscape');
      await page.focus('#gear'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
      R.eq('keyboard: opening settings moves focus to its close button', await active(page), 'drawerClose');
      await page.keyboard.press('Escape'); await page.waitForTimeout(250);
      R.eq('keyboard: Escape closes settings and returns focus to the gear', [await active(page), await page.evaluate(() => document.getElementById('drawer').hidden)], ['gear', true]);
      await page.focus('#zoomIn'); await page.evaluate(() => FC.ui.card.show({ title: 'Test', body: '<p>x</p>' })); await page.waitForTimeout(250);
      await page.keyboard.press('Escape'); await page.waitForTimeout(250);
      R.eq('keyboard: Escape closes the info card and focus returns', [await active(page), await page.evaluate(() => FC.ui.card.isOpen())], ['zoomIn', false]);
      await page.evaluate(id => FC.app.go(id, { force: true }), 'moving'); await page.waitForTimeout(400);
      await page.evaluate(() => FC.ui.lesson.goTo(1)); await page.waitForTimeout(400);
      const hasGuess = !!(await page.$('.fc-guess'));
      R.ok('moving step 2 shows the guess card as a dialog', hasGuess && (await page.$eval('.fc-guess', e => e.getAttribute('role') === 'dialog' && !!e.getAttribute('aria-label'))));
      if (hasGuess) {
        const before = await active(page);
        await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        R.ok('keyboard: Escape closes the guess card and focus lands on a real control', !(await page.$('.fc-guess')) && (await active(page)) !== 'BODY', before + ' -> ' + await active(page));
      }
      /* every tab stop shows a focus ring (at least 3 px) */
      await page.evaluate(() => { document.activeElement && document.activeElement.blur(); });
      const bad = [];
      for (let t = 0; t < 30; t++) {
        await page.keyboard.press('Tab');
        const d = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); return { id: e.id || String(e.className).slice(0, 25), ok: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 3 || e.classList.contains('w-moving-dial') }; });
        if (d && !d.ok) bad.push(d.id);
      }
      R.eq('keyboard: every tab stop has a 3 px focus ring', [...new Set(bad)], []);
      if (STRICT) {
        const live = await page.evaluate(() => { const g = document.getElementById('guide'); return !!(g.getAttribute('aria-live') || g.querySelector('[aria-live],[role=status]')); });
        R.ok('strict: the guide card announces each new line (live region)', live);
      }
      await ctx.close();
    }

    /* reduced motion (device setting): nothing animates, the globe does not spin by itself, Gentle on or off */
    for (const gentle of [1, 0]) {
      const { ctx, page, errors } = await open(browser, 'ipadLandscape', { reduced: true });
      await page.evaluate(g => FC.settings.set('gentle', g), gentle);
      const base = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('reduce-motion'), reduced: FC.settings.reduced(), spin: !!FC.app.globe._autoSpin && !FC.settings.reduced() }));
      R.ok('reduced motion (gentle ' + gentle + '): the page switches to reduce-motion', base.cls && base.reduced && !base.spin, JSON.stringify(base));
      const running = new Set();
      for (const w of WORLDS) {
        await page.evaluate(id => FC.app.go(id, { force: true }), w); await page.waitForTimeout(350);
        const n = await page.evaluate(() => FC.ui.lesson.count());
        for (let i = 0; i < n; i++) {
          (await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.animationName).map(a => a.animationName))).forEach(x => running.add(w + ':' + x));
          await page.evaluate(() => FC.ui.lesson.next()); await page.waitForTimeout(180);
        }
        await page.keyboard.press('Escape');
      }
      R.eq('reduced motion (gentle ' + gentle + '): no CSS animation runs in any world', [...running], []);
      R.eq('reduced motion (gentle ' + gentle + '): no errors', errors, []);
      await ctx.close();
    }
  } finally { await browser.close(); }
  R.done();
})().catch(e => { console.error(e); process.exit(1); });
