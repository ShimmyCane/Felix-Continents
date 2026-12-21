/* Globe engine tests (Playwright + headless Chromium):  node tests/globe.test.js [--stub] [--perf]
 *   --stub   force tests/fixtures/land_stub.js even when the real js/data/land.js exists
 *   --perf   also run the slower frame-time measurements (spin at zoom 1 and 4, DPR 1 and 2)
 * Screenshots go to FC_SHOTS (never the repo). Needs no network. Opens tests/globe_demo.html from file://. */
const H = require('./helpers.js');
const R = H.reporter('globe');
const STUB = process.argv.includes('--stub'), PERF = process.argv.includes('--perf');
const base = '?hideui=1' + (STUB ? '&stub=1' : '');
const RASTER_RATIO = 1.5;  /* frame (incl. raster) must cost at most this many reference workloads */
const WAIT = 'window.__globeDemo && window.__globeDemo.ready';

const PLACES = [  // name, lon, lat, continent
  ['Mexico City', -99.13, 19.43, 'north-america'], ['Washington', -77.04, 38.9, 'north-america'], ['Calgary', -114.07, 51.05, 'north-america'], ['Anchorage', -149.9, 61.2, 'north-america'], ['Thule inland', -45, 72, 'north-america'],
  ['Brasilia', -47.93, -15.78, 'south-america'], ['Buenos Aires', -58.4, -34.6, 'south-america'], ['Lima', -77.04, -12.05, 'south-america'], ['Bogota', -74.07, 4.71, 'south-america'], ['Santiago', -70.65, -33.45, 'south-america'], ['Manaus', -60, -3.1, 'south-america'],
  ['Moscow', 37.62, 55.75, 'europe'], ['Paris', 2.35, 48.86, 'europe'], ['Madrid', -3.7, 40.4, 'europe'], ['Berlin', 13.4, 52.5, 'europe'], ['Rome', 12.5, 41.9, 'europe'], ['Stockholm', 18.07, 59.33, 'europe'],
  ['Novosibirsk', 82.92, 55.03, 'asia'], ['Beijing', 116.4, 39.9, 'asia'], ['Delhi', 77.2, 28.6, 'asia'], ['Tokyo', 139.7, 35.7, 'asia'], ['Amman', 35.93, 31.95, 'asia'], ['Riyadh', 46.7, 24.7, 'asia'], ['Bangkok', 100.5, 13.75, 'asia'],
  ['Cairo', 31.24, 30.04, 'africa'], ['Nairobi', 36.8, -1.29, 'africa'], ['Johannesburg', 28.05, -26.2, 'africa'], ['Kano', 8.5, 12, 'africa'], ['Addis Ababa', 38.75, 9.03, 'africa'], ['Kinshasa', 15.3, -4.3, 'africa'],
  ['Alice Springs', 133.9, -23.7, 'oceania'], ['Canberra', 149.13, -35.28, 'oceania'], ['Mount Hagen', 144.2, -5.9, 'oceania'],
  ['Antarctica A', 0, -80, 'antarctica'], ['Antarctica B', 100, -75, 'antarctica'], ['Antarctica C', 60, -80, 'antarctica']
];

/* a small CDP touch driver: start / move / end with several fingers, one CDP session */
async function touch(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] != null ? p[2] : i + 1 })) });
  return { start: p => send('touchStart', p), move: p => send('touchMove', p), end: () => send('touchEnd', []), close: () => cdp.detach() };
}
const gl = page => page.evaluate(() => window.__globeDemo.globe.view);
const dist = (a, b) => { const r = Math.PI / 180, d = Math.sin(a[1] * r) * Math.sin(b[1] * r) + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.cos((a[0] - b[0]) * r); return Math.acos(Math.max(-1, Math.min(1, d))) / r; };

/* the longest run of ink-coloured pixels that is "thick" (both its horizontal and vertical run are long) inside a box */
function inkBlob(page, x0, y0, w, h) {
  return page.evaluate(([x0, y0, w, h]) => {
    const c = document.getElementById('globe'), ctx = c.getContext('2d'), k = c.width / c.clientWidth;
    const d = ctx.getImageData(Math.max(0, Math.round(x0 * k)), Math.max(0, Math.round(y0 * k)), Math.round(w * k), Math.round(h * k)), W = d.width, Hh = d.height;
    const ink = new Uint8Array(W * Hh);
    for (let i = 0; i < W * Hh; i++) { const r = d.data[i * 4], g = d.data[i * 4 + 1], b = d.data[i * 4 + 2], a = d.data[i * 4 + 3]; ink[i] = a > 200 && Math.abs(r - 47) + Math.abs(g - 45) + Math.abs(b - 61) < 70 ? 1 : 0; }
    const hr = new Uint16Array(W * Hh), vr = new Uint16Array(W * Hh);
    for (let y = 0; y < Hh; y++) { let x = 0; while (x < W) { if (!ink[y * W + x]) { x++; continue; } let e = x; while (e < W && ink[y * W + e]) e++; for (let i = x; i < e; i++) hr[y * W + i] = e - x; x = e; } }
    for (let x = 0; x < W; x++) { let y = 0; while (y < Hh) { if (!ink[y * W + x]) { y++; continue; } let e = y; while (e < Hh && ink[e * W + x]) e++; for (let i = y; i < e; i++) vr[i * W + x] = e - y; y = e; } }
    let worst = 0, inkPx = 0; for (let i = 0; i < W * Hh; i++) { if (ink[i]) { inkPx++; worst = Math.max(worst, Math.min(hr[i], vr[i])); } }
    return { worst: worst / k, inkPx };
  }, [x0, y0, w, h]);
}

