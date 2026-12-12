/* Felix Continents: the zoom tools, right edge (classic script, sets FC.ui.zoom).
 * Three big round buttons (＋ − and a little globe that shows the whole globe again) for children who do not know how to pinch.
 * They call FC.app.globe.setView and FC.app.resetView. If the globe is not there they say so kindly and never throw.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom, bound = false;

  function globe() { return (FC.app && FC.app.globe) || null; }
  function missing() { if (ui.toast) ui.toast('The globe is not ready yet.', { kind: 'warn' }); }

  function zoomBy(factor) {
    var g = globe();
    if (!g || !g.view || typeof g.setView !== 'function') { missing(); return; }
    try {
      var v = g.view, lo = g.minZoom || 1, hi = g.maxZoom || 8;
      g.setView({ lon: v.lon, lat: v.lat, zoom: dom.clamp(v.zoom * factor, lo, hi) }, { ms: dom.reduced() ? 0 : 260 });
    } catch (e) { if (FC.log) FC.log.error('Zoom failed: ' + (e && e.message)); }
  }
  function reset() {
    if (FC.app && FC.app.resetView) FC.app.resetView(); else missing();
  }
  function init() {
    if (bound) return;
    bound = true;
    var map = { zoomIn: function () { zoomBy(1.6); }, zoomOut: function () { zoomBy(1 / 1.6); }, zoomReset: reset };
    Object.keys(map).forEach(function (id) {
      var b = dom.$(id);
      if (b) b.addEventListener('click', function () { if (FC.audio) FC.audio.play('tap'); map[id](); });
    });
  }
  ui.zoom = { init: init, zoomBy: zoomBy, reset: reset };
})();
