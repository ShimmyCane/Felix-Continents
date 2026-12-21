/* Felix Continents: World 3, Shaky Ground (classic script, registers FC.worlds 'shaky').
 * The ground is cracked into plates that bump, pull apart and slide. Globe steps show the plate edges (lines), quakes (dots) and volcanoes and
 * mountains (pins). Toy steps use FC.CrossSection on this world's OWN canvas, fitted into the free rectangle between the guide card, the tray and
 * the shell's controls. Step 7 is a small Drop, Cover, Hold on game. Step 8 is Build and shake (js/sim/shakebuild.js): a button in the
 * guide card opens it, and the step ends with the first shake's result. Text lives in js/data/lessons/shaky.js.
 * Test hook: FC.shaky = { view(), toy(), fit(), safety(order logic), nearestBoundary(x, y, px) }.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  if (!FC.worlds) return;

  var ID = 'shaky', PFX = 'w-shaky-';
  var S = null;                                   // per-visit state; null when the world is not entered

  /* ---------- small pure helpers (also used by the tests) ---------- */
  /* Safety order: pressed = the move the child tapped (0 drop, 1 cover, 2 hold); progress = how many are done. */
  function safetyNext(progress, pressed) {
    if (pressed === progress) return { ok: true, progress: progress + 1, done: progress + 1 >= 3 };
    return { ok: false, progress: progress, done: false, expect: progress };
  }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var x = ax + t * dx - px, y = ay + t * dy - py;
    return Math.sqrt(x * x + y * y);
  }
  /* nearest plate edge to a tap (CSS px in the globe canvas) within `px` pixels, or null */
  function nearestBoundary(g, list, x, y, px) {
    var best = null, bd = px;
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      for (var j = 0; j < b.paths.length; j++) {
        var path = b.paths[j], prev = null;
        for (var k = 0; k < path.length; k++) {
          var q = g.project(path[k]);
          if (q && prev) { var d = segDist(x, y, prev[0], prev[1], q[0], q[1]); if (d < bd) { bd = d; best = b; } }
          else if (q) { var d0 = Math.hypot(q[0] - x, q[1] - y); if (d0 < bd) { bd = d0; best = b; } }
          prev = q;
        }
      }
    }
    return best;
  }

  /* ---------- injected CSS (removed on exit) ---------- */
  var CSS = [
    '.w-shaky-toy{position:absolute;z-index:3;border:3px solid var(--ink);border-radius:22px;background:var(--paper);box-shadow:0 5px 0 var(--ink);overflow:hidden;opacity:0;pointer-events:none;transition:opacity .25s ease}',
    '.w-shaky-toy.is-on{opacity:1;pointer-events:auto}',
    '.w-shaky-toy canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}',
    '.w-shaky-panel{position:absolute;z-index:3;border:3px solid var(--ink);border-radius:22px;background:var(--paper);box-shadow:0 5px 0 var(--ink);overflow:hidden;opacity:0;pointer-events:none;transition:opacity .25s ease;display:flex;flex-direction:column;align-items:center;padding:8px 10px 10px;gap:6px}',
    '.w-shaky-panel.is-on{opacity:1;pointer-events:auto}',
    '.w-shaky-scene{position:relative;flex:1 1 auto;width:100%;min-height:90px;--u:min(12vw,12vh,76px);background:linear-gradient(#e9f8ff,#fff6e6);border-radius:14px;overflow:hidden}',
    '.w-shaky-ground{position:absolute;left:0;right:0;bottom:0;height:calc(var(--u)*.35);background:#c9b8e6;border-top:3px solid var(--ink)}',
    '.w-shaky-world{position:absolute;inset:0}',
    '.w-shaky-table{position:absolute;left:50%;bottom:calc(var(--u)*.35);width:calc(var(--u)*2.6);height:calc(var(--u)*1.35);transform:translateX(-50%)}',
    '.w-shaky-table i{position:absolute;top:0;left:0;right:0;height:calc(var(--u)*.22);background:#ffc861;border:3px solid var(--ink);border-radius:8px}',
    '.w-shaky-table b{position:absolute;top:calc(var(--u)*.2);bottom:0;width:calc(var(--u)*.2);background:#ffc861;border:3px solid var(--ink)}',
    '.w-shaky-table b:nth-child(2){left:6%}.w-shaky-table b:nth-child(3){right:6%}',
    '.w-shaky-kid{position:absolute;left:50%;bottom:calc(var(--u)*.3);font-size:calc(var(--u)*1.25);line-height:1;transform:translateX(calc(var(--u)*-3.2));transition:transform .6s ease,font-size .6s ease;z-index:2}',
    '.w-shaky-scene.s1 .w-shaky-kid{transform:translateX(calc(var(--u)*-2.2));font-size:calc(var(--u)*1.1)}',
    '.w-shaky-scene.s2 .w-shaky-kid,.w-shaky-scene.s3 .w-shaky-kid{transform:translateX(calc(var(--u)*-.55));font-size:calc(var(--u)*.95)}',
    '.w-shaky-hand{position:absolute;left:50%;bottom:calc(var(--u)*.45);font-size:calc(var(--u)*.55);transform:translateX(calc(var(--u)*-1.05)) scale(0);transition:transform .35s cubic-bezier(.3,1.6,.5,1);z-index:3}',
    '.w-shaky-scene.s3 .w-shaky-hand{transform:translateX(calc(var(--u)*-1.05)) scale(1)}',
    '.w-shaky-scene.is-shaking .w-shaky-world{animation:w-shaky-shake .22s linear infinite}',
    '@keyframes w-shaky-shake{0%{transform:translateX(0)}25%{transform:translateX(var(--amp,3px))}75%{transform:translateX(calc(var(--amp,3px)*-1))}100%{transform:translateX(0)}}',
    '.w-shaky-say{margin:0;font-weight:800;font-size:17px;line-height:1.25;text-align:center;color:var(--ink);min-height:1.3em}',
    '.w-shaky-moves{display:flex;gap:10px;justify-content:center;flex-wrap:nowrap;width:100%}',
    '.w-shaky-move{flex:1 1 0;max-width:190px;min-height:68px;font-size:19px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 8px}',
    '.w-shaky-move .e{font-size:28px}',
    '.w-shaky-move.is-done{background:var(--mint)}',
    '.w-shaky-move.is-pulse{animation:w-shaky-pulse .9s ease-in-out infinite}',
    '@keyframes w-shaky-pulse{50%{transform:scale(1.08);background:var(--sun)}}',
    '.w-shaky-legend{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}',
    '.w-shaky-chip{display:inline-flex;align-items:center;gap:6px;min-height:48px;padding:0 12px;border:3px solid var(--ink);border-radius:16px;background:#fff;font-weight:800;font-size:17px;box-shadow:var(--shadow)}',
    '.w-shaky-chip i{width:22px;height:8px;border-radius:6px;border:2px solid var(--ink);display:inline-block}',
    '.w-shaky-seg{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}',
    '.w-shaky-seg button{min-height:52px;min-width:52px;padding:0 12px;font-size:17px;display:inline-flex;align-items:center;gap:6px}',
    '.w-shaky-seg button.is-on{background:var(--sun)}',
    '@media (max-width:520px){.w-shaky-seg{gap:5px}.w-shaky-seg button{min-width:44px;padding:0 6px}.w-shaky-moves{gap:5px}.w-shaky-move{padding:0 3px;gap:3px;font-size:15px!important}.w-shaky-seg .t{display:none}.w-shaky-chip{font-size:15px;padding:0 9px}.w-shaky-move{font-size:16px}.w-shaky-move .e{font-size:24px}}',
    '@media (prefers-reduced-motion:reduce){.w-shaky-scene.is-shaking .w-shaky-world{animation:none}.w-shaky-move.is-pulse{animation:none;background:var(--sun)}}'
  ].join('\n');

  /* ---------- the world ---------- */
  function enter(ctx) {
    var ui = ctx.ui, h = ui.dom.h, g = ctx.globe, T = ctx.theme || FC.theme || {}, L = FC.data && FC.data.lessons && FC.data.lessons.shaky;
    var F = FC.data && FC.data.features;
    var st = S = {
      view: 'globe', toy: null, wrap: null, panel: null, style: null, resolve: {}, spots: false, staged: false, safeProg: 0,
      lines: null, dots: null, pins: null, segBtns: {}, legend: null, seg: null, timers: [], ro: null, fitRaf: 0, saved: {}, scene: null,
      moveBtns: [], say: null, boundaries: (F && F.boundaries) || [], quakes: (F && F.quakes) || [], missCount: { plates: 0, spots: 0 }, pulseT: 0
    };
    var move = T.move || { bump: { color: '#ff7a6b', name: 'Bump', icon: '' }, pull: { color: '#4fb3ee', name: 'Pull apart', icon: '' }, slide: { color: '#ffbe3d', name: 'Slide', icon: '' } };
    function rm() { return !!(ctx.settings && ctx.settings.S && ctx.settings.S.reduceMotion); }
    function gentle() { return !(ctx.settings && ctx.settings.S && ctx.settings.S.gentle === 0); }

    if (!L || !F || !F.boundaries) {
      if (FC.log) FC.log.error('Shaky Ground: lesson text or features data is missing.');
      ui.guide.say({ text: 'This world is not ready yet. Try another one.', emoji: '🌋' });
      return;
    }

    /* styles */
    st.style = document.createElement('style'); st.style.id = 'w-shaky-style'; st.style.textContent = CSS; document.head.appendChild(st.style);

    /* globe layers */
    var Ly = FC.layers, layers = [];
    function mk(name, o) { try { if (Ly && typeof Ly[name] === 'function') return Ly[name](o); } catch (e) { FC.log.error('Layer ' + name + ' failed: ' + (e && e.message)); } return null; }
    var items = st.boundaries.map(function (b) {
      return { id: b.id, paths: b.paths, color: (move[b.type] || move.bump).color, width: 4.5, outline: true, type: b.type };
    });
    st.lines = mk('lines', { id: PFX + 'lines', items: items });
    st.dots = mk('dots', { id: PFX + 'dots', items: [] });
    st.pins = mk('pins', { id: PFX + 'pins', items: [], size: 34 });
    layers = [mk('ocean'), mk('land', { colorBy: 'continent' }), st.lines, st.dots, st.pins].filter(Boolean);
    if (g && g.setLayers) g.setLayers(layers);
    if (st.dots) st.dots.visible = false;
    if (st.pins) st.pins.visible = false;
    var home = { lon: -100, lat: 12, zoom: 1 };
    if (ctx.setHome) ctx.setHome(home);
    if (g && g.setView) g.setView(home, { ms: rm() ? 0 : 650 });

    /* the toy's own canvas, and the Drop-Cover-Hold-on panel */
    st.wrap = h('div', { class: PFX + 'toy', 'data-test': 'shaky-toy' });
    var cv = h('canvas', { 'aria-label': 'A slice of the Earth. Drag a glove to move the plates.' });
    st.wrap.appendChild(cv);
    ctx.stage.appendChild(st.wrap);
    st.panel = buildPanel();
    ctx.stage.appendChild(st.panel);
    /* free play: build a thing on a table and shake it (js/sim/shakebuild.js) */
    st.buildWrap = h('div', { class: 'w-shaky-bwrap', 'data-test': 'shaky-build' });
    ctx.stage.appendChild(st.buildWrap);

    if (FC.CrossSection) {
      try {
        st.toy = new FC.CrossSection(cv, { theme: T, gentle: gentle(), mode: 'bump', onEvent: onToyEvent });
      } catch (e) { FC.log.error('The slice toy did not start: ' + (e && e.message)); }
    } else FC.log.error('The slice toy is missing.');

    /* ---------- P3: volcano pressure (hold to build steam, let go to puff) ---------- */
    var P3 = FC.p3, PL = L.play && L.play.volcano, vol = null, unbinds = [], hit = null, steamBtn = null, hinted = false;
    function reducedNow() { return !!(FC.settings && FC.settings.reduced ? FC.settings.reduced() : rm()); }
    function sstep(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
    function toyAnchor(out, mid) {                       // the volcano top (or, for the button, a spot just under the cone, clear of the info card) (cone x and land line are the toy's own numbers)
      var xs = st.toy; if (!xs || st.view !== 'toy' || xs.getMode() !== 'dive' || !xs.volcano || !xs.canvas) return false;
      var Hv = 120 * sstep(0.62, 0.95, xs.p), q = xs._scr(740, mid ? 16 : -34 - Hv), r = xs.canvas.getBoundingClientRect();
      out.x = r.left + q.x; out.y = r.top + q.y; return true;
    }
    function globeAnchor(out) {
      var pin = st.volPin, q = pin && g && g.project(pin.lonlat), ge = globeEl();
      if (!q || !ge) return false;
      var r = ge.getBoundingClientRect(); out.x = r.left + q[0]; out.y = r.top + q[1]; return true;
    }
    if (P3 && P3.volcano && PL) {
      try {
        vol = P3.volcano.create({
          anchor: function (out) { return st.volSrc === 'toy' ? toyAnchor(out, false) : globeAnchor(out); },
          gentle: gentle, reduced: reducedNow, full: PL.full,
          play: function (n, gain) { if (ctx.audio) ctx.audio.play(n, { gain: gain }); },
          onPuff: function (info) { st.puffInfo = info; if (ui.toast) ui.toast(PL.puff, { ms: 2000 }); if (st.volSrc === 'globe' && st.volPin) { var pin = st.volPin, o = { x: 0, y: 0 }; globeAnchor(o); ctx.after(900, function () { if (S === st && st.view === 'globe') showPin(pin, o); }); } }
        });
        st.vol = vol;
        hit = h('button', { type: 'button', class: 'p3-hit', 'data-test': 'volcano-hold', 'aria-label': PL.aria }, [h('span', { class: 'e', text: '♨️', 'aria-hidden': 'true' }), h('span', { text: PL.label })]);
        st.wrap.appendChild(hit);
        unbinds.push(P3.bindHold(hit, vol, { before: function () { st.volSrc = 'toy'; st.volPin = null; return !!(st.toy && st.toy.volcano); } }));
      } catch (e) { FC.log.error('Volcano pressure did not start: ' + (e && e.message)); vol = null; }
    }
    function updateHit() {
      if (!hit || !vol) return;
      var o = { x: 0, y: 0 }, on = toyAnchor(o, true);
      if (on) {
        var r = st.wrap.getBoundingClientRect();
        hit.style.left = Math.round(o.x - r.left) + 'px'; hit.style.top = Math.round(o.y - r.top) + 'px';
        if (!hinted && !st.hinted) { st.hinted = hinted = true; if (ui.toast) ui.toast(PL.hint, { ms: 2800 }); }
      }
      if (hit.classList.contains('is-on') !== on) hit.classList.toggle('is-on', on);
    }
    st.timers.push(setInterval(updateHit, 200));

    /* tray: legend (globe view) and the little mode picker (always) */
    st.legend = h('div', { class: PFX + 'legend', 'data-test': 'shaky-legend' }, ['bump', 'pull', 'slide'].map(function (k) {
      var m = move[k];
      return h('span', { class: PFX + 'chip' }, [h('i', { style: 'background:' + m.color }), m.name]);
    }));
    ui.tray.mount(st.legend);
    st.seg = h('div', { class: PFX + 'seg', role: 'group', 'aria-label': 'Look at' });
    [['globe', '🌍', 'Globe'], ['bump', '⛰️', 'Bump'], ['dive', '🌋', 'Dive'], ['pull', '🌊', 'Pull'], ['slide', '〰️', 'Slide'], ['safe', '🧎', 'Safe'], ['build', '🏗️', 'Build and shake']].forEach(function (d) {
      var b = h('button', { type: 'button', class: 'fc-btn', 'data-view': d[0], 'aria-label': d[2],
        onclick: function () { if (ctx.audio) ctx.audio.play('tap'); pick(d[0]); } }, [h('span', { class: 'e', text: d[1], 'aria-hidden': 'true' }), h('span', { class: 't', text: d[2] })]);
      st.segBtns[d[0]] = b; st.seg.appendChild(b);
    });
    if (vol) {
      steamBtn = h('button', { type: 'button', class: 'fc-btn p3-steam', 'data-test': 'steam-btn', 'aria-label': PL.aria }, [h('span', { class: 'e', text: '♨️', 'aria-hidden': 'true' }), h('span', { class: 't', text: PL.label })]);
      unbinds.push(P3.bindHold(steamBtn, vol, { before: pickPin }));
      st.seg.appendChild(steamBtn);
    }
    ui.tray.mount(st.seg);
    function pickPin() {                                 // the volcano pin nearest the middle of the globe that is on the front
      var list = st.pins ? st.pins.opts.items : [], best = null, bd = 1e9, ge = globeEl(), cx = ge ? ge.clientWidth / 2 : 0, cy = ge ? ge.clientHeight / 2 : 0;
      for (var i = 0; i < list.length; i++) {
        if (list[i].kind !== 'volcano') continue;
        var q = g.project(list[i].lonlat); if (!q) continue;
        var d = Math.hypot(q[0] - cx, q[1] - cy); if (d < bd) { bd = d; best = list[i]; }
      }
      if (!best) { if (ui.toast) ui.toast(PL.find, { ms: 2200 }); return false; }
      st.volSrc = 'globe'; st.volPin = best; return true;
    }
    function updateSteam() { if (steamBtn) steamBtn.classList.toggle('is-on', st.view === 'globe' && st.spots); }

    /* globe: press and hold on a volcano pin (stay still for a moment) builds steam; a quick tap still opens its card */
    var armed = null, armT = 0;
    function disarm() { if (armT) { clearTimeout(armT); armT = 0; } armed = null; }
    function volHook(ev) {
      if (!vol || st.view !== 'globe' || !st.spots) return false;
      if (ev.type === 'down') {
        disarm(); if (ev.count !== 1 || !st.pins) return false;
        var list = st.pins.opts.items, best = null, bd = 36;
        for (var i = 0; i < list.length; i++) {
          if (list[i].kind !== 'volcano') continue;
          var q = g.project(list[i].lonlat); if (!q) continue;
          var d = Math.hypot(q[0] - ev.x, q[1] - ev.y); if (d < bd) { bd = d; best = list[i]; }
        }
        if (!best) return false;
        armed = { pin: best, x: ev.x, y: ev.y, t0: performance.now() };
        armT = setTimeout(function () { armT = 0; if (S === st && armed && !vol.pressing()) { st.volSrc = 'globe'; st.volPin = armed.pin; vol.press(); } }, 260);
        return false;                                   // never claim: the globe still turns if the finger moves
      }
      if (!armed) return false;
      if (ev.type === 'move') { if (Math.hypot(ev.x - armed.x, ev.y - armed.y) > 10) { if (vol.pressing()) vol.cancel(); disarm(); } return false; }
      if (ev.type === 'up') {
        var held = performance.now() - armed.t0;
        if (vol.pressing()) { if (held >= 400) vol.release(); else vol.cancel(); }
        disarm();
      }
      return false;
    }
    if (vol && g && g.setPointerHook) { g.setPointerHook(volHook); st.hooked = true; }
    st.p3clean = function () {
      disarm(); unbinds.forEach(function (f) { try { f(); } catch (e) { /* gone */ } }); unbinds = [];
      if (st.hooked && g && g.setPointerHook) { g.setPointerHook(null); st.hooked = false; }
      if (vol) { vol.destroy(); vol = null; st.vol = null; }
    };

    /* ---------- views ---------- */
    function globeEl() { return document.getElementById('globe'); }
    function setView(v) {
      st.view = v;
      var ge = globeEl();
      if (ge) { if (st.saved.op == null) st.saved.op = ge.style.opacity; ge.style.transition = 'opacity .25s ease'; ge.style.opacity = v === 'globe' ? (st.saved.op || '') : '0.12'; ge.style.pointerEvents = v === 'globe' ? '' : 'none'; }
      st.wrap.classList.toggle('is-on', v === 'toy');
      st.panel.classList.toggle('is-on', v === 'safety');
      st.buildWrap.classList.toggle('is-on', v === 'build');
      if (v === 'build' && !st.build && FC.ShakeBuild) {
        st.build = FC.ShakeBuild.create(st.buildWrap, { gentle: gentle, reduced: rm, audio: ctx.audio, guess: ui.guess, onResult: onBuildResult });
      }
      if (v !== 'build' && ui.guess && ui.guess.active && ui.guess.active()) ui.guess.cancel();
      st.legend.hidden = v !== 'globe';
      st.legend.style.display = v === 'globe' ? '' : 'none';
      ['globe', 'bump', 'dive', 'pull', 'slide', 'safe', 'build'].forEach(function (k) {
        var on = (v === 'build' && k === 'build') || (v === 'globe' && k === 'globe') || (v === 'safety' && k === 'safe') || (v === 'toy' && st.toy && st.toy.getMode() === k);
        st.segBtns[k].classList.toggle('is-on', on);
        st.segBtns[k].setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (ui.card) ui.card.hide();
      if (vol && v !== 'globe') { vol.cancel(); disarm(); }
      updateSteam(); updateHit();
      if (g && g.requestRender) g.requestRender();
      fit();
    }
    st.pickView = pick;
    function pick(k) {
      if (k === 'globe') setView('globe');
      else if (k === 'safe') setView('safety');
      else if (k === 'build') setView('build');
      else { if (st.toy) { st.toy.setMode(k); st.toy.reset(); } setView('toy'); }
    }

    /* ---------- fitting the toy into the free rectangle ---------- */
    function rect(sel) { var e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e || e.hidden) return null; var r = e.getBoundingClientRect(); return r.width ? r : null; }
    function fit() {
      if (!st || !st.wrap) return;
      var vw = window.innerWidth, vh = window.innerHeight, m = 10;
      var top = (rect('.topbar') || { bottom: 56 }).bottom, gr = rect('#guide'), br = rect('#bottom'), zr = rect('#zoomTools');
      var bottom = (br ? br.top : vh - 120) - 10, right = vw - m - (zr ? zr.width + 18 : 0);
      var cands = [], a;
      a = { l: m, t: Math.max(top + 4, gr ? gr.bottom + 8 : 0), r: right, b: bottom }; cands.push(a);
      if (gr) cands.push({ l: gr.right + 16, t: top + 4, r: right, b: bottom });
      var best = null, bs = -1;
      cands.forEach(function (c) { var w = c.r - c.l, hh = c.b - c.t; if (w < 160 || hh < 120) return; var sc = Math.min(w / 1000, hh / 700); if (sc > bs) { bs = sc; best = c; } });
      if (!best) best = { l: m, t: top + 4, r: vw - m, b: Math.max(top + 140, bottom) };
      var w = best.r - best.l, hh = best.b - best.t;
      [st.wrap, st.panel, st.buildWrap].forEach(function (el) { el.style.left = Math.round(best.l) + 'px'; el.style.top = Math.round(best.t) + 'px'; el.style.width = Math.round(w) + 'px'; el.style.height = Math.round(hh) + 'px'; });
      st.fitRect = { l: best.l, t: best.t, w: w, h: hh };
      if (st.toy) st.toy.resize();
      if (st.build) st.build.resize();
    }
    function refit() { setTimeout(function () { if (S === st && st.fitRaf === 0) fit(); }, 450); if (st.fitRaf) return; st.fitRaf = requestAnimationFrame(function () { st.fitRaf = 0; if (S === st) fit(); }); }
    st.refit = refit; st.fit = fit;
    window.addEventListener('resize', refit);
    ctx.cleanup(function () { window.removeEventListener('resize', refit); });
    var bt = document.getElementById('bottom');
    if (bt && typeof ResizeObserver === 'function') { st.ro = new ResizeObserver(refit); st.ro.observe(bt); var gd = document.getElementById('guide'); if (gd) st.ro.observe(gd); }

    /* ---------- settings follow ---------- */
    function onSettings() { if (st.toy) st.toy.setGentle(gentle()); }
    if (ctx.settings && ctx.settings.on) { ctx.settings.on('change', onSettings); ctx.cleanup(function () { if (ctx.settings.off) ctx.settings.off('change', onSettings); }); }

    /* ---------- cards ---------- */
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function card(o) { if (ui.card) ui.card.show(o); }
    function showBoundary(b, info) {
      var c = L.cards.boundary[b.type] || L.cards.boundary.bump, mv = move[b.type] || move.bump;
      if (ctx.audio) ctx.audio.play('pop');
      flash(b);
      card({ title: b.name, emoji: mv.icon ? '🧩' : '🧩', color: mv.color, body: '<p><strong>' + esc(c.title) + '.</strong> ' + esc(c.body) + '</p>', anchor: info && { x: info.x, y: info.y } });
      resolve('plates');
    }
    function flash(b) {
      var it = null, i; for (i = 0; i < st.lines.opts.items.length; i++) if (st.lines.opts.items[i].id === b.id) it = st.lines.opts.items[i];
      if (!it) return;
      it.width = 8; if (g.requestRender) g.requestRender();
      ctx.after(900, function () { if (S === st) { it.width = 4.5; if (g.requestRender) g.requestRender(); } });
    }
    function showPin(p, info) {
      if (ctx.audio) ctx.audio.play('pop');
      var line = p.kind === 'volcano' ? L.cards.volcano : L.cards.mountain;
      card({ title: p.name, emoji: p.emoji, color: p.kind === 'volcano' ? T.coral : T.sun, body: '<p>' + esc(p.blurb || '') + '</p><p>' + esc(line) + '</p>' + (p.kind === 'volcano' && PL ? '<p>' + esc(PL.hint) + '</p>' : ''), anchor: info && { x: info.x, y: info.y } });
      resolve('spots');
    }
    function showQuake(q, info) {
      if (ctx.audio) ctx.audio.play('pop');
      card({ title: 'On a plate edge', emoji: '〰️', color: T.sun, body: '<p>' + esc(q.kind || 'A big shake long ago') + '.</p><p>' + esc(q.edge || 'Plates met here') + '.</p><p>' + esc(L.cards.quake) + '</p>', anchor: info && { x: info.x, y: info.y } });
      resolve('spots');
    }
    function resolve(k) { var r = st.resolve[k]; if (r) { st.resolve[k] = null; r(true); } }
    /* a shake result ends step 8 only while that step is waiting (free play shakes say nothing) */
    function onBuildResult() {
      if (!st.resolve.built) return;
      var c = L.cards.build;
      card({ title: c.title, emoji: c.emoji, color: T.mint, body: '<p>' + esc(c.body) + '</p>' });
      resolve('built');
    }

    /* ---------- globe taps ---------- */
    function nearestQuake(x, y) {
      var best = null, bd = 30, list = st.dots ? st.dots.opts.items : [];
      for (var i = 0; i < list.length; i++) { var q = g.project(list[i].lonlat); if (!q) continue; var d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = list[i]; } }
      return best;
    }
    function onTap(info) {
      if (st.view !== 'globe' || !info || typeof info.x !== 'number') return;
      var key = st.spots ? 'spots' : 'plates';
      if (st.spots) {
        if (info.pin && info.pin.kind) { showPin(info.pin, info); return; }
        var q = nearestQuake(info.x, info.y);
        if (q) { showQuake(q.src, info); return; }
      }
      var b = nearestBoundary(g, st.boundaries, info.x, info.y, 24);
      if (b) { showBoundary(b, info); return; }
      if (!st.resolve[key]) return;                     // free play: a miss says nothing
      st.missCount[key]++;
      if (ui.toast) ui.toast(L.cards.misses[key], { ms: 1800 });
      if (st.missCount[key] >= 2) { st.missCount[key] = 0; pulseHint(); }
    }
    function pulseHint() {
      var list = st.spots ? (st.pins ? st.pins.opts.items : []) : st.lines.opts.items;
      var it = list[0]; if (!it) return;
      var prev = it.size, prevW = it.width;
      if (st.spots) it.size = 50; else it.width = 9;
      if (g.requestRender) g.requestRender();
      ctx.after(1200, function () { if (S === st) { if (st.spots) it.size = prev; else it.width = prevW; if (g.requestRender) g.requestRender(); } });
    }
    ctx.on('tap', onTap);

    /* ---------- spots: quakes, volcanoes and mountains appear one by one ---------- */
    function buildSpots() {
      var pins = [], dots = [], vols = F.volcanoes || [], taken = [];
      vols.forEach(function (v) {                      // greedy thinning so pins do not pile up at zoom 1
        for (var i = 0; i < taken.length; i++) if (Math.abs(taken[i][0] - v.lonlat[0]) < 7 && Math.abs(taken[i][1] - v.lonlat[1]) < 7) return;
        taken.push(v.lonlat); pins.push({ id: v.id, lonlat: v.lonlat, emoji: '🌋', kind: 'volcano', name: v.name, blurb: v.blurb, plate: v.plate });
      });
      ['himalaya', 'alps', 'rockies', 'andes', 'appalachians'].forEach(function (id) {
        var l = (F.landmarks || []).filter(function (x) { return x.id === id; })[0];
        if (l) pins.push({ id: l.id, lonlat: l.lonlat, emoji: l.emoji || '⛰️', kind: 'mountain', name: l.name, blurb: l.blurb, plate: l.plate });
      });
      (st.quakes || []).forEach(function (q) {
        var d = { id: q.id, lonlat: q.lonlat, color: (move.slide || {}).color || '#ffbe3d', r: Math.round(4 + Math.max(0, q.mag - 7) * 2), pulse: true, src: q };
        dots.push(d);
      });
      return { pins: pins, dots: dots };
    }
    function showSpots() {
      st.spots = true; updateSteam();
      if (st.dots) st.dots.visible = true;
      if (st.pins) st.pins.visible = true;
      if (st.staged) { if (g.requestRender) g.requestRender(); return; }
      st.staged = true;
      var all = buildSpots(), seq = [], i;
      for (i = 0; i < Math.max(all.pins.length, all.dots.length); i++) { if (all.dots[i]) seq.push(['dots', all.dots[i]]); if (all.pins[i]) seq.push(['pins', all.pins[i]]); }
      if (rm()) { seq.forEach(function (s) { st[s[0]].opts.items.push(s[1]); }); if (g.requestRender) g.requestRender(); return; }
      var n = 0;
      var t = setInterval(function () {
        if (S !== st) { clearInterval(t); return; }
        for (var k = 0; k < 2 && n < seq.length; k++, n++) st[seq[n][0]].opts.items.push(seq[n][1]);
        if (g.requestRender) g.requestRender();
        if (n >= seq.length) clearInterval(t);
      }, 70);
      st.timers.push(t);
      ctx.cleanup(function () { clearInterval(t); });
    }

    /* ---------- toy events ---------- */
    var MILESTONE = { 'mountain-born': 'bump', 'volcano-born': 'dive', 'new-floor': 'pull', 'first-quake': 'slide' };
    function onToyEvent(e) {
      if (!S || S !== st || !e || e.type !== 'milestone') return;
      var mode = MILESTONE[e.id]; if (!mode) return;
      var c = L.cards.toy[mode];
      card({ title: c.title, emoji: c.emoji, color: mode === 'dive' ? T.coral : mode === 'pull' ? T.sky : mode === 'slide' ? T.sun : T.mint, body: '<p>' + esc(c.body) + '</p>' });
      resolve(mode);
    }

    /* ---------- the safety panel ---------- */
    function buildPanel() {
      var sc = L.safety, scene = h('div', { class: PFX + 'scene', 'data-test': 'shaky-scene', role: 'img', 'aria-label': 'A child practising Drop, Cover, Hold on beside a table.' }, [
        h('div', { class: PFX + 'world' }, [
          h('div', { class: PFX + 'ground' }),
          h('div', { class: PFX + 'table' }, [h('i'), h('b'), h('b')]),
          h('div', { class: PFX + 'kid', text: '🧒', 'aria-hidden': 'true' }),
          h('div', { class: PFX + 'hand', text: '✊', 'aria-hidden': 'true' })
        ])
      ]);
      st.scene = scene;
      st.kid = scene.querySelector('.' + PFX + 'kid');
      st.say = h('p', { class: PFX + 'say', 'data-test': 'shaky-say', 'aria-live': 'polite', text: 'Tap the three buttons, in order.' });
      var moves = h('div', { class: PFX + 'moves' });
      sc.moves.forEach(function (mv, i) {
        var b = h('button', { type: 'button', class: 'fc-btn ' + PFX + 'move', 'data-move': mv.id, 'aria-label': mv.label,
          onclick: function () { tapMove(i); } }, [h('span', { class: 'e', text: mv.emoji, 'aria-hidden': 'true' }), mv.label]);
        st.moveBtns.push(b); moves.appendChild(b);
      });
      return h('div', { class: PFX + 'panel', 'data-test': 'shaky-panel' }, [scene, st.say, moves]);
    }
    function resetSafety() {
      st.safeProg = 0;
      st.scene.className = PFX + 'scene';
      st.kid.textContent = '🧒';
      st.moveBtns.forEach(function (b) { b.classList.remove('is-done', 'is-pulse'); });
      st.say.textContent = 'Tap the three buttons, in order.';
    }
    function tapMove(i) {
      if (st.safeProg >= 3) { return; }
      var r = safetyNext(st.safeProg, i), sc = L.safety;
      st.moveBtns.forEach(function (b) { b.classList.remove('is-pulse'); });
      if (!r.ok) {
        if (ctx.audio) ctx.audio.play('boing');
        st.say.textContent = sc.wrong[st.safeProg];
        st.moveBtns[st.safeProg].classList.add('is-pulse');
        return;
      }
      if (ctx.audio) ctx.audio.play(r.done ? 'chime' : 'pop');
      st.moveBtns[i].classList.add('is-done');
      st.safeProg = r.progress;
      st.say.textContent = sc.moves[i].say;
      st.scene.classList.remove('s1', 's2', 's3'); st.scene.classList.add('s' + r.progress);
      st.kid.textContent = '🧎';
      if (r.done) finishSafety();
    }
    function finishSafety() {
      var sc = L.safety, amp = gentle() ? 2 : 5;
      st.scene.style.setProperty('--amp', amp + 'px');
      if (!rm()) st.scene.classList.add('is-shaking');
      var t = setTimeout(function () {
        if (S !== st) return;
        st.scene.classList.remove('is-shaking');
        st.say.textContent = sc.calm + ' ' + sc.closing;
        resolve('safe');
      }, rm() ? 300 : 1500);
      st.timers.push(t);
      ctx.cleanup(function () { clearTimeout(t); });
    }
    function wait(k) { return new Promise(function (res) { st.resolve[k] = res; }); }

    /* ---------- the lesson ---------- */
    function toyStep(i, mode) {
      var s = L.steps[i], G = mode === 'pull' && L.guess, tok = 0;
      return {
        id: s.id, text: s.guide, hint: s.hint, autoNext: false,
        enter: function () {
          var start = function () { if (S === st && st.toy) { st.toy.setMode(mode); st.toy.reset(); } };
          setView('toy');
          if (!(G && ui.guess)) { start(); return; }
          var my = ++tok;                                  // guess first, then the toy wakes up
          ui.guess({ question: G.pullQ, options: [{ id: 'rock', emoji: '\uD83C\uDF0B', label: G.rock }, { id: 'water', emoji: '\uD83D\uDCA7', label: G.water }, { id: 'ice', emoji: '\uD83E\uDDCA', label: G.ice }],
            answer: 'rock', kindLine: G.kind, rightLine: G.right }).then(function () { if (my === tok) start(); });
        },
        exit: G ? function () { tok++; if (ui.guess) ui.guess.cancel(); } : undefined,
        done: function () { return wait(mode); }
      };
    }
    var steps = [
      { id: L.steps[0].id, text: L.steps[0].guide, hint: L.steps[0].hint, autoNext: false,
        enter: function () { setView('globe'); },
        done: function () { return wait('plates'); } },
      toyStep(1, 'bump'), toyStep(2, 'dive'), toyStep(3, 'pull'), toyStep(4, 'slide'),
      { id: L.steps[5].id, text: L.steps[5].guide, hint: L.steps[5].hint, autoNext: false,
        enter: function () { setView('globe'); showSpots(); },
        done: function () { return wait('spots'); } },
      { id: L.steps[6].id, text: L.steps[6].guide, hint: L.steps[6].hint, autoNext: false,
        enter: function () { resetSafety(); setView('safety'); },
        done: function () { return wait('safe'); } },
      { id: L.steps[7].id, text: L.steps[7].guide, hint: L.steps[7].hint, autoNext: false,
        enter: function () {
          setView('globe');
          ui.guide.say({ text: L.steps[7].guide, buttons: [{ label: L.buildButton, icon: '🏗️', kind: 'primary', ariaLabel: L.buildButton + ': open the table',
            onClick: function () { setView('build'); } }] });
        },
        exit: function () { if (ui.guess && ui.guess.active && ui.guess.active()) ui.guess.cancel(); },
        done: function () { return wait('built'); } }
    ];
    ui.runLesson({ id: ID, steps: steps, goFurther: L.goFurther, onFinish: function () {} });
    setView('globe');
    fit();

    FC.shaky = {
      view: function () { return S && S.view; }, toy: function () { return S && S.toy; }, fit: function () { return S && S.fitRect; },
      safetyNext: safetyNext, nearestBoundary: function (x, y, px) { return S ? nearestBoundary(g, S.boundaries, x, y, px || 24) : null; },
      volcano: function () { return S && S.vol ? S.vol.state() : null; },
      build: function () { return S && S.build; }, pick: function (k) { return S && S.pickView && S.pickView(k); },
      state: function () { return S && { view: S.view, safeProg: S.safeProg, spots: S.spots, pins: S.pins ? S.pins.opts.items.length : 0, dots: S.dots ? S.dots.opts.items.length : 0 }; }
    };
  }

  function exit(ctx) {
    var st = S;
    S = null;
    if (!st) return;
    try {
      if (FC.ui && FC.ui.guess) FC.ui.guess.cancel();
      st.timers.forEach(function (t) { clearInterval(t); clearTimeout(t); });
      if (st.p3clean) st.p3clean();
      if (st.build) { try { st.build.destroy(); } catch (e) { /* gone */ } st.build = null; }
      if (st.fitRaf) cancelAnimationFrame(st.fitRaf);
      if (st.ro) { st.ro.disconnect(); st.ro = null; }
      if (st.toy) { try { st.toy.destroy(); } catch (e) { /* already gone */ } }
      [st.wrap, st.panel, st.buildWrap, st.style].forEach(function (el) { if (el && el.parentNode) el.parentNode.removeChild(el); });
      var ge = document.getElementById('globe');
      if (ge) { ge.style.opacity = st.saved.op || ''; ge.style.pointerEvents = ''; ge.style.transition = ''; }
      if (ctx && ctx.globe && ctx.globe.removeLayer) {
        [PFX + 'lines', PFX + 'dots', PFX + 'pins'].forEach(function (id) { try { ctx.globe.removeLayer(id); } catch (e) { /* none */ } });
      }
      if (ctx && ctx.ui && ctx.ui.tray) ctx.ui.tray.clear();
      if (ctx && ctx.ui && ctx.ui.card) ctx.ui.card.hide();
    } catch (e) { if (FC.log) FC.log.error('Shaky Ground exit: ' + (e && e.message)); }
    FC.shaky = { safetyNext: safetyNext, nearestBoundary: null };
  }

  FC.worlds.register({
    id: ID, title: 'Shaky Ground', emoji: '🌋', tagline: 'Plates bump, pull apart and slide.', color: '#ff9f7f',
    enter: enter, exit: exit, onResize: function () { if (S && S.refit) S.refit(); }
  });
})();
