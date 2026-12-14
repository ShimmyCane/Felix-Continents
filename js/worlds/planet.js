/* Felix Continents: world 1, "Our Planet" (classic script, registers FC.worlds 'planet'). Written by agent W1.
 * Seven continents, five oceans, two poles; spin, tap, find them, zoom in. Text lives in js/data/lessons/planet.js.
 * Layers: ocean, graticule (equator and poles only), seaIce, land (by continent), countries (hairline, minZoom 2.4, or 1 with the
 * "Country borders" setting), labels, pins (landmarks: level 1 at zoom 1, level 2 from zoom 3, level 3 from zoom 5).
 * Test hook: window.__fc.planet = { setTargets([ids]), game(), state() } while the world is open.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  if (!FC.worlds) return;

  var CONTINENTS = ['africa', 'antarctica', 'asia', 'europe', 'north-america', 'oceania', 'south-america'];
  var LEVEL_ZOOM = { 1: 1, 2: 3, 3: 5 };
  var ZOOMED = 2.8;

  var CSS = '' +
    '.w-planet-find{display:flex;align-items:center;gap:12px;background:#fffdf7;border:3px solid #2f2d3d;border-radius:20px;box-shadow:0 4px 0 #2f2d3d;padding:6px 14px 6px 8px;min-height:68px;max-width:100%}' +
    '.w-planet-find .w-planet-say{width:56px;height:56px;border-radius:50%;border:3px solid #2f2d3d;background:#ffe9a8;font-size:26px;cursor:pointer;flex:none;padding:0}' +
    '.w-planet-find .w-planet-name{font-size:22px;font-weight:800;color:#2f2d3d;line-height:1.1}' +
    '.w-planet-find .w-planet-stars{font-size:24px;letter-spacing:2px;color:#e0a100;white-space:nowrap}' +
    '.w-planet-poles{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}' +
    '.w-planet-poles button{min-height:68px;min-width:150px;font-size:20px}' +
    '.w-planet-poles button.is-visited{background:#bfe8d2}' +
    '@media (max-width:520px){.w-planet-poles button{min-width:0;min-height:52px;flex:1 1 130px;font-size:17px}.w-planet-find .w-planet-name{font-size:18px}}';

  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fill(t, name) { return String(t).replace('{name}', name); }

  var live = null;       // state of the open world (null when closed)

  function enter(ctx) {
    var g = ctx.globe, ui = ctx.ui, h = ui.dom.h, th = ctx.theme, L = FC.data && FC.data.lessons && FC.data.lessons.planet;
    var timers = [], stepId = 'free', styleEl = null, canvas = document.getElementById('globe');
    if (!L || !L.steps) {
      FC.log.error('Our Planet: the lesson text (FC.data.lessons.planet) is missing.');
      ui.guide.say({ text: 'This world is not ready. Try another one!', emoji: '🌍' });
      if (g) g.setLayers([FC.layers.ocean(), FC.layers.land()]);
      return;
    }
    var C = L.cards || {};
    var S = (live = {
      stepId: 'free', oceans: {}, oceanCount: 0, poles: { north: false, south: false }, dragged: false, zoomPhase: 1, countryTapped: false,
      continentsMet: 0, game: { targets: [], idx: 0, misses: 0, correct: 0, finished: false, active: false }, tapLog: []
    });

    /* ---------- tiny helpers ---------- */
    function later(ms, fn) { var t = setTimeout(function () { var i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); fn(); }, ms); timers.push(t); return t; }
    function clearTimers() { timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); timers.length = 0; }
    function play(n) { if (FC.audio) FC.audio.play(n); }
    function reduced() { return FC.settings ? FC.settings.reduced() : false; }
    function contInfo(id) { return (th.continents && th.continents[id]) || { name: id, color: '#eee', animal: '🌍' }; }
    function contName(id) { var c = contInfo(id); return c.name || id; }
    function contShort(id) { var c = contInfo(id); return c.short || c.name || id; }
    function oceanInfo(id) { var l = (FC.data && FC.data.oceans && FC.data.oceans.list) || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
    function screenPos(info) { var r = canvas ? canvas.getBoundingClientRect() : { left: 0, top: 0 }; return { x: r.left + (info.x || 0), y: r.top + (info.y || 0) }; }
    function say(text) { if (FC.speak && FC.settings.S.read && FC.settings.S.sound) FC.speak.say(text); }
    function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

    /* ---------- layers ---------- */
    var landLayer = null, countriesLayer = null, pinsLayer = null;
    function build() {
      var Ly = FC.layers, list = [];
      function add(l) { if (l) list.push(l); return l; }
      add(Ly.ocean());
      add(Ly.graticule({ step: 30, color: 'rgba(255,255,255,0)', equator: true, poles: true }));
      add(Ly.seaIce());
      landLayer = add(Ly.land({ colorBy: 'continent', outline: true }));
      countriesLayer = add(Ly.countries({ id: 'planet-countries', borders: true, minZoom: FC.settings.S.borders ? 1 : 2.4 }));
      add(Ly.labels({ continents: true, oceans: true }));
      var items = ((FC.data && FC.data.features && FC.data.features.landmarks) || []).map(function (l) {
        return { id: l.id, lonlat: l.lonlat, emoji: l.emoji, name: l.name, blurb: l.blurb, minZoom: LEVEL_ZOOM[l.level] || 3, continent: l.continent };
      });
      pinsLayer = add(Ly.pins({ id: 'planet-pins', items: items }));
      pinsLayer.visible = false;
      g.setLayers(list);
    }
    var toys = null;       // free-play toys (js/worlds/planet_play.js): sticker book and dig a hole
    function showPins(on) { if (g && pinsLayer) g.setLayerVisible('planet-pins', !!on); }
    function highlight(id) { if (landLayer && landLayer.set) landLayer.set({ highlight: id || null }); }

    /* ---------- classifying a tap ---------- */
    function continentOf(info, forgive) {
      if (info.continent) return info.continent;
      if (!forgive || !info.lonlat || !g.pick) return null;
      for (var k = 0; k < 8; k++) {
        var a = k * Math.PI / 4, p = g.pick(info.x + Math.cos(a) * 14, info.y + Math.sin(a) * 14);
        if (p && p.continent) return p.continent;
      }
      return null;
    }

    /* ---------- cards ---------- */
    function showContinentCard(id, info) {
      var c = contInfo(id), f = (C.continents && C.continents[id] && C.continents[id].fact) || '';
      highlight(id);
      ui.card.show({ title: c.name, emoji: c.animal, color: c.color, body: '<p>' + escapeHtml(f) + '</p>', anchor: screenPos(info), onClose: function () { highlight(null); } });
    }
    function showOceanCard(id, info) {
      var o = oceanInfo(id); if (!o) return;
      var extra = C.oceans && C.oceans.extra && C.oceans.extra[id];
      ui.card.show({ title: o.name, emoji: '🌊', color: (th.ocean && th.ocean.mid) || '#b5e3f8', body: '<p>' + escapeHtml(o.blurb) + '</p>' + (extra ? '<p>' + escapeHtml(extra) + '</p>' : ''), anchor: screenPos(info) });
    }
    function showCountryCard(info) {
      var cid = info.continent, c = contInfo(cid), line = (C.country && C.country.line) || 'is a country in';
      ui.card.show({ title: info.country.name, emoji: '📍', color: c.color, body: '<p>' + escapeHtml(info.country.name + ' ' + line + ' ' + contShort(cid) + '.') + '</p>', anchor: screenPos(info) });
    }
    function showPinCard(pin, info) {
      ui.card.show({ title: pin.name, emoji: pin.emoji, color: '#ffffff', body: '<p>' + escapeHtml(pin.blurb || '') + '</p>', anchor: screenPos(info) });
    }
    function showPoleCard(which) {
      var p = C.poles[which];
      ui.card.show({ title: p.title, emoji: p.emoji, color: which === 'north' ? '#eaf6ff' : '#ffe9a8', body: '<p>' + escapeHtml(p.body) + '</p>' });
    }

    /* ---------- the Find it! game ---------- */
    var findChip = null, findName = null, findStars = null, pulseTimer = 0;
    function target() { var G = S.game; return G.targets[G.idx] || null; }
    function starsText() { var G = S.game, s = ''; for (var i = 0; i < G.targets.length; i++) s += i < G.correct ? '★' : '☆'; return s; }
    function renderChip() {
      if (!findChip) return;
      var G = S.game, t = target();
      findName.textContent = G.finished ? (C.right && C.right.last) || 'Well done!' : ((C.findPrefix || 'Find') + ' ' + (t ? contShort(t) : '') + '!');
      findStars.textContent = starsText();
    }
    function stopPulse() { if (pulseTimer) { clearInterval(pulseTimer); var i = timers.indexOf(pulseTimer); if (i >= 0) timers.splice(i, 1); pulseTimer = 0; } }
    function startPulse(id) {
      stopPulse();
      if (reduced()) { highlight(id); return; }
      var on = true; highlight(id);
      pulseTimer = setInterval(function () { on = !on; highlight(on ? id : null); }, 450); timers.push(pulseTimer);
    }
    function announce() { var t = target(); if (t) say((C.findPrefix || 'Find') + ' ' + contName(t)); }
    function setTargets(list) {
      var G = S.game;
      G.targets = (list || []).filter(function (id) { return CONTINENTS.indexOf(id) >= 0; });
      G.round = (G.round || 0) + 1; G.idx = 0; G.locked = false; G.misses = 0; G.correct = 0; G.finished = false; stopPulse(); highlight(null); renderChip();
    }
    function gameTap(info) {
      var G = S.game, t = target(); if (!t || G.finished || G.locked) return;
      var c = continentOf(info, true);
      if (c === t) {
        stopPulse(); G.misses = 0; G.correct++; G.locked = true; play('chime');
        ui.confetti(screenPos(info).x, screenPos(info).y, { count: 14 });
        highlight(t); later(900, function () { highlight(null); });
        if (G.correct >= G.targets.length) {
          G.finished = true; renderChip(); ui.toast((C.right && C.right.last) || 'Well done!', { ms: 2000 });
          g.setView({ zoom: 1 }, { ms: reduced() ? 0 : 600 });
        } else {
          ui.toast(fill((C.right && C.right.continent) || 'Yes! That is {name}.', contShort(t)), { ms: 1500 });
          g.flyTo(t, { zoom: 1.35, ms: reduced() ? 0 : 700 });
          var round = G.round;
          later(1500, function () {
            if (round !== G.round || G.finished) return;
            G.idx = Math.min(G.idx + 1, G.targets.length - 1); G.locked = false; renderChip(); announce();
            g.setView({ zoom: 1 }, { ms: reduced() ? 0 : 600 });
          });
        }
        renderChip();
        return;
      }
      G.misses++; play('tap');
      var msg;
      if (c) msg = fill(C.miss.continent, contShort(c));
      else if (info.ocean && oceanInfo(info.ocean)) msg = fill(C.miss.ocean, oceanInfo(info.ocean).name);
      else msg = C.miss.none;
      ui.toast(msg, { ms: 2000 });
      if (G.misses >= 2) startPulse(t);
    }
    function mountFind() {
      findName = h('div', { class: 'w-planet-name', 'aria-live': 'polite' });
      findStars = h('div', { class: 'w-planet-stars', 'aria-hidden': 'true' });
      findChip = h('div', { class: 'w-planet-find', 'data-test': 'planet-find' }, [
        h('button', { type: 'button', class: 'w-planet-say', 'aria-label': 'Say it again', 'data-test': 'planet-say', onclick: function () {
          play('tap'); var t = target(); if (t && FC.speak) FC.speak.say((C.findPrefix || 'Find') + ' ' + contName(t));
        } }, '🔊'),
        findName, findStars]);
      ui.tray.mount(findChip);
      renderChip();
    }
    function unmountFind() { if (findChip && findChip.parentNode) findChip.parentNode.removeChild(findChip); findChip = null; ui.tray.measure(); }

    /* ---------- poles ---------- */
    var polesBox = null, poleBtns = {};
    function goPole(which) {
      play('whoosh');
      g.flyTo({ lon: 0, lat: which === 'north' ? 88 : -88 }, { zoom: 1.5, ms: reduced() ? 0 : 1000 });
      showPoleCard(which);
      S.poles[which] = true;
      if (poleBtns[which]) poleBtns[which].classList.add('is-visited');
    }
    function mountPoles() {
      if (polesBox) return;
      poleBtns.north = h('button', { type: 'button', class: 'fc-btn', 'data-test': 'pole-north', onclick: function () { goPole('north'); } }, '❄️ North Pole');
      poleBtns.south = h('button', { type: 'button', class: 'fc-btn', 'data-test': 'pole-south', onclick: function () { goPole('south'); } }, '🐧 South Pole');
      polesBox = h('div', { class: 'w-planet-poles' }, [poleBtns.north, poleBtns.south]);
      ui.tray.mount(polesBox);
    }

    /* ---------- taps ---------- */
    function onTap(info) {
      S.tapLog.push(info.continent || info.ocean || '-'); if (S.tapLog.length > 20) S.tapLog.shift();
      if (S.stepId === 'find' && !S.game.finished) { gameTap(info); return; }
      if (toys && toys.onTap(info)) return;
      var pinHit = info.pin && info.pinLayer === 'planet-pins' && pinsLayer && pinsLayer.visible !== false;
      if (pinHit) { play('pop'); showPinCard(info.pin, info); return; }
      var z = g.view.zoom, bordersOn = z >= (countriesLayer ? countriesLayer.opts.minZoom : 2.4);
      if (info.country && bordersOn && (S.stepId === 'zoom' || S.stepId === 'free')) {
        play('pop'); showCountryCard(info);
        if (S.stepId === 'zoom' && S.zoomPhase === 2) S.countryTapped = true;
        return;
      }
      var forgive = S.stepId === 'meet' || S.stepId === 'free' || S.stepId === 'zoom';
      var c = continentOf(info, forgive);
      if (c) { play('pop'); S.continentsMet++; showContinentCard(c, info); return; }
      if (info.ocean) {
        play('pop'); showOceanCard(info.ocean, info);
        if (!S.oceans[info.ocean]) { S.oceans[info.ocean] = true; S.oceanCount++; }
        return;
      }
    }

    /* ---------- the drag test for step 1 ---------- */
    var dragStart = null;
    ctx.on('dragstart', function () { var v = g.view; dragStart = [v.lon, v.lat]; });
    ctx.on('dragend', function () {
      var v = g.view; if (!dragStart) return;
      var d = FC.math ? FC.math.distance(dragStart, [v.lon, v.lat]) : 0;
      if (d >= 30) S.dragged = true;
      dragStart = null;
    });
    ctx.on('tap', onTap);
    function onView() {
      if (S.stepId !== 'zoom') return;
      var z = g.view.zoom;
      if (S.zoomPhase === 1 && z >= ZOOMED) { S.zoomPhase = 2; showPins(true); ui.guide.say({ text: L.steps[5].zoomed, emoji: '🧭' }); }
    }
    ctx.on('viewchange', onView);
    ctx.on('zoomend', onView);
    ctx.cleanup(FC.settings.on('change', function (key) {
      if (key === 'borders' && countriesLayer) { countriesLayer.set({ minZoom: FC.settings.S.borders ? 1 : 2.4 }); g.requestRender(); }
    }));

    /* ---------- go ---------- */
    styleEl = h('style', { id: 'w-planet-style' }); styleEl.textContent = CSS; document.head.appendChild(styleEl);
    try { build(); } catch (e) { FC.log.error('Our Planet layers failed: ' + (e && e.message)); }
    setTargets(shuffle(CONTINENTS).slice(0, 5));

    var steps = L.steps, T = function (i) { return steps[i]; };
    function stepAt(i, extra) {
      var s = T(i), o = { id: s.id, text: s.guide, speak: s.speak, hint: s.hint };
      var userEnter = extra.enter, userExit = extra.exit;
      o.enter = function () { S.stepId = s.id; ui.card.hide(); if (userEnter) userEnter(); };
      o.exit = function () { if (userExit) userExit(); stopPulse(); highlight(null); S.stepId = 'free'; };
      if (extra.done) o.done = extra.done;
      if (extra.autoNext === false) o.autoNext = false;
      return o;
    }
    var runSteps = [
      stepAt(0, { enter: function () { S.dragged = false; dragStart = null; }, done: function () { return S.dragged; } }),
      stepAt(1, { enter: function () { S.continentsMet = 0; }, done: function () { return S.continentsMet >= 1; } }),
      stepAt(2, {
        enter: function () { S.game.finished = false; mountFind(); if (S.game.correct >= S.game.targets.length) setTargets(shuffle(CONTINENTS).slice(0, 5)); announce(); g.setView({ zoom: 1 }, { ms: reduced() ? 0 : 500 }); },
        exit: function () { unmountFind(); },
        done: function () { return S.game.finished; }
      }),
      stepAt(3, { enter: function () { S.oceans = {}; S.oceanCount = 0; }, done: function () { return S.oceanCount >= 2; } }),
      stepAt(4, { autoNext: false, enter: function () { mountPoles(); }, done: function () { return S.poles.north && S.poles.south; } }),
      stepAt(5, {
        enter: function () { S.zoomPhase = g.view.zoom >= ZOOMED ? 2 : 1; S.countryTapped = false; showPins(true); if (S.zoomPhase === 2) later(0, function () { ui.guide.say({ text: L.steps[5].zoomed, emoji: '🧭' }); }); },
        done: function () { return S.countryTapped; }
      })
    ];
    showPins(false);
    if (FC.planetPlay) {
      try {
        toys = FC.planetPlay.create({
          g: g, ui: ui, th: th, L: L, C: C, toast: function (t, ms) { ui.toast(t, { ms: ms }); }, say: say, continentOf: continentOf, contShort: contShort, contName: contName,
          oceanInfo: oceanInfo, startPulse: startPulse, stopPulse: stopPulse, highlight: highlight
        });
        if (toys && ui.passport && ui.passport.has && ui.passport.has('planet')) toys.mountButtons();     // a returning child gets the toys at once
      } catch (e) { FC.log.error('Our Planet toys failed: ' + (e && e.message)); toys = null; }
    }
    ui.runLesson({
      id: 'planet', steps: runSteps, goFurther: L.goFurther,
      onFinish: function () { showPins(true); mountPoles(); if (toys) toys.mountButtons(); ui.toast((L.after && L.after.text) || 'Tap anything you like!', { ms: 3000 }); }
    });

    window.__fc = window.__fc || {};
    window.__fc.planet = {
      setTargets: function (list) { setTargets(list); renderChip(); announce(); },
      game: function () { var G = S.game; return { target: target(), idx: G.idx, misses: G.misses, correct: G.correct, finished: G.finished, targets: G.targets.slice() }; },
      play: function () { return toys ? toys.state() : null; }, toys: function () { return toys; },
      state: function () { return { step: S.stepId, oceans: S.oceanCount, poles: { north: S.poles.north, south: S.poles.south }, zoomPhase: S.zoomPhase, tapLog: S.tapLog.slice() }; }
    };

    live.teardown = function () {
      clearTimers(); stopPulse();
      if (toys) { toys.teardown(); toys = null; }
      if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
      if (window.__fc) delete window.__fc.planet;
      findChip = polesBox = null; poleBtns = {};
      highlight(null);
    };
  }

  function exit() {
    if (live && live.teardown) { try { live.teardown(); } catch (e) { if (FC.log) FC.log.error('Our Planet exit failed: ' + e.message); } }
    live = null;
  }

  FC.worlds.register({ id: 'planet', title: 'Our Planet', emoji: '🌍', tagline: 'Seven continents, five oceans and two poles.', color: '#bfe8d2', enter: enter, exit: exit });
})();
