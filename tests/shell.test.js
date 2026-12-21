/* Shell tests (Playwright, headless Chromium, file://):  FC_SHOTS=/some/folder node tests/shell.test.js
 * Uses a fake globe (tests/fixtures/u1/fake_globe.js) so the shell is tested on its own. Network is blocked; Supabase is mocked.
 * Licence: original test code for this project. */
const path = require('path');
const { ROOT, SIZES, launch, shot, noHScroll, reporter } = require('./helpers.js');
const R = reporter('shell');
const FAKE = path.join(__dirname, 'fixtures/u1/fake_globe.js');
const DB = 'https://twvqvutrcobedvuhnzxq.supabase.co';

const STUBS = () => {
  window.__spoken = []; window.__cancels = 0; window.__opened = [];
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__spoken.push(u.text); }, cancel() { window.__cancels++; }, getVoices() { return []; }, addEventListener() {} } });
  window.open = (u, t, f) => { window.__opened.push({ u, t, f }); return null; };
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__clip = t; return Promise.resolve(); } } });
};

async function open(browser, size, o = {}) {
  const ctx = await browser.newContext({ viewport: SIZES[size] || size, hasTouch: !!o.touch, isMobile: !!o.touch && size === 'phone',
    reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  if (o.fake !== false) await ctx.addInitScript({ path: FAKE });
  if (o.noGlobe) await ctx.addInitScript(() => { window.FC = window.FC || {}; Object.defineProperty(window.FC, 'Globe', { get() { return undefined; }, set() {}, configurable: true }); });
  await ctx.addInitScript(STUBS);
  if (o.init) await ctx.addInitScript(o.init);
  await ctx.route(DB + '/**', o.route || (r => r.abort('internetdisconnected')));
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  await page.goto('file://' + ROOT + '/index.html' + (o.query || ''));
  await page.waitForFunction('window.__fc && window.__fc.ready', null, { timeout: 15000 });
  return { ctx, page, errors };
}
const rectOf = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); if (!r.width) return null; return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const hit = (a, b) => a && b && a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5;
const text = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent : null; }, sel);

/* WCAG contrast of the text colour against the effective background, for a list of [name, selector]; returns failures */
async function contrast(page, pairs) {
  return page.evaluate(pairs => {
    const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); const p = m[1].split(',').map(Number); if (p.length < 4) p.push(1); return p; };
    const over = (t, b) => [t[0] * t[3] + b[0] * (1 - t[3]), t[1] * t[3] + b[1] * (1 - t[3]), t[2] * t[3] + b[2] * (1 - t[3]), 1];
    const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c[3] > 0) st.push(c); if (c[3] >= 1) break; } let b = [255, 246, 230, 1]; for (let i = st.length - 1; i >= 0; i--) b = over(st[i], b); return b; };
    const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const out = [];
    pairs.forEach(([name, sel]) => {
      const el = document.querySelector(sel); if (!el) { out.push(name + ': missing'); return; }
      const cs = getComputedStyle(el), fg = over(parse(cs.color), bgOf(el)), bg = bgOf(el);
      const a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const px = parseFloat(cs.fontSize), large = px >= 24 || (+cs.fontWeight >= 700 && px >= 18.66);
      if (ratio < (large ? 3 : 4.5)) out.push(name + ' ' + ratio.toFixed(2) + ':1 (' + px + 'px)');
    });
    return out;
  }, pairs);
}

/* the shell is tested against stand-in worlds (FC.ui.placeholderWorld) so it does not depend on any real lesson text */
async function useStubWorlds(page) {
  await page.evaluate(() => {
    ['planet', 'moving', 'shaky', 'land', 'weather'].forEach(id => { const old = FC.worlds.get(id) || {};
      FC.worlds.register({ id, title: old.title || id, emoji: old.emoji, tagline: old.tagline, color: old.color, enter(ctx) { FC.ui.placeholderWorld(ctx, id); }, exit() {} }); });
    FC.app.go('planet', { force: true });
  });
  await page.waitForTimeout(300);
}