async function contactSheet(browser, shots, labels) {
  const ctx = await browser.newContext({ viewport: { width: 1240, height: 1000 } }), page = await ctx.newPage();
  const cells = shots.map((b, i) => `<figure><img src="data:image/png;base64,${b.toString('base64')}"><figcaption>${labels[i]}</figcaption></figure>`).join('');
  await page.setContent(`<style>body{margin:0;background:#222;font:12px sans-serif;color:#fff}div{display:grid;grid-template-columns:repeat(4,300px);gap:6px;padding:6px}figure{margin:0}img{width:300px;display:block}figcaption{padding:2px}</style><div>${cells}</div>`);
  const file = await H.shot(page, 'globe_contact', { fullPage: true });
  await ctx.close(); return file;
}

(async () => {
  const browser = await H.launch();
  try {
    /* ---------- (a) contact sheet + poles ---------- */
    {
      const { ctx, page, errors } = await H.openPage(browser, 'tests/globe_demo.html', 'ipadLandscape', { query: base + '&layers=ocean,graticule,seaIce,land,countries,labels,pins', waitFor: WAIT });
      const usingStub = await page.evaluate(() => !!FC.data.landGeo.isStub);
      console.log('data in use:', usingStub ? 'STUB (tests/fixtures/land_stub.js)' : 'REAL (js/data/land.js)');
      const views = [['north-america'], ['south-america'], ['europe'], ['africa'], ['asia'], ['oceania'], ['antarctica'],
        ['north pole', { lon: 0, lat: 88, zoom: 1 }], ['south pole', { lon: 0, lat: -88, zoom: 1 }], ['date line 180E', { lon: 180, lat: 10, zoom: 1 }],
        ['zoom 1', { lon: 15, lat: 20, zoom: 1 }], ['zoom 3', { lon: 12, lat: 45, zoom: 3 }], ['zoom 6', { lon: 10, lat: 46.5, zoom: 6 }]];
      const bufs = [], names = [];
      for (const [name, v] of views) {
        await page.evaluate(([name, v]) => { const g = window.__globeDemo.globe; if (v) g.setView(v, { ms: 0 }); else g.flyTo(name, { zoom: 2.4, ms: 0 }); }, [name, v || null]);
        await page.waitForTimeout(300);
        bufs.push(await page.screenshot()); names.push(name + (v ? '' : ' (2.4x)'));
      }
      console.log('contact sheet:', await contactSheet(browser, bufs, names));
      for (const f of ['north-america', 'south-america', 'europe', 'africa', 'asia', 'oceania', 'antarctica']) {
        const ok = await page.evaluate(async f => { const g = window.__globeDemo.globe; return g.flyTo(f, { ms: 250 }).then(r => ({ r, v: g.view })); }, f);
        R.ok('flyTo ' + f + ' resolves true and zooms 1..4.5', ok.r === true && ok.v.zoom >= 1 && ok.v.zoom <= 4.5 + 1e-9, JSON.stringify(ok.v));
      }
      // poles: no thick ink anywhere near either pole (the old three.js globe drew heavy rings there)
      for (const [name, lat] of [['north', 88], ['south', -88]]) {
        await page.evaluate(lat => window.__globeDemo.globe.setView({ lon: 0, lat, zoom: 1 }, { ms: 0 }), lat);
        await page.evaluate(() => window.__globeDemo.globe.removeLayer('labels')); await page.evaluate(() => window.__globeDemo.globe.removeLayer('pins'));
        await page.waitForTimeout(300);
        const p = await page.evaluate(lat => window.__globeDemo.globe.project([0, lat > 0 ? 90 : -90]), lat);
        const b = await inkBlob(page, p[0] - 70, p[1] - 70, 140, 140);
        R.ok(name + ' pole: no ink run wider than 6 px around the pole', b.worst <= 6, 'thickest ' + b.worst.toFixed(1) + 'px, ink px ' + b.inkPx);
        const whole = await inkBlob(page, 0, 0, 1180, 820);
        R.ok(name + ' pole view: no blob thicker than 8 px anywhere on the globe (rim included)', whole.worst <= 8, 'thickest ' + whole.worst.toFixed(1));
      }
      R.ok('(a) no page errors', errors.length === 0, errors.join(' | ')); await ctx.close();
    }

    /* ---------- (b) pick round trips ---------- */
    {
      const { ctx, page, errors } = await H.openPage(browser, 'tests/globe_demo.html', 'ipadLandscape', { query: base + '&layers=ocean,land', waitFor: WAIT });
      const offs = [[25, 10], [-30, 5], [10, -25], [-15, -12], [35, -8], [0, 0]];
      const res = await page.evaluate(([places, offs]) => {
        const g = window.__globeDemo.globe, out = [];
        places.forEach((p, i) => {
          const o = offs[i % offs.length], lat = Math.max(-80, Math.min(80, p[2] + o[1]));
          g.setView({ lon: p[1] + o[0], lat, zoom: i % 3 === 0 ? 2 : 1 }, { ms: 0 });
          const xy = g.project([p[1], p[2]]); if (!xy) { out.push({ n: p[0], err: 'not visible' }); return; }
          const k = g.pick(xy[0], xy[1]);
          out.push({ n: p[0], want: p[3], got: k && k.continent, country: k && k.country && k.country.name, d: k ? Math.hypot(k.lonlat[0] - p[1], k.lonlat[1] - p[2]) : 99, ocean: k && k.ocean });
        });
        return out;
      }, [PLACES, offs]);
      let bad = 0;
      res.forEach(r => { const ok = r.got === r.want && r.d < 0.25; if (!ok) { bad++; console.log('  pick mismatch:', JSON.stringify(r)); } });
      R.ok('(b) ' + PLACES.length + ' pick round trips give the right continent (' + (PLACES.length - bad) + ' ok)', bad === 0, bad + ' wrong (see lines above)');
      for (const n of ['Brasilia', 'Buenos Aires', 'Lima', 'Mexico City', 'Moscow', 'Novosibirsk', 'Cairo', 'Amman']) { const r = res.find(x => x.n === n); R.ok('pick ' + n + ' = ' + r.want, r.got === r.want, JSON.stringify(r)); }
      const sea = await page.evaluate(() => { const g = window.__globeDemo.globe; g.setView({ lon: -150, lat: 0, zoom: 1 }, { ms: 0 }); const xy = g.project([-150, 0]); return g.pick(xy[0], xy[1]); });
      R.ok('pick over open sea: ocean "pacific", no continent, no country', sea.ocean === 'pacific' && sea.continent === null && sea.country === null, JSON.stringify({ o: sea.ocean, c: sea.continent }));
      R.ok('pick off the globe is null', await page.evaluate(() => window.__globeDemo.globe.pick(2, 2) === null));
      R.ok('(b) no page errors', errors.length === 0, errors.join(' | ')); await ctx.close();
    }

    /* ---------- (c) drag, mouse and touch; (e) wheel; (f) tap; flyTo cancel; inertia ---------- */
    {
      const { ctx, page, errors } = await H.openPage(browser, 'tests/globe_demo.html', 'ipadLandscape', { query: base + '&layers=ocean,graticule,land,pins', waitFor: WAIT });
      const cx = 590, cy = 410, drag = async (x0, y0, x1, y1) => {
        const A = await page.evaluate(([x, y]) => window.__globeDemo.globe.invert(x, y), [x0, y0]);
        await page.mouse.move(x0, y0); await page.mouse.down();
        for (let i = 1; i <= 12; i++) { await page.mouse.move(x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12); await page.waitForTimeout(8); }
        const B = await page.evaluate(([x, y]) => window.__globeDemo.globe.invert(x, y), [x1, y1]);
        return { A, B };
      };
      await page.evaluate(() => window.__globeDemo.globe.setView({ lon: 20, lat: 20, zoom: 1 }, { ms: 0 }));
      let r = await drag(cx + 40, cy - 30, cx + 160, cy + 30);
      R.ok('(c) mouse drag: the point under the pointer stays under it (within 1 degree)', r.B && dist(r.A, r.B) < 1, 'moved ' + (r.B && dist(r.A, r.B).toFixed(3)) + ' deg');
      await page.mouse.up();
      await page.waitForTimeout(5);
      await page.mouse.move(cx, cy); await page.mouse.down();
      for (let i = 1; i <= 10; i++) { await page.mouse.move(cx + 14 * i, cy); await page.waitForTimeout(8); }
      await page.mouse.up();
      const v1 = await gl(page); await page.waitForTimeout(250); const v2 = await gl(page);
      R.ok('(c) a flick keeps turning after release (inertia)', Math.abs(v2.lon - v1.lon) + Math.abs(v2.lat - v1.lat) > 0.05, JSON.stringify([v1, v2]));
      await page.waitForTimeout(3000); const v3 = await gl(page); await page.waitForTimeout(300); const v4 = await gl(page);
      R.ok('(c) inertia dies out', Math.abs(v4.lon - v3.lon) + Math.abs(v4.lat - v3.lat) < 0.01);
      await page.evaluate(() => window.__globeDemo.globe.setView({ lon: 20, lat: 60, zoom: 2.5 }, { ms: 0 }));
      r = await drag(cx - 100, cy + 40, cx + 80, cy - 90); await page.mouse.up();
      R.ok('(c) mouse drag at zoom 2.5 and latitude 60 stays under the pointer', r.B && dist(r.A, r.B) < 1, 'moved ' + (r.B && dist(r.A, r.B).toFixed(3)));
      const vv = await gl(page); R.ok('(c) latitude is clamped to 88 and north stays up (lat within +-88)', Math.abs(vv.lat) <= 88.0001);
      await page.evaluate(() => window.__globeDemo.globe.setView({ lon: 0, lat: 0, zoom: 1 }, { ms: 0 }));
      await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 0; i < 25; i++) { await page.mouse.move(cx, cy + 20 * i); await page.waitForTimeout(6); } await page.mouse.up();
      await page.waitForTimeout(1500); const vp = await gl(page); R.ok('(c) dragging down past the pole stops at latitude 88', Math.abs(vp.lat) <= 88.0001, JSON.stringify(vp));

      // (e) wheel
      await page.evaluate(() => window.__globeDemo.globe.setView({ lon: 20, lat: 20, zoom: 1 }, { ms: 0 }));
      await page.mouse.move(cx + 120, cy - 60);
      const A0 = await page.evaluate(([x, y]) => window.__globeDemo.globe.invert(x, y), [cx + 120, cy - 60]);
      await page.mouse.wheel(0, -400); await page.waitForTimeout(700);
      let z = (await gl(page)).zoom; R.ok('(e) wheel up zooms in', z > 1.5, 'zoom ' + z.toFixed(2));
      const A1 = await page.evaluate(([x, y]) => window.__globeDemo.globe.invert(x, y), [cx + 120, cy - 60]);
      R.ok('(e) wheel zoom keeps the point under the cursor', A1 && dist(A0, A1) < 1.5, 'moved ' + (A1 && dist(A0, A1).toFixed(2)));
      await page.keyboard.down('Control'); await page.mouse.wheel(0, -150); await page.keyboard.up('Control'); await page.waitForTimeout(700);
      const z2 = (await gl(page)).zoom; R.ok('(e) ctrl+wheel (trackpad pinch) zooms in', z2 > z + 0.2, z.toFixed(2) + ' -> ' + z2.toFixed(2));
      for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -500); await page.waitForTimeout(900);
      R.ok('(e) wheel respects maxZoom 8', Math.abs((await gl(page)).zoom - 8) < 0.01, String((await gl(page)).zoom));
      for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 500); await page.waitForTimeout(1200);
      R.ok('(e) wheel respects minZoom 1', Math.abs((await gl(page)).zoom - 1) < 0.01, String((await gl(page)).zoom));

      // (f) tap fires with the right continent (mouse); South America is the one the old globe got wrong
      await page.evaluate(() => { window.__taps = []; window.__globeDemo.globe.setView({ lon: -30, lat: 5, zoom: 1 }, { ms: 0 }); });
      for (const [name, ll, want] of [['Brasilia', [-47.9, -15.8], 'south-america'], ['Mexico City', [-99.1, 19.4], 'north-america'], ['Congo', [22, -2], 'africa']]) {
        await page.evaluate(ll => window.__globeDemo.globe.setView({ lon: ll[0] + 25, lat: ll[1] + 5, zoom: 1 }, { ms: 0 }), ll);
        const xy = await page.evaluate(ll => window.__globeDemo.globe.project(ll), ll);
        await page.mouse.click(xy[0], xy[1]); await page.waitForTimeout(450);
        const t = await page.evaluate(() => window.__taps[window.__taps.length - 1]);
        R.ok('(f) mouse tap on ' + name + ' -> ' + want, t && t.continent === want, JSON.stringify(t));
      }
      // a tap that moves more than 8 px is a drag, not a tap
      const nTaps = await page.evaluate(() => window.__taps.length);
      await page.mouse.move(500, 400); await page.mouse.down(); await page.mouse.move(520, 410, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(100);
      R.ok('(f) a 22 px move is a drag: no tap', (await page.evaluate(() => window.__taps.length)) === nTaps);
      // flyTo is cancelled by a touch (the promise resolves false)
      const cancelled = await page.evaluate(() => { const g = window.__globeDemo.globe; const p = g.flyTo('asia', { ms: 3000 }); setTimeout(() => { const c = document.getElementById('globe'); c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, clientX: 300, clientY: 300, button: 0, pointerType: 'touch', bubbles: true })); c.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, clientX: 300, clientY: 300, button: 0, pointerType: 'touch', bubbles: true })); }, 200); return p; });
      R.ok('flyTo: a touch cancels it and the promise resolves false', cancelled === false);
      R.ok('flyTo: a finished flight resolves true', await page.evaluate(() => window.__globeDemo.globe.flyTo([10, 10], { ms: 120 })) === true);
      R.ok('(c,f) no page errors', errors.length === 0, errors.join(' | ')); await ctx.close();
    }

    /* ---------- touch: drag, pinch (d), tap (f), double tap ---------- */
    {
      const { ctx, page, errors } = await H.openPage(browser, 'tests/globe_demo.html', 'ipadLandscape', { touch: true, query: base + '&layers=ocean,graticule,land,pins', waitFor: WAIT });
      const cx = 590, cy = 410, T = await touch(page);
      await page.evaluate(() => window.__globeDemo.globe.setView({ lon: 20, lat: 20, zoom: 1 }, { ms: 0 }));
      const A = await page.evaluate(([x, y]) => window.__globeDemo.globe.invert(x, y), [cx + 40, cy - 30]);
      await T.start([[cx + 40, cy - 30]]); for (let i = 1; i <= 12; i++) { await T.move([[cx + 40 + 10 * i, cy - 30 + 5 * i]]); await page.waitForTimeout(8); }
      await page.waitForTimeout(80);
      const B = await page.evaluate(([x, y]) => window.__globeDemo.globe.invert(x, y), [cx + 160, cy + 30]);
      R.ok('(c) touch drag: the point under the finger stays under it (within 1 degree)', B && dist(A, B) < 1, 'moved ' + (B && dist(A, B).toFixed(3)));
      await T.end(); await page.waitForTimeout(2500);
      // (d) pinch
      await page.evaluate(() => window.__globeDemo.globe.setView({ lon: 20, lat: 20, zoom: 1 }, { ms: 0 }));
      const c0 = await gl(page); await H.pinch(page, cx, cy, 100, 200); await page.waitForTimeout(300);
      const c1 = await gl(page);
      R.ok('(d) pinch spreading the fingers 2x zooms about 2x', c1.zoom > 1.7 && c1.zoom < 2.3, 'zoom ' + c1.zoom.toFixed(2));
      R.ok('(d) pinch about the centre keeps the view centre', dist([c0.lon, c0.lat], [c1.lon, c1.lat]) < 1.5, JSON.stringify([c0, c1]));
      await H.pinch(page, cx, cy, 20, 900); await page.waitForTimeout(300);
      R.ok('(d) pinch respects maxZoom (8)', Math.abs((await gl(page)).zoom - 8) < 0.01, String((await gl(page)).zoom));
      await H.pinch(page, cx, cy, 700, 30); await page.waitForTimeout(300);
      R.ok('(d) pinch respects minZoom (1)', Math.abs((await gl(page)).zoom - 1) < 0.01, String((await gl(page)).zoom));
      // pinch away from the centre keeps the point under the fingers; lifting one finger does not jump
      await page.evaluate(() => window.__globeDemo.globe.setView({ lon: 20, lat: 20, zoom: 1.5 }, { ms: 0 }));
      const mid = [cx + 150, cy - 80], P = await page.evaluate(([x, y]) => window.__globeDemo.globe.invert(x, y), mid);
      await T.start([[mid[0] - 40, mid[1], 1], [mid[0] + 40, mid[1], 2]]);
      for (let i = 1; i <= 10; i++) { await T.move([[mid[0] - 40 - 6 * i, mid[1], 1], [mid[0] + 40 + 6 * i, mid[1], 2]]); await page.waitForTimeout(8); }
      const P2 = await page.evaluate(([x, y]) => window.__globeDemo.globe.invert(x, y), mid);
      R.ok('(d) pinch keeps the point under the fingers', P2 && dist(P, P2) < 1.2, 'moved ' + (P2 && dist(P, P2).toFixed(2)));
      const vBefore = await gl(page);
      await T.move([[mid[0] - 100, mid[1], 1]]);              // lift finger 2 (its pointer ends), finger 1 stays
      await page.evaluate(() => 0);
      await T.end(); await page.waitForTimeout(200);
      const vAfter = await gl(page);
      R.ok('(d) lifting the fingers does not make the view jump', dist([vBefore.lon, vBefore.lat], [vAfter.lon, vAfter.lat]) < 8 && Math.abs(vBefore.zoom - vAfter.zoom) < 0.7, JSON.stringify([vBefore, vAfter]));
      // (f) touch tap + double tap
      await page.evaluate(() => { window.__taps = []; window.__globeDemo.globe.setView({ lon: -30, lat: 5, zoom: 1 }, { ms: 0 }); });
      const xy = await page.evaluate(() => window.__globeDemo.globe.project([-47.9, -15.8]));
      await T.start([[xy[0], xy[1]]]); await page.waitForTimeout(60); await T.end(); await page.waitForTimeout(450);
      const t = await page.evaluate(() => window.__taps[window.__taps.length - 1]);
      R.ok('(f) touch tap on Brasilia -> south-america', t && t.continent === 'south-america', JSON.stringify(t));
      await page.evaluate(() => window.__globeDemo.globe.setView({ lon: 20, lat: 20, zoom: 1 }, { ms: 0 }));
      const xy2 = await page.evaluate(() => window.__globeDemo.globe.project([25, 5]));
      await T.start([[xy2[0], xy2[1]]]); await page.waitForTimeout(40); await T.end(); await page.waitForTimeout(90);
      await T.start([[xy2[0] + 2, xy2[1] + 1]]); await page.waitForTimeout(40); await T.end(); await page.waitForTimeout(900);
      const dz = await gl(page);
      R.ok('double tap zooms in on the tapped point', dz.zoom > 2 && dist([dz.lon, dz.lat], [25, 5]) < 3, JSON.stringify(dz));
      await T.close();
      R.ok('(d,f) no page errors (touch)', errors.length === 0, errors.join(' | ')); await ctx.close();
    }

    /* ---------- (g) poses, pins, age ---------- */
    {
      const { ctx, page, errors } = await H.openPage(browser, 'tests/globe_demo.html', 'ipadLandscape', { query: base + '&layers=ocean,land,pins', waitFor: WAIT });
      const out = await page.evaluate(() => {
        const g = window.__globeDemo.globe, fx = window.__globeDemo.fixtures, llama = fx.pins.find(p => p.id === 'llama');
        g.setView({ lon: -45, lat: -10, zoom: 1 }, { ms: 0 });
        const before = g.projectOnPlate(llama.lonlat, 'SA'), pickBefore = g.pick(before[0], before[1]);
        g.setPose(fx.pose);
        const after = g.projectOnPlate(llama.lonlat, 'SA'), pickNew = g.pick(after[0], after[1]), pickOld = g.pick(before[0], before[1]);
        const hit = g.pick(after[0] + 4, after[1] + 3);
        const expectLL = FC.math.qRotateLonLat(fx.pose('SA'), llama.lonlat), back = g.invert(after[0], after[1]);
        g.setPose(null);
        return { before, after, pickBefore: pickBefore.continent, pickNew: pickNew.continent + '/' + pickNew.plate, pickOld: pickOld.continent, pickOldOcean: pickOld.ocean, hitPin: hit.pin && hit.pin.id, expectLL, back };
      });
      R.ok('(g) pose: the SA pin moves with its plate (more than 100 px)', Math.hypot(out.after[0] - out.before[0], out.after[1] - out.before[1]) > 100, JSON.stringify([out.before, out.after]));
      R.ok('(g) pose: the pin lands where the quaternion says', dist(out.expectLL, out.back) < 0.3, JSON.stringify([out.expectLL, out.back]));
      R.ok('(g) pose: picking at the moved place gives south-america on plate SA', out.pickNew === 'south-america/SA', out.pickNew);
      R.ok('(g) pose: picking at the old place no longer gives south-america', out.pickBefore === 'south-america' && out.pickOld !== 'south-america', out.pickBefore + ' -> ' + out.pickOld);
      R.ok('(g) pin hit() finds the pin within 28 px', out.hitPin === 'llama', String(out.hitPin));
      // age: a pin with since/until is hidden outside its time
      const ag = await page.evaluate(() => { const g = window.__globeDemo.globe, L = g.getLayer('pins'), res = {}; g.setView({ lon: -105, lat: 40, zoom: 1 }, { ms: 0 }); const xy = g.project([-105, 40]);
        res.now = g.pick(xy[0], xy[1]).pin; g.setAge(100); res.at100 = g.pick(xy[0], xy[1]).pin && g.pick(xy[0], xy[1]).pin.id; g.setAge(20); res.at20 = g.pick(xy[0], xy[1]).pin; g.setAge(null); return res; });
      R.ok('pins respect since/until of g.age (dino exists 66..230 Ma only)', ag.at100 === 'dino' && ag.at20 === null && ag.now && ag.now.id === 'dino', JSON.stringify(ag));
      // hook claims a gesture: no rotation, events arrive
      const hk = await page.evaluate(async () => {
        const g = window.__globeDemo.globe, ev = []; g.setPointerHook(e => { ev.push(e.type + ':' + e.count + ':' + (e.lonlat ? 'll' : 'null')); return e.type === 'down'; });
        g.setView({ lon: 20, lat: 20, zoom: 1 }, { ms: 0 }); const c = document.getElementById('globe'), v0 = g.view;
        const fire = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: 3, clientX: x, clientY: y, button: 0, buttons: 1, pointerType: 'mouse', bubbles: true }));
        fire('pointerdown', 590, 410); fire('pointermove', 650, 440); fire('pointermove', 700, 470); fire('pointerup', 700, 470);
        g.setPointerHook(null); const v1 = g.view; return { ev, moved: Math.abs(v1.lon - v0.lon) + Math.abs(v1.lat - v0.lat) };
      });
      R.ok('pointer hook: sees down/move/up, claims the gesture, globe does not rotate', hk.ev.join(',') === 'down:1:ll,move:1:ll,move:1:ll,up:1:ll' && hk.moved < 1e-9, JSON.stringify(hk));
      R.ok('(g) no page errors', errors.length === 0, errors.join(' | ')); await ctx.close();
    }

    /* ---------- (h) resize + other sizes; (i) errors ---------- */
    for (const [name, size] of [['ipadLandscape', 'ipadLandscape'], ['ipadPortrait', 'ipadPortrait'], ['phone', 'phone']]) {
      const { ctx, page, errors } = await H.openPage(browser, 'tests/globe_demo.html', size, { query: base + '&layers=ocean,graticule,seaIce,land,countries,labels,lines,dots,pins', waitFor: WAIT });
      await page.waitForTimeout(300);
      const geo = async () => page.evaluate(() => {
        const g = window.__globeDemo.globe, f = g.getFrame(), c = document.getElementById('globe'), ctx = c.getContext('2d'), k = c.width / c.clientWidth;
        const isInk = (x, y) => { const d = ctx.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data; return d[3] > 250 && Math.abs(d[0] - 47) + Math.abs(d[1] - 45) + Math.abs(d[2] - 61) < 45; };
        const edge0 = (dx, dy) => { for (let t = f.r + 14; t > f.r - 14; t -= 0.5) { const x = f.cx + dx * t, y = f.cy + dy * t; if (x >= 0 && y >= 0 && x < c.clientWidth && y < c.clientHeight && isInk(x, y)) return t + 1.5; } return null; };
        const edge = (dx, dy) => { for (const a of [0, 0.05, -0.05, 0.1, -0.1]) { const c = Math.cos(a), s = Math.sin(a), r = edge0(dx * c - dy * s, dx * s + dy * c); if (r !== null) return r; } return null; };
        return { f, e: [edge(1, 0), edge(-1, 0), edge(0, 1), edge(0, -1)], cw: c.clientWidth, ch: c.clientHeight };
      });
      await page.evaluate(() => window.__globeDemo.globe.setView({ lon: 0, lat: 0, zoom: 1 }, { ms: 0 })); await page.waitForTimeout(300);
      let s = await geo();
      R.ok(name + ': globe centred and 86% of the shorter side', Math.abs(s.f.cx - s.cw / 2) < 1 && Math.abs(s.f.cy - s.ch / 2) < 1 && Math.abs(2 * s.f.r - 0.86 * Math.min(s.cw, s.ch)) < 1.5, JSON.stringify(s.f));
      R.ok(name + ': globe is round (rim found at the same radius left, right, top, bottom)', s.e.every(v => v != null && Math.abs(v - s.f.r) < 2.5), JSON.stringify(s.e) + ' r=' + s.f.r.toFixed(1));
      await page.evaluate(() => window.__globeDemo.globe.flyTo('africa', { ms: 0 })); await page.waitForTimeout(250);
      console.log(name + ' screenshot:', await H.shot(page, 'globe_' + name));
      if (name === 'ipadLandscape') {
        await page.setViewportSize({ width: 900, height: 700 }); await page.waitForTimeout(400);
        await page.evaluate(() => window.__globeDemo.globe.setView({ lon: 0, lat: 0, zoom: 1 }, { ms: 0 })); await page.waitForTimeout(300);
        s = await geo();
        R.ok('(h) resize to 900x700: still centred, round, 86%', Math.abs(s.f.cx - 450) < 1 && Math.abs(s.f.cy - 350) < 1 && Math.abs(2 * s.f.r - 0.86 * 700) < 1.5 && s.e.every(v => v != null && Math.abs(v - s.f.r) < 2.5), JSON.stringify(s.f) + JSON.stringify(s.e));
        await page.setViewportSize({ width: 700, height: 900 }); await page.waitForTimeout(400); s = await geo();
        R.ok('(h) resize to 700x900: still centred and round', Math.abs(s.f.cx - 350) < 1 && Math.abs(s.f.cy - 450) < 1 && s.e.every(v => v != null && Math.abs(v - s.f.r) < 2.5), JSON.stringify(s.f) + JSON.stringify(s.e));
      }
      R.ok('(i) ' + name + ': no page errors, no sideways scroll', errors.length === 0 && await H.noHScroll(page), errors.join(' | ')); await ctx.close();
    }

    /* ---------- reduced motion ---------- */
    {
      const { ctx, page, errors } = await H.openPage(browser, 'tests/globe_demo.html', 'ipadLandscape', { query: base + '&spin=1', waitFor: WAIT });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const r = await page.evaluate(async () => { const g = window.__globeDemo.globe; g.setView({ lon: 0, lat: 0, zoom: 1 }, { ms: 0 }); const t0 = performance.now(); await g.setView({ lon: 90, lat: 0, zoom: 2 }, { ms: 900 }); return { took: performance.now() - t0, v: g.view }; });
      R.ok('reduced motion: tweens become jumps', r.took < 200 && Math.abs(r.v.lon - 90) < 1e-6, JSON.stringify(r));
      await ctx.close();
    }

    /* ---------- (j) frame times ---------- */
    {
      const configs = PERF ? [[1, 1, 'zoom 1, DPR 1'], [1, 4, 'zoom 4, DPR 1'], [2, 1, 'zoom 1, DPR 2'], [2, 4, 'zoom 4, DPR 2']] : [[1, 1, 'zoom 1, DPR 1']];
      for (const [dpr, zoom, label] of configs) {
        for (const profile of [false, true]) {
          const { ctx, page, errors } = await H.openPage(browser, 'tests/globe_demo.html', 'ipadLandscape', { dpr, query: base + '&spin=1&hideui=1&profile=' + (profile ? 1 : 0), waitFor: WAIT });
          await page.evaluate(z => { const g = window.__globeDemo.globe; g.setView({ lon: 10, lat: 25, zoom: z }, { ms: 0 }); g.setAutoSpin(true); g._lastInteract = -1e9; }, zoom);
          /* calibration: the cost of a fixed reference canvas workload (same canvas size, then a pixel read-back to force the raster) on this machine, measured in this page before the globe spins */
          const ref = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = Math.round(1180 * (window.devicePixelRatio || 1)); c.height = Math.round(820 * (window.devicePixelRatio || 1)); const x = c.getContext('2d'); const run = () => { const g = x.createRadialGradient(c.width / 2, c.height / 2, 10, c.width / 2, c.height / 2, c.height / 2); g.addColorStop(0, '#9cf'); g.addColorStop(1, '#136'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); for (let i = 0; i < 300; i++) { x.beginPath(); x.arc((i * 37) % c.width, (i * 91) % c.height, 20 + i % 30, 0, 6.3); x.fillStyle = 'rgba(' + (i % 255) + ',120,80,0.5)'; x.fill(); x.stroke(); } x.getImageData(0, 0, 1, 1); }; run(); const t0 = performance.now(); for (let i = 0; i < 20; i++) run(); return (performance.now() - t0) / 20; });
          await page.waitForTimeout(800); await page.evaluate(() => window.__globeDemo.globe.resetStats()); await page.waitForTimeout(6000);
          const st = await page.evaluate(() => window.__globeDemo.globe.stats()), v = await gl(page);
          console.log(`  frames while spinning (${label}${profile ? ', with raster flush' : ''}): n=${st.frames} avg=${st.avgFrameMs.toFixed(2)} ms last=${st.lastFrameMs.toFixed(2)} ms detail=${st.detail} lodLo=${st.lodLo} lon=${v.lon.toFixed(1)}`);
          if (!profile && dpr === 1 && zoom === 1) R.ok('(j) avg frame <= 8 ms spinning at zoom 1, 1180x820, DPR 1 (JS time)', st.avgFrameMs <= 8, st.avgFrameMs.toFixed(2) + ' ms');
          console.log('  reference raster workload on this machine: ' + ref.toFixed(2) + ' ms; globe frame / reference = ' + (st.avgFrameMs / ref).toFixed(3));
          if (profile && dpr === 1 && zoom === 1) R.ok('(j) avg frame incl. rasterising stays within ' + RASTER_RATIO + 'x a fixed reference raster workload on the same machine (software rendering)', st.avgFrameMs <= RASTER_RATIO * ref, st.avgFrameMs.toFixed(2) + ' ms vs ref ' + ref.toFixed(2) + ' ms');
          R.ok('(j) the globe really spins (' + label + (profile ? ', flush' : '') + ')', st.frames > 20, 'frames ' + st.frames);
          R.ok('(i) ' + label + ': no page errors', errors.length === 0, errors.join(' | ')); await ctx.close();
        }
      }
    }
  } finally { await browser.close(); }
  R.done();
})().catch(e => { console.error(e); process.exitCode = 1; });
