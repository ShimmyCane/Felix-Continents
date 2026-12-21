/* Tests for js/sim/crosssection.js (FC.CrossSection). Run:  FC_SHOTS=/some/folder node tests/crosssection.test.js
 * Uses tests/crosssection_demo.html (window.__xs, window.__events, a stub FC.audio that records calls in FC.audio.calls).
 * Extensions to architecture section 7 (documented in the X1 report): getState() also returns gentle, playing, caption, quakes,
 * shake, shakePeak, reduceMotion, milestones, touched, hint (+ mode extras: dryness, wetness, slips, trench); events 'caption' {text};
 * milestone ids mountain-born, volcano-born, new-floor, first-quake, dry-side; onEvent(fn) method; constructor option resetButton:false. */
const H = require('./helpers.js');
const R = H.reporter('crosssection');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FILE = 'tests/crosssection_demo.html';
const st = (page) => page.evaluate(() => __xs.getState());
async function setup(browser, size, opts) { const o = await H.openPage(browser, FILE, size, Object.assign({ waitFor: 'window.__xs' }, opts)); await sleep(150); return o; }
const box = page => page.evaluate(() => { const r = document.getElementById('c').getBoundingClientRect(); return { w: r.width, h: r.height }; });
const px = (page) => page.evaluate(() => { const c = document.getElementById('c'), x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; let nz = 0, seen = new Set(); for (let i = 0; i < d.length; i += 40) { if (d[i + 3] > 0) nz++; seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); } return { nz, colours: seen.size }; });

