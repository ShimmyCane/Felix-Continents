/* Felix Continents: the globe layers (classic script, sets FC.layers). Owner: G1. Contract: docs/architecture.md section 6.
 *
 * Every FC.layers.<name>(opts) returns a layer object { id, draw(ctx, g), hit?, set(patch), opts, ... } for FC.Globe.
 * Extras on top of the contract (all optional, see the G1 report): clip:'disc' (engine clips the layer to the sphere),
 * overlay:true (drawn after the sphere shading), shade(ctx,g) / post(ctx,g) hooks, animated (keep frames coming),
 * tap(info) (the pins layer uses it for onTap), set(patch) (change options and repaint).
 * Colours come from FC.theme only. Data comes from FC.data.landGeo(detail), FC.data.oceans, FC.data.biomes.
 * Licence: project code. Uses d3-geo (ISC) through the frame helper `g` that FC.Globe passes in.
 */
(function () {
  'use strict';
  var FC = (window.FC = window.FC || {});
  var RAD = Math.PI / 180, DEG = 180 / Math.PI, TAU = Math.PI * 2;
  var PLATE_CONTS = { NA: ['north-america'], GL: ['north-america'], SA: ['south-america'], AF: ['africa'], MG: ['africa'], AR: ['asia'], EA: ['europe', 'asia'], IN: ['asia'], AU: ['oceania'], AN: ['antarctica'] };
  var CONT_PLATE = { 'africa': 'AF', 'south-america': 'SA', 'north-america': 'NA', 'oceania': 'AU', 'antarctica': 'AN', 'europe': 'EA', 'asia': 'EA' };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function plateOrder() { return (FC.Globe && FC.Globe.PLATE_ORDER) || ['AN', 'AU', 'SA', 'AF', 'MG', 'EA', 'AR', 'IN', 'NA', 'GL']; }
  var hexCache = {};
  function hexA(hex, a) {                                  // '#rrggbb' + alpha -> 'rgba(...)'
    var k = hex + a, c = hexCache[k]; if (c) return c;
    var h = String(hex).replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16); return (hexCache[k] = 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')');
  }
  function lighten(hex, t) {
    var h = String(hex).replace('#', ''), n = parseInt(h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h, 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return 'rgb(' + Math.round(r + (255 - r) * t) + ',' + Math.round(g + (255 - g) * t) + ',' + Math.round(b + (255 - b) * t) + ')';
  }
  function font(g, size, weight) { return (weight || 800) + ' ' + Math.round(size) + 'px ' + ((g.theme && g.theme.font) || 'system-ui, sans-serif'); }
  function outlineWidth(g) {                               // ink outline: 2 to 3.5 px, a little bolder when zoomed in
    var s = clamp(Math.min(g.w, g.h) / 800, 0.72, 1);
    return clamp(2.2 + 0.55 * Math.log(g.zoom) / Math.LN2, 2.2, 3.5) * s;
  }
  function settingOn(key) {                                // FC.settings.S[key] if present, otherwise on
    try { if (FC.settings && FC.settings.S && FC.settings.S[key] !== undefined) return !!FC.settings.S[key]; } catch (e) { /* not ready */ }
    return true;
  }
  function mk(layer) {
    layer.opts = layer.opts || {};
    layer.set = function (patch) { for (var k in patch) this.opts[k] = patch[k]; this._dirtyData = true; if (this._globe) this._globe.requestRender(); return this; };
    return layer;
  }

  /* Outline lines of a polygon feature WITHOUT the artificial edges: ones lying on the date line (both ends at +-180)
   * or on a pole (both ends at +-90). Stroking the polygon itself would draw those as false coast lines. `skip(a,b)`
   * can drop more edges (the country layer uses it for the cut line between two parts of one country). Cached per feature. */
  var OUT = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function seamEdge(a, b) { return (Math.abs(a[0]) >= 179.9999 && Math.abs(b[0]) >= 179.9999) || (Math.abs(a[1]) >= 89.9999 && Math.abs(b[1]) >= 89.9999); }
  function outlineOf(feature, skip) {
    var hit = OUT && OUT.get(feature); if (hit) return hit;
    var g = feature.geometry || feature, polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [], runs = [], seam = false;
    polys.forEach(function (poly) {
      poly.forEach(function (ring) {
        var list = [], run = [], n = ring.length, anyCut = false, firstKept = false, lastKept = false;
        for (var i = 0; i < n - 1; i++) {
          var a = ring[i], b = ring[i + 1], sm = seamEdge(a, b), cut = sm || (skip && skip(a, b));
          if (cut) { anyCut = true; if (sm) seam = true; if (run.length) { list.push(run); run = []; } }
          else { if (i === 0) firstKept = true; if (i === n - 2) lastKept = true; if (!run.length) run.push(a); run.push(b); }
        }
        if (run.length) list.push(run);
        if (anyCut && firstKept && lastKept && list.length > 1) { var last = list.pop(); list[0] = last.concat(list[0].slice(1)); }
        for (var k = 0; k < list.length; k++) runs.push(list[k]);
      });
    });
    var res = { geo: { type: 'MultiLineString', coordinates: runs }, seam: seam };
    if (OUT) OUT.set(feature, res);
    return res;
  }

  /* ------------------------------------------------------------------------------------------ ocean */
  function ocean(opts) {
    var o = Object.assign({ glow: true, shadow: true, shine: true, crescent: true, rim: true }, opts);
    return mk({
      id: o.id || 'ocean', opts: o,
      draw: function (ctx, g) {                            // ground shadow, outer glow and the sea itself
        var o = this.opts, th = g.theme, oc = th.ocean || { rim: '#8fcbe8', mid: '#b5e3f8', light: '#d7f1fc', glow: '#e9f8ff' }, cx = g.cx, cy = g.cy, r = g.r, gr;
        var edgeOnScreen = r < Math.hypot(g.w, g.h) / 2 + 4;
        if (edgeOnScreen && o.shadow) {
          ctx.save(); ctx.translate(cx, cy + r * 1.0); ctx.scale(1, 0.15);
          gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.95);
          gr.addColorStop(0, hexA(th.ink || '#2f2d3d', 0.30)); gr.addColorStop(0.55, hexA(th.ink || '#2f2d3d', 0.14)); gr.addColorStop(1, hexA(th.ink || '#2f2d3d', 0));
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, TAU); ctx.fill(); ctx.restore();
        }
        if (edgeOnScreen && o.glow) {
          gr = ctx.createRadialGradient(cx, cy, r * 0.96, cx, cy, r * 1.15);
          gr.addColorStop(0, hexA(oc.glow, 0.95)); gr.addColorStop(1, hexA(oc.glow, 0));
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, r * 1.15, 0, TAU); ctx.fill();
        }
        var hx = cx - 0.34 * r, hy = cy - 0.38 * r;
        gr = ctx.createRadialGradient(hx, hy, 0, hx, hy, 1.55 * r);
        gr.addColorStop(0, oc.light); gr.addColorStop(0.5, oc.mid); gr.addColorStop(1, oc.rim);
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
      },
      shade: function (ctx, g) {                           // light on the ball: crescent, shine, then the ink rim (over the land)
        var o = this.opts, cx = g.cx, cy = g.cy, r = g.r, gr;
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
        if (o.crescent) {
          gr = ctx.createRadialGradient(cx - 0.3 * r, cy - 0.34 * r, 0.8 * r, cx - 0.3 * r, cy - 0.34 * r, 1.62 * r);
          gr.addColorStop(0, 'rgba(70,80,150,0)'); gr.addColorStop(1, 'rgba(70,80,150,0.30)');
          ctx.fillStyle = gr; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
        }
        if (o.shine) {
          ctx.save(); ctx.translate(cx - 0.40 * r, cy - 0.46 * r); ctx.rotate(-0.62); ctx.scale(1, 0.5);
          gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.36 * r);
          gr.addColorStop(0, 'rgba(255,255,255,0.78)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 0.36 * r, 0, TAU); ctx.fill(); ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(cx - 0.55 * r, cy - 0.5 * r, 0.05 * r, 0.026 * r, -0.95, 0, TAU); ctx.fill();
        }
        ctx.restore();
        if (o.rim) { ctx.lineWidth = 3; ctx.strokeStyle = g.ink; ctx.beginPath(); ctx.arc(cx, cy, r - 1.5, 0, TAU); ctx.stroke(); }
      }
    });
  }

  /* ------------------------------------------------------------------------------------------ graticule */
  function graticule(opts) {
    var o = Object.assign({ step: 30, equator: true, poles: true, color: 'rgba(255,255,255,0.6)' }, opts), grat = null, gstep = 0;
    var EQ = { type: 'LineString', coordinates: [[-180, 0], [-90, 0], [0, 0], [90, 0], [180, 0]] };
    return mk({
      id: o.id || 'graticule', opts: o, clip: 'disc',
      draw: function (ctx, g) {
        var o = this.opts; if (!grat || gstep !== o.step) { grat = d3.geoGraticule().step([o.step, o.step]).extent([[-180, -90], [180, 90]])(); gstep = o.step; }
        ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = o.color; ctx.lineWidth = 1.3; ctx.stroke(g.path2d(grat));
        if (o.equator) { ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.6; ctx.stroke(g.path2d(EQ)); }
      },
      post: function (ctx, g) {                            // pole markers sit on top of the land (Antarctica)
        if (!this.opts.poles) return;
        for (var s = -1; s <= 1; s += 2) {
          var p = [0, 0]; if (g.facing(0, 90 * s, p) < 0.02) continue;
          ctx.fillStyle = '#fff'; ctx.strokeStyle = g.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], clamp(g.r * 0.014, 3.5, 6), 0, TAU); ctx.fill(); ctx.stroke();
        }
      }
    });
  }

  /* ------------------------------------------------------------------------------------------ land */
  function plateColor(th, id) {
    var p = th.plates || {}; if (p[id]) return p[id];
    if (id === 'AR') return (th.continents && th.continents.asia && th.continents.asia.color) || '#9ad98d';
    var alias = { GL: 'NA', MG: 'AF' }[id]; return (alias && p[alias]) || '#e8e4f0';
  }
  function matches(want, id, plateMode) {
    if (want === id) return true;
    return plateMode && PLATE_CONTS[id] && PLATE_CONTS[id].indexOf(want) >= 0;
  }
  function landItems(layer, g, data) {
    var o = layer.opts, th = g.theme, plateMode = o.colorBy === 'plate' || g.hasPose, items = [], hl = o.highlight, dim = o.dim;
    function add(id, f, plateId) {
      var isHl = hl != null && matches(hl, id, plateMode), dimmed = false;
      if (dim === true) dimmed = hl != null && !isHl; else if (Array.isArray(dim)) dimmed = dim.some(function (d) { return matches(d, id, plateMode); });
      if (isHl) dimmed = false;
      var color = o.colorBy === 'flat' ? (o.flat || '#ffe9a8') : plateMode ? plateColor(th, id) : ((th.continents && th.continents[id] && th.continents[id].color) || '#e8e4f0');
      items.push({ id: id, f: f, plateId: plateId, color: color, alpha: dimmed ? 0.35 : 1, hi: isHl, out: outlineOf(f) });
    }
    if (plateMode) {
      var by = {}; data.plates.features.forEach(function (f) { by[f.id != null ? f.id : f.properties.id] = f; });
      plateOrder().forEach(function (id) { if (by[id]) { add(id, by[id], id); delete by[id]; } });
      Object.keys(by).forEach(function (id) { add(id, by[id], id); });
    } else data.continents.features.forEach(function (f) { add(String(f.id != null ? f.id : f.properties.id), f, null); });
    return items;
  }
  function land(opts) {
    var o = Object.assign({ colorBy: 'continent', dim: null, highlight: null, outline: true }, opts);
    var L = mk({
      id: o.id || 'land', opts: o, clip: 'disc', _items: [],
      draw: function (ctx, g) {
        var data = g.land(); if (!data || !data.continents) return;
        var o = this.opts, items = (this._items = landItems(this, g, data)), i, it, lw = outlineWidth(g);
        var plain = [], hl = [];
        items.forEach(function (x) { (x.hi ? hl : plain).push(x); });
        for (i = 0; i < plain.length; i++) {
          it = plain[i]; var p = g.path2d(it.f, it.plateId);
          ctx.globalAlpha = it.alpha; ctx.fillStyle = it.color; ctx.fill(p);
          if (it.out.seam) { ctx.strokeStyle = it.color; ctx.lineWidth = 1.4; ctx.stroke(p); }
        }
        ctx.globalAlpha = 1;
        if (data.lakes) {
          var lp = g.path2d(data.lakes); ctx.fillStyle = (g.theme.ocean && g.theme.ocean.mid) || '#b5e3f8'; ctx.fill(lp);
          ctx.strokeStyle = g.ink; ctx.lineWidth = Math.max(1.2, lw * 0.6); ctx.stroke(lp);
        }
        if (o.outline) this.strokeOutline(ctx, g, plain, lw);
        for (i = 0; i < hl.length; i++) {                  // the highlighted one is lifted: soft shadow, lighter colour, bolder outline
          it = hl[i]; var hp = g.path2d(it.f, it.plateId);
          ctx.save(); ctx.translate(2.5, 3.5); ctx.globalAlpha = 0.28; ctx.fillStyle = g.ink; ctx.fill(hp); ctx.restore();
          ctx.save(); ctx.translate(-1, -1.5); ctx.fillStyle = lighten(it.color, 0.22); ctx.fill(hp);
          if (it.out.seam) { ctx.strokeStyle = lighten(it.color, 0.22); ctx.lineWidth = 1.4; ctx.stroke(hp); }
          if (o.outline) { ctx.strokeStyle = g.ink; ctx.lineWidth = lw + 1.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(g.path2d(it.out.geo, it.plateId)); }
          ctx.restore();
        }
        g.drawn.land = items.length;
      },
      strokeOutline: function (ctx, g, items, lw) {         // also used by the biomes layer to put the ink back on top
        items = items || (this._items || []).filter(function (x) { return !x.hi; }); lw = lw || outlineWidth(g);
        ctx.strokeStyle = g.ink; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (var i = 0; i < items.length; i++) { ctx.globalAlpha = items[i].alpha; ctx.stroke(g.path2d(items[i].out.geo, items[i].plateId)); }
        ctx.globalAlpha = 1;
      },
      landClips: function (g) {                             // Path2D groups (by alpha) that cover the land, for clipping
        var groups = {}; (this._items || []).forEach(function (it) { (groups[it.alpha] = groups[it.alpha] || new Path2D()).addPath(g.path2d(it.f, it.plateId)); });
        return Object.keys(groups).map(function (k) { return { alpha: +k, path: groups[k] }; });
      }
    });
    return L;
  }

  /* ------------------------------------------------------------------------------------------ sea ice */
  function seaIce(opts) {
    var o = Object.assign({ dashed: true }, opts);
    return mk({
      id: o.id || 'seaIce', opts: o, clip: 'disc',
      draw: function (ctx, g) {
        var data = g.land(); if (!data || !data.seaIce) return;
        var p = g.path2d(data.seaIce), th = g.theme, ice = (th.feature && th.feature.ice) || '#eaf6ff';
        ctx.fillStyle = hexA(ice, 0.96); ctx.fill(p);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 10; ctx.stroke(p);                // soft edge
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 5; ctx.stroke(p);
        if (this.opts.dashed) { ctx.setLineDash([7, 6]); ctx.strokeStyle = hexA(th.inkSoft || '#5b5870', 0.75); ctx.lineWidth = 1.6; ctx.stroke(p); ctx.setLineDash([]); }
      }
    });
  }

  /* ------------------------------------------------------------------------------------------ countries */
  function eachEdge(f, fn) {
    var g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    polys.forEach(function (poly) { poly.forEach(function (ring) { for (var i = 0; i < ring.length - 1; i++) fn(ring[i], ring[i + 1]); }); });
  }
  function ekey(a, b) {
    var ka = Math.round(a[0] * 1000) + ',' + Math.round(a[1] * 1000), kb = Math.round(b[0] * 1000) + ',' + Math.round(b[1] * 1000);
    return ka < kb ? ka + '|' + kb : kb + '|' + ka;
  }
  function capOf(geo) {                                    // rough cap (centre place and angular radius in degrees) used to skip far-away countries
    var M = FC.math, sx = 0, sy = 0, sz = 0, n = 0, pts = [];
    geo.coordinates.forEach(function (run) { var st = Math.max(1, Math.floor(run.length / 12)); for (var i = 0; i < run.length; i += st) { pts.push(run[i]); var v = M.toVec(run[i][0], run[i][1]); sx += v[0]; sy += v[1]; sz += v[2]; n++; } });
    if (!n) return null;
    var c = M.norm([sx, sy, sz]), rad = 0; pts.forEach(function (p) { var d = M.distance(M.toLonLat(c), p); if (d > rad) rad = d; });
    return { ll: M.toLonLat(c), rad: rad };
  }
  function countries(opts) {
    var o = Object.assign({ borders: true, minZoom: 2.4 }, opts), prepFor = null, prep = null;
    function prepare(data) {
      if (prepFor === data) return prep;
      var feats = data.countries.features, groups = {}, skipOf = new Map();
      feats.forEach(function (f) { var c = f.properties && f.properties.country; if (c != null) (groups[c] = groups[c] || []).push(f); });
      Object.keys(groups).forEach(function (k) {
        var parts = groups[k]; if (parts.length < 2) return;
        var count = {}; parts.forEach(function (f) { var seen = {}; eachEdge(f, function (a, b) { var key = ekey(a, b); if (!seen[key]) { seen[key] = 1; count[key] = (count[key] || 0) + 1; } }); });
        var shared = {}; Object.keys(count).forEach(function (kk) { if (count[kk] > 1) shared[kk] = 1; });
        parts.forEach(function (f) { skipOf.set(f, function (a, b) { return shared[ekey(a, b)] === 1; }); });
      });
      var items = feats.map(function (f) { var out = outlineOf(f, skipOf.get(f)); return { f: f, out: out, plate: f.properties && f.properties.plate, cap: capOf(out.geo) }; });
      prepFor = data; prep = items; return items;
    }
    return mk({
      id: o.id || 'countries', opts: o, clip: 'disc',
      draw: function (ctx, g) {
        var o = this.opts; if (!o.borders || g.zoom < o.minZoom) return;
        var data = g.land(); if (!data || !data.countries) return;
        var items = prepare(data), M = FC.math, vis = Math.asin(Math.min(1, Math.hypot(g.w / 2, g.h / 2) / g.r)) * DEG, n = 0, th = g.theme, ll;
        ctx.strokeStyle = hexA(g.ink, 0.55); ctx.lineWidth = clamp(0.8 + 0.12 * g.zoom, 0.8, 1.5); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (var i = 0; i < items.length; i++) {
          var it = items[i]; if (!it.cap) continue;
          ll = it.cap.ll; var q = g.hasPose && it.plate ? g.pose(it.plate) : null; if (q) ll = M.qRotateLonLat(q, ll);
          var f = g.facing(ll[0], ll[1], null), ang = Math.acos(clamp(f, -1, 1)) * DEG;
          if (ang - it.cap.rad > Math.min(90, vis) + 2) continue;
          ctx.stroke(g.path2d(it.out.geo, q ? it.plate : null)); n++;
        }
        g.drawn.countries = n;
      }
    });
  }

  /* ------------------------------------------------------------------------------------------ labels */
  function labels(opts) {
    var o = Object.assign({ continents: true, oceans: true, countries: false, size: null, respectSetting: true }, opts);
    return mk({
      id: o.id || 'labels', opts: o, overlay: true,
      draw: function (ctx, g) {
        var o = this.opts, th = g.theme, M = FC.math, data = g.land(), cand = [], i;
        if (o.respectSetting !== false && !settingOn('labels')) return;
        if (o.continents && data && data.centers) (th.continentOrder || Object.keys(th.continents || {})).forEach(function (id) {
          var c = data.centers[id], p = th.continents && th.continents[id]; if (c && p) cand.push({ text: p.short || p.name, ll: c, plate: CONT_PLATE[id], pri: 0, col: g.ink });
        });
        if (o.oceans && FC.data && FC.data.oceans) FC.data.oceans.list.forEach(function (oc) { cand.push({ text: oc.name.replace(/ Ocean$/, ''), ll: oc.label, pri: 1, col: th.inkSoft || g.ink }); });
        if (o.countries && data && data.countries && g.zoom >= 3) data.countries.features.forEach(function (f) {
          var c = f._ctr || (f._ctr = d3.geoCentroid(f)); cand.push({ text: f.properties.name, ll: c, plate: f.properties.plate, pri: 2, col: g.ink, small: true });
        });
        var base = (o.size || clamp(g.r * 0.05, 13, 22)) * (1 + 0.12 * Math.log(g.zoom) / Math.LN2), p = [0, 0], boxes = [], shown = [];
        for (i = 0; i < cand.length; i++) {
          var c = cand[i], ll = c.ll, q = c.plate ? g.pose(c.plate) : null; if (q) ll = M.qRotateLonLat(q, ll);
          var f = g.facing(ll[0], ll[1], p); c.alpha = clamp((f - 0.2588) / 0.2412, 0, 1); c.x = p[0]; c.y = p[1]; c.f = f;
        }
        cand.sort(function (a, b) { return a.pri - b.pri || b.f - a.f; });
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        for (i = 0; i < cand.length; i++) {
          c = cand[i]; if (c.alpha <= 0) continue;
          var size = c.small ? base * 0.7 : c.pri === 1 ? base * 0.86 : base; ctx.font = font(g, size, 800);
          var w = ctx.measureText(c.text).width + 8, h = size * 1.15, bx = c.x - w / 2, by = c.y - h / 2, clash = false;
          for (var k = 0; k < boxes.length; k++) { var b = boxes[k]; if (bx < b[2] && bx + w > b[0] && by < b[3] && by + h > b[1]) { clash = true; break; } }
          if (clash || c.x < -w || c.x > g.w + w || c.y < -h || c.y > g.h + h) continue;
          boxes.push([bx, by, bx + w, by + h]);
          ctx.globalAlpha = c.alpha; ctx.lineWidth = Math.max(4, size * 0.3); ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.strokeText(c.text, c.x, c.y);
          ctx.fillStyle = c.col; ctx.fillText(c.text, c.x, c.y); shown.push(c.text);
        }
        ctx.globalAlpha = 1; g.drawn.labels = shown.length;
      }
    });
  }

  /* ------------------------------------------------------------------------------------------ pins */
  var EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  function existsAt(it, age) { if (age == null) return true; if (it.since != null && age > it.since) return false; if (it.until != null && age < it.until) return false; return true; }
  function placeOf(it, g, out) {                            // screen position of an item (follows its plate's pose); returns the facing (-1: not shown)
    if (!existsAt(it, g.age) || (it.minZoom && g.zoom < it.minZoom)) return -1;
    var ll = it.lonlat, q = it.plate ? g.pose(it.plate) : null; if (q) ll = FC.math.qRotateLonLat(q, ll);
    return g.facing(ll[0], ll[1], out);
  }
  function pins(opts) {
    var o = Object.assign({ items: [], onTap: null, size: null, hitRadius: 28 }, opts);
    function sizeOf(it, g) { return it.size || o.size || clamp(30 + 3.2 * Math.log(g.zoom) / Math.LN2, 30, 44); }
    return mk({
      id: o.id || 'pins', opts: o, overlay: true,
      animated: function () { var a = o.items; for (var i = 0; i < a.length; i++) if (a[i].pulse) return true; return false; },
      draw: function (ctx, g) {
        var items = this.opts.items, p = [0, 0], n = 0, still = Globe_reduce();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (var i = 0; i < items.length; i++) {
          var it = items[i], f = placeOf(it, g, p); if (f < 0.05) continue;
          var s = sizeOf(it, g), x = p[0], y = p[1], a = clamp((f - 0.05) / 0.2, 0, 1);
          if (x < -s || x > g.w + s || y < -s || y > g.h + s) continue;
          ctx.globalAlpha = a;
          if (it.pulse) {
            var ph = still ? 0.35 : ((g.now / 1500) + i * 0.37) % 1;
            ctx.strokeStyle = (g.theme.grape || '#8a7cf0'); ctx.lineWidth = 3; ctx.globalAlpha = a * (1 - ph) * 0.85;
            ctx.beginPath(); ctx.arc(x, y, s / 2 + 3 + ph * s * 0.6, 0, TAU); ctx.stroke(); ctx.globalAlpha = a;
          }
          ctx.fillStyle = 'rgba(47,45,61,0.28)'; ctx.beginPath(); ctx.arc(x + 1.5, y + 3, s / 2, 0, TAU); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.strokeStyle = g.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, s / 2, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.font = Math.round(s * 0.56) + 'px ' + EMOJI_FONT; ctx.fillStyle = g.ink; ctx.fillText(it.emoji || '', x, y + s * 0.04);
          if (it.label && g.zoom >= 1.8) {
            ctx.font = font(g, 13, 800); ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.strokeText(it.label, x, y + s / 2 + 11);
            ctx.fillStyle = g.ink; ctx.fillText(it.label, x, y + s / 2 + 11);
          }
          n++;
        }
        ctx.globalAlpha = 1; g.drawn.pins = n;
      },
      hit: function (x, y, g) {
        var items = this.opts.items, p = [0, 0], best = null, bd = Infinity;
        for (var i = items.length - 1; i >= 0; i--) {
          var it = items[i], f = placeOf(it, g, p); if (f < 0.05) continue;
          var R = Math.max(this.opts.hitRadius, sizeOf(it, g) / 2 + 4), d = Math.hypot(p[0] - x, p[1] - y);
          if (d <= R && d < bd) { bd = d; best = it; }
        }
        return best;
      },
      tap: function (info) { if (info.pin && this.opts.onTap && this.opts.items.indexOf(info.pin) >= 0) this.opts.onTap(info.pin, info); return false; }
    });
  }
  function Globe_reduce() { return !!(FC.Globe && FC.Globe.util && FC.Globe.util.reduceMotion()); }

  /* ------------------------------------------------------------------------------------------ lines */
  function lines(opts) {
    var o = Object.assign({ items: [] }, opts);
    return mk({
      id: o.id || 'lines', opts: o, overlay: true,
      draw: function (ctx, g) {
        var items = this.opts.items, n = 0;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (var i = 0; i < items.length; i++) {
          var it = items[i], src = it.paths || it.path; if (!src) continue;
          if (!it._geo || it._src !== src) { it._geo = { type: 'MultiLineString', coordinates: it.paths || [it.path] }; it._src = src; }
          var p = g.path2d(it._geo, it.plate), w = (it.width || 3) * (0.85 + 0.15 * Math.min(g.zoom, 3));
          ctx.setLineDash(it.dash || []); ctx.globalAlpha = it.alpha == null ? 1 : it.alpha;
          if (it.outline) { ctx.strokeStyle = g.ink; ctx.lineWidth = w + 2 * (it.outline === true ? 1.5 : it.outline); ctx.stroke(p); }
          ctx.strokeStyle = it.color || g.ink; ctx.lineWidth = w; ctx.stroke(p); n++;
        }
        ctx.setLineDash([]); ctx.globalAlpha = 1; g.drawn.lines = n;
      }
    });
  }

  /* ------------------------------------------------------------------------------------------ dots (quakes) */
  function dots(opts) {
    var o = Object.assign({ items: [] }, opts);
    return mk({
      id: o.id || 'dots', opts: o, overlay: true,
      animated: function () { var a = o.items; for (var i = 0; i < a.length; i++) if (a[i].pulse) return true; return false; },
      draw: function (ctx, g) {
        var items = this.opts.items, p = [0, 0], n = 0, still = Globe_reduce();
        for (var i = 0; i < items.length; i++) {
          var it = items[i], f = placeOf(it, g, p); if (f < 0.04) continue;
          var r = (it.r || 6) * (0.9 + 0.1 * Math.min(g.zoom, 3)), a = clamp((f - 0.04) / 0.2, 0, 1), x = p[0], y = p[1], col = it.color || '#ffbe3d';
          if (it.pulse) {
            for (var k = 0; k < 2; k++) {
              var ph = still ? 0.4 + 0.3 * k : ((g.now / 1700) + i * 0.29 + k * 0.5) % 1;
              ctx.globalAlpha = a * (1 - ph) * 0.9; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r + ph * r * 3.4, 0, TAU); ctx.stroke();
              ctx.globalAlpha = a * (1 - ph) * 0.5; ctx.strokeStyle = g.ink; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r + ph * r * 3.4 + 2.2, 0, TAU); ctx.stroke();
            }
          }
          ctx.globalAlpha = a; ctx.fillStyle = col; ctx.strokeStyle = g.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); n++;
        }
        ctx.globalAlpha = 1; g.drawn.dots = n;
      }
    });
  }

  /* ------------------------------------------------------------------------------------------ biomes */
  function biomes(opts) {
    var o = Object.assign({ only: null, alpha: 1, data: null }, opts);
    return mk({
      id: o.id || 'biomes', opts: o, clip: 'disc',
      draw: function (ctx, g) {
        var o = this.opts, d = o.data || (FC.data && FC.data.biomes), land = g.getLayer('land');
        if (!d || !d.shapes || !land || !land.landClips) return;
        var th = g.theme, feats = d.shapes.features, clips = land.landClips(g), n = 0;
        for (var c = 0; c < clips.length; c++) {
          ctx.save(); ctx.clip(clips[c].path); ctx.globalAlpha = clips[c].alpha * o.alpha; ctx.lineWidth = 0.9; ctx.lineJoin = 'round';
          for (var i = 0; i < feats.length; i++) {
            var f = feats[i], b = f.properties && f.properties.biome; if (o.only && o.only.indexOf(b) < 0) continue;
            var col = th.biomes && th.biomes[b] && th.biomes[b].color; if (!col) continue;
            var p = g.path2d(f); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.fill(p); ctx.stroke(p); n++;
          }
          ctx.restore();
        }
        if (land.strokeOutline) land.strokeOutline(ctx, g);
        g.drawn.biomes = n;
      }
    });
  }

  /* ------------------------------------------------------------------------------------------ sunlight */
  function sunlight(opts) {
    var o = Object.assign({ lat: 0, lon: null, rays: true, night: true, sun: true }, opts);
    function sunLon(g) { return o.lon != null ? o.lon : g.globe.view.lon - 90; }
    return mk({
      id: o.id || 'sunlight', opts: o, clip: 'disc',
      draw: function (ctx, g) {                             // the night side (soft steps) and the dashed terminator
        var o = this.opts; if (!o.night) return;
        var L = sunLon(g), c = [L + 180, -o.lat], k, cap;
        ctx.fillStyle = 'rgba(40,45,110,0.075)';
        for (k = 0; k < 6; k++) { cap = d3.geoCircle().center(c).radius(90 - 5 * k).precision(3)(); ctx.beginPath(); g.path(cap); ctx.fill(); }
        cap = d3.geoCircle().center(c).radius(90).precision(3)();
        ctx.setLineDash([7, 6]); ctx.strokeStyle = 'rgba(47,45,61,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); g.path(cap); ctx.stroke(); ctx.setLineDash([]);
      },
      post: function (ctx, g) {                             // parallel rays from the sun side: square-on at the equator, slanting towards the poles
        var o = this.opts; if (!o.rays) return;
        var L = sunLon(g), p = [0, 0], sz = g.facing(L, o.lat, p), sx = (p[0] - g.cx) / g.r, sy = (g.cy - p[1]) / g.r;
        var dx = -sx, dy = sy, m = Math.hypot(dx, dy); if (m < 0.1) return;
        dx /= m; dy /= m;
        var nx = -dy, ny = dx, r = g.r, col = (g.theme.move && g.theme.move.slide && g.theme.move.slide.color) || '#ffbe3d', offs = [-0.82, -0.55, -0.28, 0, 0.28, 0.55, 0.82];
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (var i = 0; i < offs.length; i++) {
          var off = offs[i] * r, h = Math.sqrt(Math.max(0, r * r - off * off));
          var ex = g.cx + off * nx - h * dx, ey = g.cy + off * ny - h * dy;            // where this ray meets the globe's sun-side edge
          var tipx = ex - dx * 6, tipy = ey - dy * 6, room = 1e9;
          if (dx > 1e-6) room = Math.min(room, (tipx - 8) / dx); else if (dx < -1e-6) room = Math.min(room, (g.w - 8 - tipx) / -dx);
          if (dy > 1e-6) room = Math.min(room, (tipy - 8) / dy); else if (dy < -1e-6) room = Math.min(room, (g.h - 8 - tipy) / -dy);
          var len = Math.min(0.46 * r, room); if (len < 22) continue;
          var hl = 15, bx = tipx - dx * hl, by = tipy - dy * hl, tx = tipx - dx * len, ty = tipy - dy * len;
          ctx.strokeStyle = g.ink; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx + dx * 2, by + dy * 2); ctx.stroke();
          ctx.strokeStyle = col; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx + dx * 2, by + dy * 2); ctx.stroke();
          ctx.fillStyle = col; ctx.strokeStyle = g.ink; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(bx + nx * 9, by + ny * 9); ctx.lineTo(bx - nx * 9, by - ny * 9); ctx.closePath(); ctx.fill(); ctx.stroke();
          if (o.sun && i === 3 && len > 60) { ctx.font = '30px ' + EMOJI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = g.ink; ctx.fillText('☀️', tx - dx * 24, ty - dy * 24); }
        }
      }
    });
  }

  /* ------------------------------------------------------------------------------------------ cities */
  /* FC.layers.cities({ items?, minZoom: 2.2, max: 15, onTap(city, info) }): small dot + name for well-known cities, only past minZoom.
   * Bigger (rank 1) first, a name that would overlap one already placed is dropped, at most `max` shown. Off when the 'cities' setting is 0,
   * when a lesson is 'quiet' (FC.ui.lesson.quiet()), or while the globe shows another time (age or a pose). Tap = onTap(city). */
  function quietNow() { try { return !!(FC.ui && FC.ui.lesson && FC.ui.lesson.quiet && FC.ui.lesson.quiet()); } catch (e) { return false; } }
  function cities(opts) {
    var o = Object.assign({ items: null, minZoom: 2.2, max: 15, onTap: null, hitRadius: 26 }, opts);
    function list() { return o.items || (FC.data && FC.data.cities) || []; }
    function on(g) { return settingOn('cities') && !quietNow() && g.zoom >= o.minZoom && !g.hasPose && !(g.age > 0); }
    function needZoom(c) { return o.minZoom + (c.rank === 3 ? 0.9 : c.rank === 2 ? 0.4 : 0); }
    return mk({
      id: o.id || 'cities', opts: o, overlay: true, _shown: [],
      draw: function (ctx, g) {
        var op = this.opts, items = list(), cand = [], p = [0, 0], i, shown = (this._shown = []);
        if (!on(g)) { g.drawn.cities = 0; return; }
        for (i = 0; i < items.length; i++) {
          var c = items[i]; if (g.zoom < needZoom(c)) continue;
          var f = g.facing(c.lonlat[0], c.lonlat[1], p); if (f < 0.12) continue;
          if (p[0] < 8 || p[0] > g.w - 8 || p[1] < 8 || p[1] > g.h - 8) continue;
          cand.push({ c: c, x: p[0], y: p[1], f: f });
        }
        cand.sort(function (a, b) { return a.c.rank - b.c.rank || (b.c.capital ? 1 : 0) - (a.c.capital ? 1 : 0) || b.f - a.f; });
        var size = clamp(11 + 0.9 * Math.log(g.zoom) / Math.LN2, 11, 14), rad = clamp(3.6 + 0.4 * Math.log(g.zoom) / Math.LN2, 3.6, 5.2), boxes = [];
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.font = font(g, size, 800);
        for (i = 0; i < cand.length && shown.length < op.max; i++) {
          var k = cand[i], w = ctx.measureText(k.c.name).width + 6, h = size * 1.2, bx = k.x - w / 2, by = k.y + rad + 1, clash = false;
          if (bx < 2 || bx + w > g.w - 2 || by + h > g.h - 2) continue;
          var dot = [k.x - rad - 2, k.y - rad - 2, k.x + rad + 2, k.y + rad + 2];
          for (var j = 0; j < boxes.length; j++) {
            var b = boxes[j];
            if ((bx < b[2] && bx + w > b[0] && by < b[3] && by + h > b[1]) || (dot[0] < b[2] && dot[2] > b[0] && dot[1] < b[3] && dot[3] > b[1])) { clash = true; break; }
          }
          if (clash) continue;
          boxes.push([bx, by, bx + w, by + h], dot);
          var a = clamp((k.f - 0.12) / 0.25, 0, 1); ctx.globalAlpha = a;
          ctx.fillStyle = k.c.capital ? (g.theme.grape || '#8a7cf0') : '#fff'; ctx.strokeStyle = g.ink; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(k.x, k.y, rad, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.strokeText(k.c.name, k.x, by + h / 2);
          ctx.fillStyle = g.ink; ctx.fillText(k.c.name, k.x, by + h / 2);
          shown.push({ c: k.c, x: k.x, y: k.y });
        }
        ctx.globalAlpha = 1; g.drawn.cities = shown.length;
      },
      hit: function (x, y, g) {
        if (!on(g)) return null;
        var s = this._shown, best = null, bd = Infinity;
        for (var i = 0; i < s.length; i++) { var d = Math.hypot(s[i].x - x, s[i].y - y); if (d <= this.opts.hitRadius && d < bd) { bd = d; best = s[i].c; } }
        return best;
      },
      tap: function (info) { if (info.pin && info.pinLayer === this.id && this.opts.onTap) { this.opts.onTap(info.pin, info); return 'stop'; } return false; }
    });
  }

  /* @@MORE_LAYERS@@ */

  FC.layers = {
    ocean: ocean, graticule: graticule, land: land, countries: countries, seaIce: seaIce, biomes: biomes, labels: labels, pins: pins, lines: lines, dots: dots, sunlight: sunlight, cities: cities,
    util: { hexA: hexA, lighten: lighten, outlineOf: outlineOf, outlineWidth: outlineWidth, font: font, settingOn: settingOn, mk: mk, clamp: clamp, CONT_PLATE: CONT_PLATE }
  };
})();
