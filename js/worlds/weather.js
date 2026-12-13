/* Felix Continents: world "Sun, Wind & Rain" (classic script, registers FC.worlds 'weather').
 * Big idea: the Sun shines straight on the middle of Earth and slanted at the ends; wind carries rain; mountains make a wet and a dry side.
 * Steps: 1 rays (tap the middle, then a pole), 2 zones (biomes fade in; tap a hot and a cold place), 3 rain toy (FC.CrossSection 'rain'),
 * 4 desert guess (biomes hidden), 5 closing + free play. The "Slide the Sun" slider is a free tool, not a step (seasons are "later" in research).
 * Play: the toy step starts with FC.ui.guess (which side is dry); the closing step has a rubber duck (FC.Duck, js/sim/duck.js, js/data/currents.js).
 * Extras: FC.weatherWorld (test hook: state(), biomeAt). Injected CSS is prefixed .w-weather-. Licence: original code for this project.
 */
(function () {
  var FC = (window.FC = window.FC || {});
  if (!FC.worlds) return;
  var RAD = Math.PI / 180;

  var run = null;            // the live world state (null when not entered)

  function lesson() { return FC.data && FC.data.lessons && FC.data.lessons.weather; }
  function S(key) { var L = lesson(), T = L && L.strings; return (T && T[key]) || ''; }
  function reduced() { return FC.settings ? FC.settings.reduced() : false; }
  function logErr(m) { if (FC.log) FC.log.error(m); }
  function play(n) { if (FC.audio) FC.audio.play(n); }

  /* ---------- biome lookup: which biome polygon holds this [lon, lat]? (cached list of features) ---------- */
  var shapeList = null;
  function biomeAt(ll) {
    var d = FC.data && FC.data.biomes;
    if (!d || !d.shapes || typeof d3 === 'undefined' || !ll) return null;
    if (!shapeList) shapeList = d.shapes.features.filter(function (f) { return f.properties && f.properties.biome; });
    for (var i = 0; i < shapeList.length; i++) { if (d3.geoContains(shapeList[i], ll)) return shapeList[i].properties.biome; }
    return null;
  }
  function isHot(b, lat) { return (b === 'rainforest' || b === 'desert') && Math.abs(lat) <= 35; }
  function isCold(b, lat) { return b === 'ice' || ((b === 'tundra' || b === 'taiga') && Math.abs(lat) >= 50); }

  /* ---------- the little world layer: a warm middle band and cool ends, so the child sees where to tap ---------- */
  function bandsLayer() {
    return FC.layers.util.mk({
      id: 'w-weather-bands', clip: 'disc', opts: { alpha: 1 },
      draw: function (ctx, g) {
        var a = this.opts.alpha; if (a <= 0.01) return;
        function ring(c, r) { var p = d3.geoCircle().center(c).radius(r).precision(3)(); return p; }
        ctx.save(); ctx.globalAlpha = a;
        ctx.beginPath(); g.path(ring([0, 90], 110)); g.path(ring([0, 90], 70)); ctx.fillStyle = 'rgba(255,150,60,0.26)'; ctx.fill('evenodd');
        ctx.beginPath(); g.path(ring([0, 90], 30)); g.path(ring([0, -90], 30)); ctx.fillStyle = 'rgba(150,205,255,0.38)'; ctx.fill();
        ctx.restore();
      }
    });
  }

  function css() {
    return '.w-weather-sun{display:flex;align-items:center;gap:10px;min-height:56px;font-weight:800;font-size:18px}' +
      '.w-weather-sun input[type=range]{width:min(300px,52vw);height:56px;margin:0;touch-action:none;accent-color:#ffbe3d}' +
      '.w-weather-sun input[type=range]::-webkit-slider-thumb{width:44px;height:44px}' +
      '.w-weather-sun input[type=range]::-moz-range-thumb{width:44px;height:44px}' +
      '.w-weather-btn{min-height:68px;min-width:68px;font-size:22px;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:#ffe9a8}' +
      '.w-weather-btn.is-quiet{background:#fff}' +
      '.w-weather-toy{position:absolute;z-index:2;border:3px solid #2f2d3d;border-radius:20px;box-shadow:4px 5px 0 rgba(47,45,61,.28);background:#cfeefc;touch-action:none;display:block}' +
      '@media (max-width:480px){.w-weather-sun span.w-weather-lbl{display:none}}';
  }

  /* ---------- layers per step ---------- */
  function makeLayers(opts) {
    var L = FC.layers, out = [], b = null;
    function add(name, o) { try { if (L && typeof L[name] === 'function') { var l = L[name](o); out.push(l); return l; } } catch (e) { logErr('Layer ' + name + ' failed: ' + (e && e.message)); } return null; }
    add('ocean'); add('graticule', { step: 30, equator: true, poles: false });
    add('land');
    if (opts.biomes) { b = add('biomes', { only: opts.only || null, alpha: opts.biomeAlpha == null ? 1 : opts.biomeAlpha }); }
    var bands = null; if (opts.bands && FC.layers && FC.layers.util) { try { bands = bandsLayer(); out.push(bands); } catch (e) { logErr('Bands layer failed: ' + (e && e.message)); } }
    var sun = null; if (opts.sun) sun = add('sunlight', { lat: run ? run.sunLat : 0 });
    run.layers = { biomes: b, sun: sun, bands: bands };
    try { run.globe.setLayers(out); } catch (e) { logErr('Could not set layers: ' + (e && e.message)); }
  }

  /* ---------- small tween with a timer we own (cleared on exit) ---------- */
  function tween(ms, fn, end) {
    clearTween();
    if (reduced() || ms <= 0) { fn(1); if (end) end(); return; }
    var t0 = Date.now();
    run.tw = setInterval(function () {
      var k = Math.min(1, (Date.now() - t0) / ms); fn(k);
      if (k >= 1) { clearTween(); if (end) end(); }
    }, 40);
  }
  function clearTween() { if (run && run.tw) { clearInterval(run.tw); run.tw = 0; } }

  /* ---------- tray controls ---------- */
  function sunSlider() {
    var h = FC.ui.dom.h, st = run;
    var inp = h('input', { type: 'range', min: -23, max: 23, step: 1, value: st.sunLat, 'aria-label': S('sliderLabel') || 'Slide the Sun', 'data-test': 'sun-slider' });
    function set(v) {
      v = Math.max(-23, Math.min(23, +v)); st.sunLat = v;
      st.sunMin = Math.min(st.sunMin, v); st.sunMax = Math.max(st.sunMax, v);
      if (st.layers && st.layers.sun) st.layers.sun.set({ lat: v });
    }
    inp.addEventListener('input', function () { set(inp.value); if (FC.audio && Math.abs(st.sunLat - st.lastTick) >= 6) { st.lastTick = st.sunLat; play('tap'); } });
    return h('div', { class: 'w-weather-sun', 'data-test': 'sun-tool' }, [h('span', { 'aria-hidden': 'true', text: '🔼' }), inp, h('span', { 'aria-hidden': 'true', text: '🔽' }),
      h('span', { class: 'w-weather-lbl', text: '☀️ ' + (S('sliderLabel') || 'Slide the Sun') })]);
  }
  function mountSun() { FC.ui.tray.clear(); FC.ui.tray.mount(sunSlider()); }

  /* ---------- the rubber duck (close step): guess first, then drop it in the sea ---------- */
  function duckBtn(label, test, emoji, fn, cls) {
    return FC.ui.dom.h('button', { type: 'button', class: 'fc-btn w-weather-btn' + (cls ? ' ' + cls : ''), 'data-test': test, 'aria-label': label, onclick: fn }, [emoji + ' ', FC.ui.dom.h('span', { class: 'w-weather-lbl', text: label })]);
  }
  function mountDuckTray() {
    var st = run; if (!st || st.step !== 'close') return;
    FC.ui.tray.clear(); FC.ui.tray.mount(sunSlider());
    var row = FC.ui.dom.h('div', { class: 'w-weather-duckrow' });
    var out = st.duck && st.duck.state().out;
    if (!out && !st.dropMode) row.appendChild(duckBtn(S('duckLabel'), 'duck-btn', '\uD83E\uDD86', startDuck));
    if (st.dropMode) row.appendChild(duckBtn(S('duckDropLabel'), 'duck-random', '\uD83C\uDF0A', dropForMe));
    if (out) {
      row.appendChild(duckBtn(S('duckFastLabel'), 'duck-fast', '\u23E9', function () { st.fast = !st.fast; st.duck.setFast(st.fast); play('tap'); mountDuckTray(); }, st.fast ? 'is-on' : ''));
      row.appendChild(duckBtn(S('duckAgainLabel'), 'duck-again', '\uD83E\uDD86', function () { st.duck.clear(); st.fast = false; st.duck.setFast(false); st.dropMode = true; st.cards = 0; play('tap'); FC.ui.toast(S('duckTap')); mountDuckTray(); }));
    }
    FC.ui.tray.mount(row);
  }
  function startDuck() {
    var st = run; if (!st || st.guessing) return;
    st.guessing = true; var tok = ++st.tok;
    FC.ui.guess({ question: S('duckGuessQ'), options: [{ id: 'loop', emoji: '\uD83D\uDD04', label: S('duckRound') }, { id: 'straight', emoji: '\u27A1\uFE0F', label: S('duckStraight') }],
      answer: 'loop', kindLine: S('duckGuessKind'), rightLine: S('duckGuessRight') }).then(function (r) {
      if (!run || run !== st || tok !== st.tok) return;
      st.guessing = false; if (r.choice == null) return;
      st.guessedDuck = true; st.dropMode = true; FC.ui.toast(S('duckTap')); mountDuckTray();
    });
  }
  function dropDuck(ll) {
    var st = run; if (!st) return;
    if (!st.duck) st.duck = new FC.Duck(st.globe);
    st.dropMode = false; st.cards = 0; st.fast = false; st.duck.setFast(false);
    if (st.duck.drop(ll)) { play('pop'); FC.ui.toast(S('duckGo')); st.duckDrops++; }
    mountDuckTray(); watchDuck();
  }
  function dropForMe() {
    var st = run; if (!st) return;
    var D = FC.data && FC.data.currents && FC.data.currents.drops; if (!D || !D.length) return;
    var d = D[st.duckDrops % D.length]; st.globe.setView({ lon: d.lonlat[0], lat: d.lonlat[1] * 0.6, zoom: 1 }, { ms: reduced() ? 0 : 500 });
    dropDuck(d.lonlat.slice());
  }
  function watchDuck() {
    var st = run; if (!st || st.watch) return;
    st.watch = setInterval(function () {
      if (!run || !st.duck) return; var s = st.duck.state(); if (!s.out) return;
      if (st.cards < 1 && s.dist >= 35) { st.cards = 1; FC.ui.card.show({ title: S('duckLoopTitle'), emoji: '\uD83D\uDD04', color: '#cfeefc', body: S('duckLoopBody') }); }
      else if (st.cards < 2 && s.dist >= 110) { st.cards = 2; FC.ui.card.show({ title: S('duckStoryTitle'), emoji: '\uD83E\uDD86', color: '#fff3c4', body: S('duckStoryBody') }); }
    }, 400);
  }
  function stopDuck() {
    var st = run; if (!st) return;
    if (st.watch) { clearInterval(st.watch); st.watch = 0; }
    if (st.duck) { st.duck.destroy(); st.duck = null; }
    st.tok++; st.guessing = false; st.dropMode = false; st.fast = false;
    if (FC.ui.guess) FC.ui.guess.cancel();
  }
  function mountToyTray() {
    var h = FC.ui.dom.h;
    FC.ui.tray.clear();
    FC.ui.tray.mount(h('button', { type: 'button', class: 'fc-btn w-weather-btn', 'data-test': 'push', 'aria-label': S('pushLabel') || 'Push up', onclick: function () {
      if (!run || !run.xs) return; var p = Math.min(1, run.xs.getProgress() + 0.15); run.xs.setProgress(p); play('whoosh'); } }, ['⛰️ ', S('pushLabel') || 'Push up']));
    FC.ui.tray.mount(h('button', { type: 'button', class: 'fc-btn w-weather-btn is-quiet', 'data-test': 'toy-reset', 'aria-label': 'Start again', onclick: function () {
      if (run && run.xs) { run.xs.reset(); play('tap'); } } }, FC.ui.icon('again', { size: 28 })));
  }

  /* ---------- cards ---------- */
  function cardAt(info, o) {
    var r = run.canvas.getBoundingClientRect();
    o.anchor = info && typeof info.x === 'number' ? { x: r.left + info.x, y: r.top + info.y } : undefined;
    FC.ui.card.show(o);
  }

  /* ---------- tap handling (one globe tap listener, dispatches by step) ---------- */
  function onTap(info) {
    if (!run || !info) return;
    var st = run, step = st.step;
    if (!info.lonlat) return;
    var lat = info.lonlat[1];
    if (step === 'rays') {
      if (Math.abs(lat) <= 20) { st.tapMiddle = true; play('pop'); cardAt(info, { title: S('strongTitle'), emoji: '☀️', color: '#ffe9a8', body: S('strongBody') }); }
      else if (Math.abs(lat) >= 60) { st.tapPole = true; play('pop'); cardAt(info, { title: S('weakTitle'), emoji: '❄️', color: '#d8f0ff', body: S('weakBody') }); }
      else { play('tap'); FC.ui.toast(S('betweenHint')); }
    } else if (step === 'close' && st.dropMode) {
      if (info.continent) { play('tap'); FC.ui.toast(S('duckLand')); } else dropDuck(info.lonlat.slice());
    } else if (step === 'zones' || step === 'close') {
      zoneTap(info, step === 'zones');
    } else if (step === 'desert') {
      desertTap(info);
    }
  }
  function nameOf(b) { var T = lesson() && lesson().strings.names; return (T && T[b]) || b; }
  function zoneTap(info, count) {
    var st = run, lat = info.lonlat[1], b = info.continent ? biomeAt(info.lonlat) : null;
    if (!info.continent) { play('tap'); FC.ui.toast(S('seaHint')); return; }
    if (!b) { play('tap'); return; }
    var th = FC.theme.biomes[b] || {}, body, hot = isHot(b, lat), cold = isCold(b, lat);
    if (hot) body = b === 'desert' ? S('hotDesert') : S('hotJungle');
    else if (cold) body = b === 'ice' ? S('coldIce') : S('coldTundra');
    else body = S('thatIs') + nameOf(b) + '. ' + (count ? S('zoneTry') : '');
    play(hot || cold ? 'pop' : 'tap');
    if (count) { if (hot) st.tapHot = true; if (cold) st.tapCold = true; }
    cardAt(info, { title: th.name || b, emoji: th.emoji, color: th.color, body: body.trim() });
  }
  function desertTap(info) {
    var st = run, b = info.continent ? biomeAt(info.lonlat) : null;
    if (b === 'desert') { st.desertFound = true; play('chime'); cardAt(info, { title: S('desertTitle'), emoji: '🏜️', color: FC.theme.biomes.desert.color, body: S('desertBody') }); showDeserts(false); return; }
    st.misses++;
    play('tap');
    var what = info.continent ? (b ? nameOf(b) : '') : 'sea';
    if (what === 'sea') FC.ui.toast(S('seaHint').replace('Tap some land!', S('desertAgain')));
    else FC.ui.toast(S('thatIs') + what + '. ' + S('desertAgain'));
    if (st.misses >= 2 && !st.revealed) { st.revealed = true; showDeserts(true); }
  }
  function showDeserts(reveal) {
    var st = run; if (!st.layers) return;
    var lay = st.layers.biomes;
    if (!lay) return;
    lay.set({ only: ['desert'], alpha: 1 });
    if (reveal) {
      FC.ui.toast(S('desertShown'));
      st.pulses = 0;
      if (!reduced()) { var n = 0; clearTween(); st.tw = setInterval(function () { n++; lay.set({ alpha: 0.45 + 0.55 * Math.abs(Math.sin(n * 0.28)) }); if (n > 40) { clearTween(); lay.set({ alpha: 1 }); } }, 60); }
    }
  }

  /* ---------- the toy ---------- */
  function fitToy() {
    if (!run || !run.canvas2) return;
    var vw = window.innerWidth, vh = window.innerHeight, m = 12, dom = FC.ui.dom;
    var gd = dom.$('guide'), gr = gd && !gd.hidden ? gd.getBoundingClientRect() : { right: 0, bottom: 56 };
    var bt = dom.$('bottom'), br = bt ? bt.getBoundingClientRect() : { top: vh - 110 };
    var zt = dom.$('zoomTools'), zr = zt && zt.getBoundingClientRect().width ? zt.getBoundingClientRect() : null;
    var hd = document.querySelector('.topbar'), top0 = hd ? hd.getBoundingClientRect().bottom : 56;
    var landscape = vw > vh && vw >= 700, l, t, r, b;
    if (landscape) { l = gr.right + m; t = top0 + 4; r = (zr ? zr.left : vw - 16) - m; b = br.top - m; }
    else { l = m; t = gr.bottom + m; r = vw - m; b = br.top - m; }
    var w = Math.max(200, r - l), h = Math.max(150, b - t);
    var asp = 1.7; if (w / h > asp) { var w2 = h * asp; l += (w - w2) / 2; w = w2; } else { var h2 = w / asp; t += (h - h2) / 2; h = h2; }
    var rect = run.stage.getBoundingClientRect(), s = run.canvas2.style;
    s.left = Math.round(l - rect.left) + 'px'; s.top = Math.round(t - rect.top) + 'px'; s.width = Math.round(w) + 'px'; s.height = Math.round(h) + 'px';
    if (run.xs) { try { run.xs.resize(); } catch (e) { logErr('Toy resize failed: ' + (e && e.message)); } }
  }
  function startToy() {
    var st = run;
    if (typeof FC.CrossSection !== 'function') { logErr('The slice toy is missing (js/sim/crosssection.js).'); FC.ui.toast('The mountain toy is not ready yet.'); st.toyDone = true; return; }
    var cv = document.createElement('canvas');
    cv.className = 'w-weather-toy'; cv.setAttribute('data-test', 'toy'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'A mountain with wind. Drag the glove up.');
    st.stage.appendChild(cv); st.canvas2 = cv;
    fitToy();
    try {
      st.xs = new FC.CrossSection(cv, { theme: FC.theme, gentle: FC.settings ? !!FC.settings.S.gentle : true, resetButton: true, mode: 'rain',
        onEvent: function (e) { if (e && e.type === 'milestone' && e.id === 'dry-side') st.sawDry = true; } });
      st.xs.setMode('rain');
      st.xs.setProgress(0);
    } catch (e) { logErr('The mountain toy did not start: ' + (e && e.message)); st.toyDone = true; }
    fitToy();
  }
  function stopToy() {
    var st = run; if (!st) return;
    if (st.xs) { try { st.xs.destroy(); } catch (e) { /* ignore */ } st.xs = null; }
    if (st.canvas2 && st.canvas2.parentNode) st.canvas2.parentNode.removeChild(st.canvas2);
    st.canvas2 = null;
  }

  /* ---------- steps ---------- */
  function guideLine(i) { var L = lesson(); return L.steps[i]; }
  function buildSteps() {
    var L = lesson(), st = run, steps = [];
    function mk(i, extra) { var s = L.steps[i], o = { id: s.id, text: s.guide, speak: s.speak, hint: s.hint }; for (var k in extra) o[k] = extra[k]; return o; }
    steps.push(mk(0, {
      enter: function () { st.step = 'rays'; st.tapMiddle = st.tapPole = false; FC.ui.card.hide(); st.globe.setView({ lon: 10, lat: 28, zoom: 1 }, { ms: reduced() ? 0 : 500 });
        makeLayers({ sun: true, bands: true }); mountSun(); },
      exit: function () { FC.ui.card.hide(); },
      done: function () { return st.tapMiddle && st.tapPole; }
    }));
    steps.push(mk(1, {
      enter: function () { st.step = 'zones'; st.tapHot = st.tapCold = false; FC.ui.card.hide();
        makeLayers({ sun: true, biomes: true, biomeAlpha: 0 }); mountSun();
        tween(900, function (k) { if (st.layers.biomes) st.layers.biomes.set({ alpha: k }); }); },
      exit: function () { clearTween(); FC.ui.card.hide(); },
      done: function () { return st.tapHot && st.tapCold; }
    }));
    steps.push(mk(2, {
      enter: function () { st.step = 'rain'; FC.ui.card.hide(); st.cardShown = false; mountToyTray(); var tok = ++st.tok;
        if (!FC.ui.guess) { startToy(); return; }
        FC.ui.guess({ question: S('rainGuessQ'), options: [{ id: 'wind', emoji: '\uD83D\uDCA8', label: S('rainWind') }, { id: 'far', emoji: '\uD83C\uDFDC\uFE0F', label: S('rainFar') }],
          answer: 'far', kindLine: S('rainGuessKind'), rightLine: S('rainGuessRight') }).then(function () { if (run === st && tok === st.tok && st.step === 'rain' && !st.canvas2) startToy(); }); },
      exit: function () { st.tok++; if (FC.ui.guess) FC.ui.guess.cancel(); stopToy(); FC.ui.card.hide(); },
      done: function () {
        if (st.toyDone) return true;
        var p = st.xs ? st.xs.getProgress() : 0;
        if (p >= 0.7) { if (!st.cardShown) { st.cardShown = true; FC.ui.card.show({ title: S('toyCardTitle'), emoji: '⛰️', color: '#c9b8e6', body: S('toyCard') }); } return true; }
        return false;
      }
    }));
    steps.push(mk(3, {
      enter: function () { st.step = 'desert'; st.misses = 0; st.revealed = false; st.desertFound = false; FC.ui.card.hide();
        st.globe.setView({ lon: 20, lat: 20, zoom: 1 }, { ms: reduced() ? 0 : 500 });
        makeLayers({ biomes: true, only: ['desert'], biomeAlpha: 0 }); FC.ui.tray.clear(); },
      exit: function () { clearTween(); FC.ui.card.hide(); },
      done: function () { return st.desertFound || st.revealed; }
    }));
    steps.push(mk(4, {
      enter: function () { st.step = 'close'; FC.ui.card.hide(); makeLayers({ sun: true, biomes: true }); st.dropMode = false; mountDuckTray();
        FC.ui.card.show({ title: S('weatherTitle'), emoji: '🌦️', color: '#d8f0ff', body: S('weatherBody') }); },
      exit: function () { stopDuck(); FC.ui.card.hide(); }
    }));
    return steps;
  }

  function enter(ctx) {
    var st = run = { ctx: ctx, globe: ctx.globe, stage: ctx.stage, canvas: document.getElementById('globe'), step: '', layers: null, sunLat: 0, sunMin: 0, sunMax: 0, lastTick: 0,
      tw: 0, xs: null, canvas2: null, style: null, misses: 0, tapMiddle: false, tapPole: false, tapHot: false, tapCold: false, desertFound: false, revealed: false, toyDone: false, cardShown: false,
      tok: 0, duck: null, dropMode: false, guessing: false, guessedDuck: false, fast: false, cards: 0, duckDrops: 0, watch: 0 };
    FC.weatherWorld = { state: function () { return run ? { step: run.step, sunLat: run.sunLat, sunMin: run.sunMin, sunMax: run.sunMax, misses: run.misses, revealed: run.revealed, tapMiddle: run.tapMiddle, tapPole: run.tapPole, tapHot: run.tapHot, tapCold: run.tapCold,
      toy: run.xs ? run.xs.getState() : null, duck: run.duck ? run.duck.state() : null, dropMode: run.dropMode, guessing: run.guessing, guessedDuck: run.guessedDuck, cards: run.cards, toyCanvas: !!run.canvas2 } : null; }, biomeAt: biomeAt, isHot: isHot, isCold: isCold };
    try {
      var L = lesson();
      if (!ctx.globe || !FC.layers || !FC.ui || !FC.ui.runLesson) throw new Error('the globe or the shell is missing');
      st.style = document.createElement('style'); st.style.setAttribute('data-world', 'weather'); st.style.textContent = css(); document.head.appendChild(st.style);
      if (!L) { logErr('The weather lesson text is missing.'); FC.ui.guide.say({ text: 'This lesson is not ready yet.', emoji: '☀️' }); makeLayers({}); return; }
      if (!FC.data || !FC.data.biomes) logErr('FC.data.biomes is missing, so colours are skipped.');
      ctx.on('tap', onTap);
      ctx.setHome({ lon: 10, lat: 15, zoom: 1 });
      FC.ui.runLesson({ id: 'weather', steps: buildSteps(), goFurther: L.goFurther, onFinish: function () { play('win'); } });
    } catch (e) {
      logErr('Sun, Wind & Rain did not start: ' + (e && e.message));
      try { if (FC.ui && FC.ui.guide) FC.ui.guide.say({ text: 'This world is resting. Try another one!', emoji: '☀️' }); } catch (e2) { /* ignore */ }
    }
  }

  function exit() {
    var st = run; if (!st) return;
    clearTween(); stopToy(); stopDuck();
    if (st.style && st.style.parentNode) st.style.parentNode.removeChild(st.style);
    run = null; FC.weatherWorld = null;
  }

  function onResize() { if (run) fitToy(); }

  FC.worlds.register({ id: 'weather', title: 'Sun, Wind & Rain', emoji: '☀️', tagline: 'Why hot, cold, wet and dry places are where they are.', color: '#6ec3ee',
    enter: enter, exit: exit, onResize: onResize });
})();
