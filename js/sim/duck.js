/* Felix Continents: the rubber duck that drifts on simple sea currents (classic script, sets FC.Duck).
 *   var d = new FC.Duck(globe);  d.drop([lon, lat]);  d.setFast(bool);  d.clear();  d.state();  d.destroy();
 * The duck joins the nearest loop of FC.data.currents (hand-made gyres, CC0), then rides it round and round, leaving a trail.
 * One requestAnimationFrame loop, only while a duck is out; everything is removed by clear() or destroy(). No per-frame allocations.
 * Honest limit: the duck can cross a little land on its way to a loop (inland seas); the loops themselves stay in open water.
 * Licence: original code for this project. */
(function () {
  var FC = (window.FC = window.FC || {});
  var RAD = Math.PI / 180, MAXT = 700;
  var dense = null;   // { lon:[], lat:[], tx:[], ty:[], loop:[], start:[], len:[] } built once from FC.data.currents

  function wrap(d) { while (d > 180) d -= 360; while (d < -180) d += 360; return d; }
  function build() {
    var C = FC.data && FC.data.currents; if (!C || !C.loops) return null;
    var D = { lon: [], lat: [], loop: [], start: [], len: [], name: [] };
    C.loops.forEach(function (lp, li) {
      var s = D.lon.length, pts = lp.pts;
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1], dx = wrap(b[0] - a[0]), dy = b[1] - a[1], n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2));
        for (var k = 0; k < n; k++) { D.lon.push(wrap(a[0] + dx * k / n)); D.lat.push(a[1] + dy * k / n); D.loop.push(li); }
      }
      D.start.push(s); D.len.push(D.lon.length - s); D.name.push(lp.name);
    });
    return D;
  }
  function Duck(globe) {
    this.g = globe; this.lon = 0; this.lat = 0; this.out = false; this.fast = false; this.loopI = -1; this.k = 0; this.dist = 0; this.raf = 0; this.t0 = 0; this.bob = 0;
    this.tx = new Float32Array(MAXT); this.ty = new Float32Array(MAXT); this.tn = 0; this.layer = null; this.lastX = 0; this.lastY = 0; this.dead = false;
    var self = this; this._tick = function (t) { self._step(t); };
  }
  var P = Duck.prototype;
  P._ensure = function () { if (!dense) dense = build(); return dense; };
  P.drop = function (ll) {
    var D = this._ensure(); if (!D || !ll) return false;
    this.lon = ll[0]; this.lat = ll[1]; this.dist = 0; this.tn = 0; this.out = true; this.lastX = ll[0]; this.lastY = ll[1];
    var best = 1e9, bi = 0, cl = Math.max(0.2, Math.cos(ll[1] * RAD));
    for (var i = 0; i < D.lon.length; i++) { var dx = wrap(D.lon[i] - ll[0]) * cl, dy = D.lat[i] - ll[1], d = dx * dx + dy * dy; if (d < best) { best = d; bi = i; } }
    this.loopI = D.loop[bi]; this.k = bi; this._push(ll[0], ll[1]);
    if (!this.layer) this.layer = this._mkLayer();
    if (!this.g.getLayer('w-weather-duck')) this.g.addLayer(this.layer);
    this.t0 = 0; if (!this.raf) this.raf = requestAnimationFrame(this._tick);
    this.g.requestRender(); return true;
  };
  P._push = function (lon, lat) {
    if (this.tn >= MAXT) { this.tx.copyWithin(0, 1); this.ty.copyWithin(0, 1); this.tn = MAXT - 1; }
    this.tx[this.tn] = lon; this.ty[this.tn] = lat; this.tn++;
  };
  P._step = function (t) {
    this.raf = 0; if (!this.out || this.dead) return;
    var dt = this.t0 ? Math.min(0.1, (t - this.t0) / 1000) : 0; this.t0 = t;
    var D = dense, s = D.start[this.loopI], n = D.len[this.loopI], cl = Math.max(0.2, Math.cos(this.lat * RAD));
    // nearest point of my loop, searched near the last index first (cheap), whole loop if I just joined
    var best = 1e9, bk = this.k, i, j, d, dx, dy;
    for (j = 0; j < n; j++) { i = s + j; dx = wrap(D.lon[i] - this.lon) * cl; dy = D.lat[i] - this.lat; d = dx * dx + dy * dy; if (d < best) { best = d; bk = i; } }
    var ahead = s + ((bk - s + 4) % n);
    var vx = wrap(D.lon[ahead] - this.lon) * cl, vy = D.lat[ahead] - this.lat, len = Math.sqrt(vx * vx + vy * vy) || 1;
    var sp = (FC.settings && FC.settings.S && FC.settings.S.gentle ? 5 : 7) * (this.fast ? 4 : 1) * dt, mv = Math.min(sp, len);
    this.lon = wrap(this.lon + vx / len * mv / cl); this.lat = Math.max(-80, Math.min(80, this.lat + vy / len * mv)); this.k = bk; this.dist += mv;
    var ex = wrap(this.lon - this.lastX) * cl, ey = this.lat - this.lastY;
    if (ex * ex + ey * ey > 1.4) { this._push(this.lon, this.lat); this.lastX = this.lon; this.lastY = this.lat; }
    this.bob = t / 260;
    this.g.requestRender();
    this.raf = requestAnimationFrame(this._tick);
  };
  P._mkLayer = function () {
    var self = this;
    return FC.layers.util.mk({
      id: 'w-weather-duck', clip: 'disc', opts: {},
      draw: function (ctx, g) {
        if (!self.out) return;
        var i, p, pen = false, n = self.tn;
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (var pass = 0; pass < 2; pass++) {
          ctx.beginPath(); pen = false;
          for (i = 0; i < n; i++) {
            p = g.project([self.tx[i], self.ty[i]]);
            if (!p) { pen = false; continue; }
            if (pen && Math.abs(self.tx[i] - self.tx[i - 1]) > 90) pen = false;
            if (!pen) { ctx.moveTo(p[0], p[1]); pen = true; } else ctx.lineTo(p[0], p[1]);
          }
          if (pass === 0) { ctx.strokeStyle = '#2f2d3d'; ctx.lineWidth = 7; ctx.globalAlpha = 0.5; } else { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 4; ctx.globalAlpha = 1; }
          ctx.setLineDash(pass ? [10, 8] : []); ctx.stroke();
        }
        ctx.setLineDash([]);
        p = g.project([self.lon, self.lat]);
        if (p) {
          var r = Math.max(13, Math.min(24, g.r * 0.05)), red = FC.settings && FC.settings.reduced && FC.settings.reduced(), y = p[1] + (red ? 0 : Math.sin(self.bob) * 2);
          ctx.globalAlpha = 1; ctx.lineWidth = 2.5; ctx.strokeStyle = '#2f2d3d';
          ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(p[0], y + r * 0.85, r * 1.1, r * 0.35, 0, 0, 6.283); ctx.fill();
          ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(p[0], y + r * 0.2, r, r * 0.72, 0, 0, 6.283); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(p[0] + r * 0.45, y - r * 0.55, r * 0.55, 0, 6.283); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.moveTo(p[0] + r * 0.9, y - r * 0.6); ctx.lineTo(p[0] + r * 1.55, y - r * 0.45); ctx.lineTo(p[0] + r * 0.9, y - r * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#2f2d3d'; ctx.beginPath(); ctx.arc(p[0] + r * 0.6, y - r * 0.68, r * 0.09, 0, 6.283); ctx.fill();
        }
        ctx.restore();
      }
    });
  };
  P.setFast = function (b) { this.fast = !!b; };
  P.clear = function () {
    this.out = false; this.tn = 0; this.dist = 0;
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    if (this.layer && this.g && this.g.getLayer && this.g.getLayer('w-weather-duck')) this.g.removeLayer('w-weather-duck');
    if (this.g) this.g.requestRender();
  };
  P.state = function () { return { out: this.out, lon: this.lon, lat: this.lat, dist: this.dist, trail: this.tn, loop: this.loopI >= 0 && dense ? dense.name[this.loopI] : null, fast: this.fast }; };
  P.destroy = function () { this.dead = true; this.clear(); this.g = null; };
  FC.Duck = Duck;
})();