(async () => {
  const browser = await H.launch();
  try {
    // ---- 1180x820: states and screenshots of every mode
    let { ctx, page, errors } = await setup(browser, 'ipadLandscape', { dpr: 2 });
    const ps = [0, 0.35, 0.7, 1];
    for (const mode of ['bump', 'dive', 'pull', 'slide', 'rain']) {
      await page.evaluate(m => __xs.setMode(m), mode);
      const hs = [];
      for (const p of ps) {
        await page.evaluate(p => __xs.setProgress(p === 1 && __xs.getMode() === 'slide' ? 0.97 : p), p); await sleep(250);
        hs.push((await st(page)));
        await H.shot(page, `x1_${mode}_${String(p).replace('.', '')}`);
      }
      if (mode === 'bump') { R.ok('bump: mountainHeight grows', hs[1].mountainHeight < hs[2].mountainHeight && hs[2].mountainHeight < hs[3].mountainHeight && hs[3].mountainHeight > 0.9, JSON.stringify(hs.map(h => h.mountainHeight))); R.ok('bump: milestone mountain-born', hs[3].milestones.includes('mountain-born')); }
      if (mode === 'dive') { R.ok('dive: volcano true at the end', hs[3].volcano === true && hs[0].volcano === false); R.ok('dive: volcano milestone', hs[3].milestones.includes('volcano-born')); }
      if (mode === 'pull') { R.ok('pull: gap grows', hs[0].gap < hs[1].gap && hs[1].gap < hs[2].gap && hs[2].gap < hs[3].gap); R.ok('pull: new-floor milestone', hs[3].milestones.includes('new-floor')); }
      if (mode === 'slide') R.ok('slide: stress builds', hs[1].stress > 0.3 && hs[3].stress > 0.9, JSON.stringify(hs.map(h => h.stress)));
      if (mode === 'rain') { R.ok('rain: mountainHeight grows', hs[1].mountainHeight < hs[2].mountainHeight && hs[3].mountainHeight > hs[2].mountainHeight); R.ok('rain: far side drier', hs[3].dryness > hs[0].dryness + 0.3, JSON.stringify(hs.map(h => h.dryness))); }
      const q = await px(page); R.ok(mode + ': canvas not blank', q.nz > 1000 && q.colours > 8, JSON.stringify(q));
    }
    R.ok('no errors at 1180x820', errors.length === 0, errors.join(' | '));

    // ---- slide: quake fires, snap resets stress, sounds, gentle vs normal shake
    await page.evaluate(() => { __xs.reset(); __xs.setMode('slide'); __events.length = 0; FC.audio.calls.length = 0; __xs.setGentle(true); __xs.setProgress(0.99); __xs.setProgress(1); });
    await H.until(page, () => __xs.getState().quakes >= 1 && __xs.getState().progress === 0);
    let s1 = await st(page); const ev = await page.evaluate(() => __events.filter(e => e.type === 'quake'));
    R.ok('slide: quake event fired with size', ev.length === 1 && ev[0].size > 0 && ev[0].size <= 1, JSON.stringify(ev));
    R.ok('slide: stress drops to zero after the snap', s1.stress === 0 && s1.progress === 0, JSON.stringify(s1));
    R.ok('slide: crack sound at the gentle gain', await page.evaluate(() => FC.audio.calls.some(c => c.name === 'crack' && c.opts.gain <= 0.4 + 1e-6)));
    const gPeak = s1.shakePeak;
    await sleep(1500);
    await page.evaluate(() => { __xs.setGentle(false); __xs.setProgress(0.99); __xs.setProgress(1); }); await H.until(page, () => __xs.getState().quakes >= 2); await sleep(400);
    const nPeak = (await st(page)).shakePeak;
    R.ok('gentle shake is smaller than normal', gPeak > 0 && gPeak < nPeak * 0.6, gPeak + ' vs ' + nPeak);
    await page.evaluate(() => { __xs.setGentle(true); });
    // stress builds again
    await sleep(1500); await page.evaluate(() => __xs.setProgress(0.5)); R.ok('slide: stress builds again', (await st(page)).stress === 0.5);

    // ---- drag with mouse, bump
    await page.evaluate(() => { __xs.setMode('bump'); __xs.reset(); }); await sleep(200);
    const hp = await page.evaluate(() => { const m = FC.CrossSection._modes.bump, hs = m.handles(__xs), q = __xs._scr(hs[0].x, hs[0].y); const r = document.getElementById('c').getBoundingClientRect(); return { x: q.x + r.left, y: q.y + r.top, s: __xs.s }; });
    await page.mouse.move(hp.x, hp.y); await page.mouse.down(); await page.mouse.move(hp.x + 60 * hp.s, hp.y, { steps: 8 });
    const mid = await st(page); await page.mouse.up();
    R.ok('mouse drag moves progress and it stays after release', mid.progress > 0.3 && Math.abs((await st(page)).progress - mid.progress) < 1e-6, JSON.stringify(mid.progress));
    // keyboard
    await page.evaluate(() => { __xs.reset(); document.getElementById('c').focus(); });
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    R.ok('keyboard arrows change progress', Math.abs((await st(page)).progress - 0.1) < 1e-6);
    await page.keyboard.press('ArrowLeft'); R.ok('left arrow lowers progress', Math.abs((await st(page)).progress - 0.05) < 1e-6);
    await page.keyboard.press('Space'); await H.until(page, () => __xs.getState().playing === true); R.ok('space starts play', (await st(page)).playing === true); await page.keyboard.press('Space');
    R.ok('canvas has role img and a label', await page.evaluate(() => { const c = document.getElementById('c'); return c.getAttribute('role') === 'img' && /./.test(c.getAttribute('aria-label')) && c.style.touchAction === 'none'; }));
    // play + pause + reset
    await page.evaluate(() => { __xs.reset(); __xs.play(500); }); await H.until(page, () => __xs.getState().progress === 1, null, 20000);
    R.ok('play(ms) reaches 1', (await st(page)).progress === 1);
    await page.evaluate(() => __xs.reset()); R.ok('reset works', (await st(page)).progress === 0 && (await st(page)).milestones.length === 0);
    // reset button drawn on the canvas
    await page.evaluate(() => __xs.setProgress(0.6)); const rp = await page.evaluate(() => { const r = document.getElementById('c').getBoundingClientRect(), c = __xs._resetPos(); return { x: r.left + c.x, y: r.top + c.y }; });
    await page.mouse.click(rp.x, rp.y); await H.until(page, () => __xs.getState().progress === 0); R.ok('on-canvas reset button works', (await st(page)).progress === 0);
    // events
    const names = await page.evaluate(() => { __events.length = 0; __xs.setMode('dive'); __xs.setProgress(1); return Array.from(new Set(__events.map(e => e.type))); });
    R.ok('events: mode, progress, volcano, milestone', ['mode', 'progress', 'volcano', 'milestone'].every(n => names.includes(n)), names.join());
    // reduced motion: no shake
    await page.evaluate(() => { FC.settings = { S: { reduceMotion: 1 } }; __xs.setMode('slide'); __xs.setGentle(false); __xs.setProgress(0.99); __xs.setProgress(1); }); await sleep(300);
    R.ok('reduced motion: no shake at all', (await st(page)).shakePeak === 0 && (await st(page)).reduceMotion === true);
    await page.evaluate(() => { delete FC.settings; });
    await ctx.close();

    // ---- touch drags (CDP) for bump and slide (vertical) and rain (vertical)
    ({ ctx, page, errors } = await setup(browser, 'ipadLandscape', { touch: true }));
    const tp = async (mode, hi) => page.evaluate(([m, i]) => { __xs.setMode(m); __xs.reset(); const hs = FC.CrossSection._modes[m].handles(__xs), q = __xs._scr(hs[i].x, hs[i].y); return { x: q.x, y: q.y, s: __xs.s }; }, [mode, hi]);
    let t = await tp('bump', 0); await sleep(100); await H.touchDrag(page, t.x, t.y, t.x + 70 * t.s, t.y, 8);
    R.ok('touch drag moves progress (bump, left plate)', (await st(page)).progress > 0.3, String((await st(page)).progress));
    t = await tp('bump', 1); await H.touchDrag(page, t.x, t.y, t.x - 70 * t.s, t.y, 8);
    R.ok('touch drag moves progress (bump, right plate)', (await st(page)).progress > 0.3);
    t = await tp('pull', 0); await H.touchDrag(page, t.x, t.y, t.x - 100 * t.s, t.y, 8); R.ok('touch drag (pull)', (await st(page)).progress > 0.25);
    t = await tp('dive', 0); await H.touchDrag(page, t.x, t.y, t.x + 150 * t.s, t.y, 8); R.ok('touch drag (dive)', (await st(page)).progress > 0.25);
    t = await tp('rain', 0); await H.touchDrag(page, t.x, t.y, t.x, t.y - 100 * t.s, 8); R.ok('touch drag up (rain mountain)', (await st(page)).progress > 0.25);
    t = await tp('slide', 0); await page.evaluate(() => __events.length = 0); await H.touchDrag(page, t.x, t.y, t.x, t.y - 140 * t.s, 10); await sleep(300);
    R.ok('touch drag up on slide block builds stress then snaps', await page.evaluate(() => __events.some(e => e.type === 'quake')));
    R.ok('no errors with touch', errors.length === 0, errors.join(' | '));
    await ctx.close();

    // ---- other sizes: screenshots for every mode and check drawing and errors
    for (const [name, size] of [['portrait', 'ipadPortrait'], ['phone', 'phone']]) {
      ({ ctx, page, errors } = await setup(browser, size, { touch: size === 'phone' }));
      const b = await box(page);
      for (const mode of ['bump', 'dive', 'pull', 'slide', 'rain']) {
        await page.evaluate(m => { __xs.setMode(m); __xs.setProgress(m === 'slide' ? 0.8 : 1); }, mode); await sleep(250);
        await H.shot(page, `x1_${name}_${mode}`);
        const info = await page.evaluate(() => { const x = __xs; return { s: x.s, left: x.ox, w: x.w, vis: [x.vx0, x.vx1] }; });
        R.ok(`${name} ${mode}: whole design width is visible`, info.vis[0] <= 1 && info.vis[1] >= 999, JSON.stringify(info));
      }
      R.ok(`${name}: no errors, no sideways scroll`, errors.length === 0 && await H.noHScroll(page), errors.join(' | '));
      await ctx.close();
    }
    // destroy
    ({ ctx, page, errors } = await setup(browser, 'ipadLandscape'));
    await page.evaluate(() => __xs.destroy()); await sleep(100); R.ok('destroy leaves no errors', errors.length === 0, errors.join('|'));
    await ctx.close();
  } catch (e) { R.ok('test run finished without throwing', false, e.stack); }
  await browser.close();
  R.done();
})();
