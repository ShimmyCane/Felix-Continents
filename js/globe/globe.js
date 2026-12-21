/* Felix Continents: the globe engine (classic script, sets FC.Globe). Owner: G1. Contract: docs/architecture.md section 6.
 *
 * A vector globe on Canvas 2D: d3.geoOrthographic() (vendor/d3-geo.min.js, ISC licence) draws the paths, our own
 * small matrix does project / invert / pick so the hot loops allocate nothing. No WebGL, no three.js, no network.
 * Layers (js/globe/layers.js) do the drawing; this file owns the canvas, the view, the gestures, the tweens,
 * the plate poses, picking and the frame loop. Pointer events only (mouse, touch, pen). Works from file://.
 *
 * Frame helper `g` that every layer receives (see layers.js): g.ctx g.proj g.path g.w g.h g.cx g.cy g.r g.zoom g.scale
 * g.theme g.ink g.now g.age g.detail g.moving g.dpr, and functions g.project(ll) g.visible(ll) g.facing(lon,lat)
 * g.pose(id) g.pathForPlate(id) g.path2d(geo, plateId) g.land() g.getLayer(id).
 */
(function () {
  'use strict';
  var FC = (window.FC = window.FC || {});
  var RAD = Math.PI / 180, DEG = 180 / Math.PI, TAU = Math.PI * 2;
  var MAX_LAT = 88;
  var TAP_PX = 8, TAP_MS = 400, DBL_MS = 320, DBL_PX = 36, IDLE_MS = 4000;
  var PLATE_ORDER = ['AN', 'AU', 'SA', 'AF', 'MG', 'EA', 'AR', 'IN', 'NA', 'GL'];   // bottom first; also the order picking tests them (top first)

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function normLon(l) { return (((l + 180) % 360) + 360) % 360 - 180; }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  var EASE = {
    linear: function (t) { return t; }, cubic: easeInOutCubic, inOut: easeInOutCubic,
    out: function (t) { return 1 - Math.pow(1 - t, 3); }, 'in': function (t) { return t * t * t; }
  };
  function logError(where, e) {
    var msg = 'Globe ' + where + ': ' + (e && e.message ? e.message : e);
    try { if (FC.log && FC.log.error) FC.log.error(msg); else if (window.console) console.error(msg); } catch (e2) { /* nothing left to do */ }
  }
  var mq = null;
  try { mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null; } catch (e) { mq = null; }
  function reduceMotion() {
    try { if (FC.settings && FC.settings.S && FC.settings.S.reduceMotion) return true; } catch (e) { /* settings not ready */ }
    return !!(mq && mq.matches);
  }
  function landData(detail) {
    try { return (FC.data && typeof FC.data.landGeo === 'function') ? FC.data.landGeo(detail) : null; } catch (e) { logError('landGeo', e); return null; }
  }
  function sameQ(a, b) { return a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]); }

  /* Grab maths: which view centre (lam, phi) puts the sphere point (p, q) (radians) at normalised screen offset (xs, ys), y up?
   * Closed form for the north-up orthographic view: x = cos q sin(p - lam), y = cos(phi) sin q - sin(phi) cos q cos(p - lam).
   * Unreachable targets are clamped (the point then stays as near as a north-up globe allows). */
  function solveGrab(p, q, xs, ys, phi0, out) {
    var cq = Math.cos(q), sq = Math.sin(q);
    var sd = cq > 1e-9 ? xs / cq : (xs > 0 ? 2 : -2);
    sd = sd > 1 ? 1 : sd < -1 ? -1 : sd;
    var d = Math.asin(sd), cd = Math.cos(d);
    var A = sq, B = -cq * cd, C = Math.sqrt(A * A + B * B), delta = Math.atan2(B, A);
    var t = C > 1e-9 ? clamp(ys / C, -1, 1) : 0, ac = Math.acos(t), lim = MAX_LAT * RAD;
    var best = 0, bestScore = Infinity;
    for (var s = -1; s <= 1; s += 2) {
      var phi = delta + s * ac;
      phi = Math.atan2(Math.sin(phi), Math.cos(phi));
      var pc = clamp(phi, -lim, lim);
      var cosc = Math.sin(pc) * sq + Math.cos(pc) * cq * cd;
      var score = Math.abs(pc - phi0) + 2 * Math.abs(pc - phi) + (cosc < 0 ? 10 : 0);
      if (score < bestScore) { bestScore = score; best = pc; }
    }
    out[0] = p - d; out[1] = best;
  }

  /* wraps a d3 stream so every point is turned by the quaternion q (a plate's pose) before the projection sees it */
  function poseStream(q, next) {
    var w = q[0], x = q[1], y = q[2], z = q[3];
    var m00 = 1 - 2 * (y * y + z * z), m01 = 2 * (x * y - w * z), m02 = 2 * (x * z + w * y);
    var m10 = 2 * (x * y + w * z), m11 = 1 - 2 * (x * x + z * z), m12 = 2 * (y * z - w * x);
    var m20 = 2 * (x * z - w * y), m21 = 2 * (y * z + w * x), m22 = 1 - 2 * (x * x + y * y);
    return {
      point: function (lon, lat) {
        var a = lon * RAD, b = lat * RAD, cb = Math.cos(b), vx = cb * Math.cos(a), vy = cb * Math.sin(a), vz = Math.sin(b);
        var rz = m20 * vx + m21 * vy + m22 * vz;
        next.point(Math.atan2(m10 * vx + m11 * vy + m12 * vz, m00 * vx + m01 * vy + m02 * vz) * DEG, Math.asin(rz > 1 ? 1 : rz < -1 ? -1 : rz) * DEG);
      },
      lineStart: function () { next.lineStart(); }, lineEnd: function () { next.lineEnd(); },
      polygonStart: function () { next.polygonStart(); }, polygonEnd: function () { next.polygonEnd(); },
      sphere: function () { next.sphere(); }
    };
  }

  /* ---------------------------------------------------------------------------------------------- Globe */
  function Globe(canvas, opts) {
    if (typeof d3 === 'undefined' || !d3.geoOrthographic) throw new Error('FC.Globe needs d3-geo (vendor/d3-array.min.js then vendor/d3-geo.min.js)');
    opts = opts || {};
    var self = this;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.theme = opts.theme || FC.theme || {};
    this.minZoom = opts.minZoom != null ? opts.minZoom : 1;
    this.maxZoom = opts.maxZoom != null ? opts.maxZoom : 8;
    this.autoSpinMaxZoom = opts.autoSpinMaxZoom != null ? opts.autoSpinMaxZoom : 1.6;
    this.age = null;
    this._autoSpin = !!opts.autoSpin;
    this._lod = opts.lod || 'auto';                 // 'auto' | 'lo' | 'hi'
    this._profile = !!opts.profile;                 // true: force a tiny readback each frame so lastFrameMs includes rasterising
    var iv = opts.view || {};
    this._v = { lon: normLon(iv.lon != null ? iv.lon : 15), lat: clamp(iv.lat != null ? iv.lat : 20, -MAX_LAT, MAX_LAT), zoom: clamp(iv.zoom != null ? iv.zoom : 1, this.minZoom, this.maxZoom) };
    this.w = 1; this.h = 1; this.dpr = 1; this.cx = 0.5; this.cy = 0.5; this.base = 1; this.r = 1;
    this.proj = d3.geoOrthographic().clipAngle(90).precision(0.7).rotate([0, 0, 0]);
    this._layers = []; this._surface = []; this._shaders = []; this._overlay = []; this._posts = [];
    this._ev = {};
    this._poseFn = null; this._poseCache = {};
    this._pcache = new WeakMap(); this._viewStamp = 1; this._pv = {};
    this._ptrs = new Map(); this._mode = null; this._grab = null; this._pinch = null; this._tapOK = false; this._dragging = false; this._lastTap = null;
    this._samples = []; this._inertia = null; this._tween = null; this._zoomTarget = null; this._zoomAnchor = null;
    this._lastInteract = -1e9; this._spinTimer = 0; this._hook = null; this._hookActive = false;
    this._raf = 0; this._dirty = true; this._lastT = now(); this._lastMoveT = -1e9; this._needSettle = false; this._destroyed = false;
    this._frames = 0; this._lastFrameMs = 0; this._ring = new Float64Array(30); this._ringN = 0; this._hiMoveEMA = 0; this._hiMoveN = 0; this._lodLo = this._lod === 'lo';
    this._tmp = [0, 0]; this._rect = null; this._dataFixed = typeof WeakSet !== 'undefined' ? new WeakSet() : null; this._index = null; this._indexFor = null;
    this._fr = { frames: 0, lastFrameMs: 0 };
    this._g = this._makeFrame();
    this._vecs();

    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none'; canvas.style.webkitUserSelect = 'none'; canvas.style.webkitTouchCallout = 'none';
    canvas.style.webkitTapHighlightColor = 'transparent';
    if (!canvas.style.cursor) canvas.style.cursor = 'grab';
    if (getComputedStyle(canvas).display === 'inline') canvas.style.display = 'block';

    this._h = {
      down: function (e) { self._onDown(e); }, move: function (e) { self._onMove(e); }, up: function (e) { self._onUp(e, false); },
      cancel: function (e) { self._onUp(e, true); }, wheel: function (e) { self._onWheel(e); },
      gesture: function (e) { e.preventDefault(); }, ctx: function (e) { e.preventDefault(); },
      resize: function () { self.resize(); }, tick: function () { self._tick(); }
    };
    canvas.addEventListener('pointerdown', this._h.down);
    canvas.addEventListener('pointermove', this._h.move);
    canvas.addEventListener('pointerup', this._h.up);
    canvas.addEventListener('pointercancel', this._h.cancel);
    canvas.addEventListener('wheel', this._h.wheel, { passive: false });
    canvas.addEventListener('gesturestart', this._h.gesture); canvas.addEventListener('gesturechange', this._h.gesture);
    canvas.addEventListener('contextmenu', this._h.ctx);
    if (canvas.setAttribute && canvas.addEventListener && canvas.hasAttribute && !canvas.hasAttribute('tabindex')) canvas.setAttribute('tabindex', '0');
    this._h.key = function (e) { self._onKey(e); }; canvas.addEventListener('keydown', this._h.key);
    window.addEventListener('resize', this._h.resize);
    window.addEventListener('orientationchange', this._h.resize);
    if (typeof ResizeObserver !== 'undefined') { this._ro = new ResizeObserver(this._h.resize); this._ro.observe(canvas); }
    try { if (FC.settings && FC.settings.on) FC.settings.on('change', function () { self.requestRender(); }); } catch (e) { /* optional */ }
    this.resize();
    if (this._autoSpin) this._scheduleSpin();
  }

  var P = Globe.prototype;

  /* ---- view ---- */
  Object.defineProperty(P, 'view', { get: function () { return { lon: this._v.lon, lat: this._v.lat, zoom: this._v.zoom }; } });
  P._vecs = function () {
    var v = this._v, lam = v.lon * RAD, phi = v.lat * RAD, sl = Math.sin(lam), cl = Math.cos(lam), sp = Math.sin(phi), cp = Math.cos(phi);
    this._ex = -sl; this._ey = cl;
    this._nx = -sp * cl; this._ny = -sp * sl; this._nz = cp;
    this._zx = cp * cl; this._zy = cp * sl; this._zz = sp;
  };
  P._geometry = function () {
    this.cx = this.w / 2; this.cy = this.h / 2;
    this.base = 0.43 * Math.min(this.w, this.h);
    this.r = this.base * this._v.zoom;
  };
  P._apply = function (lon, lat, zoom) {
    var v = this._v, nl = normLon(lon), nb = clamp(lat, -MAX_LAT, MAX_LAT), nz = clamp(zoom, this.minZoom, this.maxZoom);
    if (nl === v.lon && nb === v.lat && nz === v.zoom) return false;
    v.lon = nl; v.lat = nb; v.zoom = nz;
    this._vecs(); this.r = this.base * nz; this._lastMoveT = now(); this._viewDirty = true; this._dirty = true; this._wake();
    return true;
  };
  P._syncProjection = function () {
    var v = this._v, pv = this._pv, w = this.w, h = this.h;
    if (pv.lon === v.lon && pv.lat === v.lat && pv.r === this.r && pv.cx === this.cx && pv.cy === this.cy && pv.w === w && pv.h === h) return;
    pv.lon = v.lon; pv.lat = v.lat; pv.r = this.r; pv.cx = this.cx; pv.cy = this.cy; pv.w = w; pv.h = h;
    this.proj.rotate([-v.lon, -v.lat, 0]).scale(this.r).translate([this.cx, this.cy]);
    this.proj.clipExtent(this.r > 0.62 * Math.max(w, h) ? [[-30, -30], [w + 30, h + 30]] : null);
    this._viewStamp++;
  };

  /* ---- sizing ---- */
  P.resize = function () {
    var c = this.canvas, w = Math.max(1, Math.round(c.clientWidth || c.getBoundingClientRect().width)), h = Math.max(1, Math.round(c.clientHeight || c.getBoundingClientRect().height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (w === this.w && h === this.h && dpr === this.dpr && c.width === bw && c.height === bh) return;
    this.w = w; this.h = h; this.dpr = dpr; c.width = bw; c.height = bh; this._rect = null;
    this._geometry(); this._lodLo = this._lod === 'lo'; this._hiMoveN = 0; this._hiMoveEMA = 0;
    this._dirty = true; this._wake(); this._emit('resize', { w: w, h: h, dpr: dpr });
  };
  P.getFrame = function () { return { w: this.w, h: this.h, cx: this.cx, cy: this.cy, r: this.r, base: this.base, dpr: this.dpr }; };

  /* ---- projection helpers (own matrix, no allocation in the hot path) ---- */
  /* cosine of the angle between the view centre and the place: > 0 is the near side. Writes screen x,y into out when given. */
  P._facing = function (lon, lat, out) {
    var a = lon * RAD, b = lat * RAD, cb = Math.cos(b), x = cb * Math.cos(a), y = cb * Math.sin(a), z = Math.sin(b);
    if (out) { out[0] = this.cx + this.r * (x * this._ex + y * this._ey); out[1] = this.cy - this.r * (x * this._nx + y * this._ny + z * this._nz); }
    return x * this._zx + y * this._zy + z * this._zz;
  };
  P.project = function (ll) {
    var o = [0, 0];
    return this._facing(ll[0], ll[1], o) > 0 ? o : null;
  };
  P.invert = function (x, y) {
    var xs = (x - this.cx) / this.r, ys = (this.cy - y) / this.r, rr = xs * xs + ys * ys;
    if (rr > 1) return null;
    var zs = Math.sqrt(1 - rr);
    var vx = xs * this._ex + ys * this._nx + zs * this._zx, vy = xs * this._ey + ys * this._ny + zs * this._zy, vz = ys * this._nz + zs * this._zz;
    return [Math.atan2(vy, vx) * DEG, Math.asin(clamp(vz, -1, 1)) * DEG];
  };
  P.projectOnPlate = function (ll, plateId) {
    var q = plateId ? this._poseFor(plateId) : null;
    return this.project(q && FC.math ? FC.math.qRotateLonLat(q, ll) : ll);
  };

  /* ---- layers ---- */
  P._rebuildOrder = function () {
    var arr = this._layers.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    this._surface = arr.filter(function (l) { return !l.overlay; });
    this._overlay = arr.filter(function (l) { return !!l.overlay; });
    this._shaders = arr.filter(function (l) { return typeof l.shade === 'function'; });
    this._posts = arr.filter(function (l) { return typeof l.post === 'function'; });
    this._hitOrder = this._overlay.concat(this._surface).filter(function (l) { return typeof l.hit === 'function'; }).reverse();
    this._hitOrder = this._overlay.slice().reverse().concat(this._surface.slice().reverse()).filter(function (l) { return typeof l.hit === 'function'; });
  };
  P._attach = function (l) { try { if (l.attach) l.attach(this); } catch (e) { logError('layer attach ' + l.id, e); } l._globe = this; };
  P._detach = function (l) { try { if (l.detach) l.detach(this); } catch (e) { logError('layer detach ' + l.id, e); } if (l._globe === this) l._globe = null; };
  P.setLayers = function (list) {
    var old = this._layers, self = this;
    this._layers = (list || []).filter(Boolean);
    old.forEach(function (l) { if (self._layers.indexOf(l) < 0) self._detach(l); });
    this._layers.forEach(function (l) { if (old.indexOf(l) < 0) self._attach(l); });
    this._rebuildOrder(); this.requestRender(); return this;
  };
  P.addLayer = function (layer) {
    if (!layer) return this;
    var i = -1; for (var k = 0; k < this._layers.length; k++) if (this._layers[k].id === layer.id) i = k;
    if (i >= 0) { this._detach(this._layers[i]); this._layers[i] = layer; } else this._layers.push(layer);
    this._attach(layer); this._rebuildOrder(); this.requestRender(); return this;
  };
  P.removeLayer = function (id) {
    var l = this.getLayer(id); if (!l) return this;
    this._layers.splice(this._layers.indexOf(l), 1); this._detach(l); this._rebuildOrder(); this.requestRender(); return this;
  };
  P.getLayer = function (id) { for (var i = 0; i < this._layers.length; i++) if (this._layers[i].id === id) return this._layers[i]; return null; };
  P.setLayerVisible = function (id, on) { var l = this.getLayer(id); if (l) { l.visible = !!on; this.requestRender(); } return this; };

  /* ---- poses and age ---- */
  P.setPose = function (fn) { this._poseFn = typeof fn === 'function' ? fn : null; this._poseCache = {}; this._index = null; this.requestRender(); return this; };
  P._poseFor = function (id) {
    if (!this._poseFn || !id) return null;
    var c = this._poseCache, q = c[id];
    if (q === undefined) {
      try { q = this._poseFn(id) || null; } catch (e) { logError('pose', e); q = null; }
      if (q && Math.abs(q[0]) > 0.99999999) q = null;       // identity
      c[id] = q;
    }
    return q;
  };
  P.setAge = function (age) { this.age = age == null ? null : age; this.requestRender(); return this; };
  P.invalidatePose = function () { this._poseCache = {}; this.requestRender(); return this; };

  /* ---- events ---- */
  P.on = function (type, fn) { (this._ev[type] = this._ev[type] || []).push(fn); return this; };
  P.off = function (type, fn) { var a = this._ev[type]; if (a) { var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } return this; };
  P._emit = function (type, payload) {
    var a = this._ev[type]; if (!a || !a.length) return;
    a = a.slice();
    for (var i = 0; i < a.length; i++) { try { a[i].call(this, payload); } catch (e) { logError('handler for ' + type, e); } }
  };

  /* ---- motion state ---- */
  P._cancelTween = function (ok) { var t = this._tween; if (t) { this._tween = null; t.resolve(!!ok); } };
  P._cancelMotion = function () {
    this._cancelTween(false); this._inertia = null;
    if (this._zoomTarget != null) { this._zoomTarget = null; this._zoomAnchor = null; this._emit('zoomend', { zoom: this._v.zoom }); }
  };
  P._touch = function () { this._lastInteract = now(); this._scheduleSpin(); };
  P._scheduleSpin = function () {
    var self = this; if (!this._autoSpin) return;
    clearTimeout(this._spinTimer);
    this._spinTimer = setTimeout(function () { self._wake(); }, IDLE_MS + 40);
  };
  P.setAutoSpin = function (on) { this._autoSpin = !!on; this._lastInteract = now(); if (on) this._scheduleSpin(); this._wake(); return this; };
  P.isMoving = function () { return !!(this._tween || this._inertia || this._dragging || this._pinch || this._zoomTarget != null) || (now() - this._lastMoveT) < 140; };

  /* ---- tweens ---- */
  P._target = function (v) {
    var c = this._v;
    return { lon: v.lon != null ? normLon(v.lon) : c.lon, lat: v.lat != null ? clamp(v.lat, -MAX_LAT, MAX_LAT) : c.lat, zoom: v.zoom != null ? clamp(v.zoom, this.minZoom, this.maxZoom) : c.zoom };
  };
  P.setView = function (v, o) {
    o = o || {};
    var to = this._target(v || {}), c = this._v, self = this;
    var ms = o.ms != null ? o.ms : 600;
    this._cancelTween(false); this._inertia = null;
    if (reduceMotion()) ms = 0;
    this._touch();
    if (!(ms > 0)) { var z0 = c.zoom; this._apply(to.lon, to.lat, to.zoom); if (z0 !== to.zoom) this._emit('zoomend', { zoom: to.zoom }); return Promise.resolve(true); }
    return new Promise(function (resolve) {
      var from = { lon: c.lon, lat: c.lat, zoom: c.zoom };
      var dist = FC.math ? FC.math.distance([from.lon, from.lat], [to.lon, to.lat]) : 0;
      var ease = typeof o.ease === 'function' ? o.ease : (EASE[o.ease] || easeInOutCubic);
      self._tween = {
        t0: now(), ms: ms, from: from, to: to, ease: ease, resolve: resolve, dip: o.dip || 0,
        interp: dist > 1e-6 ? d3.geoInterpolate([from.lon, from.lat], [to.lon, to.lat]) : null
      };
      self._wake();
    });
  };
  P._stepTween = function (t) {
    var tw = this._tween; if (!tw) return false;
    var k = clamp((t - tw.t0) / tw.ms, 0, 1), e = tw.ease(k), ll = tw.interp ? tw.interp(e) : [tw.from.lon, tw.from.lat];
    var lz = Math.log(tw.from.zoom) + (Math.log(tw.to.zoom) - Math.log(tw.from.zoom)) * e - tw.dip * Math.sin(Math.PI * e);
    if (k >= 1) {
      this._tween = null; var z0 = tw.from.zoom;
      this._apply(tw.to.lon, tw.to.lat, tw.to.zoom); tw.resolve(true);
      if (z0 !== tw.to.zoom) this._emit('zoomend', { zoom: tw.to.zoom });
      return false;
    }
    this._apply(ll[0], ll[1], Math.exp(lz));
    return true;
  };
  /* resolve what flyTo was asked for into { lon, lat, zoom } */
  P._samplePoints = function (feat, max) {
    var pts = [], g = feat && feat.geometry ? feat.geometry : feat; if (!g) return pts;
    var polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    var n = 0; polys.forEach(function (p) { n += p[0].length; });
    var step = Math.max(1, Math.ceil(n / (max || 700)));
    polys.forEach(function (p) { for (var i = 0; i < p[0].length; i += step) pts.push(p[0][i]); });
    return pts;
  };
  P._fit = function (pts, fill, cap) {
    var M = FC.math, i, n = pts.length; if (!n) return null;
    var vs = pts.map(function (p) { return M.toVec(p[0], p[1]); });
    var c = [0, 0, 0]; vs.forEach(function (v) { c[0] += v[0]; c[1] += v[1]; c[2] += v[2]; }); c = M.norm(c);
    for (var it = 1; it <= 60; it++) {                        // smallest cap that holds every point (Badoiu-Clarkson)
      var far = vs[0], fd = -2; for (i = 0; i < n; i++) { var d = M.dot(c, vs[i]); if (fd === -2 || d < fd) { fd = d; far = vs[i]; } }
      c = M.norm([c[0] + (far[0] - c[0]) / (it + 1), c[1] + (far[1] - c[1]) / (it + 1), c[2] + (far[2] - c[2]) / (it + 1)]);
    }
    var ll = M.toLonLat(c), lon = ll[0], lat = clamp(ll[1], -MAX_LAT, MAX_LAT), W = this.w, H = this.h;
    var zoom = this.minZoom;
    for (var pass = 0; pass < 3; pass++) {                    // centre the projected box, then size it
      var lam = lon * RAD, phi = lat * RAD, sl = Math.sin(lam), cl = Math.cos(lam), sp = Math.sin(phi), cp = Math.cos(phi);
      var ex = -sl, ey = cl, nx = -sp * cl, ny = -sp * sl, nz = cp, zx = cp * cl, zy = cp * sl, zz = sp;
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, hidden = false;
      for (i = 0; i < n; i++) {
        var v = vs[i], z = v[0] * zx + v[1] * zy + v[2] * zz; if (z < 0.03) { hidden = true; break; }
        var x = v[0] * ex + v[1] * ey, y = v[0] * nx + v[1] * ny + v[2] * nz;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      if (hidden) { zoom = this.minZoom; break; }
      var mx = (x0 + x1) / 2, my = (y0 + y1) / 2, hw = Math.max((x1 - x0) / 2, 1e-3), hh = Math.max((y1 - y0) / 2, 1e-3);
      var R = Math.min(fill * W / 2 / hw, fill * H / 2 / hh);
      zoom = R / this.base;
      if (pass < 2) {
        var s = Math.sqrt(Math.max(0, 1 - mx * mx - my * my));
        var nl = M.toLonLat([mx * ex + my * nx + s * zx, mx * ey + my * ny + s * zy, my * nz + s * zz]);
        lon = nl[0]; lat = clamp(nl[1], -MAX_LAT, MAX_LAT);
      }
    }
    return { lon: lon, lat: lat, zoom: clamp(zoom, this.minZoom, Math.min(this.maxZoom, cap || 4.5)) };
  };
  P._resolveTarget = function (t, o) {
    var d, pts = null, data;
    if (typeof t === 'string') {
      data = landData('lo');
      var f = data && data.continents && data.continents.features.filter(function (x) { return x.id === t || (x.properties && x.properties.id === t); })[0];
      if (f) {
        pts = this._samplePoints(f, 700);
        var r = this._fit(pts, 0.7, 4.5), ctr = data.centers && data.centers[t];
        if (r && (t === 'antarctica')) { r.lat = -MAX_LAT; if (ctr) r.lon = ctr[0]; r = this._fit2(r, pts); }
        return r;
      }
      var oc = FC.data && FC.data.oceans && FC.data.oceans.list.filter(function (x) { return x.id === t; })[0];
      if (oc) return { lon: oc.label[0], lat: clamp(oc.label[1], -MAX_LAT, MAX_LAT), zoom: o.zoom != null ? o.zoom : 1.5 };
      f = data && data.countries && data.countries.features.filter(function (x) { return String(x.id) === t || (x.properties && String(x.properties.country) === t); });
      if (f && f.length) { pts = []; for (var i = 0; i < f.length; i++) pts = pts.concat(this._samplePoints(f[i], 300)); return this._fit(pts, 0.6, 6); }
      return null;
    }
    if (Array.isArray(t) && t.length === 2 && typeof t[0] === 'number') return { lon: t[0], lat: t[1], zoom: o.zoom != null ? o.zoom : this._v.zoom };
    if (t && t.bbox) {
      var b = t.bbox, w, s, e, n;
      if (b.length === 2) { w = b[0][0]; s = b[0][1]; e = b[1][0]; n = b[1][1]; } else { w = b[0]; s = b[1]; e = b[2]; n = b[3]; }
      if (e < w) e += 360;
      pts = []; for (var a = 0; a <= 6; a++) for (var c = 0; c <= 6; c++) pts.push([w + (e - w) * a / 6, s + (n - s) * c / 6]);
      return this._fit(pts, 0.7, 4.5);
    }
    if (t && t.lonlat) return { lon: t.lonlat[0], lat: t.lonlat[1], zoom: o.zoom != null ? o.zoom : this._v.zoom };
    if (t && t.lon != null && t.lat != null) return { lon: t.lon, lat: t.lat, zoom: o.zoom != null ? o.zoom : this._v.zoom };
    return null;
  };
  P._fit2 = function (r, pts) {                                // size a polar view: keep the chosen centre, fit the points
    var lam = r.lon * RAD, phi = r.lat * RAD, sl = Math.sin(lam), cl = Math.cos(lam), sp = Math.sin(phi), cp = Math.cos(phi), M = FC.math;
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (var i = 0; i < pts.length; i++) {
      var v = M.toVec(pts[i][0], pts[i][1]), x = -sl * v[0] + cl * v[1], y = (-sp * cl) * v[0] + (-sp * sl) * v[1] + cp * v[2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    var hw = Math.max(Math.max(Math.abs(x0), Math.abs(x1)), 1e-3), hh = Math.max(Math.max(Math.abs(y0), Math.abs(y1)), 1e-3);
    r.zoom = clamp(Math.min(0.7 * this.w / 2 / hw, 0.7 * this.h / 2 / hh) / this.base, this.minZoom, Math.min(this.maxZoom, 4.5));
    return r;
  };
  P.flyTo = function (target, o) {
    o = o || {};
    var d = this._resolveTarget(target, o);
    if (!d) return Promise.resolve(false);
    var zoom = o.zoom != null ? o.zoom : d.zoom, dist = FC.math ? FC.math.distance([this._v.lon, this._v.lat], [d.lon, d.lat]) : 0;
    var dip = Math.max(this._v.zoom, zoom) > 1.3 ? Math.min(0.45, dist / 180 * 0.7) : 0;
    dip = Math.min(dip, Math.max(0, Math.log(Math.min(this._v.zoom, zoom) / this.minZoom)) * 0.9);
    return this.setView({ lon: d.lon, lat: d.lat, zoom: zoom }, { ms: o.ms != null ? o.ms : 900, dip: dip, ease: o.ease });
  };

  /* ---- pointer input ---- */
  P._pos = function (e) {
    var r = this._rect || (this._rect = this.canvas.getBoundingClientRect());
    return { x: (e.clientX - r.left) * (this.w / (r.width || this.w)), y: (e.clientY - r.top) * (this.h / (r.height || this.h)) };
  };
  P.setPointerHook = function (fn) { this._hook = typeof fn === 'function' ? fn : null; return this; };
  P._callHook = function (type, rec, count, e) {
    if (!this._hook) return false;
    var ev = { type: type, x: rec.x, y: rec.y, lonlat: this.invert(rec.x, rec.y), pointerId: rec.id, count: count, pointerType: rec.type, time: now() };
    try { return this._hook(ev) === true; } catch (er) { logError('pointer hook', er); return false; }
  };
  P._startDrag = function (rec) {
    var ll = this.invert(rec.x, rec.y);
    this._mode = 'drag'; this._grab = ll ? { p: ll[0] * RAD, q: ll[1] * RAD } : null; this._samples.length = 0;
    this._samples.push([now(), this._v.lon, this._v.lat]);
  };
  P._startPinch = function () {
    var it = this._ptrs.values(), a = it.next().value, b = it.next().value, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ll = this.invert(mx, my);
    this._pinch = { d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: this._v.zoom, P: ll ? { p: ll[0] * RAD, q: ll[1] * RAD } : null };
    this._mode = 'pinch'; this._dragging = false; this._tapOK = false;
  };
  P._onDown = function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this._ptrs.size >= 2 || this._ptrs.has(e.pointerId)) return;
    this._rect = this.canvas.getBoundingClientRect();
    var p = this._pos(e), rec = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, t0: now(), type: e.pointerType, moved: 0 };
    this._cancelMotion(); this._touch();
    try { this.canvas.setPointerCapture(e.pointerId); } catch (er) { /* not capturable: fine */ }
    this._ptrs.set(e.pointerId, rec);
    var count = this._ptrs.size;
    var claimed = this._callHook('down', rec, count, e);
    if (this._mode === 'hook') return;
    if (claimed && count === 1) { this._mode = 'hook'; return; }
    this.canvas.style.cursor = 'grabbing';
    if (count === 1) { this._tapOK = true; this._dragging = false; this._startDrag(rec); } else this._startPinch();
    if (e.pointerType !== 'mouse') e.preventDefault();
  };
  P._onMove = function (e) {
    var rec = this._ptrs.get(e.pointerId);
    if (!rec) { return; }
    var p = this._pos(e); rec.x = p.x; rec.y = p.y; rec.moved = Math.max(rec.moved, Math.hypot(p.x - rec.sx, p.y - rec.sy));
    this._touch();
    this._callHook('move', rec, this._ptrs.size, e);
    if (this._mode === 'hook') return;
    var out = this._tmp;
    if (this._mode === 'drag' && this._grab) {
      if (!this._dragging && rec.moved > TAP_PX) { this._dragging = true; this._tapOK = false; this._emit('dragstart', { x: rec.x, y: rec.y, lonlat: this.invert(rec.x, rec.y) }); }
      solveGrab(this._grab.p, this._grab.q, (rec.x - this.cx) / this.r, (this.cy - rec.y) / this.r, this._v.lat * RAD, out);
      this._apply(out[0] * DEG, out[1] * DEG, this._v.zoom);
      var t = now(), s = this._samples; s.push([t, this._v.lon, this._v.lat]); if (s.length > 8) s.shift();
    } else if (this._mode === 'pinch' && this._ptrs.size === 2) {
      var it = this._ptrs.values(), a = it.next().value, b = it.next().value, pc = this._pinch;
      var z = clamp(pc.z0 * Math.hypot(a.x - b.x, a.y - b.y) / pc.d0, this.minZoom, this.maxZoom);
      var r2 = this.base * z;
      if (pc.P) {
        solveGrab(pc.P.p, pc.P.q, ((a.x + b.x) / 2 - this.cx) / r2, (this.cy - (a.y + b.y) / 2) / r2, this._v.lat * RAD, out);
        this._apply(out[0] * DEG, out[1] * DEG, z);
      } else this._apply(this._v.lon, this._v.lat, z);
    }
  };
  P._onUp = function (e, cancelled) {
    var rec = this._ptrs.get(e.pointerId); if (!rec) return;
    var p = this._pos(e); if (!cancelled) { rec.x = p.x; rec.y = p.y; }
    this._callHook('up', rec, this._ptrs.size, e);
    this._ptrs.delete(e.pointerId);
    try { this.canvas.releasePointerCapture(e.pointerId); } catch (er) { /* already released */ }
    this._touch();
    if (this._mode === 'hook') { if (!this._ptrs.size) { this._mode = null; this.canvas.style.cursor = 'grab'; } return; }
    if (this._mode === 'pinch') {
      this._pinch = null; this._emit('zoomend', { zoom: this._v.zoom });
      var rem = this._ptrs.values().next().value;
      if (rem) { rem.sx = rem.x; rem.sy = rem.y; rem.moved = 99; this._startDrag(rem); this._dragging = true; } else { this._mode = null; this.canvas.style.cursor = 'grab'; }
      return;
    }
    if (this._mode === 'drag') {
      var wasDrag = this._dragging, t = now();
      this._mode = null; this._dragging = false; this.canvas.style.cursor = 'grab';
      if (!cancelled && this._tapOK && rec.moved < TAP_PX && (t - rec.t0) < TAP_MS) { this._fireTap(rec.x, rec.y, rec.type); }
      else if (wasDrag) { this._emit('dragend', { x: rec.x, y: rec.y }); if (!cancelled) this._startInertia(t); }
    }
  };
  P._startInertia = function (t) {
    var s = this._samples; if (s.length < 2 || reduceMotion()) return;
    var last = s[s.length - 1]; if (t - last[0] > 70) return;
    var first = s[0]; for (var i = s.length - 1; i >= 0; i--) { if (t - s[i][0] <= 110) first = s[i]; else break; }
    var dt = (last[0] - first[0]) / 1000; if (dt < 0.012) return;
    var vLon = normLon(last[1] - first[1]) / dt, vLat = (last[2] - first[2]) / dt, sp = Math.hypot(vLon, vLat);
    if (sp < 25) return;
    if (sp > 420) { vLon *= 420 / sp; vLat *= 420 / sp; }
    this._inertia = { vLon: vLon, vLat: vLat }; this._wake();
  };
  P._stepInertia = function (dt) {
    var iv = this._inertia; if (!iv) return false;
    var k = Math.exp(-dt / 0.38);
    var lat = this._v.lat + iv.vLat * dt;
    if (lat > MAX_LAT || lat < -MAX_LAT) iv.vLat = 0;
    this._apply(this._v.lon + iv.vLon * dt, lat, this._v.zoom);
    iv.vLon *= k; iv.vLat *= k;
    if (Math.hypot(iv.vLon, iv.vLat) < 4) { this._inertia = null; return false; }
    return true;
  };
  /* keyboard: arrows turn the globe, + and - zoom, Enter or Space picks what is at the centre (the same picker and tap path as a finger), Escape leaves the globe */
  P._onKey = function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key, v = this._v, step = 14 / Math.max(1, v.zoom), ms = reduceMotion() ? 0 : 160, used = true;
    if (k === 'ArrowLeft') this.setView({ lon: v.lon - step, lat: v.lat }, { ms: ms });
    else if (k === 'ArrowRight') this.setView({ lon: v.lon + step, lat: v.lat }, { ms: ms });
    else if (k === 'ArrowUp') this.setView({ lon: v.lon, lat: clamp(v.lat + step, -MAX_LAT, MAX_LAT) }, { ms: ms });
    else if (k === 'ArrowDown') this.setView({ lon: v.lon, lat: clamp(v.lat - step, -MAX_LAT, MAX_LAT) }, { ms: ms });
    else if (k === '+' || k === '=') this.setView({ zoom: clamp(v.zoom * 1.4, this.minZoom, this.maxZoom) }, { ms: ms });
    else if (k === '-' || k === '_') this.setView({ zoom: clamp(v.zoom / 1.4, this.minZoom, this.maxZoom) }, { ms: ms });
    else if (k === 'Enter' || k === ' ') { if (!e.repeat) this._fireTap(this.cx, this.cy, 'keyboard'); }
    else if (k === 'Escape') { if (this.canvas && this.canvas.blur) this.canvas.blur(); }
    else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); this._touch(); }
  };
  P._fireTap = function (x, y, type) {
    var info = this.pick(x, y) || { lonlat: null, lonlatToday: null, continent: null, country: null, ocean: null, plate: null, pin: null, pinLayer: null };
    info.x = x; info.y = y; info.pointerType = type;
    var t = now(), lt = this._lastTap;
    if (lt && t - lt.t < DBL_MS && Math.hypot(x - lt.x, y - lt.y) < DBL_PX && info.lonlat) {
      this._lastTap = null; info.double = true; this._emit('dbltap', info); this._doubleTap(info.lonlat); return;
    }
    this._lastTap = { t: t, x: x, y: y };
    for (var i = this._hitOrder.length - 1; i >= 0; i--) { /* layers first, newest tap wins */ }
    var stop = false;                                   // a layer tap may return 'stop': it used the tap, so the world's own tap handlers are skipped
    for (var j = this._layers.length - 1; j >= 0; j--) {
      var l = this._layers[j];
      if (l.visible !== false && typeof l.tap === 'function') { try { var rv = l.tap(info, this); if (rv === 'stop') { stop = true; break; } if (rv === true) break; } catch (er) { logError('layer tap ' + l.id, er); } }
    }
    if (!stop) this._emit('tap', info);
  };
  P._doubleTap = function (ll) {
    var z = this._v.zoom;
    if (z >= this.maxZoom * 0.97) this.setView({ zoom: 1 }, { ms: 450 });
    else this.setView({ lon: ll[0], lat: ll[1], zoom: Math.min(this.maxZoom, Math.max(z * 2.2, 2.2)) }, { ms: 450 });
  };
  P._onWheel = function (e) {
    e.preventDefault();
    var dy = e.deltaY; if (e.deltaMode === 1) dy *= 16; else if (e.deltaMode === 2) dy *= 100;
    var factor = Math.exp(-clamp(dy, -240, 240) * (e.ctrlKey ? 0.01 : 0.0018));
    this._rect = this.canvas.getBoundingClientRect();
    var p = this._pos(e), ll = this.invert(p.x, p.y);
    this._cancelTween(false); this._inertia = null; this._touch();
    this._zoomTarget = clamp((this._zoomTarget != null ? this._zoomTarget : this._v.zoom) * factor, this.minZoom, this.maxZoom);
    this._zoomAnchor = ll ? { x: p.x, y: p.y, p: ll[0] * RAD, q: ll[1] * RAD } : null;
    this._wake();
  };
  P._stepZoom = function (dt) {
    if (this._zoomTarget == null) return false;
    var z = this._v.zoom, tz = this._zoomTarget, nz = z * Math.pow(tz / z, 1 - Math.exp(-dt / 0.09)), done = Math.abs(Math.log(tz / nz)) < 0.002;
    if (done) nz = tz;
    var a = this._zoomAnchor, out = this._tmp;
    if (a) { var r2 = this.base * nz; solveGrab(a.p, a.q, (a.x - this.cx) / r2, (this.cy - a.y) / r2, this._v.lat * RAD, out); this._apply(out[0] * DEG, out[1] * DEG, nz); }
    else this._apply(this._v.lon, this._v.lat, nz);
    if (done) { this._zoomTarget = null; this._zoomAnchor = null; this._emit('zoomend', { zoom: this._v.zoom }); return false; }
    return true;
  };

  /* ---- picking ---- */
  function bboxOf(geom) { var b = d3.geoBounds(geom); return { w: b[0][0], s: b[0][1], e: b[1][0], n: b[1][1] }; }
  function inBox(b, lon, lat) { return lat >= b.s && lat <= b.n && (b.w <= b.e ? (lon >= b.w && lon <= b.e) : (lon >= b.w || lon <= b.e)); }
  function partsOf(f) {
    var g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    return polys.map(function (c) { var gg = { type: 'Polygon', coordinates: c }; return { g: gg, b: bboxOf(gg) }; });
  }
  P._ensureIndex = function (data) {
    if (this._index && this._indexFor === data) return this._index;
    var mk = function (f) { return { id: f.id != null ? f.id : (f.properties && f.properties.id), f: f, p: f.properties || {}, parts: partsOf(f) }; };
    var idx = { continents: data.continents.features.map(mk), countries: data.countries.features.map(mk), plates: {} };
    data.plates.features.forEach(function (f) { var m = mk(f); idx.plates[m.id] = m; });
    this._index = idx; this._indexFor = data; return idx;
  };
  function containsIn(item, ll) {
    for (var i = 0; i < item.parts.length; i++) { var pt = item.parts[i]; if (inBox(pt.b, ll[0], ll[1]) && d3.geoContains(pt.g, ll)) return true; }
    return false;
  }
  P.pick = function (x, y) {
    var ll = this.invert(x, y); if (!ll) return null;
    var M = FC.math, info = { lonlat: ll, lonlatToday: ll, continent: null, country: null, ocean: null, plate: null, pin: null, pinLayer: null, x: x, y: y };
    var data = landData('hi');
    if (data && data.countries && data.continents && data.plates) {
      this._fixData(data);
      var idx = this._ensureIndex(data), today = ll, i, hit = null;
      if (this._poseFn && M) {
        this._poseCache = {};
        for (i = PLATE_ORDER.length - 1; i >= 0; i--) {                      // topmost plate first
          var pid = PLATE_ORDER[i], pl = idx.plates[pid]; if (!pl) continue;
          var q = this._poseFor(pid), p2 = q ? M.qRotateLonLat(M.qInv(q), ll) : ll;
          if (containsIn(pl, p2)) { hit = pid; today = p2; break; }
        }
        if (!hit) today = null;
        info.lonlatToday = today; info.plate = hit;
      }
      if (today) {
        var cf = null;
        for (i = 0; i < idx.countries.length; i++) if (containsIn(idx.countries[i], today)) { cf = idx.countries[i]; break; }
        if (cf) {
          info.country = { id: cf.p.country != null ? String(cf.p.country) : String(cf.id), name: cf.p.name || '' };
          info.continent = cf.p.continent || null;
          if (!this._poseFn) info.plate = cf.p.plate || null;
          else if (!info.plate) info.plate = cf.p.plate || null;
        } else {
          for (i = 0; i < idx.continents.length; i++) if (containsIn(idx.continents[i], today)) { info.continent = String(idx.continents[i].id); break; }
          if (info.continent && !info.plate && !this._poseFn) {
            for (i = PLATE_ORDER.length - 1; i >= 0; i--) { var pl2 = idx.plates[PLATE_ORDER[i]]; if (pl2 && containsIn(pl2, today)) { info.plate = PLATE_ORDER[i]; break; } }
          }
        }
      }
      if (!info.continent && FC.data && FC.data.oceans && typeof FC.data.oceans.at === 'function') info.ocean = FC.data.oceans.at(ll[0], ll[1]) || null;
    }
    this._syncFrame();
    for (var k = 0; k < this._hitOrder.length; k++) {
      var l = this._hitOrder[k];
      if (l.visible === false) continue;
      var it = null; try { it = l.hit(x, y, this._g); } catch (er) { logError('layer hit ' + l.id, er); }
      if (it) { info.pin = it; info.pinLayer = l.id; break; }
    }
    return info;
  };
  /* guard: a ring wound the wrong way is read by d3 as "everything except this", which would paint the whole globe */
  P._fixData = function (data) {
    if (this._dataFixed && this._dataFixed.has(data)) return;
    if (this._dataFixed) this._dataFixed.add(data);
    var fixed = 0;
    [data.continents, data.plates].forEach(function (fc) {
      if (!fc) return;
      fc.features.forEach(function (f) {
        var g = f.geometry; if (!g) return;
        var polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
        polys.forEach(function (poly) {
          if (d3.geoArea({ type: 'Polygon', coordinates: poly }) > 2 * Math.PI) { poly.forEach(function (r) { r.reverse(); }); fixed++; }
        });
      });
    });
    if (fixed) logError('data', fixed + ' polygon ring(s) were wound the wrong way and were reversed (rings must be clockwise, docs/architecture.md section 4)');
  };

  /* ---- the frame helper that layers receive ---- */
  P._makeFrame = function () {
    var self = this, g = {
      globe: this, ctx: this.ctx, proj: this.proj, path: null, theme: this.theme, ink: (this.theme && this.theme.ink) || '#2f2d3d',
      w: 1, h: 1, cx: 0, cy: 0, r: 1, scale: 1, zoom: 1, dpr: 1, now: 0, age: null, detail: 'hi', moving: false, drawn: {}, hasPose: false,
      project: function (ll) { return self.project(ll); },
      visible: function (ll) { return self._facing(ll[0], ll[1], null) > 0; },
      facing: function (lon, lat, out) { return self._facing(lon, lat, out); },
      pose: function (id) { return self._poseFor(id); },
      pathForPlate: function (id) {
        var q = self._poseFor(id);
        return q ? d3.geoPath({ stream: function (s) { return poseStream(q, self.proj.stream(s)); } }, self.ctx) : g.path;
      },
      path2d: function (geo, plateId) { return self._path2d(geo, plateId); },
      land: function () { var d = landData(g.detail); if (d) self._fixData(d); return d; },
      getLayer: function (id) { return self.getLayer(id); }
    };
    g.path = d3.geoPath(this.proj, this.ctx);
    return g;
  };
  P._syncFrame = function () {
    var g = this._g;
    g.w = this.w; g.h = this.h; g.cx = this.cx; g.cy = this.cy; g.r = this.r; g.scale = this.r; g.zoom = this._v.zoom; g.dpr = this.dpr; g.age = this.age; g.theme = this.theme;
    g.hasPose = !!this._poseFn;
  };
  P._path2d = function (geo, plateId) {
    var q = plateId ? this._poseFor(plateId) : null, e = this._pcache.get(geo);
    if (e && e.vs === this._viewStamp && sameQ(e.q, q)) return e.p;
    var p = new Path2D();
    (q ? d3.geoPath({ stream: function (s) { return poseStream(q, this.proj.stream(s)); }.bind(this) }, p) : d3.geoPath(this.proj, p))(geo);
    this._pcache.set(geo, { vs: this._viewStamp, q: q, p: p });
    this._g.drawn.path2d = (this._g.drawn.path2d || 0) + 1;
    return p;
  };

  /* ---- frame loop ---- */
  P._wake = function () { if (!this._raf && !this._destroyed) this._raf = requestAnimationFrame(this._h.tick); };
  P.requestRender = function () { this._dirty = true; this._wake(); return this; };
  P._layersAnimated = function () {
    var a = this._layers;
    for (var i = 0; i < a.length; i++) { var l = a[i]; if (l.visible === false) continue; var an = l.animated; if (typeof an === 'function' ? an(this._g) : an) return true; }
    return false;
  };
  P._tick = function () {
    this._raf = 0; if (this._destroyed) return;
    var t = now(), dt = Math.min(0.1, Math.max(0, (t - this._lastT) / 1000)); this._lastT = t;
    var animating = false;
    if (this._tween) animating = this._stepTween(t) || animating;
    if (this._inertia) animating = this._stepInertia(dt) || animating;
    if (this._zoomTarget != null) animating = this._stepZoom(dt) || animating;
    if (!animating && this._autoSpin && !reduceMotion() && !this._tween && !this._inertia && this._zoomTarget == null && this._ptrs.size === 0 &&
        this._v.zoom <= this.autoSpinMaxZoom && (t - this._lastInteract) >= IDLE_MS && !this._hookActive) {
      this._apply(this._v.lon - 6 / Math.max(1, this._v.zoom) * dt, this._v.lat, this._v.zoom); animating = true;
    }
    var anim = this._layersAnimated(), moving = this.isMoving();
    if (this._dirty || animating || anim || (this._needSettle && !moving)) this._draw(t, moving);
    if (animating || anim || this._needSettle || this._dragging || this._pinch) this._wake();
    else if (moving) this._wake();                                      // let the 140 ms "settle" window run out
    if (this._viewDirty) { this._viewDirty = false; this._emit('viewchange', this.view); }
  };
  P._draw = function (t, moving) {
    var t0 = now(), ctx = this.ctx, g = this._g, w = this.w, h = this.h, cx = this.cx, cy = this.cy, r = this.r, i, L;
    this._dirty = false; this._poseCache = {};
    this._syncProjection(); this._syncFrame();
    var lo = moving && (this._lod === 'lo' || (this._lod === 'auto' && (this._lodLo || this._frames < 2)));   // the very first frame is cold (nothing cached, code not warm): draw it light, the settle pass redraws it sharp
    g.detail = lo ? 'lo' : 'hi'; g.moving = moving; g.now = t; g.drawn = { path2d: 0 };
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    var inClip = false, nDrawn = 0;
    for (i = 0; i < this._surface.length; i++) {
      L = this._surface[i]; if (L.visible === false) continue;
      var wantClip = L.clip === 'disc';
      if (wantClip && !inClip) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip(); inClip = true; }
      else if (!wantClip && inClip) { ctx.restore(); inClip = false; }
      ctx.save(); try { L.draw(ctx, g); nDrawn++; } catch (e) { this._layerError(L, e); } ctx.restore();
    }
    if (inClip) ctx.restore();
    for (i = 0; i < this._shaders.length; i++) { L = this._shaders[i]; if (L.visible === false) continue; ctx.save(); try { L.shade(ctx, g); } catch (e) { this._layerError(L, e); } ctx.restore(); }
    for (i = 0; i < this._overlay.length; i++) {
      L = this._overlay[i]; if (L.visible === false) continue;
      ctx.save(); try { L.draw(ctx, g); nDrawn++; } catch (e) { this._layerError(L, e); } ctx.restore();
    }
    for (i = 0; i < this._posts.length; i++) { L = this._posts[i]; if (L.visible === false) continue; ctx.save(); try { L.post(ctx, g); } catch (e) { this._layerError(L, e); } ctx.restore(); }
    if (this._profile) { try { ctx.getImageData(0, 0, 1, 1); } catch (e) { /* tainted: ignore */ } }
    var cost = now() - t0;
    g.drawn.layers = nDrawn; g.drawn.detail = g.detail;
    this._frames++; this._lastFrameMs = cost; this._ring[this._ringN++ % 30] = cost;
    if (moving && g.detail === 'hi') { this._hiMoveEMA = this._hiMoveN ? this._hiMoveEMA * 0.8 + cost * 0.2 : cost; this._hiMoveN++; if ((this._hiMoveN >= 4 && this._hiMoveEMA > 10) || (this._hiMoveN >= 1 && this._hiMoveEMA > 20)) this._lodLo = true; }
    this._needSettle = g.detail === 'lo';
    this._fr.frames = this._frames; this._fr.lastFrameMs = cost;
    this._emit('frame', this._fr);
  };
  P._layerError = function (L, e) {
    var key = L.id + ':' + (e && e.message); this._errSeen = this._errSeen || {};
    if (!this._errSeen[key]) { this._errSeen[key] = 1; logError('layer "' + L.id + '"', e); }
  };
  P.stats = function () {
    var n = Math.min(this._ringN, 30), s = 0; for (var i = 0; i < n; i++) s += this._ring[i];
    var d = {}; for (var k in this._g.drawn) d[k] = this._g.drawn[k];
    return { frames: this._frames, lastFrameMs: this._lastFrameMs, avgFrameMs: n ? s / n : 0, drawn: d, w: this.w, h: this.h, dpr: this.dpr, detail: this._g.detail, lodLo: this._lodLo, moving: this.isMoving() };
  };
  P.resetStats = function () { this._frames = 0; this._ringN = 0; this._ring.fill(0); this._hiMoveN = 0; this._hiMoveEMA = 0; return this; };
  P.setProfile = function (on) { this._profile = !!on; return this; };
  P.setLod = function (mode) { this._lod = mode || 'auto'; this._lodLo = mode === 'lo'; this.requestRender(); return this; };

  P.destroy = function () {
    this._destroyed = true; this._cancelTween(false); clearTimeout(this._spinTimer);
    if (this._raf) cancelAnimationFrame(this._raf);
    var c = this.canvas, h = this._h;
    c.removeEventListener('pointerdown', h.down); c.removeEventListener('pointermove', h.move); c.removeEventListener('pointerup', h.up);
    c.removeEventListener('pointercancel', h.cancel); c.removeEventListener('wheel', h.wheel);
    c.removeEventListener('gesturestart', h.gesture); c.removeEventListener('gesturechange', h.gesture); c.removeEventListener('contextmenu', h.ctx);
    window.removeEventListener('resize', h.resize); window.removeEventListener('orientationchange', h.resize);
    if (this._ro) this._ro.disconnect();
    var self = this; this._layers.slice().forEach(function (l) { self._detach(l); }); this._layers = []; this._rebuildOrder();
    this._ev = {};
  };

  Globe.PLATE_ORDER = PLATE_ORDER;
  Globe.util = { clamp: clamp, normLon: normLon, poseStream: poseStream, solveGrab: solveGrab, reduceMotion: reduceMotion, landData: landData, logError: logError };
  FC.Globe = Globe;
})();
