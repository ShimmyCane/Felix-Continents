/* Felix Continents: the app (classic script, sets FC.app and window.__fc). Contract: docs/architecture.md sections 9 and 10.
 *   FC.app = { start(), go(worldId, { force }), current, globe, ctx, resetView(), setHomeView(view) }
 * The shell owns ONE FC.Globe that every world reuses. go() fully leaves the current world (its lesson step, then exit(), then the guide, the tray,
 * the info card and the globe's layers, pose and pointer hook), flies the globe back to a neutral view and enters the next world with a ctx:
 *   { globe, stage, overlay, ui, audio, speak, store, settings, data, theme, log, world: { id },
 *     cleanup(fn), on(type, fn), after(ms, fn), every(ms, fn), setHome(view) }
 * The last four are helpers whose work is undone automatically when the world exits.
 * window.__fc = { ready, app, globe, world(), step(), ui, errors() } is for tests: ready turns true once the first world has entered.
 * Nothing here throws if a module is missing: it is written to the error log (⚙️ > Show errors) and the shell carries on.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var NEUTRAL = { lon: 15, lat: 20, zoom: 1 };
  var started = false, cleanups = [], rafResize = 0, placeholderMode = false;

  var hook = (window.__fc = {
    ready: false, app: null, globe: null, ui: FC.ui || null,
    world: function () { return app.current; },
    step: function () { return FC.ui && FC.ui.lesson ? FC.ui.lesson.index() : -1; },
    errors: function () { return FC.log ? FC.log.list() : []; }
  });
  var app = (FC.app = { current: null, currentDef: null, globe: null, ctx: null, homeView: NEUTRAL, start: start, go: go, resetView: resetView, setHomeView: setHomeView });
  hook.app = app;

  function $(id) { return document.getElementById(id); }
  function err(msg) { if (FC.log) FC.log.error(msg); }
  function reduced() { return FC.settings ? FC.settings.reduced() : false; }
  function safe(what, fn) { try { return fn(); } catch (e) { err(what + ' failed: ' + (e && e.message ? e.message : e)); } return undefined; }

  /* ---------- the globe (or a plain circle when it is missing, so the shell can still be tested) ---------- */
  function defaultLayers() {
    var out = [], L = FC.layers;
    if (L && typeof L.ocean === 'function') safe('Ocean layer', function () { out.push(L.ocean()); });
    if (L && typeof L.land === 'function') safe('Land layer', function () { out.push(L.land()); });
    return out;
  }
  function drawPlaceholder() {
    var c = $('globe');
    if (!c) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, t = FC.theme;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    var r = 0.43 * Math.min(w, h), cx = w / 2, cy = h / 2;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = t.ocean.mid; g.fill();
    g.lineWidth = 3; g.strokeStyle = t.ink; g.stroke();
    g.fillStyle = t.continents.asia.color; g.beginPath(); g.ellipse(cx + r * 0.2, cy - r * 0.2, r * 0.32, r * 0.2, -0.4, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = t.continents['south-america'].color; g.beginPath(); g.ellipse(cx - r * 0.35, cy + r * 0.3, r * 0.14, r * 0.26, 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  /* the cities layer rides along with every setLayers call, first in the list so landmark pins win a tap */
  function addCities(g) {
    if (!FC.layers || typeof FC.layers.cities !== 'function' || typeof g.setLayers !== 'function') return;
    var layer = FC.layers.cities({ onTap: showCity }), orig = g.setLayers;
    g.setLayers = function (list) {
      var arr = (list || []).filter(Boolean).filter(function (l) { return l.id !== 'cities'; });
      arr.unshift(layer);
      return orig.call(this, arr);
    };
  }
  function showCity(c) {
    if (!FC.ui || !FC.ui.card) return;
    var th = FC.theme && FC.theme.continents && FC.theme.continents[c.continent], cn = th ? th.name : c.continent;
    if (FC.audio) FC.audio.play('tap');
    FC.ui.card.show({ title: c.name, emoji: '🏙️', body: '<p>' + (c.capital ? 'A capital city' : 'A city') + ' in ' + cn + '.</p>' });
  }
  function makeGlobe() {
    var canvas = $('globe');
    if (typeof FC.Globe !== 'function') {
      err('The globe is not loaded (js/globe/globe.js), so a plain circle is shown.');
      placeholderMode = true; drawPlaceholder();
      return null;
    }
    try {
      var g = new FC.Globe(canvas, { theme: FC.theme });
      addCities(g);
      var layers = defaultLayers();
      if (layers.length && typeof g.setLayers === 'function') g.setLayers(layers);
      return g;
    } catch (e) {
      err('Could not start the globe: ' + (e && e.message ? e.message : e));
      placeholderMode = true; drawPlaceholder();
      return null;
    }
  }
  function flyHome(ms) {
    var g = app.globe;
    if (!g || typeof g.setView !== 'function') return;
    safe('Resetting the view', function () { g.setView(app.homeView || NEUTRAL, { ms: reduced() ? 0 : ms }); });
  }
  function resetView() {
    if (!app.globe) { if (FC.ui && FC.ui.toast) FC.ui.toast('The globe is not ready yet.', { kind: 'warn' }); return; }
    flyHome(500);
  }
  function setHomeView(v) { if (v && typeof v === 'object') app.homeView = { lon: v.lon, lat: v.lat, zoom: v.zoom || 1 }; }

  /* ---------- settings: the shell tells the globe (spin, names, borders) so no other module is reached into ---------- */
  function layerVisible(id, on) {
    var g = app.globe;
    if (g && typeof g.getLayer === 'function' && g.getLayer(id) && typeof g.setLayerVisible === 'function') g.setLayerVisible(id, on);
  }
  function applySettings(key) {
    var S = FC.settings.S, r = reduced();
    document.documentElement.classList.toggle('reduce-motion', r);
    var g = app.globe;
    if (!g) return;
    safe('Applying settings to the globe', function () {
      if (typeof g.setAutoSpin === 'function' && (key === undefined || key === 'spin' || key === 'reduceMotion')) g.setAutoSpin(!!S.spin && !r);
      if (key === 'labels' || !S.labels) layerVisible('labels', !!S.labels);          // switched on or off here; a world may still hide it itself
      if (key === 'borders' || !S.borders) layerVisible('countries', !!S.borders);
      if (typeof g.requestRender === 'function') g.requestRender();
    });
  }

  /* ---------- entering and leaving worlds ---------- */
  function runCleanups() {
    var list = cleanups; cleanups = [];
    list.forEach(function (fn) { safe('A world cleanup', fn); });
  }
  function makeCtx(def) {
    var g = app.globe;
    return {
      globe: g, stage: $('stage'), overlay: $('stageOverlay'), ui: FC.ui, audio: FC.audio, speak: FC.speak, store: FC.store, settings: FC.settings,
      data: FC.data, theme: FC.theme, log: FC.log, world: { id: def.id },
      cleanup: function (fn) { if (typeof fn === 'function') cleanups.push(fn); },
      on: function (type, fn) { if (g && g.on) { g.on(type, fn); cleanups.push(function () { if (g.off) g.off(type, fn); }); } },
      after: function (ms, fn) { var t = setTimeout(fn, ms); cleanups.push(function () { clearTimeout(t); }); return t; },
      every: function (ms, fn) { var t = setInterval(fn, ms); cleanups.push(function () { clearInterval(t); }); return t; },
      setHome: setHomeView
    };
  }
  function leave() {
    var def = app.currentDef;
    if (FC.ui && FC.ui.lesson) safe('Ending the lesson', function () { FC.ui.lesson.stop(); });
    if (def) safe('World "' + def.id + '" exit()', function () { def.exit(app.ctx); });
    runCleanups();
    var ui = FC.ui || {};
    safe('Clearing the screen', function () {
      if (ui.guide) { ui.guide.setNav(null); ui.guide.hide(); }
      if (ui.tray) ui.tray.clear();
      if (ui.card) ui.card.hide();
      if (FC.speak) FC.speak.stop();
      var ov = $('stageOverlay'); if (ov) while (ov.firstChild) ov.removeChild(ov.firstChild);
    });
    var g = app.globe;
    if (g) safe('Clearing the globe', function () {
      if (typeof g.setPointerHook === 'function') g.setPointerHook(null);
      if (typeof g.setPose === 'function') g.setPose(null);
      if (typeof g.setAge === 'function') g.setAge(0);
      if (typeof g.setLayers === 'function') g.setLayers(defaultLayers());
    });
  }

  function go(id, opts) {
    opts = opts || {};
    var def = FC.worlds && FC.worlds.get(id);
    if (!def) {
      err('There is no world called "' + id + '".');
      if (FC.ui && FC.ui.toast) FC.ui.toast('That world is not ready yet.', { kind: 'warn' });
      return false;
    }
    if (app.current === id && !opts.force) return false;
    leave();
    app.current = id; app.currentDef = def; app.homeView = NEUTRAL;
    if (FC.ui && FC.ui.dock) FC.ui.dock.setCurrent(id);
    if (FC.store) FC.store.set('lastWorld', id);
    if (FC.notes) FC.notes.setContext({ item: id, label: def.title });
    flyHome(650);
    var ctx = (app.ctx = makeCtx(def));
    try {
      var r = def.enter(ctx);
      if (r && typeof r.then === 'function') r.then(null, function (e) { err('World "' + id + '" did not start: ' + (e && e.message)); });
    } catch (e) {
      err('World "' + id + '" did not start: ' + (e && e.message ? e.message : e));
      if (FC.ui && FC.ui.toast) FC.ui.toast('This world did not start. Try another one.', { kind: 'warn' });
    }
    applySettings();
    if (FC.ui && FC.ui.tray) FC.ui.tray.measure();
    return true;
  }

  /* ---------- starting ---------- */
  function wantedWorld() {
    var q = '', h = '';
    try { q = new URLSearchParams(location.search).get('world') || ''; } catch (e) { q = ''; }
    h = String(location.hash || '').replace(/^#/, '').replace(/^world=/, '');
    var last = FC.store ? FC.store.get('lastWorld', '') : '';
    var cands = [q, h, last, 'planet'].concat(FC.worlds ? FC.worlds.ids() : []);
    for (var i = 0; i < cands.length; i++) if (cands[i] && FC.worlds && FC.worlds.get(cands[i])) return cands[i];
    return null;
  }
  function onResize() {
    if (rafResize) return;
    rafResize = requestAnimationFrame(function () {
      rafResize = 0;
      var g = app.globe, def = app.currentDef;
      if (g && typeof g.resize === 'function') safe('Globe resize', function () { g.resize(); });
      else if (placeholderMode) drawPlaceholder();
      if (def && typeof def.onResize === 'function') safe('World onResize', function () { def.onResize(app.ctx); });
      if (FC.ui && FC.ui.tray) FC.ui.tray.measure();
    });
  }

  function start() {
    if (started) return;
    started = true;
    var ui = FC.ui || {};
    ['tray', 'dock', 'zoom', 'passport', 'notesPanel', 'drawer'].forEach(function (name) {
      if (ui[name] && typeof ui[name].init === 'function') safe('Starting ' + name, function () { ui[name].init(); });
      else err('The ' + name + ' part of the screen did not load.');
    });
    safe('Warming the land data', function () {          // decode the land and build the outline caches before the first frame, so no drawn frame pays for it
      ['hi', 'lo'].forEach(function (d) {
        var L = FC.data && FC.data.landGeo && FC.data.landGeo(d); if (!L) return;
        [L.continents, L.plates].forEach(function (fc) { if (fc && fc.features && FC.layers && FC.layers.util) fc.features.forEach(function (f) { FC.layers.util.outlineOf(f); }); });
        if (window.d3 && d3.geoOrthographic && typeof Path2D === 'function' && L.continents) {   // one throwaway projection pass warms d3's code paths (JIT) off the drawn frames
          var wp = d3.geoOrthographic().clipAngle(90).precision(0.7).rotate([-10, -20, 0]).translate([300, 300]).scale(250);
          L.continents.features.forEach(function (f) { d3.geoPath(wp, new Path2D())(f); });
        }
      });
    });
    app.globe = hook.globe = makeGlobe();
    if (FC.settings) { applySettings(); FC.settings.on('change', function (key) { applySettings(key); }); }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    var stage = $('stage');
    if (stage && typeof ResizeObserver === 'function') new ResizeObserver(onResize).observe(stage);
    window.addEventListener('hashchange', function () {
      var h = String(location.hash || '').replace(/^#/, '').replace(/^world=/, '');
      if (h && FC.worlds && FC.worlds.get(h)) go(h);
    });
    var id = wantedWorld();
    if (id) go(id); else err('No world is loaded, so there is nothing to show.');
    hook.ready = true;
  }

  if (!window.FC_NO_AUTOSTART) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})();
