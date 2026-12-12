/* Felix Continents: world 2, Moving Land (classic script; registers the world "moving", sets FC.worldMoving for tests and window.__fc.moving while inside).
 * Big idea: the continents move very slowly, they once fitted together as one big land, and they still move.
 * Tools: a time machine slider (the five stops of FC.data.drift, "Pangaea" left, "Now" right) with a play button; a jigsaw of the seven continents.
 * Time travel: globe.setPose(plate -> FC.data.drift.poseAt(age)) and globe.setAge(age); land is coloured by plate (the globe does that whenever a pose is set).
 * Jigsaw: a custom layer; each continent is a rigid piece whose "plate id" is 'puz-<continent>', so the globe's own pose machinery moves it.
 * Facts: research/02_moving_land/facts.md (F1 to F13) and eli5.md only. Dates are "about". Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var RAD = Math.PI / 180, DEG = 180 / Math.PI;
  var PIECES = ['africa', 'antarctica', 'asia', 'europe', 'north-america', 'oceania', 'south-america'];
  var PIECE_ANIMAL = { africa: '🦁', antarctica: '🐧', asia: '🐼', europe: '🦌', 'north-america': '🦬', oceania: '🦘', 'south-america': '🦥' };
  var ANIMAL_PINS = [ // landmark id -> plate (so the pin rides on its plate)
    { id: 'serengeti-lion', plate: 'AF' }, { id: 'panda', plate: 'EA' }, { id: 'lapland-reindeer', plate: 'EA' }, { id: 'yellowstone-bison', plate: 'NA' },
    { id: 'rainforest-sloth', plate: 'SA' }, { id: 'red-kangaroo', plate: 'AU' }, { id: 'emperor-penguin', plate: 'AN' }];
  var STOP_ICON = { pangaea: '🌿', breaking: '🦕', wide: '🌸', dinosaurs: '🦖', today: '🧒' };
  var STOP_NAME = { pangaea: 'Pangaea', breaking: 'Pangaea cracks', wide: 'A wider Atlantic', dinosaurs: 'Big dinosaurs', today: 'Today' };
  var DIM_FOR_FIT = ['NA', 'GL', 'EA', 'IN', 'AU', 'AN', 'AR'];
  var SNAP_DEG = 6, SNAP_STOP = 8;

  var LINES = [];                                            // every line this world writes itself, for the text lint
  function say(t) { LINES.push(t); return t; }
  var T = {
    fitDone: say('They fit like puzzle pieces!'),
    oneYear: say('A plate moves a few centimetres in a year. A fingernail grows about as much.'),
    speedCard: say('The Atlantic grows about 2.5 centimetres a year. In 100 million years, that is about 2,500 kilometres!'),
    speedTitle: say('Slow, but it adds up'),
    pangaeaTitle: say('Pangaea'),
    pangaeaBody: say('Say it: pan-JEE-uh. The land is one big land, about 250 million years ago.'),
    indiaTitle: say('India meets Asia'),
    indiaBody: say('India sailed north and bumped into Asia, about 50 million years ago. The land crumpled up into mountains.'),
    indiaMore: say('Why did mountains rise? See Shaky Ground!'),
    allHome: say('All seven are home! The map is back.'),
    hintBtn: say('Show me where'),
    wrongHome: say('Drag a piece near its home. It snaps in!'),
    noData: say('The moving land is not here yet. Try again later.')
  };

  /* ------------------------------------------------------------------------------------------ small helpers */
  function reduced() { return !!(FC.settings && FC.settings.reduced && FC.settings.reduced()); }
  function play(n, o) { if (FC.audio) FC.audio.play(n, o); }
  function toast(t, k) { if (FC.ui && FC.ui.toast) FC.ui.toast(t, { kind: k || 'info', ms: 2600 }); }
  function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* outline of a polygon feature without the artificial edges on the date line and at the poles (a MultiLineString) */
  function outlineOf(f) {
    var g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates, lines = [];
    function seam(a, b) { return (Math.abs(a[0]) >= 179.9999 && Math.abs(b[0]) >= 179.9999) || (Math.abs(a[1]) >= 89.9999 && Math.abs(b[1]) >= 89.9999); }
    polys.forEach(function (poly) {
      poly.forEach(function (ring) {
        var run = [ring[0]];
        for (var i = 1; i < ring.length; i++) {
          if (seam(ring[i - 1], ring[i])) { if (run.length > 1) lines.push(run); run = [ring[i]]; } else run.push(ring[i]);
        }
        if (run.length > 1) lines.push(run);
      });
    });
    return { type: 'MultiLineString', coordinates: lines };
  }
  /* the point at `dist` degrees from `c` along `bearing` degrees */
  function destination(c, bearing, dist) {
    var la = c[1] * RAD, lo = c[0] * RAD, d = dist * RAD, b = bearing * RAD;
    var la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b));
    var lo2 = lo + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
    return [((lo2 * DEG + 540) % 360) - 180, la2 * DEG];
  }

  var CSS =
    '.w-moving-tray{display:flex;flex-direction:column;align-items:center;gap:6px;width:min(94vw,600px)}' +
    '.w-moving-chip{display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;gap:2px 10px;min-height:30px;padding:2px 14px;border:3px solid var(--ink,#2f2d3d);border-radius:16px;background:#fff;font-weight:800;font-size:17px;line-height:1.2;text-align:center}' +
    '.w-moving-chip .n{font-size:18px}.w-moving-chip .a{font-size:15px;font-weight:700;opacity:.85}' +
    '.w-moving-row{display:flex;align-items:center;gap:10px;width:100%;padding-right:8px;box-sizing:border-box}' +
    '.w-moving-play{flex:0 0 68px;width:68px;height:68px;min-height:68px;padding:0;border-radius:50%;background:var(--sun,#ffc861)}' +
    '.w-moving-slider{position:relative;flex:1 1 auto;min-width:0;height:88px;touch-action:none;cursor:pointer;user-select:none;-webkit-user-select:none;outline-offset:2px}' +
    '.w-moving-track{position:absolute;left:34px;right:34px;top:28px;height:14px;border:3px solid var(--ink,#2f2d3d);border-radius:9px;background:linear-gradient(90deg,#ffe9a8,#bfe8d2 60%,#b5e3f8)}' +
    '.w-moving-stop{position:absolute;top:20px;width:30px;height:30px;margin-left:-15px;display:flex;align-items:center;justify-content:center;font-size:20px;line-height:1;pointer-events:none}' +
    '.w-moving-thumb{position:absolute;top:1px;width:68px;height:68px;border:4px solid var(--ink,#2f2d3d);border-radius:50%;background:#fff;box-shadow:3px 4px 0 rgba(47,45,61,.35);display:flex;align-items:center;justify-content:center;font-size:32px;z-index:2;pointer-events:none}' +
    '.w-moving-slider.is-focus .w-moving-thumb,.w-moving-slider:focus-visible .w-moving-thumb{outline:4px solid #4fb3ee}' +
    '.w-moving-end{position:absolute;top:72px;font-size:13px;font-weight:800;line-height:1;pointer-events:none}' +
    '.w-moving-extra,.w-moving-puz{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px}' +
    '.w-moving-extra[hidden],.w-moving-puz[hidden],.w-moving-row[hidden],.w-moving-chip[hidden]{display:none}' +
    '.w-moving-btn{min-height:56px;font-size:18px}' +
    '.w-moving-status{font-weight:800;font-size:18px;padding:0 6px}' +
    '@media (max-width:520px){.w-moving-chip{font-size:15px}.w-moving-chip .n{font-size:16px}.w-moving-chip .a{font-size:14px}.w-moving-row{gap:6px}.w-moving-end{font-size:12px}}';

  var S = null;                                             // the running state; null when the world is not entered

  /* ------------------------------------------------------------------------------------------ time machine */
  function stopsList() { return (FC.data.drift.stages || []).map(function (s) { return { id: s.id, age: s.age }; }); }
  function maxAge() { var st = FC.data.drift.stages; return st && st.length ? st[0].age : 250; }
  function frac(age) { return 1 - clamp(age / S.max, 0, 1); }
  function posCss(f) { return 'calc(' + (34 + 0) + 'px + ' + (f * 100).toFixed(3) + '% - ' + (f * 68).toFixed(2) + 'px)'; }

  function computePoses() {
    var M = FC.math, p = FC.data.drift.poseAt(S.age);        // a fresh object each call: the globe caches by array identity
    if (S.frame && p[S.frame] && M) {
      var inv = M.qInv(p[S.frame]);
      for (var id in p) if (Object.prototype.hasOwnProperty.call(p, id)) p[id] = M.qMul(inv, p[id]);
    }
    return p;
  }
  function poseFn(id) {
    if (!S) return null;
    if (S.mode === 'puzzle') return S.puzQ[id] || null;
    return (S.poses && S.poses[id]) || null;
  }
  function chipText(age) {
    var near = null, best = 6.5;
    S.stops.forEach(function (s) { var d = Math.abs(s.age - age); if (d < best) { best = d; near = s; } });
    var a = age < 0.5 ? '' : 'About ' + (age >= 10 ? Math.round(age / 5) * 5 : Math.round(age)) + ' million years ago';
    return { name: age < 0.5 ? 'Today' : near ? (STOP_NAME[near.id] || near.id) : '', ago: a };
  }
  function updateUI() {
    var f = frac(S.age), c = chipText(S.age);
    S.thumb.style.left = posCss(f);
    S.chipN.textContent = c.name; S.chipN.hidden = !c.name; S.chipA.textContent = c.ago; S.chipA.hidden = !c.ago;
    S.slider.setAttribute('aria-valuenow', String(Math.round(S.age)));
    S.slider.setAttribute('aria-valuetext', c.name ? c.name + ', ' + c.ago : c.ago);
  }
  function setFrame(fr) { S.frame = fr; S.poses = computePoses(); S.g.invalidatePose(); }
  /* the one place the age changes: poses, globe age, controls, and the step conditions */
  function setAge(a, user) {
    if (!S) return;
    a = clamp(a, 0, S.max);
    S.age = a;
    S.poses = computePoses();
    S.g.setAge(a);
    S.g.invalidatePose();
    updateUI();
    if (S.onAge) S.onAge(a, !!user);
  }
  function stopTween() { if (S && S.tw) { cancelAnimationFrame(S.tw.raf); S.tw = null; if (S.playBtn) setPlayIcon(false); } }
  function tween(to, ms, done, opt) {
    stopTween();
    var from = S.age;
    if (reduced() || ms <= 0 || from === to) { setAge(to, false); if (done) done(); return; }
    var t0 = null, tw = (S.tw = { raf: 0, done: done, playing: !!(opt && opt.playing) });
    function step(t) {
      if (!S || S.tw !== tw) return;
      if (t0 == null) t0 = t;
      var k = Math.min(1, (t - t0) / ms), e = opt && opt.linear ? k : ease(k);
      setAge(from + (to - from) * e, false);
      if (k < 1) tw.raf = requestAnimationFrame(step);
      else { S.tw = null; setPlayIcon(false); if (tw.done) tw.done(); }
    }
    tw.raf = requestAnimationFrame(step);
    if (opt && opt.playing) setPlayIcon(true);
  }
  function setPlayIcon(on) {
    if (!S || !S.playBtn) return;
    S.playBtn.innerHTML = on
      ? '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="#2f2d3d"/></svg>'
      : '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><path d="M8 4.5L19 12 8 19.5z" fill="#2f2d3d" stroke="#2f2d3d" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    S.playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
  }
  function onPlay() {
    if (!S) return;
    play('tap');
    if (S.tw && S.tw.playing) { stopTween(); return; }
    if (S.age < 1) setAge(S.max, false);
    var ms = reduced() ? 0 : Math.max(2500, S.age / S.max * 18000);
    tween(0, ms, null, { linear: true, playing: true });
  }
  function snapToStop() {
    var best = null, bd = SNAP_STOP + 0.0001;
    S.stops.forEach(function (s) { var d = Math.abs(s.age - S.age); if (d < bd) { bd = d; best = s; } });
    if (best && bd > 0.001) { play('tap'); tween(best.age, 220); }
  }

  function buildSlider(h) {
    var slider = h('div', { class: 'w-moving-slider', role: 'slider', tabindex: '0', 'aria-label': 'Time machine', 'aria-valuemin': '0', 'aria-valuemax': String(S.max), 'data-test': 'time-slider' });
    slider.appendChild(h('div', { class: 'w-moving-track' }));
    S.stops.forEach(function (s) {
      var el = h('span', { class: 'w-moving-stop', 'data-stop': s.id, text: STOP_ICON[s.id] || '•' });
      el.style.left = posCss(frac(s.age)); slider.appendChild(el);
    });
    var l = h('span', { class: 'w-moving-end', text: 'Pangaea' }); l.style.left = '4px'; slider.appendChild(l);
    var r = h('span', { class: 'w-moving-end', text: 'Now' }); r.style.right = '4px'; slider.appendChild(r);
    S.thumb = h('div', { class: 'w-moving-thumb', 'aria-hidden': 'true', text: '🕰️' }); slider.appendChild(S.thumb);

    function ageAt(clientX) {
      var rc = slider.getBoundingClientRect(), w = Math.max(1, rc.width - 68), f = clamp((clientX - rc.left - 34) / w, 0, 1);
      return S.max * (1 - f);
    }
    var drag = null;
    slider.addEventListener('pointerdown', function (e) {
      if (!S || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); stopTween();
      drag = { id: e.pointerId };
      try { slider.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      slider.classList.add('is-focus');
      setAge(ageAt(e.clientX), true);
    });
    slider.addEventListener('pointermove', function (e) { if (drag && drag.id === e.pointerId && S) setAge(ageAt(e.clientX), true); });
    function end(e) {
      if (!drag || drag.id !== e.pointerId) return;
      drag = null; slider.classList.remove('is-focus');
      try { slider.releasePointerCapture(e.pointerId); } catch (er) { /* fine */ }
      if (S) snapToStop();
    }
    slider.addEventListener('pointerup', end); slider.addEventListener('pointercancel', end);
    slider.addEventListener('keydown', function (e) {
      var d = 0;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') d = 5; else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') d = -5;
      else if (e.key === 'Home') { stopTween(); setAge(S.max, true); e.preventDefault(); return; } else if (e.key === 'End') { stopTween(); setAge(0, true); e.preventDefault(); return; }
      if (d) { e.preventDefault(); stopTween(); setAge(S.age + d, true); }
    });
    return slider;
  }

  /* ------------------------------------------------------------------------------------------ extra tray buttons (one row, changes per step) */
  function setExtra(list) {
    var ex = S.extra, h = FC.ui.dom.h;
    FC.ui.dom.clear(ex);
    (list || []).forEach(function (b) {
      ex.appendChild(h('button', { type: 'button', class: 'fc-btn w-moving-btn' + (b.primary ? ' fc-btn--primary' : ''), 'data-test': b.test, 'aria-label': b.label, onclick: function () { if (S) b.onClick(); } },
        [b.emoji ? h('span', { 'aria-hidden': 'true', text: b.emoji }) : null, h('span', { text: b.label })]));
    });
    ex.hidden = !list || !list.length;
  }

  /* ------------------------------------------------------------------------------------------ India's path */
  function buildPath() {
    var M = FC.math, d = FC.data.drift, pts = [], saved = S.frame, from = 100, a, p, ll;
    for (a = from; a >= 0; a -= 2) {
      p = d.poseAt(a);
      var q = p.IN, e = p.EA;
      if (e && M) q = M.qMul(M.qInv(e), q);                 // seen from Asia (Eurasia held still)
      ll = M.qRotateLonLat(q, S.indiaPt);
      pts.push({ age: a, ll: ll });
    }
    S.pathPts = pts; S.frame = saved;
  }
  function pathLayer() {
    return { id: 'w-moving-path', overlay: true, opts: {}, visible: false,
      draw: function (ctx, g) {
        if (!S || !S.pathPts || S.age > 100.01) return;
        var pts = S.pathPts, n = 0, started = false, last = null, i, p;
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        var col = (g.theme && g.theme.move && g.theme.move.bump && g.theme.move.bump.color) || '#ff7a6b';
        for (var pass = 0; pass < 2; pass++) {
          ctx.beginPath(); started = false;
          for (i = 0; i < pts.length; i++) {
            if (pts[i].age < S.age - 0.01) break;
            p = g.project(pts[i].ll);
            if (!p) { started = false; continue; }
            if (!started) { ctx.moveTo(p[0], p[1]); started = true; } else ctx.lineTo(p[0], p[1]);
            last = p; n++;
          }
          ctx.strokeStyle = pass === 0 ? g.ink : col; ctx.lineWidth = pass === 0 ? 10 : 6; ctx.stroke();
        }
        ctx.restore(); g.drawn.indiaPath = n;
      } };
  }

  /* ------------------------------------------------------------------------------------------ the jigsaw */
  function makePieces() {
    var d = FC.data.landGeo ? FC.data.landGeo('hi') : null, lo = FC.data.landGeo ? FC.data.landGeo('lo') : null;
    if (!d || !d.continents) return null;
    var th = (FC.theme && FC.theme.continents) || {}, pieces = {}, by = {}, loBy = {};
    d.continents.features.forEach(function (f) { by[String(f.id != null ? f.id : f.properties.id)] = f; });
    ((lo || d).continents.features).forEach(function (f) { loBy[String(f.id != null ? f.id : f.properties.id)] = f; });
    PIECES.forEach(function (id) {
      var f = by[id]; if (!f) return;
      var c = (d.centers && d.centers[id]) || [0, 0];
      pieces[id] = { id: id, f: f, hitF: loBy[id] || f, out: outlineOf(f), home: { type: 'Feature', properties: {}, geometry: f.geometry }, c: c, color: (th[id] && th[id].color) || '#e8e4f0',
        name: (f.properties && f.properties.name) || id, placed: false };
    });
    return pieces;
  }
  function scatter(seed) {
    var M = FC.math, r = rng(seed);
    S.seed = seed; S.puzOrder = []; S.puzQ = {};
    PIECES.forEach(function (id) {
      var pc = S.pieces[id]; if (!pc) return;
      pc.placed = false;
      var spin = (r() * 2 - 1) * 40, dist = 20 + r() * 35, bearing = r() * 360;
      var qs = M.qFromAxisAngle(M.toVec(pc.c[0], pc.c[1]), spin * RAD);
      var dest = destination(pc.c, bearing, dist);
      var qt = M.qFromTwoVecs(M.toVec(pc.c[0], pc.c[1]), M.toVec(dest[0], dest[1]));
      S.puzQ['puz-' + id] = M.qMul(qt, qs);
      S.puzOrder.push(id);
    });
    S.g.invalidatePose(); puzStatus();
  }
  function placedCount() { var n = 0; PIECES.forEach(function (id) { if (S.pieces[id] && S.pieces[id].placed) n++; }); return n; }
  function puzStatus() { if (S && S.status) S.status.textContent = '⭐ ' + placedCount() + ' of ' + PIECES.length + ' home'; }
  function shownCentre(id) { var pc = S.pieces[id]; return FC.math.qRotateLonLat(S.puzQ['puz-' + id], pc.c); }
  function pieceAt(ll) {
    var M = FC.math;
    for (var i = S.puzOrder.length - 1; i >= 0; i--) {
      var id = S.puzOrder[i], pc = S.pieces[id];
      if (pc.placed) continue;
      var q = S.puzQ['puz-' + id], pt = M.qRotateLonLat(M.qInv(q), ll);
      if (window.d3 && d3.geoContains(pc.hitF, pt)) return pc;
    }
    return null;
  }
  function screenOf(ll) {
    var p = S.g.project(ll), c = document.getElementById('globe'), r = c ? c.getBoundingClientRect() : { left: 0, top: 0 };
    return p ? { x: r.left + p[0], y: r.top + p[1] } : null;
  }
  function snapHome(pc) {
    var M = FC.math, key = 'puz-' + pc.id, q0 = S.puzQ[key], t0 = null, ms = reduced() ? 0 : 200;
    pc.placed = true; S.puzOrder.splice(S.puzOrder.indexOf(pc.id), 1); S.puzOrder.unshift(pc.id);
    play('chime'); puzStatus();
    var sc = screenOf(pc.c); if (sc && FC.ui.confetti) FC.ui.confetti(sc.x, sc.y, { count: 18 });
    var snap = (S.snap = { raf: 0 });
    function fin() {
      S.snap = null; S.puzQ[key] = M.qIdentity(); S.g.invalidatePose();
      if (placedCount() === PIECES.length) {
        play('win'); if (FC.ui.confetti) FC.ui.confetti(); toast(T.allHome, 'good');
        if (S.onAllHome) S.onAllHome();
      }
      if (S.onPlaced) S.onPlaced(placedCount());
    }
    if (!ms) { fin(); return; }
    function step(t) {
      if (!S || S.snap !== snap) return;
      if (t0 == null) t0 = t;
      var k = Math.min(1, (t - t0) / ms);
      S.puzQ[key] = M.qSlerp(q0, M.qIdentity(), ease(k)); S.g.invalidatePose();
      if (k < 1) snap.raf = requestAnimationFrame(step); else fin();
    }
    snap.raf = requestAnimationFrame(step);
  }
  function puzzleHook(ev) {
    if (!S || S.mode !== 'puzzle') return false;
    var M = FC.math;
    if (ev.type === 'down') {
      if (ev.count !== 1 || !ev.lonlat) return false;
      var pc = pieceAt(ev.lonlat);
      if (!pc) return false;
      var i = S.puzOrder.indexOf(pc.id); S.puzOrder.splice(i, 1); S.puzOrder.push(pc.id);   // lift to the top
      S.drag = { id: pc.id, from: ev.lonlat, q0: S.puzQ['puz-' + pc.id], pointerId: ev.pointerId };
      S.lastPiece = pc.id; play('tap'); S.g.requestRender();
      return true;
    }
    if (!S.drag || ev.pointerId !== S.drag.pointerId) return false;
    var d = S.drag, key = 'puz-' + d.id;
    if (ev.type === 'move') {
      if (ev.lonlat) { S.puzQ[key] = M.qMul(M.qDrag(d.from, ev.lonlat), d.q0); S.g.invalidatePose(); }
      return false;
    }
    S.drag = null;                                           // up
    var pcs = S.pieces[d.id], sc = shownCentre(d.id);
    if (M.distance(sc, pcs.c) <= SNAP_DEG) snapHome(pcs);
    else { S.g.requestRender(); }
    return false;
  }
  function puzzleLayer() {
    return { id: 'w-moving-puzzle', clip: 'disc', opts: {},
      animated: function () { return !!(S && (S.snap || (S.hint && performance.now() < S.hint.until) || S.drag)); },
      draw: function (ctx, g) {
        if (!S || !S.pieces) return;
        var order = S.puzOrder, i, pc, key, lw = Math.max(2.2, Math.min(4, g.r * 0.008));
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (i = 0; i < order.length; i++) {
          pc = S.pieces[order[i]]; key = 'puz-' + pc.id;
          var lifted = S.drag && S.drag.id === pc.id, p = g.path2d(pc.f, key);
          if (lifted) { ctx.save(); ctx.translate(2.5, 4); ctx.globalAlpha = 0.28; ctx.fillStyle = g.ink; ctx.fill(p); ctx.restore(); }
          ctx.fillStyle = pc.color; ctx.fill(p);
          ctx.strokeStyle = g.ink; ctx.lineWidth = lifted ? lw + 1.4 : lw; ctx.stroke(g.path2d(pc.out, key));
        }
        if (S.hint) {
          var left = S.hint.until - performance.now();
          if (left > 0) {
            var hp = S.pieces[S.hint.id]; if (hp) {
              var a = 0.35 + 0.35 * Math.sin((1500 - left) / 1500 * Math.PI * 4);
              var hpath = g.path2d(hp.home, null);
              ctx.save(); ctx.globalAlpha = clamp(a, 0.15, 0.7); ctx.fillStyle = '#fff'; ctx.fill(hpath);
              ctx.globalAlpha = 0.9; ctx.strokeStyle = g.ink; ctx.lineWidth = lw + 2; ctx.setLineDash([10, 8]); ctx.stroke(hpath); ctx.restore();
            }
          } else S.hint = null;
        }
        g.drawn.puzzle = order.length;
      } };
  }
  function showHint() {
    if (!S || S.mode !== 'puzzle') return;
    var id = S.lastPiece && S.pieces[S.lastPiece] && !S.pieces[S.lastPiece].placed ? S.lastPiece : null;
    if (!id) for (var i = 0; i < PIECES.length; i++) if (S.pieces[PIECES[i]] && !S.pieces[PIECES[i]].placed) { id = PIECES[i]; break; }
    if (!id) return;
    play('pop');
    S.hint = { id: id, until: performance.now() + 1500 };
    var hp = S.pieces[id], v = S.g.view;
    if (!S.g.project(hp.c) || !S.g.project(shownCentre(id))) S.g.flyTo(hp.c, { zoom: 1, ms: reduced() ? 0 : 700 });
    S.g.requestRender();
    S.after(1560, function () { if (S.g) S.g.requestRender(); });
  }

  /* ------------------------------------------------------------------------------------------ modes */
  function setMode(m) {
    var g = S.g;
    if (S.mode === m) return;
    S.mode = m;
    stopTween(); S.hint = null;
    if (m === 'puzzle') {
      g.setLayers(S.layersPuz); g.setAge(0);
      S.chip.hidden = true; S.row.hidden = true; S.extra.hidden = true; S.puz.hidden = false;
      g.flyTo([20, 15], { zoom: 1, ms: reduced() ? 0 : 700 });
    } else {
      S.drag = null; if (S.snap) { cancelAnimationFrame(S.snap.raf); S.snap = null; }
      g.setLayers(S.layersTime); g.setAge(S.age);
      S.chip.hidden = false; S.row.hidden = false; S.puz.hidden = true;
      S.poses = computePoses();
    }
    g.invalidatePose(); updateUI(); puzStatus();
  }

  /* ------------------------------------------------------------------------------------------ cards */
  function canvasXY(info) {
    var c = document.getElementById('globe'), r = c ? c.getBoundingClientRect() : { left: 0, top: 0 };
    return info && typeof info.x === 'number' ? { x: r.left + info.x, y: r.top + info.y } : null;
  }
  function onTap(info) {
    if (!S || S.mode !== 'time' || !info || !info.pin || !info.pin.lm) return;
    var lm = info.pin.lm;
    play('pop');
    FC.ui.card.show({ title: lm.name, emoji: lm.emoji, body: '<p>' + (lm.blurb || '') + '</p>', anchor: canvasXY(info), speak: lm.name + '. ' + (lm.blurb || '') });
  }
  function quickCard(opts, ms) {
    if (!FC.ui || !FC.ui.card) return;
    FC.ui.card.show(opts);
    if (ms) S.after(ms, function () { if (FC.ui.card.isOpen && FC.ui.card.isOpen()) FC.ui.card.hide(); });
  }

  /* ------------------------------------------------------------------------------------------ steps */
  function deferred() {
    var d = { done: false };
    d.promise = new Promise(function (res) { d.resolve = function () { if (S && S.d === d && !d.done) { d.done = true; res(true); } }; });
    return d;
  }
  function begin(name) { S.step = name; S.d = deferred(); S.onAge = null; return S.d; }
  function leave() { if (!S) return; S.onAge = null; stopTween(); setExtra(null); S.g.getLayer('land') && (S.g.getLayer('land').opts.dim = null); showPath(false); if (S.frame) setFrame(null); S.step = ''; S.onAllHome = null; S.onPlaced = null; }
  function showPath(on) { var l = S.g.getLayer('w-moving-path'); if (l) l.visible = !!on; S.g.requestRender(); }
  function flyMs(n) { return reduced() ? 0 : n; }

  function lessonSteps(L) {
    var by = {}; ((L && L.steps) || []).forEach(function (s) { by[s.id] = s; });
    function t(id, d) { return by[id] ? by[id].guide : d; }
    function sp(id) { return by[id] && by[id].speak; }
    function hn(id) { return by[id] && by[id].hint; }
    return [
      { id: 'fit', text: t('fit', 'Look at Africa and South America. Do they fit?'), speak: sp('fit'), hint: hn('fit'), emoji: '🧩',
        enter: function () {
          setMode('time'); var d = begin('fit'), start = 0;
          S.g.getLayer('land').opts.dim = DIM_FOR_FIT; S.g.requestRender();
          S.g.flyTo([-12, 2], { zoom: 1.5, ms: flyMs(900) });
          tween(0, 500);
          start = 0;
          S.onAge = function (a, user) { if (user && Math.abs(a - start) >= 25) d.resolve(); };
          setExtra([{ label: 'Show me', emoji: '👀', primary: true, test: 'show-me', onClick: function () {
            play('whoosh', { gain: 0.5 });
            tween(150, 2600, function () { if (S && S.step === 'fit') { toast(T.fitDone, 'good'); d.resolve(); } });
          } }]);
        }, exit: leave, done: function () { return S.d.promise; } },
      { id: 'pangaea', text: t('pangaea', 'Slide the time machine back to Pangaea.'), speak: sp('pangaea'), hint: hn('pangaea'), emoji: '🌍',
        enter: function () {
          setMode('time'); var d = begin('pangaea');
          S.g.flyTo([18, 12], { zoom: 1, ms: flyMs(900) });
          S.onAge = function (a) { if (a >= S.max - 10) { d.resolve(); quickCard({ title: T.pangaeaTitle, emoji: '🧩', body: '<p>' + T.pangaeaBody + '</p>', speak: 'Pangaea, said pan-JEE-uh. ' + T.pangaeaBody }, 3800); } };
          S.onAge(S.age);
        }, exit: leave, done: function () { return S.d.promise; } },
      { id: 'apart', text: t('apart', 'Now slide forward. Watch the land break apart.'), speak: sp('apart'), hint: hn('apart'), emoji: '💥',
        enter: function () {
          setMode('time'); var d = begin('apart'), top = S.age;
          S.g.flyTo([10, 15], { zoom: 1, ms: flyMs(900) });
          S.onAge = function (a) { if (a > top) top = a; if (top >= 200 && a <= 10) d.resolve(); };
          S.onAge(S.age);
        }, exit: leave, done: function () { return S.d.promise; } },
      { id: 'speed', text: t('speed', 'How fast? As fast as fingernails grow.'), speak: sp('speed'), hint: hn('speed'), emoji: '💅', autoNext: false,
        enter: function () {
          setMode('time'); var d = begin('speed');
          S.g.flyTo([-25, 25], { zoom: 1.15, ms: flyMs(900) });
          setExtra([
            { label: 'One year', emoji: '💅', test: 'one-year', onClick: function () { play('tap'); toast(T.oneYear); } },
            { label: '100 million years', emoji: '🐌', primary: true, test: 'hundred-million', onClick: function () {
              play('whoosh', { gain: 0.5 });
              setAge(100, false);
              tween(0, 6500, function () {
                if (!S || S.step !== 'speed') return;
                play('pop'); quickCard({ title: T.speedTitle, emoji: '🐌', body: '<p>' + T.speedCard + '</p>', speak: T.speedCard.replace('2.5 centimetres', 'two and a half centimetres') }, 6000);
              }, { linear: true });
              d.resolve();
            } }
          ]);
        }, exit: leave, done: function () { return S.d.promise; } },
      { id: 'india', text: t('india', 'India took a long trip north. Watch!'), speak: sp('india'), hint: hn('india'), emoji: '🐘', autoNext: false,
        enter: function () {
          setMode('time'); var d = begin('india');
          setFrame('EA'); showPath(true);
          S.g.flyTo([78, 5], { zoom: 1.1, ms: flyMs(1000) });
          function run() {
            if (!S || S.step !== 'india') return;
            if (FC.ui.card.isOpen && FC.ui.card.isOpen()) FC.ui.card.hide();
            setAge(100, false); play('whoosh', { gain: 0.4 });
            tween(0, 8500, function () {
              if (!S || S.step !== 'india') return;
              play('boing', { gain: 0.5 }); d.resolve();
              quickCard({ title: T.indiaTitle, emoji: '🏔️', body: '<p>' + T.indiaBody + '</p><p><b>' + T.indiaMore + '</b></p>', speak: T.indiaBody.replace('Asia,', 'Asia,') + ' ' + T.indiaMore }, 0);
            }, { linear: true });
          }
          setExtra([{ label: 'Replay', emoji: '🔁', primary: true, test: 'replay', onClick: run }]);
          setAge(100, false);
          S.after(1300, run);
        }, exit: leave, done: function () { return S.d.promise; } },
      { id: 'puzzle', text: t('puzzle', 'Fit the pieces! Drag each land home.'), speak: sp('puzzle'), hint: hn('puzzle'), emoji: '🧩', autoNext: false,
        enter: function () {
          var d = begin('puzzle');
          if (!S.pieces) { toast(T.noData); d.resolve(); return; }
          setMode('puzzle');
          if (placedCount() === 0 || placedCount() === PIECES.length) scatter(S.seedNext != null ? S.seedNext : (Math.random() * 1e9) | 0);
          S.g.invalidatePose(); puzStatus();
          S.onPlaced = function (n) { if (n >= 5) d.resolve(); };
          if (placedCount() >= 5) d.resolve();
        }, exit: function () { leave(); }, done: function () { return S.d.promise; } },
      { id: 'bridge', text: t('bridge', 'What pushes the land around? Let us find out!'), speak: sp('bridge'), emoji: '🌋',
        enter: function () { setMode('time'); begin('bridge'); S.g.flyTo([10, 15], { zoom: 1, ms: flyMs(900) }); } }
    ];
  }

  function enter(ctx) {
    var g = ctx.globe, ui = ctx.ui, h = ui.dom.h, L = FC.data && FC.data.lessons && FC.data.lessons.moving;
    if (!FC.data || !FC.data.drift || !FC.data.drift.poseAt || !FC.layers || !FC.math || !g) {
      FC.log.error('Moving Land: the drift data or the globe is missing.');
      ui.guide.say({ text: T.noData, emoji: '🧩' });
      return;
    }
    S = { g: g, ctx: ctx, mode: '', age: 0, max: maxAge(), stops: stopsList(), frame: null, poses: null, step: '', d: null, onAge: null, tw: null, undo: [], seed: 0, seedNext: null,
      pieces: null, puzOrder: [], puzQ: {}, drag: null, snap: null, hint: null, lastPiece: null, indiaPt: [78, 22], pathPts: null,
      after: function (n, fn) { return ctx.after(n, function () { if (S) fn(); }); } };
    var st = document.createElement('style'); st.setAttribute('data-w', 'moving'); st.textContent = CSS; document.head.appendChild(st);
    S.undo.push(function () { if (st.parentNode) st.parentNode.removeChild(st); });

    var marks = [];
    try {
      var lms = (FC.data.features && FC.data.features.landmarks) || [];
      ANIMAL_PINS.forEach(function (a) {
        for (var i = 0; i < lms.length; i++) if (lms[i].id === a.id) { var lm = lms[i]; marks.push({ id: lm.id, lonlat: lm.lonlat, emoji: lm.emoji, size: 40, plate: a.plate, lm: lm }); }
      });
      for (var j = 0; j < lms.length; j++) if (lms[j].id === 'himalaya') marks.push({ id: 'himalaya', lonlat: lms[j].lonlat, emoji: '🏔️', size: 44, plate: 'IN', since: lms[j].since, until: lms[j].until, lm: lms[j] });
    } catch (e) { FC.log.error('Moving Land: pins failed: ' + e.message); }
    S.pieces = null;
    try { S.pieces = makePieces(); } catch (e2) { FC.log.error('Moving Land: the pieces failed: ' + e2.message); }

    var ocean = FC.layers.ocean(), grat = FC.layers.graticule({ step: 30, equator: false, poles: false });
    S.layersTime = [ocean, grat, FC.layers.land({ id: 'land', colorBy: 'plate' }), FC.layers.pins({ id: 'w-moving-pins', items: marks }), pathLayer()];
    S.layersPuz = [ocean, grat, puzzleLayer()];

    /* tray */
    var tray = h('div', { class: 'w-moving-tray', 'data-test': 'moving-tray' });
    S.chip = h('div', { class: 'w-moving-chip', 'data-test': 'time-chip', 'aria-live': 'polite' });
    S.chipN = h('span', { class: 'n' }); S.chipA = h('span', { class: 'a' }); S.chip.appendChild(S.chipN); S.chip.appendChild(S.chipA);
    S.row = h('div', { class: 'w-moving-row' });
    S.playBtn = h('button', { type: 'button', class: 'fc-btn w-moving-play', 'data-test': 'time-play', onclick: onPlay });
    S.slider = buildSlider(h);
    S.row.appendChild(S.playBtn); S.row.appendChild(S.slider);
    S.extra = h('div', { class: 'w-moving-extra', hidden: true });
    S.puz = h('div', { class: 'w-moving-puz', hidden: true });
    S.status = h('span', { class: 'w-moving-status', 'data-test': 'puzzle-status' });
    S.puz.appendChild(S.status);
    S.puz.appendChild(h('button', { type: 'button', class: 'fc-btn w-moving-btn fc-btn--primary', 'data-test': 'puzzle-hint', onclick: showHint }, [h('span', { 'aria-hidden': 'true', text: '💡' }), h('span', { text: T.hintBtn })]));
    tray.appendChild(S.chip); tray.appendChild(S.row); tray.appendChild(S.extra); tray.appendChild(S.puz);
    ui.tray.mount(tray);
    setPlayIcon(false);

    g.setPose(poseFn);
    g.setPointerHook(puzzleHook);
    g.on('tap', onTap);
    S.undo.push(function () { g.off('tap', onTap); g.setPointerHook(null); g.setPose(null); g.setAge(0); });
    buildPath();
    setMode('time'); setAge(0, false);

    window.__fc = window.__fc || {};
    window.__fc.moving = {
      state: function () {
        if (!S) return null;
        return { mode: S.mode, step: S.step, age: S.age, frame: S.frame, playing: !!S.tw, hint: !!S.hint, placed: placedCount(), seed: S.seed, extra: S.extra.hidden ? 0 : S.extra.children.length, pathShown: !!(S.g.getLayer('w-moving-path') && S.g.getLayer('w-moving-path').visible),
          pieces: S.pieces ? PIECES.map(function (id) { return { id: id, placed: S.pieces[id].placed }; }) : [] };
      },
      setAge: function (a) { stopTween(); setAge(a, true); },
      seedPuzzle: function (n) { if (!S) return; S.seedNext = n; if (S.pieces) scatter(n); },
      piece: function (id) {
        if (!S || !S.pieces || !S.pieces[id]) return null;
        var pc = S.pieces[id], sc = shownCentre(id);
        return { id: id, placed: pc.placed, home: pc.c, shown: sc, homeXY: screenOf(pc.c), shownXY: screenOf(sc), dist: FC.math.distance(sc, pc.c) };
      },
      pieceIds: function () { return PIECES.slice(); }
    };
    S.undo.push(function () { if (window.__fc) delete window.__fc.moving; });

    ui.runLesson({ id: 'moving', steps: lessonSteps(L), goFurther: L && L.goFurther, onFinish: function () {} });
  }

  function exit() {
    if (!S) return;
    var s = S;
    try { stopTween(); if (s.snap) cancelAnimationFrame(s.snap.raf); } catch (e0) { /* ignore */ }
    S = null;
    try { if (FC.ui && FC.ui.card) FC.ui.card.hide(); } catch (e) { /* ignore */ }
    s.undo.forEach(function (fn) { try { fn(); } catch (e2) { if (FC.log) FC.log.error('Moving Land exit: ' + e2.message); } });
  }

  FC.worldMoving = { lines: function () { return LINES.slice(); }, PIECES: PIECES, STOP_NAME: STOP_NAME };
  if (!FC.worlds) return;
  FC.worlds.register({ id: 'moving', title: 'Moving Land', emoji: '🧩', tagline: 'Continents drift. Slide time and fit the pieces.', color: '#ffc861', enter: enter, exit: exit });
})();