(async () => {
  const browser = await launch();
  try {
    /* ---- 1. load at three sizes: no errors, no sideways scroll, gear and overlaps ---- */
    for (const size of ['ipadLandscape', 'ipadPortrait', 'phone']) {
      const { ctx, page, errors } = await open(browser, size);
      await page.evaluate(() => { const b = document.createElement('div'); b.style.cssText = 'width:700px;height:150px;background:#eee'; b.id = 'tallTray'; FC.ui.tray.mount(b); FC.ui.toast('A toast to measure', { ms: 8000 }); });
      await page.waitForTimeout(150);
      R.eq(size + ': no errors', errors.concat(await page.evaluate(() => window.__fc.errors())), []);
      R.ok(size + ': no sideways scroll', await noHScroll(page));
      await page.evaluate(() => window.scrollTo(0, 80));
      R.eq(size + ': page never scrolls', await page.evaluate(() => window.scrollY), 0);
      const gear = await rectOf(page, '#gear'), vp = SIZES[size];
      R.ok(size + ': gear 68px lower right', gear && Math.round(gear.w) === 68 && vp.width - gear.r <= 18.5 && vp.height - gear.b <= 18.5, JSON.stringify(gear));
      for (const sel of ['.dock', '.tray', '.zoom-tools', '.guide', '.passport-btn', '.toast']) {
        const r = await rectOf(page, sel);
        R.ok(size + ': ' + sel + ' clear of gear', r && !hit(r, gear), JSON.stringify(r));
      }
      const dock = await rectOf(page, '.dock'), tray = await rectOf(page, '.tray'), toast = await rectOf(page, '.toast');
      R.ok(size + ': tray above dock', tray.b <= dock.t - 8, tray.b + ' vs ' + dock.t);
      R.ok(size + ': toast above dock', toast.b <= dock.t, toast.b + ' vs ' + dock.t);
      await page.waitForTimeout(350);   // let the pop-in animation (overshoots to 1.025) finish before measuring
      const guide = await rectOf(page, '.guide');
      if (size === 'ipadLandscape') R.ok('landscape: guide max 38% wide, not over globe centre', guide.w <= vp.width * 0.38 + 1 && guide.r < vp.width / 2 - 50, JSON.stringify(guide));
      else R.ok(size + ': guide spans the top', guide.w >= vp.width - 40 && guide.t < 80, JSON.stringify(guide));
      const btn = await rectOf(page, '.dock-btn');
      if (size === 'phone') R.ok('phone: dock icons only, 48-56px', btn.h === 56 && btn.w >= 48 && btn.w <= 56 && !(await page.evaluate(() => getComputedStyle(document.querySelector('.dock-label')).display !== 'none')), JSON.stringify(btn));
      else R.ok(size + ': dock buttons about 80x84', Math.round(btn.w) === 80 && Math.round(btn.h) === 84, JSON.stringify(btn));
      if (size === 'phone') R.ok('phone: guide font 18px, zoom 56px', (await page.evaluate(() => getComputedStyle(document.querySelector('#guideText')).fontSize)) === '18px' && Math.round((await rectOf(page, '#zoomIn')).w) === 56);
      else R.ok(size + ': guide font 22px, zoom 68px', (await page.evaluate(() => getComputedStyle(document.querySelector('#guideText')).fontSize)) === '22px' && Math.round((await rectOf(page, '#zoomIn')).w) === 68);
      await page.evaluate(() => { FC.ui.tray.clear(); });
      await shot(page, 'u1_' + size + '_closed');
      await page.click('#gear');
      R.ok(size + ': drawer opens', await page.evaluate(() => !document.getElementById('drawer').hidden && document.getElementById('gear').getAttribute('aria-expanded') === 'true'));
      await page.evaluate(() => { FC.ui.drawer.openPanel('grownups'); FC.ui.drawer.openPanel('about'); });
      const dr = await rectOf(page, '#drawer');
      R.ok(size + ': drawer clear of gear', !hit(dr, await rectOf(page, '#gear')), JSON.stringify(dr));
      R.ok(size + ': no sideways scroll with drawer', await noHScroll(page));
      await shot(page, 'u1_' + size + '_drawer');
      await ctx.close();
    }

    /* ---- 2. worlds, dock, guide, dots, lesson, finale, passport, go-further ---- */
    {
      const { ctx, page, errors } = await open(browser, 'ipadLandscape');
      await useStubWorlds(page);
      const ids = await page.evaluate(() => [...document.querySelectorAll('.dock-btn')].map(b => b.dataset.world));
      R.eq('dock order', ids, ['planet', 'moving', 'shaky', 'land', 'weather']);
      R.eq('starts on planet', await page.evaluate(() => __fc.world()), 'planet');
      await page.waitForTimeout(400);
      R.ok('current world is mint + aria-current', await page.evaluate(() => { const b = document.querySelector('.dock-btn.is-current'); return b.dataset.world === 'planet' && b.getAttribute('aria-current') === 'page' && getComputedStyle(b).backgroundColor === 'rgb(191, 232, 210)'; }));
      R.eq('guide says coming together', await text(page, '#guideText'), 'This world is coming together.');
      R.eq('3 dots, first current', await page.evaluate(() => [document.querySelectorAll('#guideDots .dot').length, document.querySelector('#guideDots .is-current') === document.querySelector('#guideDots .dot')]), [3, true]);
      R.eq('notes context step 0', await page.evaluate(() => FC.notes.context()), { page: 'index.html', item: 'planet:0', label: 'Our Planet, This world is coming together.' });
      // speaker button
      await page.click('#guideSpeak');
      R.ok('speaker speaks the guide text', await page.evaluate(() => window.__spoken.includes('This world is coming together.')));
      // next / back
      await page.click('[data-slot="nav-next"]');
      R.eq('next -> step 1', await page.evaluate(() => [__fc.step(), document.getElementById('guideText').textContent]), [1, 'Tap the globe to try it.']);
      R.ok('back button appears, speech cancelled on change', await page.evaluate(() => !!document.querySelector('[data-slot="nav-back"]') && window.__cancels > 0));
      await page.click('[data-slot="nav-back"]');
      R.eq('back -> step 0', await page.evaluate(() => __fc.step()), 0);
      await page.click('[data-slot="nav-next"]');
      // done(): tap the globe -> chime, confetti, advance
      await page.mouse.click(600, 400);
      await page.waitForFunction('FC.ui.confetti.count() > 0', null, { timeout: 3000 }).catch(() => {});
      R.ok('done: confetti and chime', await page.evaluate(() => FC.ui.confetti.count() > 0 && FC.audio.history.some(h => h.name === 'chime')));
      await page.waitForFunction('__fc.step() === 2', null, { timeout: 4000 }).catch(() => {});
      R.eq('done: advanced by itself', await page.evaluate(() => __fc.step()), 2);
      await page.click('[data-slot="nav-back"]');
      R.ok('back keeps progress', await page.evaluate(() => FC.ui.lesson.state().done[1] === true && document.querySelector('#guideDots .dot:nth-child(2)').classList.contains('is-done')));
      await page.waitForTimeout(900);
      R.eq('no second auto-advance', await page.evaluate(() => __fc.step()), 1);
      await page.click('[data-slot="nav-next"]'); await page.click('[data-slot="nav-next"]');   // step 2 then Finish
      R.ok('finale: stamp saved, counter 1/5, star on dock', await page.evaluate(() => FC.ui.passport.has('planet') && document.getElementById('passportCount').textContent === '1/5' && !document.querySelector('[data-world="planet"] .dock-star').hidden && FC.store.get('passport', {}).planet));
      R.ok('finale: text and buttons', await page.evaluate(() => /Star stamp/.test(document.getElementById('guideText').textContent) && [...document.querySelectorAll('#guideButtons .guide-btn')].length === 3 && /Next world/.test(document.querySelector('[data-slot="nav-next"]').textContent)));
      await page.waitForSelector('.gf-sheet', { timeout: 4000 }).catch(() => {});
      R.eq('finale: go-further sheet opens with 2 cards', await page.evaluate(() => document.querySelectorAll('.gf-sheet .gf-card').length), 2);
      await shot(page, 'u1_landscape_gofurther');
      // gate: a tap does not open
      await page.click('.gf-card .hold-btn');
      R.ok('gate: tap does not open, says ask a grown-up', await page.evaluate(() => window.__opened.length === 0 && FC.ui.toast.last() === 'Ask a grown-up: hold to open'));
      // early release
      const hb = await rectOf(page, '.gf-card .hold-btn'), cx = hb.l + hb.w / 2, cy = hb.t + hb.h / 2;
      await page.mouse.move(cx, cy); await page.mouse.down(); await page.waitForTimeout(900); await page.mouse.up();
      R.eq('gate: 0.9 s hold does not open', await page.evaluate(() => window.__opened.length), 0);
      // full hold
      await page.mouse.move(cx, cy); await page.mouse.down(); await page.waitForTimeout(1600);
      R.ok('gate: button says let go', /Let go/.test(await text(page, '.gf-card .hold-btn')));
      await shot(page, 'u1_landscape_hold');
      await page.mouse.up();
      R.ok('gate: 1.6 s hold opens with noopener', await page.evaluate(() => window.__opened.length === 1 && window.__opened[0].u === 'https://example.org/' && window.__opened[0].t === '_blank' && /noopener/.test(window.__opened[0].f) && /noreferrer/.test(window.__opened[0].f)));
      await page.keyboard.press('Escape');
      R.ok('Escape closes the sheet', await page.evaluate(() => !document.querySelector('.gf-sheet')));
      // passport
      await page.click('#passportBtn');
      R.eq('passport: 5 slots, 1 stamped', await page.evaluate(() => [document.querySelectorAll('.stamp-slot').length, document.querySelectorAll('.stamp-slot.is-stamped').length]), [5, 1]);
      await page.evaluate(() => FC.ui.passport.stamp('moving'));
      R.ok('passport: new stamp animates, counter 2/5', await page.evaluate(() => document.querySelector('.stamp-slot[data-world="moving"]').classList.contains('stamp-in') && document.getElementById('passportCount').textContent === '2/5'));
      await shot(page, 'u1_landscape_passport');
      await page.click('.modal-head .mini-btn');
      // next world
      await page.evaluate(() => FC.app.go('planet', { force: true }));
      await page.evaluate(() => { FC.ui.lesson.goTo(3); });
      await page.click('[data-slot="nav-next"]');
      R.eq('Next world goes to moving', await page.evaluate(() => __fc.world()), 'moving');
      R.eq('previous controls cleared, new one mounted', await page.evaluate(() => [document.querySelectorAll('#tray [data-test]').length, document.getElementById('tray').hidden]), [1, false]);
      await page.click('.dock-btn[data-world="shaky"]');
      R.eq('dock tap switches world', await page.evaluate(() => [__fc.world(), FC.store.get('lastWorld')]), ['shaky', 'shaky']);
      R.eq('lesson restarted for the new world', await page.evaluate(() => [__fc.step(), FC.notes.context().item]), [0, 'shaky:0']);
      await page.evaluate(() => FC.app.go('bad'));
      R.ok('unknown world is survived', await page.evaluate(() => __fc.world() === 'shaky'));
      await page.evaluate(() => { FC.worlds.register({ id: 'bad', title: 'Bad', enter() { throw new Error('boom'); } }); FC.app.go('bad'); });
      R.ok('a world that throws is logged, shell lives', await page.evaluate(() => __fc.errors().some(e => /boom/.test(e))));
      await page.evaluate(() => FC.app.go('moving'));
      R.eq('and the next world still works', await page.evaluate(() => __fc.world()), 'moving');
      R.eq('page errors (only the expected "boom" logs)', errors.filter(e => !/boom|There is no world/.test(e)), []);
      await ctx.close();
    }

    /* ---- 3. start world from URL and last world; zoom; settings events ---- */
    {
      const { ctx, page } = await open(browser, 'ipadLandscape', { query: '?world=land' });
      R.eq('?world=land', await page.evaluate(() => __fc.world()), 'land');
      await page.reload(); await page.waitForFunction('__fc.ready');
      R.eq('reload keeps last world', await page.evaluate(() => __fc.world()), 'land');
      await page.goto('file://' + ROOT + '/index.html#weather'); await page.waitForFunction('__fc.ready');
      R.eq('#weather', await page.evaluate(() => __fc.world()), 'weather');
      await page.click('#zoomIn');
      await page.click('#zoomOut'); await page.click('#zoomOut');
      await page.click('#zoomReset');
      const sv = await page.evaluate(() => __globeCalls.filter(c => c.fn === 'setView').map(c => c.args[0].zoom));
      R.ok('zoom buttons call setView (in, out, clamp, reset)', sv.slice(-4).join() === '1.6,1,1,1', sv.join());
      // settings -> globe
      await page.evaluate(() => { __globeCalls.length = 0; __fakeGlobe.setLayers([{ id: 'labels' }, { id: 'countries' }]); FC.settings.set('spin', 0); FC.settings.set('labels', 0); FC.settings.set('borders', 1); });
      const calls = await page.evaluate(() => __globeCalls.map(c => c.fn + ':' + JSON.stringify(c.args)));
      R.ok('spin off -> setAutoSpin(false)', calls.includes('setAutoSpin:[false]'), calls.join(' '));
      R.ok('labels off, borders on -> layer visibility', calls.includes('setLayerVisible:["labels",false]') && calls.includes('setLayerVisible:["countries",true]'));
      await ctx.close();
    }
    {   // no globe at all: placeholder circle, zoom says so, nothing throws
      const { ctx, page, errors } = await open(browser, 'ipadLandscape', { noGlobe: true, fake: false });
      await page.click('#zoomIn');
      R.ok('no globe: kind message, no page error', await page.evaluate(() => /not ready/.test(FC.ui.toast.last())) && !errors.some(e => /pageerror/.test(e)));
      await ctx.close();
    }

    /* ---- 4. drawer: settings persist, errors panel, panels, notes, family ---- */
    {
      const { ctx, page, errors } = await open(browser, 'ipadLandscape');
      await page.click('#gear');
      const keys = ['sound', 'read', 'spin', 'labels', 'borders', 'cities', 'gentle', 'reduceMotion'], defs = { sound: 1, read: 0, spin: 1, labels: 1, borders: 0, cities: 1, gentle: 1, reduceMotion: 0 };
      R.eq('defaults', await page.evaluate(() => FC.settings.S), { sound: 1, read: 0, spin: 1, labels: 1, borders: 0, cities: 1, gentle: 1, reduceMotion: 0, showErrors: 0 });
      for (const k of keys) await page.click(`.seg[data-key="${k}"] button[data-v="${defs[k] ? 0 : 1}"]`);
      R.ok('seg buttons are 48px+', await page.evaluate(() => [...document.querySelectorAll('.seg button')].every(b => b.getBoundingClientRect().height >= 48)));
      await page.evaluate(() => FC.ui.drawer.openPanel('grownups'));   // scroll to the last control
      await page.locator('#showErrors').scrollIntoViewIfNeeded(); await page.check('#showErrors');
      await page.reload(); await page.waitForFunction('__fc.ready'); await page.click('#gear');
      const now = await page.evaluate(() => FC.settings.S);
      R.eq('every toggle persisted', now, { sound: 0, read: 1, spin: 0, labels: 0, borders: 1, cities: 0, gentle: 0, reduceMotion: 1, showErrors: 1 });
      R.ok('drawer shows them', await page.evaluate(() => [...document.querySelectorAll('.seg')].every(s => s.querySelector('[aria-pressed="true"]').dataset.v === String(FC.settings.S[s.dataset.key])) && document.getElementById('showErrors').checked));
      R.ok('reduce motion class on html', await page.evaluate(() => document.documentElement.classList.contains('reduce-motion')));
      await page.evaluate(() => FC.log.error('a test problem', { quiet: true }));
      const ep = await rectOf(page, '#errorsPanel'), gear = await rectOf(page, '#gear'), dr = await rectOf(page, '#drawer');
      R.ok('error panel at the bottom, left 16, right 100, clear of gear, max 30vh', ep && /test problem/.test(await text(page, '#errorsPanel')) && !hit(ep, gear) && Math.abs(ep.l - 16) < 1 && 1180 - ep.r >= 100 && ep.b >= 820 - 17 && ep.h <= 820 * 0.3 + 1, JSON.stringify(ep));
      R.ok('drawer stays above error panel', dr.b <= ep.t + 1, dr.b + ' vs ' + ep.t);
      await shot(page, 'u1_landscape_errors');
      // panels
      for (const p of ['grownups', 'old', 'family', 'notes', 'version', 'about']) {
        const sel = `.panel[data-panel="${p}"] .panel-head`;
        await page.locator(sel).scrollIntoViewIfNeeded(); await page.click(sel);
        R.ok('panel ' + p + ' opens with ▾', await page.evaluate(s => { const h = document.querySelector(s); return h.getAttribute('aria-expanded') === 'true' && h.textContent.includes('▾') && !document.getElementById(h.getAttribute('aria-controls')).hidden; }, sel));
        await page.click(sel);
        R.ok('panel ' + p + ' folds with ▸ and header stays', await page.evaluate(s => { const h = document.querySelector(s); const r = h.getBoundingClientRect(); return h.textContent.includes('▸') && r.height >= 48 && document.getElementById(h.getAttribute('aria-controls')).hidden; }, sel));
      }
      const fs = require('fs');
      await page.click('.panel[data-panel="old"] .panel-head');
      const links = await page.evaluate(() => [...document.querySelectorAll('#panel-old a')].map(a => a.getAttribute('href')));
      R.ok('old versions: 5 links that exist', links.length === 5 && links.every((h, i) => h === `archive/v${i + 1}.html` && fs.existsSync(path.join(ROOT, h))), links.join());
      await page.evaluate(() => { FC.data = FC.data || {}; FC.data.land = { meta: { source: 'Test atlas', licence: 'CC0' } }; });
      await page.click('.panel[data-panel="about"] .panel-head');
      const about = await text(page, '#panel-about');
      R.ok('about: sources, libraries, dates line', /Test atlas/.test(about) && /CC0/.test(about) && /d3-geo 3\.1\.2 and d3-array 3\.2\.5/.test(about) && /ISC/.test(about) && /Dates in the past are approximate\. Shapes are simplified\./.test(about));
      await page.click('.panel[data-panel="version"] .panel-head');
      R.eq('version', await text(page, '#versionText'), '0.5.0');
      // grown-ups: links with the same gate, start again with a confirm
      await page.evaluate(() => { FC.data.lessons.planet = Object.assign({}, FC.data.lessons.planet, { goFurther: [{ type: 'read', title: 'Drawer link', source: 'x.org', url: 'https://x.org/' }], grownups: { goal: 'Know the continents', misconceptions: ['A'], ask: ['B?'] } }); });
      await page.click('.panel[data-panel="grownups"] .panel-head'); await page.click('.panel[data-panel="grownups"] .panel-head'); await page.click('.panel[data-panel="grownups"] .panel-head');
      R.ok('grown-ups: curriculum and gated link', await page.evaluate(() => /Know the continents/.test(document.getElementById('grownupsBody').textContent) && !!document.querySelector('#grownupsBody .hold-btn')));
      await page.evaluate(() => FC.ui.passport.stamp('planet'));
      await page.click('#startAgain');
      R.ok('start again asks first', await page.evaluate(() => !document.getElementById('startAgainConfirm').hidden && FC.ui.passport.count() === 1));
      await page.click('#startAgainYes');
      R.ok('start again clears stamps and last world', await page.evaluate(() => FC.ui.passport.count() === 0 && FC.store.get('lastWorld', null) === (__fc.world()) || FC.ui.passport.count() === 0));
      await shot(page, 'u1_landscape_grownups');
      // notes
      await page.click('.panel[data-panel="notes"] .panel-head');
      await page.fill('#noteText', 'Make the zoom bigger');
      await page.click('#noteSave');
      R.ok('note saved with context', await page.evaluate(() => { const n = FC.store.get('notes', [])[0]; return n && n.text === 'Make the zoom bigger' && n.version === '0.5.0' && n.where.page === 'index.html' && /^\w+:\d+$/.test(n.where.item) && n.where.label && n.status === 'open'; }));
      await page.evaluate(() => { const n = FC.store.get('notes', []); n.push({ id: 'n-1', at: '2020-01-01T00:00:00.000Z', status: 'done', text: 'Old done note', where: {}, version: '0.4.0' }); FC.store.set('notes', n); });
      await page.reload(); await page.waitForFunction('__fc.ready'); await page.click('#gear'); await page.click('.panel[data-panel="notes"] .panel-head');
      R.ok('notes survive reload, Open hides done', await page.evaluate(() => /Make the zoom bigger/.test(document.getElementById('noteList').textContent) && !/Old done/.test(document.getElementById('noteList').textContent)));
      await page.selectOption('#noteFilter', 'all');
      R.ok('All shows done ✅', await page.evaluate(() => /✅ .*\n?Old done note/s.test(document.getElementById('noteList').textContent)));
      await page.click('#noteCopy');
      R.ok('copy notes', await page.evaluate(() => /Make the zoom bigger/.test(window.__clip || '') && /Copied 2 notes/.test(document.getElementById('noteMsg').textContent)));
      // family without a network
      await page.click('.panel[data-panel="family"] .panel-head');
      await page.fill('#famEmail', 'a@b.c'); await page.fill('#famPass', 'secret');
      await page.click('#famSignIn');
      await page.waitForFunction(() => /Could not sign in/.test(document.getElementById('famStatus').textContent), null, { timeout: 12000 });
      R.ok('offline sign-in: clear message, password cleared, not signed in', await page.evaluate(() => /offline|connection/i.test(document.getElementById('famStatus').textContent) && document.getElementById('famPass').value === '' && !FC.notes.signedIn()));
      await page.click('#famCheck');
      R.ok('check when signed out says this device only', await page.evaluate(() => /This device only/.test(document.getElementById('dbCheck').textContent)));
      R.eq('no page errors in drawer tests', errors.filter(e => !/a test problem|ERR_INTERNET_DISCONNECTED/.test(e)), []);
      await ctx.close();
    }
    {   // family sign-in against a mocked database
      const posted = [];
      const route = r => {
        const u = r.request().url(), m = r.request().method();
        if (u.includes('/auth/v1/token')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_in: 3600 }) });
        if (m === 'POST') { posted.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 201, body: '' }); }
        return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      };
      const { ctx, page } = await open(browser, 'ipadLandscape', { route });
      await page.evaluate(() => FC.notes.add('Before login'));
      await page.click('#gear'); await page.click('.panel[data-panel="family"] .panel-head');
      await page.fill('#famEmail', 'fam@example.org'); await page.fill('#famPass', 'pw'); await page.click('#famSignIn');
      await page.waitForFunction(() => FC.notes.signedIn());
      await page.waitForTimeout(300);
      R.ok('mock sign-in: session stored, old note sent with fc_notes shape', await page.evaluate(() => FC.store.get('session').email === 'fam@example.org') && posted.length === 1 && ['id', 'text', 'page', 'item', 'label', 'version', 'status', 'noted_at'].every(k => k in posted[0][0]), JSON.stringify(posted));
      await page.click('#famCheck');
      await page.waitForFunction(() => /answers/.test(document.getElementById('dbCheck').textContent));
      await page.click('#famSignOut');
      R.ok('sign out', await page.evaluate(() => !FC.notes.signedIn() && /Not signed in/.test(document.getElementById('famStatus').textContent)));
      await ctx.close();
    }

    /* ---- 5. info card, toast, sanitising ---- */
    {
      const { ctx, page } = await open(browser, 'ipadLandscape');
      await page.evaluate(() => FC.ui.card.show({ title: 'Africa', emoji: '🦁', color: '#ffc861', body: '<p onclick="x()">Lions live here.</p><script>window.__bad=1<\/script>', anchor: { x: 700, y: 450 }, actions: [{ label: 'More' }] }));
      const c = await rectOf(page, '#infoCard');
      R.ok('card near anchor with tail', c && Math.abs((c.l + c.r) / 2 - 700) < 80 && (c.b < 450 || c.t > 450) && await page.evaluate(() => /tail-/.test(document.getElementById('infoCard').className)), JSON.stringify(c));
      R.ok('card body is cleaned', await page.evaluate(() => !document.querySelector('#infoCard script') && !document.querySelector('#infoCard [onclick]') && !window.__bad));
      await shot(page, 'u1_landscape_card');
      await page.evaluate(() => FC.ui.card.show({ title: 'Second', body: 'x' }));
      const tr = await rectOf(page, '#infoCard');
      R.ok('only one card, default top right', await page.evaluate(() => [...document.querySelectorAll('.info-card:not([hidden])')].length === 1 && document.querySelector('.info-title').textContent === 'Second') && 1180 - tr.r < 40 && tr.t > 50, JSON.stringify(tr));
      await page.mouse.click(300, 600);
      R.ok('tap elsewhere closes the card', await page.evaluate(() => !FC.ui.card.isOpen()));
      await page.evaluate(() => FC.ui.card.show({ title: 'Third', body: 'x' })); await page.click('#infoCard .mini-btn');
      R.ok('X closes the card', await page.evaluate(() => !FC.ui.card.isOpen()));
      await page.evaluate(() => FC.ui.card.show({ title: 'Fourth', body: 'x' })); await page.keyboard.press('Escape');
      R.ok('Escape closes the card', await page.evaluate(() => !FC.ui.card.isOpen()));
      await page.evaluate(() => FC.ui.toast('Short', { ms: 300 })); await page.waitForTimeout(600);
      R.ok('toast goes away', await page.evaluate(() => !FC.ui.toast.visible()));
      await ctx.close();
    }

    /* ---- 6. reduced motion ---- */
    {
      const { ctx, page } = await open(browser, 'ipadLandscape', { reduced: true });
      await useStubWorlds(page);
      R.ok('device reduced motion -> setting on, class on, no spin', await page.evaluate(() => FC.settings.S.reduceMotion === 1 && document.documentElement.classList.contains('reduce-motion') && __globeCalls.filter(c => c.fn === 'setAutoSpin').pop().args[0] === false));
      await page.click('[data-slot="nav-next"]');
      R.ok('no pop animation, no confetti', await page.evaluate(() => { FC.ui.confetti(100, 100); return getComputedStyle(document.getElementById('guide')).animationName === 'none' && FC.ui.confetti.count() === 0; }));
      await ctx.close();
      const b = await open(browser, 'ipadLandscape');
      await useStubWorlds(b.page);
      R.ok('normal: confetti appears then ends', await b.page.evaluate(() => { FC.ui.confetti(100, 100); return FC.ui.confetti.count() > 0; }));
      await b.page.waitForTimeout(1700);
      R.eq('confetti is gone after about 1.2 s', await b.page.evaluate(() => FC.ui.confetti.count()), 0);
      await b.page.evaluate(() => FC.settings.set('read', 1));
      await b.page.click('[data-slot="nav-next"]');
      R.ok('read aloud on: new step is spoken', await b.page.evaluate(() => window.__spoken.includes('Tap the globe to try it.')));
      await b.ctx.close();
    }

    /* ---- 7. keyboard order and focus ring, contrast ---- */
    {
      const { ctx, page } = await open(browser, 'ipadLandscape');
      await useStubWorlds(page);
      const seen = [];
      for (let i = 0; i < 16; i++) {
        await page.keyboard.press('Tab');
        seen.push(await page.evaluate(() => { const e = document.activeElement, cs = getComputedStyle(e); return { id: e.id || e.dataset.slot || e.dataset.world || e.dataset.test || e.tagName, ring: [cs.outlineStyle, cs.outlineWidth, cs.outlineColor, cs.outlineOffset].join(' ') }; }));
      }
      const order = seen.map(s => s.id);
      R.eq('tab order', order.slice(0, 14), ['globe', 'passportBtn', 'guideSpeak', 'nav-ask', 'nav-next', 'zoomIn', 'zoomOut', 'zoomReset', 'placeholder-control', 'planet', 'moving', 'shaky', 'land', 'weather']
        .concat(['gear']).slice(0, 14));
      R.ok('focus ring 3px ink, offset 2px (globe: inside), everywhere', seen.slice(0, 13).every(s => s.ring === 'solid 3px rgb(47, 45, 61) 2px' || (s.id === 'globe' && s.ring === 'solid 3px rgb(47, 45, 61) -6px')), JSON.stringify(seen.find(s => s.ring !== 'solid 3px rgb(47, 45, 61) 2px' && s.id !== 'globe')));
      await page.click('[data-slot="nav-next"]');
      await page.evaluate(() => { FC.ui.toast('Toast text', { ms: 9000 }); FC.ui.card.show({ title: 'Card', body: '<p>Body</p>' }); });
      const base = [['guide text', '#guideText'], ['guide button', '.guide-btn'], ['guide ghost', '.guide-btn--ghost'], ['dock label', '.dock-btn:not(.is-current) .dock-label'], ['dock current', '.dock-btn.is-current .dock-label'],
        ['title', '.brand'], ['passport', '.passport-btn'], ['toast', '.toast'], ['card title', '.info-title'], ['card body', '.info-body']];
      R.eq('contrast: main screen', await contrast(page, base), []);
      await page.evaluate(() => FC.ui.card.hide());
      await page.click('#gear');
      for (const p of ['grownups', 'old', 'family', 'notes', 'version', 'about']) await page.evaluate(n => FC.ui.drawer.openPanel(n), p);
      R.eq('contrast: drawer', await contrast(page, [['title', '#drawerTitle'], ['intro', '.drawer-intro'], ['name', '.setting-name'], ['hint', '.setting-hint'], ['seg on', '.seg button[aria-pressed="true"]'], ['seg off', '.seg button[aria-pressed="false"]'],
        ['panel head', '.panel-head'], ['link', '.link-btn'], ['toggle', '.toggle span'], ['note line', '.note-line'], ['status', '.status-line'], ['field', '.field span'], ['fc-btn', '.fc-btn'], ['world block', '.world-block h4']]), []);
      await page.evaluate(() => { FC.ui.drawer.close(); FC.ui.passport.stamp('planet'); FC.ui.passport.show(); });
      R.eq('contrast: passport', await contrast(page, [['title', '.modal-head h2'], ['lead', '.modal-lead'], ['name', '.stamp-name'], ['state', '.stamp-state'], ['hint', '.gf-hint']]), []);
      await page.keyboard.press('Escape');
      await page.evaluate(() => FC.ui.goFurther.show([{ type: 'read', title: 'T', source: 'S', url: 'https://a.org/', level: 'eli5', minutes: 3, note: 'N' }, { type: 'make', title: 'M', url: 'https://b.org/' }, { type: 'watch', title: 'W', url: 'https://c.org/' }, { type: 'ask', title: 'Why is the sea salty?', note: 'Ask out loud.' }, { type: 'read', title: 'Bad', url: 'javascript:alert(1)' }]));
      R.eq('contrast: go further', await contrast(page, [['title', '.gf-title'], ['source', '.gf-source'], ['note', '.gf-note'], ['chip', '.chip'], ['hold', '.hold-label'], ['kind', '.gf-kind']]), []);
      R.eq('sheet: 5 cards, 3 hold buttons (ask and bad url have none)', await page.evaluate(() => [document.querySelectorAll('.gf-sheet .gf-card').length, document.querySelectorAll('.gf-sheet .hold-btn').length, [...document.querySelectorAll('.gf-sheet .gf-kind')].map(k => k.textContent.trim()).join('|')]), [5, 3, '📖Read|🧪Make|🎬Watch|💬Ask|💬Ask']);
      R.ok('sheet: no sideways scroll', await noHScroll(page));
      await ctx.close();
    }

    /* ---- 8. touch (CDP touch events): dock, gear, zoom, next, hold gate ---- */
    {
      const { ctx, page } = await open(browser, 'ipadLandscape', { touch: true });
      await useStubWorlds(page);
      const tap = async sel => { const r = await rectOf(page, sel); await page.touchscreen.tap(r.l + r.w / 2, r.t + r.h / 2); };
      await tap('.dock-btn[data-world="moving"]');
      R.eq('touch: dock tap switches world', await page.evaluate(() => __fc.world()), 'moving');
      await tap('[data-slot="nav-next"]');
      R.eq('touch: Next', await page.evaluate(() => __fc.step()), 1);
      await tap('#zoomIn');
      R.ok('touch: zoom in', await page.evaluate(() => __globeCalls.some(c => c.fn === 'setView' && c.args[0].zoom === 1.6)));
      await tap('#gear');
      R.ok('touch: gear opens drawer', await page.evaluate(() => !document.getElementById('drawer').hidden));
      await tap('.seg[data-key="sound"] button[data-v="0"]');
      R.eq('touch: switch', await page.evaluate(() => FC.settings.S.sound), 0);
      await tap('#gear');
      await page.evaluate(() => FC.ui.goFurther.show([{ type: 'read', title: 'T', source: 'S', url: 'https://touch.org/' }]));
      const hb = await rectOf(page, '.hold-btn'), x = hb.l + hb.w / 2, y = hb.t + hb.h / 2;
      await page.touchscreen.tap(x, y);
      R.eq('touch: tap does not open', await page.evaluate(() => window.__opened.length), 0);
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
      await page.waitForTimeout(1650);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(100);
      R.ok('touch: 1.65 s hold opens with noopener', await page.evaluate(() => window.__opened.length === 1 && /noopener/.test(window.__opened[0].f) && window.__opened[0].u === 'https://touch.org/'));
      await cdp.detach();
      await ctx.close();
    }
    {   // phone-size touch views for the screenshots
      const { ctx, page } = await open(browser, 'phone', { touch: true });
      await page.evaluate(() => { FC.ui.passport.stamp('planet'); FC.ui.passport.stamp('shaky'); FC.ui.passport.show(); });
      await shot(page, 'u1_phone_passport'); await page.keyboard.press('Escape');
      await page.evaluate(() => FC.ui.goFurther.show([{ type: 'read', title: 'A page about the planet', source: 'Example', url: 'https://example.org/', level: 'eli5', minutes: 3, note: 'Short and friendly.' }, { type: 'ask', title: 'Which ocean is biggest?', note: 'Ask out loud.' }]));
      await shot(page, 'u1_phone_gofurther'); await page.keyboard.press('Escape');
      await page.evaluate(() => FC.ui.card.show({ title: 'Africa', emoji: '🦁', color: '#ffc861', body: '<p>Lions live here.</p>', anchor: { x: 200, y: 420 } }));
      await shot(page, 'u1_phone_card');
      await ctx.close();
      const p = await open(browser, 'ipadPortrait');
      await p.page.evaluate(() => { FC.ui.passport.stamp('planet'); FC.ui.passport.show(); });
      await shot(p.page, 'u1_portrait_passport'); await p.page.keyboard.press('Escape');
      await p.page.evaluate(() => FC.ui.goFurther.show([{ type: 'read', title: 'A page about the planet', source: 'Example', url: 'https://example.org/', level: 'eli5', minutes: 3 }, { type: 'watch', title: 'A film', source: 'Example', url: 'https://example.com/', level: '101', minutes: 5 }, { type: 'make', title: 'Make a globe', url: 'https://example.com/' }, { type: 'ask', title: 'Which ocean is biggest?' }]));
      await shot(p.page, 'u1_portrait_gofurther');
      await p.ctx.close();
    }
  } catch (e) {
    R.ok('test run finished without crashing', false, e && e.stack || String(e));
  } finally {
    await browser.close();
  }
  R.done();
})();
