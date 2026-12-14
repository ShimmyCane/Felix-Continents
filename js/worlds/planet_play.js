/* Felix Continents: free-play toys for "Our Planet" (classic script, sets FC.planetPlay). Written by agent P1.
 *   Sticker book: drag a continent animal from the tray onto its continent (or tap the animal, then tap the globe). A wrong place
 *   slides the sticker back with a kind line. Stickers stay on the globe; saved with FC.store under 'planet.stickers' (lon/lat only).
 *   Dig a hole: press and hold on the globe; a tunnel line runs through the middle and a pin shows where you come out
 *   (the opposite point: FC.math antipode, then the exact picker g.pick at that spot). Both are tray tools after the lesson.
 *   Ice ages: a dial (and Grow / Melt buttons) grows soft white caps from both poles toward the middle and back, and a little sea gauge drops.
 *   Big eruptions: tap a volcano pin (FC.data.features.volcanoes) to puff steam and ash (FC.p3.volcano, Gentle and reduced motion respected).
 * planet.js calls FC.planetPlay.create(env) when the world opens and .mountButtons() when the lesson ends; .teardown() on exit.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var KEY = 'planet.stickers', ORDER = ['africa', 'antarctica', 'asia', 'europe', 'north-america', 'oceania', 'south-america'];
  var HOLD_MS = 550, HOLD_SLOP = 10, DRAG_PX = 10, TOUCH_LIFT = 44;

  function fill(t, a, b) { return String(t).replace('{animal}', a).replace('{name}', b); }

  function create(env) {
    var g = env.g, ui = env.ui, h = ui.dom.h, M = FC.math, T = env.L.toys, S = T && T.stickers, D = T && T.dig;
    if (!T || !S || !D || !M || !T.ice || !T.erupt) { FC.log.error('Our Planet toys: text or FC.math missing.'); return null; }
    var timers = [], mode = null, armed = null, misses = {}, token = 0, dead = false;
    var stickers = load(), items = [], digLineItems = [], digPinItems = [], lastDig = null;
    var toysBox = null, panel = null, btns = {}, stkBtns = {}, midBtn = null, ghost = null, ring = null, holdTimer = 0, holdStart = null, pendingFly = null, guessing = false;
    var canvas = document.getElementById('globe');
    var I = T.ice, E = T.erupt, ice = { level: 0, anim: 0, raf: 0, guessed: false, guessing: false }, iceUi = null, volCtl = null, volPin = null, volAsked = 0;
    var iceCache = { key: -1, geo: [] }, volItems = [];

    function later(ms, fn) { var t = setTimeout(function () { var i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); fn(); }, ms); timers.push(t); return t; }
    function play(n) { if (FC.audio) FC.audio.play(n); }
    function reduced() { return FC.settings ? FC.settings.reduced() : false; }
    var ANAME = { '🦁': 'Lion', '🐧': 'Penguin', '🐼': 'Panda', '🦊': 'Fox', '🦅': 'Eagle', '🦘': 'Kangaroo', '🦙': 'Llama' };
    function animalName(id) { return ANAME[animal(id)] || 'Animal'; }
    function animal(id) { return (env.th.continents && env.th.continents[id] && env.th.continents[id].animal) || '🌍'; }
    function rect() { return canvas ? canvas.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 }; }
    function validLL(a) { return a && a.length === 2 && isFinite(a[0]) && isFinite(a[1]); }

    /* ---------- saved stickers ---------- */
    function load() {
      var raw = FC.store.get(KEY, {}), out = {};
      if (raw && typeof raw === 'object') ORDER.forEach(function (id) { if (validLL(raw[id])) out[id] = [+raw[id][0], +raw[id][1]]; });
      return out;
    }
    function save() { FC.store.set(KEY, stickers); }
    function rebuildItems() {
      items.length = 0;
      ORDER.forEach(function (id) { if (stickers[id]) items.push({ id: 'sticker-' + id, lonlat: stickers[id], emoji: animal(id), size: 40, continent: id }); });
      g.requestRender();
    }

    /* ---------- layers: stickers on top; the dig tunnel and its two pins under them ---------- */
    var Ly = FC.layers;
    var digLines = Ly.lines({ id: 'planet-dig-line', items: digLineItems });
    var digPins = Ly.pins({ id: 'planet-dig-pins', items: digPinItems, size: 40 });
    var stickerLayer = Ly.pins({ id: 'planet-stickers', items: items, size: 40, hitRadius: 28 });
    var iceLayer = {
      id: 'planet-ice', opts: {}, clip: 'disc', visible: false, animated: function () { return !!ice.raf; }, set: function () { return this; },
      draw: function (ctx, g2) {
        if (ice.level <= 0.001 || typeof d3 === 'undefined') return;
        var k = Math.round(ice.level * 200);
        if (iceCache.key !== k) { var rad = 90 - iceEdge(ice.level); iceCache = { key: k, geo: [d3.geoCircle().center([0, 90]).radius(rad)(), d3.geoCircle().center([0, -90]).radius(rad)()] }; }
        var th = g2.theme || {}, col = (th.feature && th.feature.ice) || '#eaf6ff';
        ctx.lineJoin = 'round';
        iceCache.geo.forEach(function (geo) {
          ctx.beginPath(); g2.path(geo); ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 16; ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 7; ctx.stroke();
          ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
        });
      }
    };
    var volLayer = Ly.pins({ id: 'planet-volcanoes', items: volItems, size: 44, hitRadius: 30 });
    g.addLayer(iceLayer); g.addLayer(digLines); g.addLayer(digPins); g.addLayer(stickerLayer); g.addLayer(volLayer);
    rebuildItems();

    /* ---------- sticker book ---------- */
    function countPlaced() { return ORDER.filter(function (id) { return stickers[id]; }).length; }
    function refreshButtons() {
      ORDER.forEach(function (id) {
        var b = stkBtns[id]; if (!b) return;
        b.classList.toggle('is-placed', !!stickers[id]); b.classList.toggle('is-armed', armed === id);
        b.setAttribute('aria-pressed', armed === id ? 'true' : 'false');
      });
      if (midBtn) midBtn.hidden = !armed;
    }
    function arm(id) {
      if (armed === id) { armed = null; refreshButtons(); return; }
      armed = id; play('tap'); refreshButtons(); env.toast(S.armed, 2600); env.say(S.armed);
    }
    function dropAt(id, info, px, py) {          // info: a pick or tap result. Returns true when the sticker found its home.
      var c = info ? env.continentOf(info, true) : null;
      if (c === id) {
        stickers[id] = [info.lonlat[0], info.lonlat[1]]; save(); rebuildItems(); misses[id] = 0; armed = null; refreshButtons(); env.stopPulse(); env.highlight(null);
        play('chime'); ui.confetti(px, py, { count: countPlaced() === ORDER.length ? 40 : 14 });
        var line = fill(S.yes, animal(id), env.contShort(id));
        if (countPlaced() === ORDER.length) { line = S.done; later(900, function () { play('win'); }); }
        env.toast(line, 2600); env.say(line);
        return true;
      }
      play('boing'); misses[id] = (misses[id] || 0) + 1;
      var msg = c ? fill(env.C.miss.continent, '', env.contShort(c)) : (info && info.ocean && env.oceanInfo(info.ocean)) ? fill(env.C.miss.ocean, '', env.oceanInfo(info.ocean).name) : S.land;
      env.toast(msg, 2400); env.say(msg);
      if (misses[id] >= 2) env.startPulse(id);
      return false;
    }
    function pickAt(clientX, clientY) {
      var r = rect(), x = clientX - r.left, y = clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) return null;
      return g.pick(x, y);
    }
    function makeGhost(id, x, y) {
      ghost = h('div', { class: 'w-pp-ghost', 'aria-hidden': 'true' }, animal(id));
      ghost.style.transform = 'translate(' + x + 'px,' + y + 'px)'; document.body.appendChild(ghost);
    }
    function dropGhost() { if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost); ghost = null; }
    function bindSticker(id, b) {
      var st = null;
      function liftOf(e) { return e.pointerType === 'mouse' ? 0 : TOUCH_LIFT; }
      b.addEventListener('pointerdown', function (e) {
        if (e.button > 0 || st) return;
        st = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false };
        try { b.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      });
      b.addEventListener('pointermove', function (e) {
        if (!st || e.pointerId !== st.id) return;
        if (!st.drag && Math.hypot(e.clientX - st.x, e.clientY - st.y) > DRAG_PX) {
          st.drag = true; play('tap'); makeGhost(id, e.clientX, e.clientY - liftOf(e));
        }
        if (st.drag && ghost) ghost.style.transform = 'translate(' + e.clientX + 'px,' + (e.clientY - liftOf(e)) + 'px)';
        if (st.drag) e.preventDefault();
      });
      function end(e, cancelled) {
        if (!st || e.pointerId !== st.id) return;
        var was = st; st = null;
        try { b.releasePointerCapture(e.pointerId); } catch (er) { /* released */ }
        if (!was.drag) { if (!cancelled) arm(id); return; }
        var gx = e.clientX, gy = e.clientY - liftOf(e), info = cancelled ? null : pickAt(gx, gy);
        if (info && dropAt(id, info, gx, gy)) { dropGhost(); return; }
        if (ghost) {                               // slide back to the tray
          if (reduced()) { dropGhost(); return; }
          var br = b.getBoundingClientRect(); ghost.classList.add('is-back');
          ghost.style.transform = 'translate(' + (br.left + br.width / 2) + 'px,' + (br.top + br.height / 2) + 'px)';
          later(330, dropGhost);
        }
      }
      b.addEventListener('pointerup', function (e) { end(e, false); });
      b.addEventListener('pointercancel', function (e) { end(e, true); });
      b.addEventListener('click', function (e) { if (e.detail === 0) arm(id); });   // keyboard: Enter or Space
    }
    function placeMiddle() {
      if (!armed) return;
      var c = g.project([g.view.lon, g.view.lat]), r = rect(); if (!c) return;
      var info = g.pick(c[0], c[1]); dropAt(armed, info, r.left + c[0], r.top + c[1]);
    }

    /* ---------- dig a hole ---------- */
    function antipode(ll) { var v = M.toVec(ll[0], ll[1]); return M.toLonLat([-v[0], -v[1], -v[2]]); }
    function tunnel(a, b) {                       // half a great circle from a to its antipode, as [lon,lat] points
      var va = M.toVec(a[0], a[1]), ref = Math.abs(va[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1], u = M.norm(M.cross(va, ref)), out = [];
      for (var i = 0; i <= 48; i++) { var t = Math.PI * i / 48, c = Math.cos(t), s = Math.sin(t); out.push(M.toLonLat([va[0] * c + u[0] * s, va[1] * c + u[1] * s, va[2] * c + u[2] * s])); }
      return out;
    }
    function landAtLL(ll) {                       // true or false: is this spot on a continent? null when the land data is missing
      try {
        var data = FC.data && FC.data.landGeo && FC.data.landGeo('hi');
        if (!data || !data.continents || typeof d3 === 'undefined') return null;
        if (g._fixData) g._fixData(data);
        var fs = data.continents.features;
        for (var i = 0; i < fs.length; i++) if (d3.geoContains(fs[i], ll)) return true;
        return false;
      } catch (e) { return null; }
    }
    function clearDig() { token++; if (guessing) { guessing = false; if (FC.ui.guess) FC.ui.guess.cancel(); } digLineItems.length = 0; digPinItems.length = 0; pendingFly = null; lastDig = null; g.requestRender(); }
    function dig(ll, px, py) {
      clearDig();
      var my = token, B = antipode(ll);
      lastDig = { from: [ll[0], ll[1]], to: B, answer: null };
      digPinItems.push({ id: 'dig-hole', lonlat: ll, emoji: '🕳️', size: 40 });
      play('pop'); g.requestRender();
      var go = function () {
        if (my !== token || dead || pendingFly !== go) return; pendingFly = null; env.toast(D.digging, 1500);
        digLineItems.push({ id: 'dig-tunnel', path: tunnel(ll, B), color: '#b07a4a', width: 5, dash: [1, 9], outline: true });
        play('whoosh'); g.requestRender();
        g.flyTo(B, { zoom: 1, ms: reduced() ? 0 : 1300 });
        later(reduced() ? 80 : 1450, function () { if (my === token) arrive(B); });
      };
      var isLand = (FC.ui && FC.ui.guess && D.guessQ) ? landAtLL(B) : null;
      if (isLand === null) {
        env.toast(D.digging, 1500); pendingFly = go;
        later(2500, function () { if (pendingFly === go) go(); });      // normally the finger lifting starts the trip
        return;
      }
      guessing = true;                              // guess first: the other side is ocean or land (the exact land shapes decide)
      FC.ui.guess({ question: D.guessQ, options: [{ id: 'ocean', emoji: '\uD83C\uDF0A', label: D.guessOcean }, { id: 'land', emoji: '\uD83C\uDFD4\uFE0F', label: D.guessLand }],
        answer: isLand ? 'land' : 'ocean', kindLine: D.guessKind, rightLine: D.guessRight }).then(function (r) {
        if (my !== token || dead) return;
        guessing = false; pendingFly = go; go();
      });
    }
    function arrive(B) {
      var p = g.project(B), info = p ? g.pick(p[0], p[1]) : null, line;    // the exact picker, at the exact opposite spot
      var cont = info && info.continent, oc = info && info.ocean && env.oceanInfo(info.ocean);
      if (cont) { line = fill(D.land, '', env.contShort(cont)); lastDig.answer = cont; }
      else if (oc) { line = fill(D.ocean, '', oc.name); lastDig.answer = info.ocean; }
      else line = D.unknown;
      digPinItems.push({ id: 'dig-out', lonlat: B, emoji: '🎈', size: 40, pulse: !reduced() });
      g.requestRender(); play('chime');
      if (p) { var r = rect(); ui.confetti(r.left + p[0], r.top + p[1], { count: 18 }); }
      env.toast(line, 5000); env.say(line);
    }
    function digMiddle() { var v = g.view; dig([v.lon, v.lat]); }
    function showRing(x, y) {
      hideRing();
      ring = h('div', { class: 'w-pp-ring', 'aria-hidden': 'true' }); ring.style.left = x + 'px'; ring.style.top = y + 'px';
      if (reduced()) ring.style.animation = 'none';
      document.body.appendChild(ring);
    }
    function hideRing() { if (ring && ring.parentNode) ring.parentNode.removeChild(ring); ring = null; }
    function cancelHold() { if (holdTimer) { clearTimeout(holdTimer); var i = timers.indexOf(holdTimer); if (i >= 0) timers.splice(i, 1); holdTimer = 0; } holdStart = null; hideRing(); }
    function hook(ev) {                           // never claims the gesture: a drag still spins the globe, and moving cancels the dig
      if (mode !== 'dig' || guessing) return false;
      if (ev.type === 'down') {
        cancelHold();
        if (ev.count === 1 && ev.lonlat) {
          var r = rect(); holdStart = { x: ev.x, y: ev.y, ll: ev.lonlat, cx: r.left + ev.x, cy: r.top + ev.y };
          showRing(holdStart.cx, holdStart.cy);
          holdTimer = later(HOLD_MS, function () { holdTimer = 0; var hs = holdStart; holdStart = null; hideRing(); if (hs) dig(hs.ll, hs.cx, hs.cy); });
        }
      } else if (ev.type === 'move') {
        if (ev.count > 1 || (holdStart && Math.hypot(ev.x - holdStart.x, ev.y - holdStart.y) > HOLD_SLOP)) cancelHold();
      } else if (ev.type === 'up') {
        cancelHold(); if (pendingFly) { var f = pendingFly; later(120, f); }
      }
      return false;
    }
    g.setPointerHook(hook);

    /* ---------- ice ages ---------- */
    function iceEdge(level) { return 80 - 35 * level; }                  // the cap edge, in degrees of latitude: 80 (small) to 45 (big)
    function stopIce() { if (ice.raf) { cancelAnimationFrame(ice.raf); ice.raf = 0; } }
    function setIce(level, quiet) {
      ice.level = Math.max(0, Math.min(1, level)); iceLayer.visible = ice.level > 0.001; g.requestRender();
      if (iceUi) {
        iceUi.dial.value = String(Math.round(ice.level * 100)); iceUi.water.style.height = Math.round(100 - ice.level * 28) + '%';
        iceUi.say.textContent = ice.level > 0.85 ? I.big : ice.level > 0.05 ? I.some : I.none;
      }
      if (!quiet) ui.tray.measure();
    }
    function runIce(to) {
      stopIce(); to = to ? 1 : 0;
      if (reduced()) { setIce(to); ice.raf = 0; return; }
      var from = ice.level, ms = (FC.settings && FC.settings.S.gentle ? 6000 : 4000) * Math.abs(to - from), t0 = performance.now();
      if (ms < 50) { setIce(to); return; }
      play('whoosh');
      (function step(now) {
        var p = Math.min(1, (now - t0) / ms), e = p * p * (3 - 2 * p);
        setIce(from + (to - from) * e, true);
        if (p < 1 && !dead) ice.raf = requestAnimationFrame(step); else { ice.raf = 0; g.requestRender(); }
      })(t0);
    }
    function growIce() {
      if (ice.guessed || !FC.ui.guess || !I.guessQ) { ice.guessed = true; runIce(true); return; }
      if (ice.guessing) return;
      ice.guessing = true; var my = token;
      FC.ui.guess({ question: I.guessQ, options: [{ id: 'down', emoji: '⬇️', label: I.guessDown }, { id: 'up', emoji: '⬆️', label: I.guessUp }],
        answer: 'down', kindLine: I.guessKind, rightLine: I.guessRight }).then(function (r) {
        ice.guessing = false; if (my !== token || dead || mode !== 'ice' || !r || r.choice == null) return;
        ice.guessed = true; runIce(true);
      });
    }
    function leaveIce() { stopIce(); ice.guessed = false; if (ice.guessing) { ice.guessing = false; if (FC.ui.guess) FC.ui.guess.cancel(); } setIce(0, true); iceUi = null; }

    /* ---------- big eruptions ---------- */
    function volScreen(out) {
      if (!volPin) return false;
      var p = g.project(volPin.lonlat), r = rect(); if (!p || !g.pick(p[0], p[1])) return false;
      out.x = r.left + p[0]; out.y = r.top + p[1] - 14; return true;
    }
    function ensureVol() {
      if (volCtl || !FC.p3 || !FC.p3.volcano) return volCtl;
      volCtl = FC.p3.volcano.create({ anchor: volScreen, gentle: function () { return !!(FC.settings && FC.settings.S.gentle); }, reduced: reduced,
        play: function (n, gn) { if (FC.audio) FC.audio.play(n, gn); }, steam: E.steam, full: E.full });
      return volCtl;
    }
    function erupt(v) {
      if (!v || !ensureVol()) return;
      volPin = v; play('tap');
      if (!volCtl.quick()) { env.toast(E.far, 2200); return; }
      var t = fill(E.puff, '', v.name) + ' ' + (v.blurb || ''); env.toast(t, 4200); env.say(t); volAsked++;
    }
    function volList() { return (FC.data && FC.data.features && FC.data.features.volcanoes) || []; }
    function nextVolcano() {                      // the button way: fly to the next volcano and let it puff
      var list = volList(); if (!list.length) return;
      var idx = volPin ? list.indexOf(volPin) : -1; idx = (idx + 1) % list.length;
      var v = list[idx]; volPin = v; g.flyTo(v.lonlat, { zoom: 1.6, ms: reduced() ? 0 : 1100 });
      later(reduced() ? 80 : 1200, function () { if (mode === 'erupt') erupt(v); });
    }

    /* ---------- the tray ---------- */
    function renderPanel() {
      panel.hidden = !mode; ui.dom.clear(panel); stkBtns = {}; midBtn = null;
      if (mode === 'stickers') {
        ORDER.forEach(function (id) {
          var b = h('button', { type: 'button', class: 'w-pp-stk', 'data-test': 'stk-' + id, 'aria-label': animalName(id) + ' sticker for ' + env.contName(id) }, [animal(id), h('span', { class: 'w-pp-tick', 'aria-hidden': 'true' }, '✓')]);
          stkBtns[id] = b; bindSticker(id, b); panel.appendChild(b);
        });
        midBtn = h('button', { type: 'button', class: 'fc-btn', 'data-test': 'stk-middle', hidden: true, onclick: placeMiddle }, '📍 ' + S.middle); panel.appendChild(midBtn);
        refreshButtons();
      } else if (mode === 'ice') {
        var dial = h('input', { type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(ice.level * 100)), class: 'w-pp-dial', 'data-test': 'ice-dial', 'aria-label': I.dial });
        dial.addEventListener('input', function () { stopIce(); setIce(dial.value / 100, true); });
        var water = h('div', { class: 'w-pp-water' }), say = h('div', { class: 'w-pp-icesay', 'data-test': 'ice-say', 'aria-live': 'polite' }, I.none);
        iceUi = { dial: dial, water: water, say: say };
        panel.appendChild(h('div', { class: 'w-pp-sea', 'aria-hidden': 'true', title: I.sea }, [water, h('span', { class: 'w-pp-seatag' }, '🌊')]));
        panel.appendChild(h('div', { class: 'w-pp-icebox' }, [dial, say]));
        panel.appendChild(h('button', { type: 'button', class: 'fc-btn', 'data-test': 'ice-grow', onclick: growIce }, '❄️ ' + I.grow));
        panel.appendChild(h('button', { type: 'button', class: 'fc-btn', 'data-test': 'ice-melt', onclick: function () { runIce(false); } }, '☀️ ' + I.melt));
        setIce(ice.level, true);
      } else if (mode === 'erupt') {
        panel.appendChild(h('button', { type: 'button', class: 'fc-btn', 'data-test': 'erupt-next', onclick: nextVolcano }, '🌋 ' + E.next));
      } else if (mode === 'dig') {
        panel.appendChild(h('button', { type: 'button', class: 'fc-btn', 'data-test': 'dig-middle', onclick: digMiddle }, '⛏️ ' + D.middle));
        panel.appendChild(h('button', { type: 'button', class: 'fc-btn', 'data-test': 'dig-fill', onclick: function () { clearDig(); env.toast(D.filled, 1600); play('tap'); } }, '🧹 ' + D.fill));
      }
      ui.tray.measure();
    }
    function setMode(m) {
      if (m === mode) m = null;
      armed = null; cancelHold(); env.stopPulse(); env.highlight(null); dropGhost();
      if (mode === 'dig' && m !== 'dig') clearDig();
      if (mode === 'ice' && m !== 'ice') leaveIce();
      if (mode === 'erupt' && m !== 'erupt') { volItems.length = 0; volPin = null; if (volCtl) volCtl.cancel(); g.requestRender(); }
      mode = m;
      if (mode === 'erupt') { volList().forEach(function (v) { volItems.push({ id: v.id, lonlat: v.lonlat, emoji: '🌋', size: 44, name: v.name, blurb: v.blurb }); }); g.requestRender(); }
      Object.keys(btns).forEach(function (k) { btns[k].classList.toggle('is-on', k === mode); btns[k].setAttribute('aria-pressed', k === mode ? 'true' : 'false'); });
      renderPanel();
      if (ui.guide && ui.guide.compact) ui.guide.compact(!!mode);
      if (mode) { var t = mode === 'stickers' ? S.start : mode === 'ice' ? I.start : mode === 'erupt' ? E.start : D.start; env.toast(t, 3200); env.say(t); play('tap'); }
    }
    function mountButtons() {
      if (toysBox || dead) return;
      btns.stickers = h('button', { type: 'button', class: 'fc-btn', 'data-test': 'toy-stickers', 'aria-pressed': 'false', onclick: function () { setMode('stickers'); } }, '🏷️ ' + T.stickersBtn);
      btns.dig = h('button', { type: 'button', class: 'fc-btn', 'data-test': 'toy-dig', 'aria-pressed': 'false', onclick: function () { setMode('dig'); } }, '🕳️ ' + T.digBtn);
      btns.ice = h('button', { type: 'button', class: 'fc-btn', 'data-test': 'toy-ice', 'aria-pressed': 'false', onclick: function () { setMode('ice'); } }, '🧊 ' + T.iceBtn);
      btns.erupt = h('button', { type: 'button', class: 'fc-btn', 'data-test': 'toy-erupt', 'aria-pressed': 'false', onclick: function () { setMode('erupt'); } }, '🌋 ' + T.eruptBtn);
      toysBox = h('div', { class: 'w-pp-toys' }, [btns.stickers, btns.dig, btns.ice, btns.erupt]);
      panel = h('div', { class: 'w-pp-panel', hidden: true, 'data-test': 'toy-panel' });
      ui.tray.mount(toysBox); ui.tray.mount(panel);
    }

    /* a tap on the globe: true when the toy used it */
    function onTap(info) {
      if (mode === 'stickers' && armed) { if (info.lonlat) { dropAt(armed, info, info.x + rect().left, info.y + rect().top); } return true; }
      if (info.pin && info.pinLayer === 'planet-stickers' && info.pin.continent) {
        play('pop'); env.toast(fill(S.tapped, animal(info.pin.continent), env.contShort(info.pin.continent)), 2200); return true;
      }
      if (mode === 'erupt') {
        if (info.pin && info.pinLayer === 'planet-volcanoes') { var v = volList().filter(function (x) { return x.id === info.pin.id; })[0]; if (v) erupt(v); return true; }
        if (info.lonlat) { env.toast(E.tap, 2200); env.say(E.tap); } return true;
      }
      if (mode === 'ice') return false;
      if (mode === 'dig') { if (info.lonlat) { env.toast(D.hold, 2200); env.say(D.hold); } return true; }
      return false;
    }

    function teardown() {
      dead = true; token++; if (guessing) { guessing = false; if (FC.ui.guess) FC.ui.guess.cancel(); } timers.forEach(function (t) { clearTimeout(t); }); timers.length = 0;
      cancelHold(); dropGhost(); hideRing(); stopIce(); if (ice.guessing && FC.ui.guess) FC.ui.guess.cancel(); if (volCtl) { volCtl.destroy(); volCtl = null; } try { g.setPointerHook(null); } catch (e) { /* closing */ }
      if (ui.guide && ui.guide.compact) ui.guide.compact(false);
      toysBox = panel = null;
    }
    return {
      mountButtons: mountButtons, onTap: onTap, teardown: teardown,
      state: function () { return { mode: mode, armed: armed, placed: countPlaced(), stickers: JSON.parse(JSON.stringify(stickers)), dig: lastDig && { from: lastDig.from, to: lastDig.to, answer: lastDig.answer }, buttons: !!toysBox, ice: ice.level, iceRunning: !!ice.raf, volcanoPins: volItems.length, puffs: volCtl ? volCtl.state().puffs : 0, erupted: volAsked }; },
      setIce: setIce, runIce: runIce,
      setMode: setMode, dig: dig
    };
  }

  FC.planetPlay = { create: create, ORDER: ORDER };
})();
