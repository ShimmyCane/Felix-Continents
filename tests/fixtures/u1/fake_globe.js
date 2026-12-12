/* Test fixture for tests/shell.test.js (never loaded by the page itself): a stand-in for FC.Globe that records every call.
 * It is injected with addInitScript BEFORE the page scripts, and it locks FC.Globe so the real js/globe/globe.js cannot replace it.
 * That keeps the shell tests independent of how far the globe agent has got. window.__globeCalls lists { fn, args } for every call.
 * Licence: original test code for this project. */
(function () {
  var FC = (window.FC = window.FC || {});
  var calls = (window.__globeCalls = []);
  function rec(fn, args) {
    var a;
    try { a = JSON.parse(JSON.stringify(Array.prototype.slice.call(args))); } catch (e) { a = []; }
    calls.push({ fn: fn, args: a });
  }
  function Fake(canvas, opts) {
    this.canvas = canvas; this.opts = opts || {};
    this.minZoom = 1; this.maxZoom = 8;
    this._view = { lon: 15, lat: 20, zoom: 1 }; this._layers = []; this._h = {}; this._spin = null;
    window.__fakeGlobe = this;
    this.draw();
  }
  var P = Fake.prototype;
  Object.defineProperty(P, 'view', { get: function () { return { lon: this._view.lon, lat: this._view.lat, zoom: this._view.zoom }; } });
  P.setView = function (v, o) { rec('setView', [v, o]); this._view = Object.assign({}, this._view, v); this.draw(); return Promise.resolve(); };
  P.flyTo = function (t, o) { rec('flyTo', [t, o]); return Promise.resolve(); };
  P.setAutoSpin = function (b) { rec('setAutoSpin', [b]); this._spin = !!b; };
  P.setLayers = function (l) { this._layers = (l || []).filter(Boolean); rec('setLayers', [this._layers.map(function (x) { return x.id; })]); };
  P.addLayer = function (l) { this._layers.push(l); rec('addLayer', [l && l.id]); };
  P.removeLayer = function (id) { this._layers = this._layers.filter(function (l) { return l.id !== id; }); rec('removeLayer', [id]); };
  P.getLayer = function (id) { return this._layers.filter(function (l) { return l && l.id === id; })[0]; };
  P.setLayerVisible = function (id, b) { rec('setLayerVisible', [id, b]); var l = this.getLayer(id); if (l) l.visible = b; };
  P.setPose = function (f) { rec('setPose', [f ? 'fn' : null]); };
  P.setPointerHook = function (f) { rec('setPointerHook', [f ? 'fn' : null]); };
  P.setAge = function (a) { rec('setAge', [a]); };
  P.on = function (t, f) { (this._h[t] = this._h[t] || []).push(f); rec('on', [t]); };
  P.off = function (t, f) { this._h[t] = (this._h[t] || []).filter(function (x) { return x !== f; }); rec('off', [t]); };
  P.resize = function () { rec('resize', []); this.draw(); };
  P.requestRender = function () {};
  P.destroy = function () { rec('destroy', []); };
  P.draw = function () {
    var c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    var r = 0.43 * Math.min(w, h) * this._view.zoom, t = FC.theme;
    g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.fillStyle = t.ocean.mid; g.fill(); g.lineWidth = 3; g.strokeStyle = t.ink; g.stroke();
    g.fillStyle = t.continents.africa.color; g.beginPath(); g.ellipse(w / 2 + r * 0.1, h / 2 + r * 0.1, r * 0.25, r * 0.4, 0.2, 0, 6.3); g.fill(); g.stroke();
    g.fillStyle = t.continents.europe.color; g.beginPath(); g.ellipse(w / 2 + r * 0.15, h / 2 - r * 0.45, r * 0.2, r * 0.12, 0, 0, 6.3); g.fill(); g.stroke();
  };
  Object.defineProperty(FC, 'Globe', { get: function () { return Fake; }, set: function () {}, configurable: true });
})();
