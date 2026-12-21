/* Felix Continents: FC.CrossSection, the "slice of the Earth" toy (classic script, sets FC.CrossSection).
 * A side-view picture that a young child pushes with a finger: plates bump (a mountain crumples up), dive (a volcano pops),
 * pull apart (new ocean floor) and slide (stress builds, then SNAP, the ground shakes). A 'rain' mode shows a wet side and a dry side.
 * Everything is drawn with Canvas 2D code: no images, no sound files, no network, no external libraries.
 * Sounds are optional and only go through FC.audio.play(name, opts) when it exists (rumble, crack, pop, whoosh, chime).
 * Licence: part of Felix Continents, contains no third-party code or data. Contract: docs/architecture.md section 7.
 * The pictures are simplified on purpose: sizes are exaggerated and the dates and speeds are not to scale. */
(function () {
  'use strict';
  var FC = (window.FC = window.FC || {});

  var TAU = Math.PI * 2;
  var DW = 1000;            // design width of the picture; y is 0 at sea level and grows downward
  var LAND_Y = -34;         // land surface
  var TC = 150;             // continental crust thickness (design units)
  var TO = 42;              // ocean crust thickness
  var STEP = 6;             // x sample step for the layered ground
  var XC = 500;             // middle of the picture

  /* ---------- small helpers ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function easeIO(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function easeOutBack(t) { var c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function hx(c) {
    c = String(c || '#000000').replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    return [parseInt(c.substr(0, 2), 16) || 0, parseInt(c.substr(2, 2), 16) || 0, parseInt(c.substr(4, 2), 16) || 0];
  }
  function toHex(r, g, b) {
    function h(v) { v = Math.round(clamp(v, 0, 255)); return (v < 16 ? '0' : '') + v.toString(16); }
    return '#' + h(r) + h(g) + h(b);
  }
  function mix(a, b, t) { var A = hx(a), B = hx(b); return toHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }
  function alpha(c, a) { var A = hx(c); return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + a + ')'; }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function logErr(msg) { try { if (FC.log && FC.log.error) FC.log.error(msg); } catch (e) { /* the logger itself failed: nothing more to do */ } }

  function palette(T) {
    T = T || {};
    var mv = T.move || {}, oc = T.ocean || {}, bi = T.biomes || {}, co = T.continents || {};
    var cr = T.crust || {};
    var P = {
      ink: T.ink || '#2f2d3d', inkSoft: T.inkSoft || '#5b5870', paper: T.paper || '#fffdf7', cream: T.cream || '#fff6e6',
      sun: T.sun || '#ffe9a8', mint: T.mint || '#bfe8d2', grape: T.grape || '#8a7cf0', coral: T.coral || '#ff8a7a', sky: T.sky || '#6ec3ee',
      white: T.white || '#ffffff', font: T.font || 'system-ui, -apple-system, "Segoe UI", sans-serif',
      move: {
        bump: (mv.bump && mv.bump.color) || '#ff7a6b', pull: (mv.pull && mv.pull.color) || '#4fb3ee', slide: (mv.slide && mv.slide.color) || '#ffbe3d'
      },
      grass: (co.asia && co.asia.color) || '#9ad98d',
      jungle: (bi.rainforest && bi.rainforest.color) || '#4fae7c',
      desert: (bi.desert && bi.desert.color) || '#f6d48e',
      snow: '#ffffff',
      oceanMid: oc.mid || '#b5e3f8', oceanLight: oc.light || '#d7f1fc', oceanRim: oc.rim || '#8fcbe8'
    };
    P.water = mix(P.oceanMid, P.sky, 0.38);
    P.waterDeep = mix(P.oceanRim, P.sky, 0.45);
    P.skyTop = mix(P.sky, '#ffffff', 0.5);
    P.skyLow = mix(P.cream, '#ffffff', 0.15);
    P.land = { sand: cr.sand || '#f8e1ac', rust: cr.rust || '#e29d6e', rock: cr.rock || '#c6c0d8' };
    P.sea = { sand: cr.seaSand || '#ead2a0', rust: cr.seaRust || '#c98b66', rock: cr.seaRock || '#9d98b4' };
    P.mantleTop = cr.mantleTop || '#ffb55e';
    P.mantleBot = cr.mantleBot || T.coral || '#ff8a7a';
    P.magma = '#ff6a3d';
    P.lava = '#ff9a3c';
    P.rockGrey = '#bdb7cf';
    return P;
  }

  /* ---------- drawing helpers (design coordinates) ---------- */
  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
  }
  function capsule(ctx, x1, y1, x2, y2, r) {
    var a = Math.atan2(y2 - y1, x2 - x1);
    ctx.moveTo(x1 + Math.cos(a + Math.PI / 2) * r, y1 + Math.sin(a + Math.PI / 2) * r);
    ctx.arc(x1, y1, r, a + Math.PI / 2, a + Math.PI * 1.5);
    ctx.arc(x2, y2, r, a - Math.PI / 2, a + Math.PI / 2);
    ctx.closePath();
  }
  function circ(ctx, x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
  function fillStroke(ctx, fill, ink, lw) { ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke(); }
  /* union outline: stroke the whole path wide in ink, then fill it, so overlapping parts have no inner lines */
  function unionFill(ctx, fill, ink, lw) {
    ctx.lineJoin = 'round'; ctx.lineWidth = lw * 2; ctx.strokeStyle = ink; ctx.stroke(); ctx.fillStyle = fill; ctx.fill();
  }

  function drawCloud(ctx, x, y, s, P, L, fill, still) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    var l = L / s;
    ctx.beginPath();
    circ(ctx, -32, -14, 16); circ(ctx, -8, -27, 23); circ(ctx, 21, -19, 19); circ(ctx, 41, -9, 12);
    rrect(ctx, -46, -22, 98, 22, 11);
    unionFill(ctx, fill || '#ffffff', P.ink, l);
    // soft underside
    ctx.beginPath(); rrect(ctx, -38, -9, 82, 9, 4.5); ctx.fillStyle = 'rgba(110,150,200,0.18)'; ctx.fill();
    ctx.restore();
  }

  function drawSun(ctx, x, y, r, t, P, L, still) {
    ctx.save(); ctx.translate(x, y);
    var rot = still ? 0 : t * 0.12, i, a, len;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (i = 0; i < 12; i++) {
      a = rot + i * TAU / 12; len = (i % 2 ? 0.26 : 0.4) * r;
      ctx.moveTo(Math.cos(a) * r * 1.22, Math.sin(a) * r * 1.22); ctx.lineTo(Math.cos(a) * (r * 1.22 + len), Math.sin(a) * (r * 1.22 + len));
    }
    ctx.lineWidth = L * 2 + 6 / 1; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.lineWidth = Math.max(2, L * 2 - 1); ctx.strokeStyle = '#ffd24d'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); fillStroke(ctx, '#ffe27a', P.ink, L);
    // friendly face
    ctx.fillStyle = P.ink;
    ctx.beginPath(); ctx.arc(-r * 0.33, -r * 0.1, r * 0.075, 0, TAU); ctx.arc(r * 0.33, -r * 0.1, r * 0.075, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0, r * 0.06, r * 0.4, 0.25 * Math.PI, 0.75 * Math.PI); ctx.lineWidth = L * 0.9; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.fillStyle = 'rgba(255,138,122,0.55)';
    ctx.beginPath(); ctx.arc(-r * 0.55, r * 0.22, r * 0.14, 0, TAU); ctx.arc(r * 0.55, r * 0.22, r * 0.14, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawHouse(ctx, x, y, sc, tilt, body, roof, P, L) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(sc, sc);
    var l = L / sc;
    ctx.lineJoin = 'round';
    ctx.beginPath(); rrect(ctx, 8, -62, 8, 20, 2); fillStroke(ctx, mix(roof, '#ffffff', 0.25), P.ink, l);
    ctx.beginPath(); rrect(ctx, -20, -34, 40, 34, 3); fillStroke(ctx, body, P.ink, l);
    ctx.beginPath(); ctx.moveTo(-27, -33); ctx.lineTo(0, -60); ctx.lineTo(27, -33); ctx.closePath(); fillStroke(ctx, roof, P.ink, l);
    ctx.beginPath(); rrect(ctx, -14, -26, 9, 9, 2); fillStroke(ctx, P.sun, P.ink, l * 0.85);
    ctx.beginPath(); rrect(ctx, 3, -20, 10, 20, 4); fillStroke(ctx, P.grape, P.ink, l * 0.85);
    ctx.restore();
  }

  function drawTree(ctx, x, y, sc, tilt, leaf, P, L) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(sc, sc);
    var l = L / sc;
    ctx.lineJoin = 'round';
    ctx.beginPath(); rrect(ctx, -4.5, -24, 9, 24, 3); fillStroke(ctx, '#c08a5e', P.ink, l);
    ctx.beginPath(); circ(ctx, 0, -42, 18); circ(ctx, -13, -30, 13); circ(ctx, 13, -30, 13);
    unionFill(ctx, leaf, P.ink, l);
    ctx.beginPath(); ctx.arc(-6, -47, 7, Math.PI * 1.05, Math.PI * 1.6); ctx.lineWidth = l * 1.4; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
    ctx.restore();
  }

  function drawFlag(ctx, x, y, sc, t, wave, colour, P, L) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    var l = L / sc, w = Math.sin(t * 5) * 3 * wave;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -46); ctx.lineWidth = l * 1.4; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.quadraticCurveTo(14, -44 + w, 28 + w, -38); ctx.quadraticCurveTo(14, -34 - w, 0, -28); ctx.closePath();
    fillStroke(ctx, colour, P.ink, l);
    ctx.restore();
  }

  function drawArrow(ctx, x, y, dir, len, colour, P, L) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    var h = len * 0.5, sh = len * 0.14;
    ctx.beginPath();
    ctx.moveTo(-len / 2, -sh); ctx.lineTo(len * 0.1, -sh); ctx.lineTo(len * 0.1, -h * 0.5); ctx.lineTo(len / 2, 0);
    ctx.lineTo(len * 0.1, h * 0.5); ctx.lineTo(len * 0.1, sh); ctx.lineTo(-len / 2, sh); ctx.closePath();
    ctx.lineJoin = 'round'; fillStroke(ctx, colour, P.ink, L);
    ctx.beginPath(); ctx.moveTo(-len * 0.44, -sh * 0.2); ctx.lineTo(len * 0.04, -sh * 0.2); ctx.lineWidth = L * 0.9; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
  }

  /* big friendly glove used as the handle; points to +x when dir = 1, to -x when dir = -1 */
  function drawGlove(ctx, x, y, dir, k, colour, P, L, lift) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * k, k);
    var l = L / k;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (lift) { ctx.fillStyle = 'rgba(47,45,61,0.2)'; ctx.beginPath(); ctx.ellipse(2, 42, 30, 6, 0, 0, TAU); ctx.fill(); }
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 15, 0, 0, TAU);
    capsule(ctx, 6, -10, 30, -10, 6.5); capsule(ctx, 6, 0, 36, 0, 6.5); capsule(ctx, 6, 10, 31, 10, 6.5);
    capsule(ctx, -3, -12, 10, -27, 6.5); capsule(ctx, -26, 0, -12, 0, 10);
    unionFill(ctx, '#ffffff', P.ink, l);
    ctx.beginPath(); ctx.moveTo(14, -5); ctx.lineTo(27, -5); ctx.moveTo(14, 5); ctx.lineTo(27, 5);
    ctx.lineWidth = l * 0.8; ctx.strokeStyle = 'rgba(47,45,61,0.55)'; ctx.stroke();
    ctx.beginPath(); rrect(ctx, -44, -16, 17, 32, 6); fillStroke(ctx, colour, P.ink, l);
    ctx.restore();
  }

  /* ---------- the layered ground ----------
   * Boundaries are arrays over the same x samples: top, grass bottom, sand/rust, rust/rock, bottom. */
  function bufs(xs, key, n, k) {
    var b = xs._bufs[key];
    if (!b || b.n !== n || b.a.length !== k) {
      b = xs._bufs[key] = { n: n, a: [] };
      for (var i = 0; i < k; i++) b.a.push(new Float32Array(n));
    }
    return b.a;
  }

  function bandPath(ctx, X, A, B, n) {
    var i;
    ctx.beginPath(); ctx.moveTo(X[0], A[0]);
    for (i = 1; i < n; i++) ctx.lineTo(X[i], A[i]);
    for (i = n - 1; i >= 0; i--) ctx.lineTo(X[i], B[i]);
    ctx.closePath();
  }
  function linePath(ctx, X, A, n, dy) {
    ctx.beginPath(); ctx.moveTo(X[0], A[0] + (dy || 0));
    for (var i = 1; i < n; i++) ctx.lineTo(X[i], A[i] + (dy || 0));
  }

  /* draws the three lower bands + outlines. B = [top, g, b2, b3, bot]; cols = [sand, rust, rock] */
  function drawLayers(xs, ctx, X, B, n, cols, L, opts) {
    var P = xs.P, k, i;
    opts = opts || {};
    // soft offset shadow under the whole slab
    bandPath(ctx, X, B[0], B[4], n); ctx.fillStyle = 'rgba(47,45,61,0.22)';
    ctx.save(); ctx.translate(0, 7 / xs.s); ctx.fill(); ctx.restore();
    for (k = 1; k <= 3; k++) {
      bandPath(ctx, X, B[k], B[k + 1], n); ctx.fillStyle = cols[k - 1]; ctx.fill();
      // light bevel along the top of the band
      ctx.save(); ctx.clip(); linePath(ctx, X, B[k], n, 3.5 / xs.s); ctx.lineWidth = 5 / xs.s; ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.stroke(); ctx.restore();
    }
    // dotted grain along the middle of each band
    ctx.save(); ctx.lineCap = 'round'; ctx.setLineDash([0.1, 15]); ctx.lineWidth = 3.4 / xs.s; ctx.strokeStyle = 'rgba(47,45,61,0.3)';
    for (k = 1; k <= 3; k++) {
      ctx.beginPath();
      for (i = 0; i < n; i++) { var my = (B[k][i] + B[k + 1][i]) / 2 + (k === 2 ? 3 : 0); if (i) ctx.lineTo(X[i], my); else ctx.moveTo(X[i], my); }
      ctx.stroke();
    }
    ctx.restore();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (k = 2; k <= 3; k++) { linePath(ctx, X, B[k], n); ctx.lineWidth = L * 0.8; ctx.strokeStyle = 'rgba(47,45,61,0.85)'; ctx.stroke(); }
    linePath(ctx, X, B[4], n); ctx.lineWidth = L; ctx.strokeStyle = P.ink; ctx.stroke();
  }

  /* the grass strip, drawn as small quads so each can be green, sandy or rocky; fn(i) -> colour */
  function drawStrip(ctx, X, A, B, n, colourAt, P, L) {
    var i;
    ctx.lineJoin = 'round';
    for (i = 0; i < n - 1; i++) {
      ctx.beginPath(); ctx.moveTo(X[i], A[i]); ctx.lineTo(X[i + 1] + 0.7, A[i + 1]); ctx.lineTo(X[i + 1] + 0.7, B[i + 1]); ctx.lineTo(X[i], B[i]); ctx.closePath();
      ctx.fillStyle = colourAt(i); ctx.fill();
    }
    linePath(ctx, X, B, n); ctx.lineWidth = L * 0.8; ctx.strokeStyle = 'rgba(47,45,61,0.85)'; ctx.stroke();
    linePath(ctx, X, A, n); ctx.lineWidth = L; ctx.strokeStyle = P.ink; ctx.stroke();
  }

  /* water that fills every dip of the surface below sea level */
  function drawWater(xs, ctx, X, S, n, L, fill) {
    var P = xs.P, i = 0, a, b, k, ia, ib, wv = function (x) { return xs.rm ? 0 : Math.sin(x * 0.05 + xs.t * 1.4) * 2.2; };
    while (i < n) {
      if (S[i] <= 1.5) { i++; continue; }
      a = i; while (i < n && S[i] > 1.5) i++;
      b = i - 1; ia = Math.max(0, a - 1); ib = Math.min(n - 1, b + 1);
      ctx.beginPath(); ctx.moveTo(X[ia], wv(X[ia]));
      for (k = ia + 1; k <= ib; k++) ctx.lineTo(X[k], wv(X[k]));
      for (k = ib; k >= ia; k--) ctx.lineTo(X[k], Math.max(S[k], wv(X[k])));
      ctx.closePath(); ctx.fillStyle = fill || P.water; ctx.fill();
      // lighter crests
      ctx.save(); ctx.clip(); ctx.lineCap = 'round'; ctx.lineWidth = 4 / xs.s; ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); for (k = ia; k <= ib; k++) { if (k === ia) ctx.moveTo(X[k], wv(X[k]) + 9); else ctx.lineTo(X[k], wv(X[k]) + 9 + Math.sin(X[k] * 0.11) * 1.5); } ctx.stroke();
      ctx.restore();
      ctx.beginPath(); for (k = ia; k <= ib; k++) { if (k === ia) ctx.moveTo(X[k], wv(X[k])); else ctx.lineTo(X[k], wv(X[k])); }
      ctx.lineWidth = L * 0.9; ctx.strokeStyle = P.ink; ctx.lineJoin = 'round'; ctx.stroke();
    }
  }

  /* ---------- mode registry ---------- */
  var MODES = {};
  var MODE_LIST = ['bump', 'dive', 'pull', 'slide', 'rain'];

  /* decor: little houses and trees on a plate; X is the position at progress 0 (design units) */
  function makeDecor(seed, list, flip) {
    var r = rng(seed), out = [], i, it;
    for (i = 0; i < list.length; i++) {
      it = list[i];
      out.push({ X: flip ? DW - it[0] : it[0], k: it[1], c: it[2], sc: it[3] || 1, ph: r() * TAU, side: flip ? 'R' : 'L' });
    }
    return out;
  }
  var HOUSE_BODY = ['#fff6e6', '#ffe0e8', '#d9f2e4', '#e4ddff'];
  var HOUSE_ROOF = ['#ff8a7a', '#8a7cf0', '#6ec3ee', '#ffbe3d'];
  var LEAF = ['#9ad98d', '#7fcf9a', '#b4e08f'];

  function drawDecorItem(xs, ctx, it, x, y, tilt, L) {
    var P = xs.P, wob = xs.rm ? 0 : xs.qLevel * (xs.gentle ? 0.05 : 0.13) * Math.sin(xs.t * (xs.gentle ? 9 : 24) + it.ph);
    if (it.k === 'house') drawHouse(ctx, x, y, it.sc, tilt + wob, HOUSE_BODY[it.c % 4], HOUSE_ROOF[(it.c + 1) % 4], P, L);
    else if (it.k === 'tree') drawTree(ctx, x, y, it.sc, tilt + wob * 0.7, LEAF[it.c % 3], P, L);
    else if (it.k === 'flag') drawFlag(ctx, x, y, it.sc, xs.t + it.ph, xs.rm ? 0 : 1, P.move.bump, P, L);
  }

  /* ================= BUMP: continent meets continent (Himalayas) ================= */
  function peaks(u) {
    function cone(c, h, w) { var d = 1 - Math.abs(u - c) / w; return d > 0 ? h * Math.pow(d, 1.35) : 0; }
    if (Math.abs(u) >= 1.25) return 0;
    return Math.max(cone(0, 1, 1), cone(-0.46, 0.55, 0.52), cone(0.42, 0.66, 0.58), cone(-0.8, 0.25, 0.32), cone(0.82, 0.28, 0.32));
  }
  function bell(u) { var a = Math.abs(u); return a >= 1 ? 0 : Math.pow(Math.cos(a * Math.PI / 2), 2); }

  function bumpModel(p) {
    var M = { p: p }, g = sstep(0.25, 1, p);
    M.A = 240 * p;
    M.coastHalf = 130 - (M.A / 2) * 0.7071;
    M.floorHalf = 80 - (M.A / 2) * 0.4617;
    M.dfrac = 1 - sstep(0.30, 0.62, p);
    M.g = g; M.H = 190 * g; M.R = 0.55 * M.H;
    M.Wm = lerp(130, 250, g);
    M.Fa = 46 * sstep(0.3, 1, p);
    M.lam = lerp(90, 120, g);
    return M;
  }
  function bumpAt(M, x, o) {
    var dx = x - XC, adx = Math.abs(dx);
    var basin = M.dfrac * (1 - sstep(M.floorHalf, M.coastHalf, adx));
    var mt = M.H * peaks(dx / M.Wm), rt = M.R * bell(dx / (M.Wm * 1.3));
    var top = LAND_Y + 74 * basin - mt;
    var bot = lerp(LAND_Y + TC, 40 + TO, basin) + rt;
    var g1 = top + 12, th = bot - g1;
    var win = bell(dx / (M.Wm * 1.15)), amp = Math.min(M.Fa * Math.min(1.5, th / 150) * 0.55, 0.17 * th) * win;
    var ph = 2 * Math.PI * dx / M.lam;
    o.top = top; o.g1 = g1; o.b2 = g1 + 0.261 * th + amp * Math.sin(ph); o.b3 = g1 + 0.623 * th + amp * Math.sin(ph + 0.9); o.bot = bot;
    o.basin = basin; o.h = mt;
    return o;
  }

  MODES.bump = {
    id: 'bump', cam: [-350, 330], travel: 120, moveKey: 'bump', mantleTop: 60, tapStep: 0.12,
    init: function (xs) {
      xs.decor = makeDecor(11, [[-120, 'tree', 0, 1.05], [-62, 'house', 0, 1], [6, 'tree', 1, 0.95], [64, 'house', 2, 1.05], [122, 'tree', 2, 1], [178, 'tree', 0, 0.8]], false)
        .concat(makeDecor(23, [[-110, 'house', 3, 1], [-54, 'tree', 1, 1.05], [10, 'house', 1, 1.05], [70, 'tree', 0, 0.95], [126, 'house', 2, 0.95], [182, 'tree', 2, 0.85]], true));
      xs.o = {};
    },
    handles: function (xs) {
      var A = 240 * xs.p, bob = xs.rm ? 0 : Math.sin(xs.t * 2.4) * 3;
      return [{ id: 'L', x: 150 + A / 2, y: LAND_Y - 84 + bob, dir: 1, vdir: 0 }, { id: 'R', x: 850 - A / 2, y: LAND_Y - 84 + bob, dir: -1, vdir: 0 }];
    },
    onProgress: function (xs, old, p) {
      var M = bumpModel(p);
      if (M.g >= 0.4) xs._milestone('mountain-born');
      if (Math.abs(M.g - xs.lastMtn) >= 0.05 || (M.g === 0 && xs.lastMtn > 0) || (M.g >= 1 && xs.lastMtn < 1)) { xs.lastMtn = M.g; xs._emit({ type: 'mountain', height: M.g }); }
    },
    step: function (xs, dt) {
      var p = xs.p, mv = clamp(xs.moveSpeed * 0.4, 0, 0.32) * sstep(0.28, 0.5, p);
      xs.qTrem = mv > 0.03 ? mv : 0;
      if (xs.qTrem > 0.08 && xs.t - xs.lastTrem > 1.1) { xs.lastTrem = xs.t; xs._emit({ type: 'quake', size: xs.qTrem }); xs.nQuakes++; }
      if (xs.qTrem > 0.05 && Math.random() < dt * 5) {
        var M = bumpModel(p), o = bumpAt(M, XC + (Math.random() - 0.5) * 160, {});
        xs._spawn({ k: 'dust', x: XC + (Math.random() - 0.5) * 160, y: o.top, vx: (Math.random() - 0.5) * 18, vy: -20 - Math.random() * 14, ttl: 1.1, r0: 4, r1: 11 });
      }
    },
    caption: function (xs) {
      var M = bumpModel(xs.p);
      if (xs.p < 0.01) return xs.hintOn ? 'Push!' : '';
      if (M.g >= 0.6) return 'A mountain!';
      if (xs.p >= 0.3) return 'Crumple!';
      return 'Push!';
    },
    state: function (xs) {
      var M = bumpModel(xs.p);
      return { mountainHeight: M.g, gap: clamp(M.coastHalf / 130, 0, 1) * (1 - sstep(0.5, 0.65, xs.p)) };
    },
    aria: function (xs) {
      var M = bumpModel(xs.p);
      return 'Two continents push together like India and Asia. ' + (M.g > 0.05 ? 'The ground crumples into a mountain with a snow cap.' : 'A sea lies between them.');
    },
    draw: function (xs, ctx) {
      var P = xs.P, M = bumpModel(xs.p), L = xs.lw(3), x0 = xs.vx0 - 40, x1 = xs.vx1 + 40;
      var n = Math.ceil((x1 - x0) / STEP) + 1, i, o = {};
      var B = bufs(xs, 'bump', n + 0, 8), X = B[5], S = B[6], BF = B[7];
      var G = [B[0], B[1], B[2], B[3], B[4]];
      var px = 0, py = 1e9;
      for (i = 0; i < n; i++) {
        X[i] = x0 + i * STEP; bumpAt(M, X[i], o);
        G[0][i] = o.top; G[1][i] = o.g1; G[2][i] = o.b2; G[3][i] = o.b3; G[4][i] = o.bot; S[i] = o.top; BF[i] = o.basin;
        if (o.top < py) { py = o.top; px = X[i]; }
      }
      drawWater(xs, ctx, X, S, n, L);
      // the three lower bands: continent colours on land, ocean colours where the sea floor is
      drawLayers(xs, ctx, X, G, n, [P.land.sand, P.land.rust, P.land.rock], L);
      // grass / rock / snow strip
      var gr = P.grass, sea = P.sea.sand, H = M.H, rk = P.rockGrey;
      drawStrip(ctx, X, G[0], G[1], n, function (j) {
        var hh = LAND_Y - G[0][j], c = mix(gr, sea, sstep(0.08, 0.5, BF[j]));
        return hh > 22 ? mix(c, rk, sstep(22, 90, hh)) : c;
      }, P, L);
      // snow cap above an absolute snow line
      var sl = LAND_Y - 112, run = -1;
      for (i = 0; i <= n; i++) {
        var inSnow = i < n && G[0][i] < sl;
        if (inSnow && run < 0) run = i;
        if (!inSnow && run >= 0) {
          var a = Math.max(0, run - 1), b = Math.min(n - 1, i);
          ctx.beginPath(); ctx.moveTo(X[a], G[0][a]);
          for (var k = a + 1; k <= b; k++) ctx.lineTo(X[k], G[0][k]);
          for (k = b; k >= a; k--) ctx.lineTo(X[k], Math.max(G[0][k], sl + 7 + 6 * Math.sin(X[k] * 0.09) + 4 * Math.sin(X[k] * 0.23)));
          ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
          ctx.beginPath(); for (k = b; k >= a; k--) { var yy = Math.max(G[0][k], sl + 7 + 6 * Math.sin(X[k] * 0.09) + 4 * Math.sin(X[k] * 0.23)); if (k === b) ctx.moveTo(X[k], yy); else ctx.lineTo(X[k], yy); }
          ctx.lineWidth = L * 0.9; ctx.strokeStyle = P.ink; ctx.stroke();
          linePath(ctx, X.subarray(a, b + 1), G[0].subarray(a, b + 1), b - a + 1); ctx.lineWidth = L; ctx.strokeStyle = P.ink; ctx.stroke();
          run = -1;
        }
      }
      // push arrows inside the plates
      var A = M.A, ay = LAND_Y + 62, bob = xs.rm || !xs.hintOn ? 0 : Math.sin(xs.t * 4) * 7;
      drawArrow(ctx, 130 + A / 2 + bob, ay, 1, 78, P.move.bump, P, L);
      drawArrow(ctx, 870 - A / 2 - bob, ay, -1, 78, P.move.bump, P, L);
      // houses and trees ride on their plate
      var it, d, x, y, y2, tilt;
      for (i = 0; i < xs.decor.length; i++) {
        it = xs.decor[i]; x = it.side === 'L' ? it.X + A / 2 : it.X - A / 2;
        if (x < xs.vx0 - 60 || x > xs.vx1 + 60) continue;
        o = bumpAt(M, x, {}); y = o.top; y2 = bumpAt(M, x + 8, {}).top; tilt = Math.atan2(y2 - y, 8) * 0.55;
        drawDecorItem(xs, ctx, it, x, y + 1.5, tilt, L);
      }
      // flag on the peak
      if (M.g > 0.35) drawFlag(ctx, px, py + 2, clamp((M.g - 0.35) / 0.3, 0, 1) * 1.1, xs.t, xs.rm ? 0 : 1, P.move.bump, P, L);
    }
  };


  /* ================= DIVE: ocean plate goes under a continent (Andes, Japan) ================= */
  var DV = { XB: 450, R: 140, YC: 67, X0: -300, S0: 770, DMAX: 360, XV: 740, XT: 470 };
  function divePath(p) {
    var th = 33 * Math.PI / 180 * sstep(0, 0.4, p), n = 220, i, x = DV.X0, y = DV.YC, s = 0, ph, o = { n: n, x: new Float32Array(n), y: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n) };
    var sb = DV.XB - DV.X0;
    for (i = 0; i < n; i++) {
      ph = s <= sb ? 0 : Math.min(th, (s - sb) / DV.R);
      o.x[i] = x; o.y[i] = y; o.nx[i] = Math.sin(ph); o.ny[i] = -Math.cos(ph);
      x += Math.cos(ph) * STEP; y += Math.sin(ph) * STEP; s += STEP;
    }
    return o;
  }
  function diveRibbon(p, ctx) {
    var pa = divePath(p), tip = Math.min(pa.n - 1, Math.floor((DV.S0 + DV.DMAX * p) / STEP)), D = [21, 11, -5, -21], k, i, f;
    var R = { pa: pa, tip: tip, pts: [[], [], [], []] };
    for (i = 0; i <= tip; i++) {
      f = Math.pow(Math.min(1, (tip - i) * STEP / 34), 0.6);
      for (k = 0; k < 4; k++) R.pts[k].push(pa.x[i] + pa.nx[i] * D[k] * f, pa.y[i] + pa.ny[i] * D[k] * f);
    }
    R.iT = 0; while (R.iT < tip && R.pts[0][R.iT * 2] < DV.XT) R.iT++;
    return R;
  }
  function ribbonBand(ctx, A, B) {
    var i; ctx.beginPath(); ctx.moveTo(A[0], A[1]);
    for (i = 2; i < A.length; i += 2) ctx.lineTo(A[i], A[i + 1]);
    for (i = B.length - 2; i >= 0; i -= 2) ctx.lineTo(B[i], B[i + 1]);
    ctx.closePath();
  }
  MODES.dive = {
    id: 'dive', cam: [-260, 380], travel: DV.DMAX, moveKey: 'bump', mantleTop: 60, tapStep: 0.12,
    init: function (xs) {
      xs.decor = makeDecor(31, [[612, 'tree', 0, 0.8], [890, 'house', 1, 1], [945, 'tree', 2, 1], [1000, 'house', 3, 1]], false);
      xs.weed = [200, 290, 380, 470, 560, 650]; xs.o = { cx: [], cy: [] };
    },
    handles: function (xs) {
      var bob = xs.rm ? 0 : Math.sin(xs.t * 2.4) * 3;
      return [{ id: 'L', x: 140 + DV.DMAX * xs.p, y: -78 + bob, dir: 1, vdir: 0 }];
    },
    onProgress: function (xs, old, p) {
      var k = sstep(0.62, 0.95, p);
      if (k > 0.04 && !xs.volcano) {
        xs.volcano = true; xs._emit({ type: 'volcano' }); xs._sound('pop', 1); xs._milestone('volcano-born');
        for (var i = 0; i < 6; i++) xs._spawn({ k: 'puff', x: DV.XV, y: LAND_Y - 12, vx: (i - 3) * 12, vy: -50 - i * 6, ttl: 1.8, r0: 6, r1: 24 });
      }
      if (k <= 0.01 && xs.volcano && p < 0.55) xs.volcano = false;
      if (Math.abs(k - xs.lastMtn) >= 0.05) { xs.lastMtn = k; xs._emit({ type: 'mountain', height: k }); }
    },
    step: function (xs, dt) {
      var p = xs.p, mv = clamp(xs.moveSpeed * 0.3, 0, 0.28) * sstep(0.05, 0.2, p);
      xs.qTrem = mv > 0.03 ? mv : 0;
      if (xs.qTrem > 0.08 && xs.t - xs.lastTrem > 1.2) { xs.lastTrem = xs.t; xs._emit({ type: 'quake', size: xs.qTrem }); xs.nQuakes++; }
      var cx = xs.o.cx, cy = xs.o.cy, j;
      if (xs.moveSpeed > 0.1 && cx.length && Math.random() < dt * 9) {
        j = Math.floor(Math.random() * cx.length);
        xs._spawn({ k: 'spark', x: cx[j] + (Math.random() - 0.5) * 8, y: cy[j] + (Math.random() - 0.5) * 8, ttl: 0.5, r0: 6, r1: 13, rot: Math.random() * 3, vr: 2 });
      }
      if (xs.volcano && !xs.rm) {
        var Hv = 120 * sstep(0.62, 0.95, p), top = LAND_Y - Hv;
        if (Math.random() < dt * 2.5) xs._spawn({ k: 'puff', x: DV.XV + (Math.random() - 0.5) * 10, y: top - 4, vx: 12 + Math.random() * 16, vy: -38 - Math.random() * 20, ttl: 2.4, r0: 6, r1: 26, c: Math.random() < 0.4 ? '#cfc9dd' : '#ffffff' });
        if (xs.p > 0.75 && Math.random() < dt * 1.2) xs._spawn({ k: 'lava', x: DV.XV, y: top, vx: (Math.random() - 0.5) * 70, vy: -110 - Math.random() * 40, ay: 260, ttl: 1.1, r0: 5, r1: 3 });
      }
    },
    caption: function (xs) {
      if (xs.p < 0.01) return xs.hintOn ? 'Push!' : '';
      return xs.volcano ? 'Dive! Pop!' : 'Dive!';
    },
    state: function (xs) {
      var R = diveRibbon(xs.p), tx = R.pts[0][R.iT * 2];
      return { mountainHeight: sstep(0.62, 0.95, xs.p), gap: clamp(1 - xs.p * 3, 0, 1), trench: sstep(0, 0.4, xs.p) };
    },
    aria: function (xs) { return 'The ocean floor bends and dives under a continent. ' + (xs.volcano ? 'Hot rock rises and a volcano pops up.' : 'A trench forms.'); },
    draw: function (xs, ctx) {
      var P = xs.P, p = xs.p, L = xs.lw(3), R = diveRibbon(p), pa = R.pa, T = R.pts[0], i, k;
      var x0 = xs.vx0 - 40, x1 = xs.vx1 + 40, iT = R.iT, tx = T[iT * 2], ty = T[iT * 2 + 1], cxs = [], cys = [];
      // slope of the continent from the land corner down to the trench
      var slope = function (x) { return lerp(LAND_Y, ty, sstep(585, tx, x)); };
      // water
      ctx.beginPath(); ctx.moveTo(x0, 0);
      var xc = 585 - (585 - tx) * 0.5 * (1 - Math.sqrt(Math.max(0, 1 - (0 - LAND_Y) / (ty - LAND_Y))) * 0 );
      for (i = 0; i <= 20; i++) { var xx = lerp(x0, 560, i / 20); ctx.lineTo(xx, xs.rm ? 0 : Math.sin(xx * 0.05 + xs.t * 1.4) * 2.2); }
      for (xx = 560; xx >= tx; xx -= 6) ctx.lineTo(xx, Math.max(slope(xx), 0));
      for (i = iT; i >= 0; i--) ctx.lineTo(T[i * 2], T[i * 2 + 1]);
      ctx.lineTo(x0, T[1]); ctx.closePath(); ctx.fillStyle = P.water; ctx.fill();
      ctx.save(); ctx.clip(); ctx.lineWidth = 4 / xs.s; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath();
      for (xx = x0; xx < 560; xx += 8) { var wy = 10 + Math.sin(xx * 0.09) * 1.5; if (xx === x0) ctx.moveTo(xx, wy); else ctx.lineTo(xx, wy); } ctx.stroke(); ctx.restore();
      ctx.beginPath(); for (xx = x0; xx < 560; xx += 8) { var wy2 = xs.rm ? 0 : Math.sin(xx * 0.05 + xs.t * 1.4) * 2.2; if (xx === x0) ctx.moveTo(xx, wy2); else ctx.lineTo(xx, wy2); }
      ctx.lineWidth = L * 0.9; ctx.strokeStyle = P.ink; ctx.stroke();
      // the ocean plate (a ribbon that follows the bending path)
      var cols = [P.sea.sand, P.sea.rust, P.sea.rock], pt = R.pts;
      ctx.beginPath(); ctx.moveTo(pt[0][0], pt[0][1]);
      for (i = 2; i < pt[0].length; i += 2) ctx.lineTo(pt[0][i], pt[0][i + 1]);
      for (i = pt[3].length - 2; i >= 0; i -= 2) ctx.lineTo(pt[3][i], pt[3][i + 1]);
      ctx.closePath(); ctx.fillStyle = 'rgba(47,45,61,0.22)'; ctx.save(); ctx.translate(0, 7 / xs.s); ctx.fill(); ctx.restore();
      ctx.save(); ctx.clip();
      for (k = 0; k < 3; k++) { ribbonBand(ctx, pt[k], pt[k + 1]); ctx.fillStyle = cols[k]; ctx.fill(); }
      var g = ctx.createLinearGradient(0, 120, 0, 300); g.addColorStop(0, 'rgba(255,130,70,0)'); g.addColorStop(1, 'rgba(255,120,60,0.85)');
      ctx.fillStyle = g; ctx.fillRect(x0, 100, 1400, 400);
      ctx.restore();
      ctx.lineJoin = 'round';
      for (k = 1; k < 3; k++) { ctx.beginPath(); for (i = 0; i < pt[k].length; i += 2) { if (i) ctx.lineTo(pt[k][i], pt[k][i + 1]); else ctx.moveTo(pt[k][0], pt[k][1]); } ctx.lineWidth = L * 0.8; ctx.strokeStyle = 'rgba(47,45,61,0.8)'; ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(pt[0][0], pt[0][1]);
      for (i = 2; i < pt[0].length; i += 2) ctx.lineTo(pt[0][i], pt[0][i + 1]);
      for (i = pt[3].length - 2; i >= 0; i -= 2) ctx.lineTo(pt[3][i], pt[3][i + 1]);
      ctx.closePath(); ctx.lineWidth = L; ctx.strokeStyle = P.ink; ctx.stroke();
      // seaweed riding on the plate
      for (k = 0; k < xs.weed.length; k++) {
        var si = (xs.weed[k] - DV.X0 + DV.DMAX * p) / STEP, ii = Math.floor(si);
        if (ii < 0 || ii >= R.tip - 6 || ii >= iT) continue;
        var bx = pa.x[ii] + pa.nx[ii] * 21, by = pa.y[ii] + pa.ny[ii] * 21, sw = xs.rm ? 0 : Math.sin(xs.t * 2 + k) * 4;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + sw - 6, by - 14, bx + sw, by - 26);
        ctx.lineWidth = L * 2.6; ctx.strokeStyle = P.ink; ctx.stroke(); ctx.lineWidth = L * 1.4; ctx.strokeStyle = '#59c28f'; ctx.stroke();
      }
      // contact line points (for quake sparks)
      for (i = iT; i <= R.tip && i < pa.n; i++) { cxs.push(pa.x[i] + pa.nx[i] * 21); cys.push(pa.y[i] + pa.ny[i] * 21); if (cys[cys.length - 1] > 116) break; }
      xs.o.cx = cxs; xs.o.cy = cys;
      // the continent
      var ex = cxs.length ? cxs[cxs.length - 1] : tx, ey = cys.length ? cys[cys.length - 1] : ty, by2 = TC + LAND_Y;
      var path = function () {
        ctx.beginPath(); ctx.moveTo(x1, LAND_Y); ctx.lineTo(585, LAND_Y);
        for (var xq = 585; xq >= tx; xq -= 6) ctx.lineTo(xq, slope(xq));
        ctx.lineTo(tx, ty);
        for (var q = 0; q < cxs.length; q++) ctx.lineTo(cxs[q], Math.min(cys[q], by2));
        ctx.lineTo(ex, by2); ctx.lineTo(x1, by2); ctx.closePath();
      };
      path(); ctx.fillStyle = 'rgba(47,45,61,0.22)'; ctx.save(); ctx.translate(0, 7 / xs.s); ctx.fill(); ctx.restore();
      path(); ctx.save(); ctx.clip();
      var ys = [LAND_Y, LAND_Y + 12, LAND_Y + 48, LAND_Y + 98, by2], cc = [P.grass, P.land.sand, P.land.rust, P.land.rock];
      for (k = 0; k < 4; k++) { ctx.fillStyle = cc[k]; ctx.fillRect(tx - 20, ys[k], x1 - tx + 40, ys[k + 1] - ys[k] + 1); }
      ctx.lineWidth = L * 0.8; ctx.strokeStyle = 'rgba(47,45,61,0.8)'; ctx.beginPath();
      for (k = 1; k < 4; k++) { ctx.moveTo(tx - 20, ys[k]); ctx.lineTo(x1, ys[k]); } ctx.stroke();
      ctx.beginPath(); for (var xq2 = 585; xq2 >= tx; xq2 -= 6) { if (xq2 === 585) ctx.moveTo(xq2, slope(xq2)); else ctx.lineTo(xq2, slope(xq2)); }
      ctx.lineWidth = 24; ctx.strokeStyle = P.grass; ctx.stroke();
      ctx.restore();
      path(); ctx.lineWidth = L; ctx.strokeStyle = P.ink; ctx.stroke();
      // hot spots, magma conduit
      var hsI = [Math.floor((DV.S0 - 20 + 180) / STEP) + 0, Math.floor((DV.S0 + 250) / STEP), Math.floor((DV.S0 + 320) / STEP)];
      var sp = [];
      for (k = 0; k < 3; k++) { i = hsI[k]; if (i < R.tip - 6) sp.push([pa.x[i] + pa.nx[i] * 38, pa.y[i] + pa.ny[i] * 38]); }
      var gM = sstep(0.45, 0.7, p), Hv = 120 * sstep(0.62, 0.95, p), topV = LAND_Y - Hv;
      if (sp.length >= 2) {
        var h = sp[1], pulse = xs.rm ? 0.5 : (Math.sin(xs.t * 5) + 1) / 2;
        if (gM > 0) {
          var segs = 14, m2 = Math.floor(segs * gM), pts = [];
          for (i = 0; i <= m2; i++) { var u = i / segs; pts.push([lerp(h[0], DV.XV, u) + Math.sin(u * 9) * 14 * (1 - u), lerp(h[1], topV + 6, u)]); }
          if (pts.length > 1) {
            ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
            ctx.lineWidth = 15 + L * 2; ctx.strokeStyle = P.ink; ctx.stroke(); ctx.lineWidth = 15; ctx.strokeStyle = P.magma; ctx.stroke();
            ctx.lineWidth = 6; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
          }
        }
        for (k = 0; k < sp.length; k++) {
          var hp = (xs.rm ? 0 : Math.sin(xs.t * 5 + k * 2) + 1) / 2;
          ctx.beginPath(); ctx.arc(sp[k][0], sp[k][1], 15 + hp * 4, 0, TAU); ctx.fillStyle = 'rgba(255,230,120,0.45)'; ctx.fill();
          ctx.beginPath(); ctx.arc(sp[k][0], sp[k][1], 10, 0, TAU); fillStroke(ctx, '#ffd23f', P.ink, L);
        }
      }
      // the volcano cone
      if (Hv > 1) {
        var hw = 30 + 70 * (Hv / 120), cx0 = DV.XV, sf = LAND_Y + 1;
        ctx.beginPath(); ctx.moveTo(cx0 - hw, sf); ctx.quadraticCurveTo(cx0 - hw * 0.35, sf - Hv * 0.5, cx0 - 15, topV);
        ctx.quadraticCurveTo(cx0, topV + 12, cx0 + 15, topV); ctx.quadraticCurveTo(cx0 + hw * 0.35, sf - Hv * 0.5, cx0 + hw, sf); ctx.closePath();
        fillStroke(ctx, '#c98b6b', P.ink, L);
        ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(cx0 - hw, topV, hw, Hv + 4); ctx.restore();
        if (Hv > 60) {
          var lv = clamp((Hv - 60) / 60, 0, 1);
          ctx.beginPath(); ctx.moveTo(cx0 - 10, topV + 4); ctx.quadraticCurveTo(cx0 - 22, topV + 30 * lv, cx0 - 20 - 6 * lv, topV + 20 + 50 * lv);
          ctx.lineWidth = 9 + L * 2; ctx.strokeStyle = P.ink; ctx.stroke(); ctx.lineWidth = 9; ctx.strokeStyle = P.lava; ctx.stroke();
        }
      }
      // decor on land
      for (i = 0; i < xs.decor.length; i++) { var it = xs.decor[i]; if (it.X > xs.vx1 + 60) continue; drawDecorItem(xs, ctx, it, it.X, LAND_Y + 1.5, 0, L); }
      // a little boat on the sea
      var bw = xs.rm ? 0 : Math.sin(xs.t * 1.3) * 0.04;
      ctx.save(); ctx.translate(250, 2); ctx.rotate(bw);
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -52); ctx.lineWidth = L * 1.4; ctx.strokeStyle = P.ink; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, -50); ctx.lineTo(30, -14); ctx.lineTo(3, -14); ctx.closePath(); fillStroke(ctx, '#ffffff', P.ink, L);
      ctx.beginPath(); ctx.moveTo(-30, -6); ctx.lineTo(34, -6); ctx.lineTo(24, 8); ctx.lineTo(-20, 8); ctx.closePath(); fillStroke(ctx, P.move.bump, P.ink, L);
      ctx.restore();
    }
  };


  /* ================= PULL: plates split (rift valley, then new ocean floor) ================= */
  function pullAt(A, x, o) {
    var h = A / 2, d = Math.abs(x - XC), sw = lerp(14, 70, sstep(0, 200, A)), fl = lerp(LAND_Y + 4, 60, sstep(0, 260, A)), cr = fl - 36 * sstep(0, 200, A), top;
    if (d < h) top = cr + (fl - cr) * sstep(0, h, d) + 9 * Math.exp(-(d / 10) * (d / 10)) * sstep(0, 80, A);
    else top = lerp(fl, LAND_Y, sstep(h, h + sw, d));
    var w = 1 - sstep(h + sw * 0.3, h + sw + 110, d), bot = top + lerp(TC, TO, w);
    o.top = top; o.g1 = Math.min(top + 12, bot - 8); var th = bot - o.g1;
    o.b2 = o.g1 + 0.261 * th; o.b3 = o.g1 + 0.623 * th; o.bot = bot; o.sea = d < h + sw * 0.6 ? 1 : 0; o.h = h; o.sw = sw;
    return o;
  }
  MODES.pull = {
    id: 'pull', cam: [-260, 330], travel: 280, moveKey: 'pull', mantleTop: 0, tapStep: 0.12,
    init: function (xs) {
      var l = [[60, 'tree', 0, 1], [118, 'house', 0, 1], [178, 'tree', 1, 1.05], [236, 'house', 2, 1], [296, 'tree', 2, 0.95], [350, 'house', 1, 1], [405, 'tree', 0, 0.9]];
      xs.decor = makeDecor(41, l, false).concat(makeDecor(43, l, true)); xs.o = {};
    },
    handles: function (xs) {
      var h = 280 * xs.p, bob = xs.rm ? 0 : Math.sin(xs.t * 2.4) * 3;
      return [{ id: 'L', x: 370 - h, y: LAND_Y - 84 + bob, dir: -1, vdir: 0 }, { id: 'R', x: 630 + h, y: LAND_Y - 84 + bob, dir: 1, vdir: 0 }];
    },
    onProgress: function (xs, old, p) { if (p >= 0.35) xs._milestone('new-floor'); },
    step: function (xs, dt) {
      var A = 560 * xs.p, o = pullAt(A, XC, {});
      xs.qTrem = xs.p < 0.3 ? clamp(xs.moveSpeed * 0.3, 0, 0.25) * sstep(0.01, 0.05, xs.p) : 0;
      if (xs.qTrem > 0.08 && xs.t - xs.lastTrem > 1.2) { xs.lastTrem = xs.t; xs._emit({ type: 'quake', size: xs.qTrem }); xs.nQuakes++; }
      if (xs.rm) return;
      if (A > 8 && A < 130 && Math.random() < dt * 3) xs._spawn({ k: 'puff', x: XC + (Math.random() - 0.5) * 12, y: o.top, vx: (Math.random() - 0.5) * 14, vy: -34, ttl: 1.8, r0: 4, r1: 16 });
      if (A > 130 && Math.random() < dt * 6) {
        var vx = XC + (Math.random() < 0.5 ? -1 : 1) * A * 0.22, vy = pullAt(A, vx, {}).top;
        xs._spawn({ k: 'bub', x: vx + (Math.random() - 0.5) * 6, y: vy - 14, vx: 0, vy: -38, ttl: 3, r0: 3, r1: 6, kill: function (q) { return q.y < 3; } });
      }
    },
    caption: function (xs) { if (xs.p < 0.01) return xs.hintOn ? 'Pull!' : ''; return xs.p < 0.3 ? 'Rift valley!' : 'New ocean floor!'; },
    state: function (xs) { return { gap: xs.p }; },
    aria: function (xs) { return 'The ground splits. ' + (xs.p > 0.3 ? 'Hot rock fills the gap and cools into new striped ocean floor.' : 'A valley opens.'); },
    draw: function (xs, ctx) {
      var P = xs.P, A = 560 * xs.p, h = A / 2, L = xs.lw(3), x0 = xs.vx0 - 40, x1 = xs.vx1 + 40, n = Math.ceil((x1 - x0) / STEP) + 1, i, o = {};
      var B = bufs(xs, 'pull', n, 7), G = [B[0], B[1], B[2], B[3], B[4]], X = B[5], BF = B[6];
      for (i = 0; i < n; i++) { X[i] = x0 + i * STEP; pullAt(A, X[i], o); G[0][i] = o.top; G[1][i] = o.g1; G[2][i] = o.b2; G[3][i] = o.b3; G[4][i] = o.bot; BF[i] = o.sea; }
      if (A > 20) {
        ctx.beginPath(); ctx.arc(XC, G[4][Math.round((XC - x0) / STEP)] + 8, 20 + 40 * sstep(0, 200, A), 0, TAU); ctx.fillStyle = 'rgba(255,214,90,0.7)'; ctx.fill();
      }
      drawWater(xs, ctx, X, G[0], n, L);
      drawLayers(xs, ctx, X, G, n, [P.land.sand, P.land.rust, P.land.rock], L);
      if (h > 2) {
        ctx.save(); bandPath(ctx, X, G[0], G[4], n); ctx.clip();
        ctx.beginPath(); ctx.rect(XC - h, -300, 2 * h, 900); ctx.clip();
        var W = 28, m, sh = 0;
        ctx.fillStyle = 'rgba(80,60,120,0.4)';
        for (m = 1; m * W < h + W; m += 2) { ctx.fillRect(XC + m * W, -300, W, 900); ctx.fillRect(XC - (m + 1) * W, -300, W, 900); }
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        for (m = 2; m * W < h + W; m += 2) { ctx.fillRect(XC + m * W - W, -300, W, 900); ctx.fillRect(XC - m * W, -300, W, 900); }
        ctx.fillStyle = 'rgba(255,150,70,0.65)'; ctx.fillRect(XC - 26, -300, 52, 900);
        ctx.fillStyle = P.magma; ctx.fillRect(XC - 10, -300, 20, 900);
        ctx.restore();
        linePath(ctx, X, G[4], n); ctx.lineWidth = L; ctx.strokeStyle = P.ink; ctx.stroke();
      } else {
        ctx.beginPath(); var zy; for (zy = LAND_Y; zy < 100; zy += 14) ctx.lineTo(XC + ((zy / 14 | 0) % 2 ? 4 : -4), zy);
        ctx.lineWidth = L * 1.2; ctx.strokeStyle = P.ink; ctx.stroke();
      }
      drawStrip(ctx, X, G[0], G[1], n, function (j) { return BF[j] ? P.sea.sand : P.grass; }, P, L);
      // chimneys (vents) on the ridge flanks
      if (A > 130) for (i = -1; i <= 1; i += 2) {
        var vx = XC + i * A * 0.22, vy = pullAt(A, vx, {}).top;
        ctx.beginPath(); ctx.moveTo(vx - 9, vy + 2); ctx.lineTo(vx - 4, vy - 16); ctx.lineTo(vx + 4, vy - 16); ctx.lineTo(vx + 9, vy + 2); ctx.closePath(); fillStroke(ctx, '#8a7f9c', P.ink, L);
      }
      var ar = LAND_Y + 62, it, x, y;
      drawArrow(ctx, 300 - h, ar, -1, 78, P.move.pull, P, L); drawArrow(ctx, 700 + h, ar, 1, 78, P.move.pull, P, L);
      for (i = 0; i < xs.decor.length; i++) {
        it = xs.decor[i]; x = it.side === 'L' ? it.X - h : it.X + h;
        if (x < xs.vx0 - 60 || x > xs.vx1 + 60 || Math.abs(x - XC) < h + 100) continue;
        y = pullAt(A, x, {}).top; drawDecorItem(xs, ctx, it, x, y + 1.5, 0, L);
      }
    }
  };

  /* ================= SLIDE: side by side, stress builds, SNAP (San Andreas) ================= */
  var SU = 16;
  MODES.slide = {
    id: 'slide', cam: [-260, 330], travel: 90, moveKey: 'slide', mantleTop: 60, tapStep: 0.18,
    init: function (xs) {
      xs.slipN = 0; xs.slipO = 0; xs.slipV = 0; xs.o = { flash: 0 };
      xs.decor = makeDecor(51, [[110, 'tree', 0, 1], [200, 'house', 0, 1], [290, 'tree', 1, 1], [380, 'house', 2, 1.05]], false).concat(makeDecor(53, [[120, 'house', 1, 1.05], [210, 'tree', 2, 1], [300, 'house', 3, 1], [390, 'tree', 0, 1]], true));
    },
    off: function (xs, x) {
      var F = (xs.slipN + xs.p) * SU, Bd = F - xs.slipO, d = Math.abs(x - XC);
      return (x < XC ? -1 : 1) * (xs.slipO + Bd * (1 - Math.exp(-d / 90)));
    },
    handles: function (xs) {
      var bob = xs.rm ? 0 : Math.sin(xs.t * 2.4) * 3, f = (xs.slipN + xs.p) * SU;
      return [{ id: 'L', x: 170, y: LAND_Y - f - 84 + bob, dir: 1, vdir: -1 }, { id: 'R', x: 830, y: LAND_Y + f - 84 + bob, dir: -1, vdir: 1 }];
    },
    onProgress: function (xs, old, p) {
      xs.stress = p;
      if (p >= 0.999) {
        xs.stress = 0; xs.p = 0; xs.slipN = (xs.slipN + 1) % 4; xs.hintOn = false;
        xs.o.flash = 1; xs._quake(0.6 + 0.1 * xs.slipN); xs.lastSize = 0.6 + 0.1 * xs.slipN;
        xs._sound('crack', 1); xs._milestone('first-quake');
        for (var i = 0; i < 8; i++) xs._spawn({ k: 'spark', x: XC + (Math.random() - 0.5) * 30, y: LAND_Y + Math.random() * 120, ttl: 0.7, r0: 7, r1: 15, rot: Math.random() * 3, vr: 3, vx: (Math.random() - 0.5) * 60 });
        for (i = 0; i < 6; i++) xs._spawn({ k: 'dust', x: XC + (Math.random() - 0.5) * 40, y: LAND_Y - 4, vx: (Math.random() - 0.5) * 50, vy: -25 - Math.random() * 20, ttl: 1.2, r0: 5, r1: 16 });
      }
    },
    step: function (xs, dt) {
      var tgt = xs.slipN * SU, k = 320, c = xs.gentle ? 22 : 9;
      xs.slipV += (-k * (xs.slipO - tgt) - c * xs.slipV) * dt; xs.slipO += xs.slipV * dt;
      if (Math.abs(xs.slipO - tgt) < 0.02 && Math.abs(xs.slipV) < 0.05) { xs.slipO = tgt; xs.slipV = 0; }
      xs.o.flash = Math.max(0, xs.o.flash - dt * (xs.gentle ? 1.4 : 3));
      xs.qTrem = 0;
      var want = xs.rm ? (xs.badgeT < 2.6 ? xs.lastSize || 0 : 0) : clamp(xs.qLevel * 1.25, 0, 1);
      xs.needle = lerp(xs.needle, want, 1 - Math.exp(-dt * 14));
    },
    caption: function (xs) {
      if (xs.qT < 1.4 && xs.nQuakes > 0) return 'Snap!';
      if (xs.p < 0.01) return xs.hintOn ? 'Push!' : '';
      return xs.p > 0.6 ? 'Stuck... squeeze!' : 'Push!';
    },
    state: function (xs) { return { stress: xs.p, slips: xs.slipN }; },
    aria: function (xs) { return 'Two blocks of ground side by side. A stress meter fills as you push, then the ground snaps and shakes.'; },
    draw: function (xs, ctx) {
      var P = xs.P, L = xs.lw(3), x0 = xs.vx0 - 40, x1 = xs.vx1 + 40, side, i, k, o = MODES.slide;
      for (side = 0; side < 2; side++) {
        var a = side ? XC + 4 : x0, b = side ? x1 : XC - 4, n = Math.floor((b - a) / STEP) + 2;
        var B = bufs(xs, 'slide' + side, n, 6), G = [B[0], B[1], B[2], B[3], B[4]], X = B[5];
        for (i = 0; i < n; i++) {
          X[i] = side ? a + i * STEP : b - (n - 1 - i) * STEP; if (side && i === 0) X[i] = a;
          var y = LAND_Y + o.off(xs, X[i]); G[0][i] = y; G[1][i] = y + 12; G[2][i] = y + 12 + 0.261 * 138; G[3][i] = y + 12 + 0.623 * 138; G[4][i] = y + TC;
        }
        drawLayers(xs, ctx, X, G, n, [P.land.sand, P.land.rust, P.land.rock], L);
        drawStrip(ctx, X, G[0], G[1], n, function () { return P.grass; }, P, L);
        var e = side ? 0 : n - 1;
        ctx.beginPath(); ctx.moveTo(X[e], G[0][e]); ctx.lineTo(X[e], G[4][e]); ctx.lineWidth = L; ctx.strokeStyle = P.ink; ctx.stroke();
        // arrow: left block goes up, right block goes down
        ctx.save(); ctx.translate(side ? 780 : 220, G[0][Math.round((side ? 780 : 220) - a) / STEP | 0] + 62); ctx.rotate(side ? Math.PI / 2 : -Math.PI / 2);
        drawArrow(ctx, 0, 0, 1, 70, P.move.slide, P, L); ctx.restore();
      }
      // the zig-zag fault
      var fl = xs.o.flash, glow = xs.p * (xs.rm ? 0.6 : 0.5 + 0.3 * Math.sin(xs.t * 8)), yt = LAND_Y - 20, yb = LAND_Y + TC + 20, zz = function () {
        ctx.beginPath(); ctx.moveTo(XC, yt); for (var zy = yt + 16, j = 0; zy < yb; zy += 16, j++) ctx.lineTo(XC + (j % 2 ? 6 : -6), zy); ctx.lineTo(XC, yb);
      };
      if (glow > 0.05) { zz(); ctx.lineWidth = L * 5; ctx.strokeStyle = alpha(P.move.slide, clamp(glow, 0, 0.8)); ctx.stroke(); }
      if (fl > 0.02) { zz(); ctx.lineWidth = L * 6; ctx.strokeStyle = xs.gentle ? alpha(P.move.slide, fl * 0.6) : alpha('#fff6b0', fl); ctx.stroke(); }
      zz(); ctx.lineWidth = L * 1.2; ctx.strokeStyle = P.ink; ctx.stroke();
      // houses and trees lean with the bending ground
      for (i = 0; i < xs.decor.length; i++) {
        var it = xs.decor[i], y1 = LAND_Y + o.off(xs, it.X - 8), y2 = LAND_Y + o.off(xs, it.X + 8), yy = LAND_Y + o.off(xs, it.X);
        drawDecorItem(xs, ctx, it, it.X, yy + 1.5, Math.atan2(y2 - y1, 16) * 1.2, L);
      }
    },
    hud: function (xs, ctx) {
      var P = xs.P, w = xs.w, cw = 190, ch = 134, x = w - 24 - cw, y = w >= 600 ? 14 : 84;
      if (w < 420) { x = w - 12 - cw; }
      ctx.save(); ctx.translate(x, y);
      ctx.beginPath(); rrect(ctx, 0, 5, cw, ch, 16); ctx.fillStyle = P.ink; ctx.fill();
      ctx.beginPath(); rrect(ctx, 0, 0, cw, ch, 16); fillStroke(ctx, P.paper, P.ink, 3);
      ctx.font = '800 14px ' + P.font; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = P.ink; ctx.fillText('Stress', 14, 17);
      ctx.beginPath(); rrect(ctx, 14, 28, cw - 28, 18, 9); fillStroke(ctx, '#eee8dc', P.ink, 2.5);
      if (xs.p > 0.01) { ctx.save(); ctx.beginPath(); rrect(ctx, 14, 28, cw - 28, 18, 9); ctx.clip(); ctx.fillStyle = mix(P.move.slide, P.coral, xs.p); ctx.fillRect(14, 28, (cw - 28) * xs.p, 18); ctx.restore(); ctx.beginPath(); rrect(ctx, 14, 28, cw - 28, 18, 9); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke(); }
      var cx = cw / 2, cy = 102, r = 44, cols = ['#9be0b4', P.move.slide, P.coral], j;
      for (j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI + j * Math.PI / 3, Math.PI + (j + 1) * Math.PI / 3); ctx.lineWidth = 11; ctx.lineCap = 'butt'; ctx.strokeStyle = cols[j]; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(cx, cy, r + 5.5, Math.PI, 0); ctx.lineWidth = 2.5; ctx.strokeStyle = P.ink; ctx.stroke();
      var ang = Math.PI * (xs.needle - 1);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * (r - 4), cy + Math.sin(ang) * (r - 4)); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.strokeStyle = P.ink; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 6, 0, TAU); ctx.fillStyle = P.ink; ctx.fill();
      ctx.font = '800 12px ' + P.font; ctx.textAlign = 'center'; ctx.fillText('Shake-o-meter', cx, ch - 9);
      ctx.restore();
    }
  };

  /* ================= RAIN: wind, a mountain, a wet side and a dry side ================= */
  var RN = { XM: 590, HMAX: 230 };
  function rainAt(Hm, x, o) {
    var u = (x - RN.XM) / (x < RN.XM ? 270 : 210), pk = Math.abs(u) < 1 ? Math.pow(1 - Math.abs(u), 1.25) : 0, c = sstep(190, 260, x);
    o.top = lerp(52, LAND_Y, c) - Hm * pk; o.bot = lerp(52 + TO, LAND_Y + TC, c) + Hm * 0.35 * bell((x - RN.XM) / 330); o.h = Hm * pk;
    return o;
  }
  function wetAt(p, x) { return x < 230 ? 0.5 : x < RN.XM ? lerp(0.55, 1, p) : lerp(0.55, 0, Math.pow(p, 0.8)); }
  MODES.rain = {
    id: 'rain', cam: [-450, 190], travel: RN.HMAX, moveKey: 'pull', mantleTop: 50, tapStep: 0.12,
    init: function (xs) { xs.o = { top: function (x) { return LAND_Y; } }; },
    handles: function (xs) { var Hm = RN.HMAX * xs.p; return [{ id: 'M', x: RN.XM, y: LAND_Y - Hm - 78 + (xs.rm ? 0 : Math.sin(xs.t * 2.4) * 3), dir: 1, vdir: -1, kind: 'peak' }]; },
    drawPeakHandle: function (xs, ctx, h, press, k) {
      var P = xs.P, L = xs.lw(3), pulse = xs.hintOn && !xs.rm ? (Math.sin(xs.t * 4) + 1) / 2 : 0, kk = k * (press ? 1.12 : 1 + pulse * 0.06);
      if (xs.hintOn) { ctx.beginPath(); ctx.arc(h.x, h.y, (34 + pulse * 18) * kk, 0, TAU); ctx.lineWidth = L * 1.3; ctx.strokeStyle = alpha(P.grape, 0.35 + 0.4 * (1 - pulse)); ctx.stroke(); }
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(-Math.PI / 2); drawGlove(ctx, 0, 0, 1, kk, P.grape, P, L, false); ctx.restore();
    },
    onProgress: function (xs, old, p) {
      if (p >= 0.6) xs._milestone('dry-side');
      if (Math.abs(p - xs.lastMtn) >= 0.05 || (p === 0 && xs.lastMtn > 0)) { xs.lastMtn = p; xs._emit({ type: 'mountain', height: p }); }
    },
    step: function (xs, dt) {
      var p = xs.p;
      if (xs.rm) return;
      if (p > 0.12 && Math.random() < dt * (6 + 22 * p)) {
        var cx = RN.XM - 120 - Math.random() * 90, cy = LAND_Y - RN.HMAX * p * 0.55 - 50;
        xs._spawn({ k: 'drop', x: cx, y: cy, vx: 14, vy: 150, ttl: 3, r0: 3.5, r1: 3.5, rot: 0.1, kill: function (q, X) { return q.y >= X.o.top(q.x) - 3; } });
      }
    },
    caption: function (xs) { return xs.p < 0.01 && xs.hintOn ? 'Grow a mountain!' : ''; },
    state: function (xs) { return { mountainHeight: xs.p, dryness: 1 - wetAt(xs.p, 800), wetness: wetAt(xs.p, 400) }; },
    aria: function (xs) { return 'Wind blows from the sea over a mountain. ' + (xs.p > 0.1 ? 'The windward side is wet with clouds and rain. The far side is dry with a cactus.' : 'The land is flat.'); },
    draw: function (xs, ctx) {
      var P = xs.P, p = xs.p, Hm = RN.HMAX * p, L = xs.lw(3), x0 = xs.vx0 - 40, x1 = xs.vx1 + 40, n = Math.ceil((x1 - x0) / STEP) + 1, i, o = {};
      var B = bufs(xs, 'rain', n, 8), G = [B[0], B[1], B[2], B[3], B[4]], X = B[5], WT = B[6], SM = B[7];
      for (i = 0; i < n; i++) {
        X[i] = x0 + i * STEP; rainAt(Hm, X[i], o); G[0][i] = o.top; G[1][i] = o.top + 12; var th = o.bot - G[1][i];
        G[2][i] = G[1][i] + 0.261 * th; G[3][i] = G[1][i] + 0.623 * th; G[4][i] = o.bot; WT[i] = wetAt(p, X[i]);
      }
      for (i = 0; i < n; i++) { var a = 0, c = 0, q; for (q = -6; q <= 6; q++) { var j = clamp(i + q, 0, n - 1); a += G[0][j]; c++; } SM[i] = a / c; }
      xs.o.top = function (x) { return rainAt(Hm, x, {}).top; };
      // wind streamlines (behind the ground edge)
      var lv = [-60, -118, -176], cl = [46, 52, 58], k, m;
      for (k = 0; k < 3; k++) {
        for (m = 0; m < 2; m++) {
          ctx.beginPath(); var started = false;
          for (i = 0; i < n; i++) {
            if ((m === 0) !== (X[i] < RN.XM + 20)) continue;
            var yy = Math.min(lv[k], SM[i] - cl[k]);
            if (!started) { ctx.moveTo(X[i], yy); started = true; } else ctx.lineTo(X[i], yy);
          }
          if (!started) continue;
          var col = m === 0 ? '#ffffff' : '#ffe2a8';
          ctx.setLineDash([26, 22]); ctx.lineDashOffset = xs.rm ? 0 : -xs.t * 46;
          ctx.lineWidth = L * 2 + 4; ctx.strokeStyle = P.ink; ctx.stroke(); ctx.lineWidth = 4.5; ctx.strokeStyle = col; ctx.stroke(); ctx.setLineDash([]);
        }
        drawArrow(ctx, 90 + k * 14, lv[k], 1, 46, '#ffffff', P, L * 0.8);
      }
      drawWater(xs, ctx, X, G[0], n, L);
      drawLayers(xs, ctx, X, G, n, [P.land.sand, P.land.rust, P.land.rock], L);
      var desert = P.desert, meh = '#d9e08f', gr = P.grass, jg = P.jungle, rk = P.rockGrey;
      drawStrip(ctx, X, G[0], G[1], n, function (j) {
        var w = WT[j], c = X[j] < 215 ? P.sea.sand : w < 0.5 ? mix(desert, meh, w * 2) : mix(meh, gr, clamp((w - 0.5) * 2, 0, 1));
        if (w > 0.92) c = mix(c, jg, (w - 0.92) / 0.08 * 0.8);
        var hh = LAND_Y - G[0][j]; return hh > 80 ? mix(c, rk, sstep(80, 160, hh)) : c;
      }, P, L);
      // snow on the high tops
      var sl = LAND_Y - 170; ctx.beginPath(); var st = false;
      for (i = 0; i < n; i++) { if (G[0][i] < sl) { if (!st) { ctx.moveTo(X[i], G[0][i]); st = true; } else ctx.lineTo(X[i], G[0][i]); } }
      if (st) { var ii = n - 1; while (ii >= 0 && !(G[0][ii] < sl)) ii--; for (var kk = ii; kk >= 0; kk--) if (G[0][kk] < sl) ctx.lineTo(X[kk], Math.max(G[0][kk], sl + 8 + 5 * Math.sin(X[kk] * 0.1))); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = L * 0.9; ctx.strokeStyle = P.ink; ctx.stroke(); }
      // trees and cactus
      var T = [[290, 0, 0], [345, 0, 0], [400, 1, 0.15], [450, 2, 0.3], [505, 0, 0.45]], it;
      for (i = 0; i < T.length; i++) {
        var sc = clamp((p - T[i][2]) / 0.15 + (T[i][2] === 0 ? 1 : 0), 0, 1); if (sc <= 0.02) continue;
        var tx = T[i][0], ty = rainAt(Hm, tx, {}).top, ty2 = rainAt(Hm, tx + 8, {}).top;
        drawTree(ctx, tx, ty + 1.5, sc * (1 + p * 0.15), Math.atan2(ty2 - ty, 8) * 0.5, p > 0.5 ? P.jungle : LEAF[i % 3], P, L);
      }
      var dt2 = [[690, 1], [760, 1]];
      for (i = 0; i < dt2.length; i++) {
        var s2 = 1 - sstep(0.25, 0.6, p); if (s2 > 0.03) { var yy2 = rainAt(Hm, dt2[i][0], {}).top; drawTree(ctx, dt2[i][0], yy2 + 1.5, 0.9 * s2, 0, '#c9d88f', P, L); }
      }
      var cacs = [[800, 0.3], [885, 0.45]];
      for (i = 0; i < cacs.length; i++) {
        var cs = sstep(cacs[i][1], cacs[i][1] + 0.2, p); if (cs < 0.03) continue;
        var cy2 = rainAt(Hm, cacs[i][0], {}).top;
        ctx.save(); ctx.translate(cacs[i][0], cy2 + 1.5); ctx.scale(cs, cs);
        ctx.beginPath(); rrect(ctx, -8, -50, 16, 50, 8); rrect(ctx, -24, -36, 18, 9, 4.5); rrect(ctx, -24, -36, 9, 22, 4.5); rrect(ctx, 6, -30, 18, 9, 4.5); rrect(ctx, 15, -30, 9, 24, 4.5);
        unionFill(ctx, '#7fcf9a', P.ink, L / cs); ctx.restore();
      }
      // clouds on the wet side, a thin one over the sea
      drawCloud(ctx, 110, -150, 0.8, P, L, '#ffffff', xs.rm);
      if (p > 0.08) {
        var cs2 = 0.6 + 0.9 * p, cyy = LAND_Y - Hm * 0.55 - 70;
        drawCloud(ctx, RN.XM - 195, cyy + 8, cs2 * 0.85, P, L, '#e6edf8', xs.rm);
        drawCloud(ctx, RN.XM - 115, cyy - 8, cs2, P, L, '#dfe7f4', xs.rm);
      }
      // signs
      var fs = 30 / xs.s, sa = [['Wet side', 380, -250, sstep(0.05, 0.2, p)], ['Dry side', 780, -250, sstep(0.2, 0.4, p)]];
      for (i = 0; i < 2; i++) {
        if (sa[i][3] < 0.02) continue;
        ctx.save(); ctx.globalAlpha = sa[i][3]; ctx.font = '800 ' + fs + 'px ' + P.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.lineWidth = fs * 0.3; ctx.strokeStyle = '#ffffff'; ctx.strokeText(sa[i][0], sa[i][1], sa[i][2]); ctx.fillStyle = P.ink; ctx.fillText(sa[i][0], sa[i][1], sa[i][2]); ctx.restore();
      }
    }
  };

  // @@MODES_END@@

  /* ================= the class ================= */
  function CrossSection(canvas, opts) {
    if (!(this instanceof CrossSection)) return new CrossSection(canvas, opts);
    opts = opts || {};
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.theme = opts.theme || FC.theme || {};
    this.P = palette(this.theme);
    this.gentle = opts.gentle !== false;
    this.showReset = opts.resetButton !== false;
    this._ls = [];
    if (typeof opts.onEvent === 'function') this._ls.push(opts.onEvent);
    this.mode = MODES[opts.mode] ? opts.mode : 'bump';
    this.p = 0; this.t = 0; this.dead = false; this.w = 0; this.h = 0; this.dpr = 1;
    this.s = 1; this.ox = 0; this.oy = 0; this.vx0 = 0; this.vx1 = DW; this.vy0 = 0; this.vy1 = 600;
    this._bufs = {}; this.parts = []; this.bubbles = []; this.clouds = [];
    this.drag = null; this.tween = null; this.playing = false; this.focused = false; this.resetDown = false;
    this._raf = 0; this._lastTs = 0; this._lastDraw = 0; this._dirty = true;
    this._resetState();
    var r = rng(5), i;
    for (i = 0; i < 16; i++) this.bubbles.push({ x: r() * DW, y: 140 + r() * 300, r: 4 + r() * 11, v: 6 + r() * 12, ph: r() * TAU });
    for (i = 0; i < 4; i++) this.clouds.push({ x: r() * 1100 - 50, y: -230 + r() * 70, s: 0.7 + r() * 0.6, v: 3 + r() * 4 });
    this._setupCanvas();
    this._bind();
    this.resize();
    this._announce(true);
    this._kick();
  }

  var proto = CrossSection.prototype;

  proto._resetState = function () {
    this.p = 0; this.tween = null; this.playing = false;
    this.ms = {}; this.parts.length = 0;
    this.qImp = 0; this.qT = 99; this.qTrem = 0; this.qLevel = 0; this.shPhase = 0; this.shakeX = 0; this.shakeY = 0; this.shakePeak = 0;
    this.nQuakes = 0; this.lastTrem = -9; this.lastRumble = -9; this.lastWhoosh = -9; this.lastMtn = -1;
    this.moveSpeed = 0; this._prevP = 0; this.hintOn = true; this.volcano = false; this.stress = 0;
    this.capText = ''; this.capT = 99; this.rainT = 0; this.badgeT = 99; this.needle = 0; this.needleV = 0;
    this.touched = false;
    var m = MODES[this.mode];
    if (m && m.init) m.init(this);
  };

  proto._setupCanvas = function () {
    var c = this.canvas, st = c.style;
    st.touchAction = 'none'; st.userSelect = 'none'; st.webkitUserSelect = 'none'; st.webkitTouchCallout = 'none'; st.webkitTapHighlightColor = 'transparent';
    this._prevRole = c.getAttribute('role'); this._prevLabel = c.getAttribute('aria-label'); this._prevTab = c.getAttribute('tabindex');
    c.setAttribute('role', 'img');
    if (!c.hasAttribute('tabindex')) c.setAttribute('tabindex', '0');
  };

  proto._bind = function () {
    var self = this, c = this.canvas;
    this._h = {
      down: function (e) { self._onDown(e); }, move: function (e) { self._onMove(e); }, up: function (e) { self._onUp(e); },
      key: function (e) { self._onKey(e); }, focus: function () { self.focused = true; self._dirty = true; }, blur: function () { self.focused = false; self._dirty = true; },
      ctx: function (e) { e.preventDefault(); }
    };
    c.addEventListener('pointerdown', this._h.down);
    c.addEventListener('pointermove', this._h.move);
    c.addEventListener('pointerup', this._h.up);
    c.addEventListener('pointercancel', this._h.up);
    c.addEventListener('keydown', this._h.key);
    c.addEventListener('focus', this._h.focus);
    c.addEventListener('blur', this._h.blur);
    c.addEventListener('contextmenu', this._h.ctx);
    if (window.ResizeObserver) { this._ro = new ResizeObserver(function () { self.resize(); }); this._ro.observe(c); }
    this._loop = function (ts) { self._raf = 0; self._frame(ts); };
  };

  /* ---------- public API ---------- */
  proto.onEvent = function (fn) {
    var ls = this._ls;
    if (typeof fn !== 'function') return function () {};
    ls.push(fn);
    return function () { var i = ls.indexOf(fn); if (i >= 0) ls.splice(i, 1); };
  };
  proto._emit = function (e) {
    var ls = this._ls.slice(), i;
    for (i = 0; i < ls.length; i++) {
      try { ls[i](e); } catch (err) { logErr('CrossSection onEvent handler failed: ' + (err && err.message)); }
    }
  };
  proto.setMode = function (mode) {
    if (this.dead || !MODES[mode] || mode === this.mode) return this;
    this.mode = mode; this._resetState(); this._announce(true); this._dirty = true;
    this._emit({ type: 'mode', mode: mode });
    if (mode === 'rain') this._sound('whoosh', 0.7);
    this._kick();
    return this;
  };
  proto.getMode = function () { return this.mode; };
  proto.setProgress = function (p) { if (!this.dead) this._setP(p, false); return this; };
  proto.getProgress = function () { return this.p; };
  proto.setGentle = function (g) { this.gentle = !!g; this._dirty = true; return this; };
  proto.play = function (ms) {
    if (this.dead) return this;
    ms = ms > 0 ? +ms : 3000;
    var from = this.p >= 0.999 ? 0 : this.p;
    if (from !== this.p) this._setP(from, false);
    this.tween = { from: from, to: 1, ms: ms, t: 0, kind: 'play' }; this.playing = true; this._kick();
    return this;
  };
  proto.pause = function () { this.tween = null; this.playing = false; return this; };
  proto.reset = function () {
    if (this.dead) return this;
    var had = this.p;
    this._resetState(); this._dirty = true; this._announce(true);
    if (had !== 0) this._emit({ type: 'progress', p: 0 });
    this._kick();
    return this;
  };
  proto.getState = function () {
    var m = MODES[this.mode];
    var st = {
      mode: this.mode, progress: this.p, mountainHeight: 0, quakeLevel: this.qLevel, volcano: !!this.volcano, gap: 0, stress: this.stress,
      gentle: this.gentle, playing: this.playing, caption: this.capText, quakes: this.nQuakes, shake: Math.sqrt(this.shakeX * this.shakeX + this.shakeY * this.shakeY),
      shakePeak: this.shakePeak, reduceMotion: this._reduce(), milestones: Object.keys(this.ms), touched: this.touched, hint: this.hintOn
    };
    var ex = m && m.state ? m.state(this) : null, k;
    if (ex) for (k in ex) if (Object.prototype.hasOwnProperty.call(ex, k)) st[k] = ex[k];
    return st;
  };
  proto.resize = function () {
    var c = this.canvas;
    if (this.dead) return this;
    var w = c.clientWidth || 0, h = c.clientHeight || 0;
    if (!w || !h) { var r = c.getBoundingClientRect(); w = r.width; h = r.height; }
    if (!w || !h) { this.w = this.h = 0; return this; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2), bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (!c.style.width && !c.style.height && c.clientWidth === c.width) { c.style.width = w + 'px'; c.style.height = h + 'px'; }
    if (c.width !== bw) c.width = bw;
    if (c.height !== bh) c.height = bh;
    this.w = w; this.h = h; this.dpr = bw / w; this._dirty = true;
    this._kick();
    return this;
  };
  proto.destroy = function () {
    if (this.dead) return;
    this.dead = true;
    var c = this.canvas, h = this._h;
    if (this._raf) cancelAnimationFrame(this._raf);
    c.removeEventListener('pointerdown', h.down); c.removeEventListener('pointermove', h.move); c.removeEventListener('pointerup', h.up);
    c.removeEventListener('pointercancel', h.up); c.removeEventListener('keydown', h.key); c.removeEventListener('focus', h.focus);
    c.removeEventListener('blur', h.blur); c.removeEventListener('contextmenu', h.ctx);
    if (this._ro) this._ro.disconnect();
    if (this._prevRole === null) c.removeAttribute('role'); else c.setAttribute('role', this._prevRole);
    if (this._prevLabel === null) c.removeAttribute('aria-label'); else c.setAttribute('aria-label', this._prevLabel);
    this._ls.length = 0; this.parts.length = 0; this.tween = null; this.drag = null;
  };

  /* ---------- internals: state changes ---------- */
  proto._reduce = function () {
    try {
      if (FC.settings && FC.settings.S && FC.settings.S.reduceMotion) return true;
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  };
  proto.lw = function (px) { return px / this.s; };
  proto._setP = function (p, user) {
    p = clamp(+p || 0, 0, 1);
    var old = this.p;
    if (Math.abs(p - old) < 1e-6) return;
    this.p = p; this._dirty = true;
    if (p > 0.004 || user) this.hintOn = false;
    var m = MODES[this.mode];
    if (m.onProgress) m.onProgress(this, old, p, !!user);
    this._emit({ type: 'progress', p: this.p });
    this._kick();
  };
  proto._milestone = function (id) {
    if (this.ms[id]) return;
    this.ms[id] = true;
    this._emit({ type: 'milestone', id: id });
    this._sound('chime', 0.8);
  };
  proto._quake = function (size) {
    size = clamp(size, 0, 1);
    this.qImp = Math.max(this.qImp * Math.exp(-this.qT * 3), size); this.qT = 0; this.shakePeak = 0; this.nQuakes++;
    this.badgeT = 0;
    this._emit({ type: 'quake', size: size });
    this._kick();
  };
  proto._sound = function (name, g) {
    try {
      if (FC.audio && typeof FC.audio.play === 'function') FC.audio.play(name, { gain: (this.gentle ? 0.4 : 0.8) * (g == null ? 1 : g) });
    } catch (e) { logErr('CrossSection sound failed: ' + (e && e.message)); }
  };
  proto._spawn = function (o) {
    if (this.parts.length >= 140) return;
    o.age = 0; o.vx = o.vx || 0; o.vy = o.vy || 0; o.ay = o.ay || 0; o.ax = o.ax || 0; o.rot = o.rot || 0; o.vr = o.vr || 0;
    this.parts.push(o);
  };
  proto._announce = function (force) {
    var m = MODES[this.mode], txt = (m.aria ? m.aria(this) : '') + (this.capText ? ' ' + String(this.capText).replace(/[.!?\s]+$/, '') + '.' : '');
    txt = 'Slice of the Earth. ' + txt;
    if (force || txt !== this._lastAria) { this.canvas.setAttribute('aria-label', txt); this._lastAria = txt; }
  };
  proto._nudge = function (d) {
    var m = MODES[this.mode], to = clamp(this.p + d, 0, 1);
    this.tween = { from: this.p, to: to, ms: 380, t: 0, kind: 'nudge' }; this.playing = false; this._kick();
  };

  /* ---------- input ---------- */
  proto._pt = function (e) {
    var r = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (this.w / (r.width || this.w || 1)), y: (e.clientY - r.top) * (this.h / (r.height || this.h || 1)) };
  };
  proto._scr = function (x, y) { return { x: this.ox + this.s * x, y: this.oy + this.s * y }; };
  proto._handleSize = function () { return Math.max(1, 76 / (79 * this.s)); };   // design units per glove unit so it is at least ~76 px wide
  proto._hitHandle = function (px, py) {
    var m = MODES[this.mode], hs = m.handles ? m.handles(this) : [], i, best = null, bd = 1e9, rad = Math.max(40, 30 * this._handleSize() * this.s * 1.2);
    for (i = 0; i < hs.length; i++) {
      var q = this._scr(hs[i].x, hs[i].y), d = Math.hypot(q.x - px, q.y - py);
      if (d < rad && d < bd) { bd = d; best = hs[i]; }
    }
    return best;
  };
  proto._resetHit = function (px, py) {
    if (!this.showReset) return false;
    var c = this._resetPos();
    return Math.hypot(px - c.x, py - c.y) <= 40;
  };
  proto._resetPos = function () { return { x: 18 + 34, y: this.h - 18 - 34 }; };
  proto._onDown = function (e) {
    if (this.dead || this.drag) return;
    if (e.pointerType === 'mouse' && e.button > 0) return;
    var q = this._pt(e), m = MODES[this.mode];
    if (e.cancelable) e.preventDefault();
    try { this.canvas.focus({ preventScroll: true }); } catch (err) { /* old browsers: focus() takes no options */ }
    if (this._resetHit(q.x, q.y)) { this.resetDown = true; this.drag = { id: e.pointerId, reset: true }; this._dirty = true; try { this.canvas.setPointerCapture(e.pointerId); } catch (e2) { /* capture is optional */ } return; }
    var h = this._hitHandle(q.x, q.y), hs = m.handles ? m.handles(this) : [];
    if (!h && hs.length) {
      if (hs.length === 1) h = hs[0];
      else h = q.x < this.ox + this.s * XC ? hs[0] : hs[1];
    }
    if (!h) return;
    this.pause();
    this.drag = { id: e.pointerId, hid: h.id, dir: h.dir, vdir: h.vdir || 0, lx: q.x, ly: q.y, x0: q.x, y0: q.y, t0: performance.now(), moved: 0 };
    this.touched = true; this.hintOn = false; this._dirty = true;
    try { this.canvas.setPointerCapture(e.pointerId); } catch (e3) { /* capture is optional */ }
    this.canvas.style.cursor = 'grabbing';
    this._kick();
  };
  proto._onMove = function (e) {
    if (this.dead) return;
    var q = this._pt(e), d = this.drag, m = MODES[this.mode];
    if (!d) {
      if (e.pointerType === 'mouse') this.canvas.style.cursor = (this._hitHandle(q.x, q.y) || this._resetHit(q.x, q.y)) ? 'grab' : 'default';
      return;
    }
    if (d.id !== e.pointerId || d.reset) return;
    var dx = (q.x - d.lx) / this.s, dy = (q.y - d.ly) / this.s;
    d.lx = q.x; d.ly = q.y; d.moved += Math.abs(q.x - d.x0) + Math.abs(q.y - d.y0) > 6 ? 1 : 0;
    this._setP(this.p + (d.dir * dx + d.vdir * dy) / m.travel, true);
    if (e.cancelable) e.preventDefault();
  };
  proto._onUp = function (e) {
    var d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null; this._dirty = true;
    try { this.canvas.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
    this.canvas.style.cursor = 'default';
    if (d.reset) {
      this.resetDown = false;
      var q = this._pt(e);
      if (e.type === 'pointerup' && this._resetHit(q.x, q.y)) this.reset();
      return;
    }
    if (e.type === 'pointerup' && !d.moved && Math.hypot(d.lx - d.x0, d.ly - d.y0) < 8 && performance.now() - d.t0 < 600) {
      var m = MODES[this.mode];
      this._nudge(m.tapStep || 0.1);
    }
  };
  proto._onKey = function (e) {
    var k = e.key, st = e.shiftKey ? 0.2 : 0.05, used = true;
    if (k === 'ArrowRight' || k === 'ArrowUp') { this.pause(); this.touched = true; this._setP(this.p + st, true); }
    else if (k === 'ArrowLeft' || k === 'ArrowDown') { this.pause(); this.touched = true; this._setP(this.p - st, true); }
    else if (k === ' ' || k === 'Spacebar' || k === 'Enter') { if (this.playing) this.pause(); else this.play(3500); this.touched = true; }
    else if (k === 'Home') { this.pause(); this._setP(0, true); }
    else if (k === 'End') { this.pause(); this._setP(1, true); }
    else if (k === 'Escape' || k === 'r' || k === 'R') this.reset();
    else used = false;
    if (used) e.preventDefault();
  };

  /* ---------- time ---------- */
  proto._kick = function () { if (!this._raf && !this.dead) this._raf = requestAnimationFrame(this._loop); };
  proto._busy = function () {
    return !!(this.drag || this.tween || this.qLevel > 0.004 || this.qImp > 0.004 || this.parts.length || this.badgeT < 2.6 || this._dirty);
  };
  proto._frame = function (ts) {
    if (this.dead) return;
    var dt = this._lastTs ? Math.min(0.05, Math.max(0, (ts - this._lastTs) / 1000)) : 0.016;
    this._lastTs = ts;
    var rm = this._reduce();
    this._step(dt, rm);
    var busy = this._busy();
    if (busy || (!rm && ts - this._lastDraw >= 30)) { this._lastDraw = ts; this._draw(); this._dirty = false; }
    this._kick();
  };
  proto._step = function (dt, rm) {
    var m = MODES[this.mode], i;
    this.t += dt; this.qT += dt; this.rm = rm;
    if (this.capT < 99) this.capT += dt;
    if (this.badgeT < 99) this.badgeT += dt;
    // progress tween (play or nudge)
    if (this.tween) {
      var tw = this.tween; tw.t += dt * 1000;
      var k = clamp(tw.t / tw.ms, 0, 1);
      this._setP(lerp(tw.from, tw.to, easeIO(k)), false);
      if (k >= 1) { this.tween = null; this.playing = false; }
    }
    // how fast the child is pushing (per second)
    var inst = Math.abs(this.p - this._prevP) / Math.max(dt, 0.001);
    this.moveSpeed = lerp(this.moveSpeed, Math.min(inst, 3), 1 - Math.exp(-dt * 8));
    this._prevP = this.p;
    if (this.moveSpeed < 0.01) this.moveSpeed = 0;
    // grinding sound while the plates move
    if (this.moveSpeed > 0.12 && this.t - this.lastRumble > 1.0 && this.mode !== 'rain') { this.lastRumble = this.t; this._sound('rumble', 1); }
    if (this.mode === 'rain' && this.moveSpeed > 0.15 && this.t - this.lastWhoosh > 1.6) { this.lastWhoosh = this.t; this._sound('whoosh', 0.7); }
    // quakes and shaking
    this.qTrem = 0;
    if (m.step) m.step(this, dt);
    var decay = this.gentle ? 2.6 : 4.2;
    var imp = this.qImp * Math.exp(-this.qT * decay);
    if (imp < 0.005) imp = 0;
    this.qLevel = Math.max(imp, this.qTrem);
    var amp = rm ? 0 : this.qLevel * (this.gentle ? 3 : 10);
    this.shPhase += dt * TAU * (this.gentle ? 7 : 22);
    this.shakeX = amp * Math.sin(this.shPhase); this.shakeY = amp * 0.6 * Math.sin(this.shPhase * 1.31 + 1);
    var mag = Math.sqrt(this.shakeX * this.shakeX + this.shakeY * this.shakeY);
    if (amp > this.shakePeak) this.shakePeak = amp;
    if (mag > this.shakePeak) this.shakePeak = mag;
    // particles
    for (i = this.parts.length - 1; i >= 0; i--) {
      var q = this.parts[i]; q.age += dt;
      if (q.age >= q.ttl) { this.parts.splice(i, 1); continue; }
      q.vx += q.ax * dt; q.vy += q.ay * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
      if (q.kill && q.kill(q, this)) this.parts.splice(i, 1);
    }
    // mantle bubbles drift up slowly
    if (!rm) {
      for (i = 0; i < this.bubbles.length; i++) {
        var b = this.bubbles[i]; b.y -= b.v * dt;
        if (b.y < 126) { b.y = this.vy1 + 20 + Math.random() * 60; b.x = this.vx0 + Math.random() * (this.vx1 - this.vx0); }
      }
      for (i = 0; i < this.clouds.length; i++) {
        var c = this.clouds[i]; c.x += c.v * dt;
        if (c.x > this.vx1 + 90) c.x = this.vx0 - 90;
      }
    }
    // caption text (and its pop-in)
    var txt = m.caption ? m.caption(this) : '';
    if (txt !== this.capText) {
      this.capText = txt; this.capT = 0;
      if (txt) this._emit({ type: 'caption', text: txt });
      this._announce(false);
    }
  };

  /* ---------- drawing ---------- */
  proto._layout = function () {
    var cam = MODES[this.mode].cam, vh = cam[1] - cam[0];
    this.s = Math.min(this.w / DW, this.h / vh);
    this.ox = (this.w - DW * this.s) / 2;
    this.oy = (this.h - vh * this.s) / 2 - cam[0] * this.s;
    this.vx0 = -this.ox / this.s; this.vx1 = (this.w - this.ox) / this.s;
    this.vy0 = -this.oy / this.s; this.vy1 = (this.h - this.oy) / this.s;
  };
  proto._draw = function () {
    if (!this.w || !this.h) return;
    var ctx = this.ctx, m = MODES[this.mode], P = this.P;
    this.rm = this._reduce();
    this._layout();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.save();
    ctx.translate(this.shakeX, this.shakeY);
    ctx.translate(this.ox, this.oy); ctx.scale(this.s, this.s);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    this._drawSky(ctx);
    this._drawMantle(ctx, m.mantleTop == null ? 60 : m.mantleTop);
    m.draw(this, ctx);
    this._drawParts(ctx);
    this._drawHandles(ctx);
    ctx.restore();
    this._drawHud(ctx);
  };
  proto._drawSky = function (ctx) {
    var P = this.P, L = this.lw(3), cam = MODES[this.mode].cam;
    var g = ctx.createLinearGradient(0, this.vy0, 0, 0);
    g.addColorStop(0, P.skyTop); g.addColorStop(1, P.skyLow);
    ctx.fillStyle = g; ctx.fillRect(this.vx0 - 60, this.vy0 - 60, this.vx1 - this.vx0 + 120, -this.vy0 + 80 + 60);
    var sx = Math.min(this.vx1 - 120, 870), sy = cam[0] + 105;
    drawSun(ctx, sx, sy, 46, this.t, P, L, this.rm);
    for (var i = 0; i < this.clouds.length; i++) {
      var c = this.clouds[i];
      drawCloud(ctx, c.x, cam[0] + 70 + (c.y + 230) * 1.6 + 40, c.s, P, L, '#ffffff', this.rm);
    }
  };
  proto._drawMantle = function (ctx, top) {
    var P = this.P, L = this.lw(2.4), i;
    var g = ctx.createLinearGradient(0, top, 0, Math.max(this.vy1, top + 200));
    g.addColorStop(0, P.mantleTop); g.addColorStop(1, P.mantleBot);
    ctx.fillStyle = g; ctx.fillRect(this.vx0 - 60, top, this.vx1 - this.vx0 + 120, this.vy1 - top + 80);
    for (i = 0; i < this.bubbles.length; i++) {
      var b = this.bubbles[i];
      if (b.y < 126 || b.y > this.vy1 + 30) continue;
      var bx = b.x + (this.rm ? 0 : Math.sin(this.t * 0.8 + b.ph) * 6);
      ctx.beginPath(); ctx.arc(bx, b.y, b.r, 0, TAU); ctx.fillStyle = 'rgba(255,236,170,0.75)'; ctx.fill();
      ctx.lineWidth = L; ctx.strokeStyle = 'rgba(47,45,61,0.5)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(bx - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.22, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
    }
  };
  proto._drawParts = function (ctx) {
    var P = this.P, L = this.lw(2.4), i, q, k, a, r;
    for (i = 0; i < this.parts.length; i++) {
      q = this.parts[i]; k = q.age / q.ttl; a = 1 - k; r = lerp(q.r0 || 4, q.r1 || q.r0 || 4, k);
      if (q.k === 'puff' || q.k === 'dust') {
        ctx.globalAlpha = clamp(a * 1.4, 0, 1) * (q.k === 'dust' ? 0.8 : 0.95);
        ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU);
        fillStroke(ctx, q.c || (q.k === 'dust' ? '#f3e3c4' : '#ffffff'), P.ink, L);
      } else if (q.k === 'lava') {
        ctx.globalAlpha = clamp(a * 2, 0, 1);
        ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); fillStroke(ctx, P.lava, P.ink, L);
      } else if (q.k === 'spark') {
        ctx.globalAlpha = clamp(a * 1.6, 0, 1);
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.beginPath();
        for (var j = 0; j < 8; j++) { var rr = j % 2 ? r * 0.4 : r; ctx.lineTo(Math.cos(j * Math.PI / 4) * rr, Math.sin(j * Math.PI / 4) * rr); }
        ctx.closePath(); fillStroke(ctx, this.gentle ? '#ffd870' : '#ffe14d', P.ink, L); ctx.restore();
      } else if (q.k === 'drop') {
        ctx.globalAlpha = clamp(a * 3, 0, 1) * 0.95;
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
        ctx.beginPath(); ctx.moveTo(0, -r * 1.6); ctx.quadraticCurveTo(r, 0, 0, r); ctx.quadraticCurveTo(-r, 0, 0, -r * 1.6); ctx.closePath();
        fillStroke(ctx, '#7fc8f5', P.ink, L * 0.8); ctx.restore();
      } else if (q.k === 'bub') {
        ctx.globalAlpha = clamp(a * 2, 0, 1) * 0.9;
        ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); fillStroke(ctx, 'rgba(255,255,255,0.7)', P.ink, L * 0.8);
      } else if (q.k === 'ring') {
        ctx.globalAlpha = clamp(a * 1.5, 0, 1);
        ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.lineWidth = L * 1.4; ctx.strokeStyle = q.c || P.ink; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  };
  proto._drawHandles = function (ctx) {
    var m = MODES[this.mode], hs = m.handles ? m.handles(this) : [], i, h, P = this.P, L = this.lw(3);
    var k = this._handleSize() * 1.0, col = P.move[m.moveKey] || P.grape, press;
    for (i = 0; i < hs.length; i++) {
      h = hs[i]; press = this.drag && this.drag.hid === h.id;
      if (h.kind === 'peak') { m.drawPeakHandle && m.drawPeakHandle(this, ctx, h, press, k); continue; }
      var pulse = this.hintOn && !this.rm ? (Math.sin(this.t * 4) + 1) / 2 : 0, kk = k * (press ? 1.12 : 1 + pulse * 0.06);
      if (this.hintOn) {
        ctx.beginPath(); ctx.arc(h.x, h.y - 6 * kk, (34 + pulse * 18) * kk, 0, TAU);
        ctx.lineWidth = L * 1.3; ctx.strokeStyle = alpha(col, 0.35 + 0.4 * (1 - pulse)); ctx.stroke();
      }
      drawGlove(ctx, h.x, h.y, h.dir, kk, col, P, L, press);
    }
  };
  proto._drawHud = function (ctx) {
    var P = this.P, m = MODES[this.mode], w = this.w, h = this.h;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (m.hud) m.hud(this, ctx);
    // caption
    var txt = this.capText;
    if (txt) {
      var size = clamp(w * 0.07, 26, 48), k = clamp(this.capT / 0.3, 0, 1), sc = k < 1 ? easeOutBack(k) : 1;
      ctx.save(); ctx.translate(w / 2, 24 + size * 0.62); ctx.scale(sc, sc);
      ctx.font = '800 ' + size + 'px ' + P.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = size * 0.3; ctx.strokeStyle = '#ffffff'; ctx.strokeText(txt, 0, 0);
      ctx.fillStyle = P.ink; ctx.fillText(txt, 0, 0);
      ctx.restore();
    }
    // quake badge when motion is reduced (a visible, still indicator)
    if (this.rm && this.badgeT < 2.6) {
      ctx.save(); ctx.translate(24 + 80, 24 + 22);
      ctx.beginPath(); rrect(ctx, -80, -22, 160, 44, 22); fillStroke(ctx, '#fff3c4', P.ink, 3);
      ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(-50, -10); ctx.lineTo(-40, 10); ctx.lineTo(-30, -10); ctx.lineTo(-20, 0);
      ctx.lineWidth = 3.5; ctx.strokeStyle = P.ink; ctx.stroke();
      ctx.font = '800 20px ' + P.font; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = P.ink; ctx.fillText('Quake!', -10, 1);
      ctx.restore();
    }
    // reset button
    if (this.showReset) {
      var c = this._resetPos(), idle = this.p === 0 && !this.volcano && !this.nQuakes && !Object.keys(this.ms).length;
      ctx.save(); ctx.translate(c.x, c.y + (this.resetDown ? 3 : 0)); ctx.globalAlpha = idle ? 0.7 : 1;
      ctx.beginPath(); ctx.arc(0, this.resetDown ? 1 : 4, 34, 0, TAU); ctx.fillStyle = P.ink; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); fillStroke(ctx, P.paper, P.ink, 3);
      ctx.beginPath(); ctx.arc(0, 0, 14, Math.PI * 0.15, Math.PI * 1.65, false);
      ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.strokeStyle = P.ink; ctx.stroke();
      ctx.beginPath(); var ax = Math.cos(Math.PI * 1.65) * 14, ay = Math.sin(Math.PI * 1.65) * 14;
      ctx.moveTo(ax - 8, ay - 7); ctx.lineTo(ax + 3, ay - 6); ctx.lineTo(ax + 4, ay + 7); ctx.closePath(); ctx.fillStyle = P.ink; ctx.fill();
      ctx.restore();
    }
    if (this.focused) {
      ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = P.grape; ctx.beginPath(); rrect(ctx, 3, 3, w - 6, h - 6, 16); ctx.stroke(); ctx.restore();
    }
  };

  CrossSection.MODES = MODE_LIST.slice();
  CrossSection.version = '1.0.0';
  CrossSection._modes = MODES;       // for tests and for adding modes
  FC.CrossSection = CrossSection;
})();
