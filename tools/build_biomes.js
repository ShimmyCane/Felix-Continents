#!/usr/bin/env node
/* tools/build_biomes.js  (dev-time only: the page never loads this file; it writes NOTHING)
 *
 * A LIBRARY. tools/build_climate.js requires it for the biome outline step: a 0.5 degree grid of biome ids (720 x 360, row 0 = north)
 * -> smooth, slightly overlapping polygons for the globe: a blurred mask per biome, upsampled, "which biome is strongest here",
 * one crisp mask per biome, vectorised with d3-contour, cut at lon +-180, simplified, rounded, rings clockwise (d3-geo convention).
 * The output is FC.data.biomes.shapes in js/data/climate.js (built by tools/build_climate.js; see tools/README.md).
 *
 * The earlier build from Koppen-Geiger climate data (js/data/biomes.js, licence unclear) was removed. This file no longer reads
 * any climate data and has no command line.
 *
 * Dev-time packages (not in the repo): d3-contour, d3-geo, d3-array, polygon-clipping, @mapbox/geojson-rewind.
 * Find them through FC_TOOLS_DIR (the folder that holds node_modules), as build_climate.js does.
 */
'use strict';
const fs = require('fs');
const path = require('path');


/* Biome ids in draw order (bottom first). The same order is used by build_climate.js and by FC.data.climate. */
const BIOME_ORDER = ['ice', 'tundra', 'taiga', 'forest', 'rainforest', 'grass', 'desert'];

/* =====================================================================================================
 * Tuning (every number has a visible effect; change, rebuild, look at the contact sheet).
 * ===================================================================================================== */
const TUNE = {};
(process.env.FC_TUNE || '').split(',').forEach(kv => { const m = kv.split('='); if (m.length === 2) TUNE[m[0].trim()] = parseFloat(m[1]); });   // experiments: FC_TUNE="OUTSET_T=0.25,SIMPLIFY_DEG=0.04"
const tune = (name, v) => (name in TUNE ? TUNE[name] : v);
const W = 720, H = 360, CELL = 0.5;      // the Koppen grid: 0.5 degree cells, row 0 = north (lat 89.75), column 0 = lon -179.75
const GROW_SEA_CELLS = tune('GROW_SEA_CELLS', 2);                // grow the grid this many cells over the open sea (coast and island gaps)
const BLUR_SIGMA = tune('BLUR_SIGMA', 1.0);                  // cells (0.5 degree): softness of the biome fields. Bigger = calmer, bigger shapes
const UP = tune('UP', 4);                            // label raster = 4x the grid (0.125 degree sub-cells)
const EDGE_BLUR = tune('EDGE_BLUR', 1.0);                   // sub-cells: blur on each crisp mask before the contour
const OUTSET_T = tune('OUTSET_T', 0.25);                   // contour level of that mask. 0.5 = exact edge; lower pushes each polygon out (0.25: ~0.085 degrees) so neighbours overlap and no gap shows
const SIMPLIFY_DEG = tune('SIMPLIFY_DEG', 0.04);               // Douglas-Peucker tolerance, degrees of arc (keep it well below the overlap, see OUTSET_T)
const ROUND_DEG = tune('ROUND_DEG', 0.05);                  // coordinates are rounded to this
const MAX_EDGE_DEG = tune('MAX_EDGE_DEG', 4);                  // no edge longer than this (d3-geo draws edges as great-circle arcs); meridian and pole edges excepted
const MIN_AREA_DEG2 = tune('MIN_AREA_DEG2', 0.3);               // drop rings smaller than this (square degrees): noise
const MARGIN_CELLS = tune('MARGIN_CELLS', 4);                  // wrap-around margin so the cut at +-180 is exact and both sides match
const OCEAN_SEED = [0, -150];           // [lat, lon] of a cell known to be open Pacific (flood fill start for "ocean")

/* ===================================================================================================== */

const TOOLS_DIRS = [process.env.FC_TOOLS_DIR, path.join(__dirname, 'node_modules'), path.join(__dirname, '..', 'node_modules')].filter(Boolean);
function need(name) {
  for (const dir of TOOLS_DIRS) {
    let file;
    try { file = require.resolve(name, { paths: [dir] }); } catch (e) { continue; }
    try { return require(file); } catch (e) {
      // old Node cannot require() an ES module: use the UMD build next to it
      const umd = path.join(path.dirname(file), name + '.min.js');
      if (fs.existsSync(umd)) return require(umd);
      throw e;
    }
  }
  throw new Error('Missing dev-time package "' + name + '". See "HOW TO RUN" at the top of tools/build_biomes.js (set FC_TOOLS_DIR).');
}

/* ---------- grid in, biome ids out ---------- */

/* 8-neighbour majority growth: every empty cell (inside `allow`, if given) that touches data takes the most
 * common neighbouring biome (side neighbours count 2, corners 1; ties go to the lower id). One pass = one cell. */
function growOnce(B, allow) {
  const next = B.slice();
  let changed = 0;
  const votes = new Float32Array(BIOME_ORDER.length + 1);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (B[i] !== 0 || (allow && !allow[i])) continue;
      votes.fill(0);
      let any = false;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy; if (yy < 0 || yy >= H) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const xx = (x + dx + W) % W;
          const v = B[yy * W + xx];
          if (v) { votes[v] += (dx && dy) ? 1 : 2; any = true; }
        }
      }
      if (!any) continue;
      let best = 1;
      for (let k = 2; k < votes.length; k++) if (votes[k] > votes[best]) best = k;
      next[i] = best; changed++;
    }
  }
  return { B: next, changed };
}

/* Which empty cells are open ocean (4-connected to the seed, wrapping in longitude)? The rest are lakes and inland seas. */
function floodOcean(B) {
  const ocean = new Uint8Array(W * H);
  const sx = Math.floor((OCEAN_SEED[1] + 180) / CELL), sy = H - 1 - Math.floor((OCEAN_SEED[0] + 90) / CELL);
  const stack = [sy * W + sx];
  if (B[stack[0]] !== 0) throw new Error('ocean seed is on land');
  ocean[stack[0]] = 1;
  while (stack.length) {
    const i = stack.pop(), x = i % W, y = (i - x) / W;
    const nb = [[(x + 1) % W, y], [(x + W - 1) % W, y], [x, y - 1], [x, y + 1]];
    for (const [nx, ny] of nb) {
      if (ny < 0 || ny >= H) continue;
      const j = ny * W + nx;
      if (B[j] === 0 && !ocean[j]) { ocean[j] = 1; stack.push(j); }
    }
  }
  return ocean;
}

function fillHolesAndGrow(B0) {
  let B = B0.slice();
  const ocean = floodOcean(B);
  const holes = new Uint8Array(W * H);
  let holeCells = 0;
  for (let i = 0; i < B.length; i++) if (B[i] === 0 && !ocean[i]) { holes[i] = 1; holeCells++; }
  // lakes and inland seas: fill completely (the layer clips to the land when it draws)
  for (let pass = 0; holeCells > 0; pass++) {
    const r = growOnce(B, holes);
    if (!r.changed) throw new Error('hole fill stuck with ' + holeCells + ' cells left');
    B = r.B; holeCells -= r.changed;
    if (pass > 2000) throw new Error('hole fill did not finish');
  }
  const afterHoles = B.slice();
  // coast and islands: grow outwards over the open sea
  let ring1 = null;
  for (let pass = 0; pass < GROW_SEA_CELLS; pass++) {
    B = growOnce(B, ocean).B;
    if (pass === 0) { ring1 = new Uint8Array(W * H); for (let i = 0; i < B.length; i++) ring1[i] = B[i] && !afterHoles[i] ? 1 : 0; }
  }
  return { B, afterHoles, ocean, ring1 };
}

/* ---------- soft fields, labels ---------- */

function gaussKernel(sigma) {
  const r = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)); s += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  return { k, r };
}

/* separable blur of a w*h Float32Array. x: 'wrap' (periodic) or 'clamp'; y always clamps (poles keep their value) */
function blur(src, w, h, sigma, xMode) {
  const { k, r } = gaussKernel(sigma);
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let d = -r; d <= r; d++) {
        let xx = x + d;
        if (xMode === 'wrap') xx = (xx % w + w) % w; else xx = xx < 0 ? 0 : xx >= w ? w - 1 : xx;
        s += k[d + r] * src[row + xx];
      }
      tmp[row + x] = s;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let d = -r; d <= r; d++) {
        let yy = y + d; yy = yy < 0 ? 0 : yy >= h ? h - 1 : yy;
        s += k[d + r] * tmp[yy * w + x];
      }
      out[y * w + x] = s;
    }
  }
  return out;
}

/* B (grid of ids, 0 = sea) -> label raster of the extended, upsampled grid.
 * Returns { L, ew, eh } with L[sy*ew+sx] in 0..7. Extended = MARGIN_CELLS extra columns each side (periodic). */
function buildLabels(B) {
  const n = BIOME_ORDER.length + 1;
  const fields = [];
  for (let b = 0; b < n; b++) {
    const m = new Float32Array(W * H);
    for (let i = 0; i < m.length; i++) m[i] = B[i] === b ? 1 : 0;
    fields.push(blur(m, W, H, BLUR_SIGMA, 'wrap'));
  }
  const ew = (W + 2 * MARGIN_CELLS) * UP, eh = H * UP;
  const L = new Uint8Array(ew * eh);
  // precompute x taps
  const x0 = new Int32Array(ew), x1 = new Int32Array(ew), tx = new Float32Array(ew);
  for (let sx = 0; sx < ew; sx++) {
    const fx = (sx + 0.5) / UP - MARGIN_CELLS - 0.5;           // continuous index in cell-centre space
    const i0 = Math.floor(fx); tx[sx] = fx - i0;
    x0[sx] = ((i0 % W) + W) % W; x1[sx] = (((i0 + 1) % W) + W) % W;
  }
  for (let sy = 0; sy < eh; sy++) {
    const fy = (sy + 0.5) / UP - 0.5;
    let j0 = Math.floor(fy); const ty = fy - j0;
    let j1 = j0 + 1;
    j0 = j0 < 0 ? 0 : j0 >= H ? H - 1 : j0; j1 = j1 < 0 ? 0 : j1 >= H ? H - 1 : j1;
    const r0 = j0 * W, r1 = j1 * W;
    for (let sx = 0; sx < ew; sx++) {
      const a = x0[sx], c = x1[sx], t = tx[sx];
      let best = 0, bv = -1;
      for (let b = 0; b < n; b++) {
        const f = fields[b];
        const v = (f[r0 + a] * (1 - t) + f[r0 + c] * t) * (1 - ty) + (f[r1 + a] * (1 - t) + f[r1 + c] * t) * ty;
        if (v > bv) { bv = v; best = b; }
      }
      L[sy * ew + sx] = best;
    }
  }
  return { L, ew, eh };
}

/* ---------- vectorise ---------- */

/* sub-cell grid coordinates (cell centre of sub-cell i is at i + 0.5) -> lon/lat degrees */
function gridToLonLat(gx, gy) {
  return [-180 + (gx / UP - MARGIN_CELLS) * CELL, 90 - (gy / UP) * CELL];
}

function contourBiome(lab, id) {
  const d3c = need('d3-contour');
  const { L, ew, eh } = lab;
  const mask = new Float32Array(ew * eh);
  for (let i = 0; i < mask.length; i++) mask[i] = L[i] === id ? 1 : 0;
  const soft = blur(mask, ew, eh, EDGE_BLUR, 'clamp');
  const mp = d3c.contours().size([ew, eh]).contour(soft, OUTSET_T);
  return mp.coordinates.map(poly => poly.map(ring => ring.map(p => gridToLonLat(p[0], p[1]))));
}

function clipToWorld(multi) {
  const pc = need('polygon-clipping');
  if (!multi.length) return [];
  return pc.intersection(multi, [[[-180, -90], [180, -90], [180, 90], [-180, 90], [-180, -90]]]);
}

const EPS = 1e-9;
const onBorder = p => (Math.abs(Math.abs(p[0]) - 180) < EPS ? 1 : 0) | (Math.abs(Math.abs(p[1]) - 90) < EPS ? 2 : 0);

/* distance (degrees of arc, longitude scaled by cos(lat) of the chord's middle) from p to the chord a-b */
function chordDist(p, a, b) {
  const k = Math.max(0.15, Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180));
  const ax = a[0] * k, ay = a[1], bx = b[0] * k, by = b[1], px = p[0] * k, py = p[1];
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function douglasPeucker(pts, tol) {          // open polyline; returns the kept points (ends always kept)
  const n = pts.length;
  if (n < 3) return pts.slice();
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let md = -1, mi = -1;
    for (let i = s + 1; i < e; i++) { const d = chordDist(pts[i], pts[s], pts[e]); if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; stack.push([s, mi], [mi, e]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/* Simplify one closed ring (first point repeated at the end). Points where the ring touches the date line (lon +-180)
 * or a pole (lat +-90) and then leaves it are anchors that always stay, so the cut stays exact. */
function simplifyRing(ring, tol) {
  const pts = ring.slice(0, -1);
  const n = pts.length;
  const bd = pts.map(onBorder);
  const anchors = [];
  for (let i = 0; i < n; i++) {
    if (!bd[i]) continue;
    const pb = bd[(i + n - 1) % n], nb = bd[(i + 1) % n];
    const interiorOfRun = ((bd[i] & pb & nb) !== 0);        // same border on both sides: a straight run, middle point can go
    if (!interiorOfRun) anchors.push(i);
  }
  if (anchors.length < 2) {                                 // no border: anchor on the first point and the farthest one
    let far = 0, fd = -1;
    for (let i = 1; i < n; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
    anchors.length = 0; anchors.push(0, far);
  }
  const out = [];
  for (let a = 0; a < anchors.length; a++) {
    const s = anchors[a], e = anchors[(a + 1) % anchors.length];
    const seg = [];
    for (let i = s; ; i = (i + 1) % n) { seg.push(pts[i]); if (i === e && seg.length > 1) break; if (seg.length > n + 1) break; }
    const simp = douglasPeucker(seg, tol);
    for (let i = 0; i < simp.length - 1; i++) out.push(simp[i]);
  }
  return out;
}

/* insert points into edges longer than MAX_EDGE_DEG (not along a meridian border or the pole line) */
function densify(ring) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    out.push(a);
    const alongBorder = (Math.abs(a[0] - b[0]) < EPS && Math.abs(Math.abs(a[0]) - 180) < EPS) || (Math.abs(a[1] - b[1]) < EPS && Math.abs(Math.abs(a[1]) - 90) < EPS);
    if (alongBorder) continue;
    const k = Math.max(0.15, Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180));
    const len = Math.hypot((b[0] - a[0]) * k, b[1] - a[1]);
    const m = Math.ceil(len / MAX_EDGE_DEG);
    for (let j = 1; j < m; j++) out.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]);
  }
  return out;
}

const r2 = v => { const q = Math.round(v / ROUND_DEG); return q === 0 ? 0 : +(q * ROUND_DEG).toFixed(2); };

function ringArea(ring) {   // planar signed area (square degrees), positive = counter-clockwise (y up)
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return s / 2;
}

function roundRing(ring) {  // ring without the repeated closing point in, closed ring out (or null if degenerate)
  const out = [];
  for (const p of ring) {
    const q = [r2(p[0]), r2(p[1])];
    const last = out[out.length - 1];
    if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
  }
  while (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  if (out.length < 3) return null;
  out.push(out[0].slice());
  return out;
}

function simplifyMulti(multi) {
  const polys = [];
  for (const poly of multi) {
    const rings = [];
    poly.forEach((ring, idx) => {
      let r = simplifyRing(ring, SIMPLIFY_DEG);
      r = densify(r);
      r = roundRing(r);
      if (!r) return;
      // sliver or speck. A piece cut by the date line or touching a pole keeps a tiny floor only: its other half is on the far side
      const minArea = r.some(pt => onBorder(pt)) ? 0.02 : MIN_AREA_DEG2;
      if (Math.abs(ringArea(r)) < minArea) return;
      rings.push({ ring: r, hole: idx > 0 });
    });
    if (!rings.length || rings[0].hole) continue;             // exterior ring was dropped: drop the whole polygon
    polys.push(rings.map(o => o.ring));
  }
  return polys;
}

/* planar self-intersection test for one closed ring (O(n^2) with bounding-box culling) */
function ringCrosses(ring) {
  const n = ring.length - 1;
  const segs = [];
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[i + 1];
    segs.push([a[0], a[1], b[0], b[1], Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]);
  }
  const orient = (ax, ay, bx, by, cx, cy) => { const v = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); return v > 1e-12 ? 1 : v < -1e-12 ? -1 : 0; };
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const s = segs[i];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;                  // first and last edge share the closing point
      const t = segs[j];
      if (t[4] > s[5] || t[5] < s[4] || t[6] > s[7] || t[7] < s[6]) continue;
      const o1 = orient(s[0], s[1], s[2], s[3], t[0], t[1]), o2 = orient(s[0], s[1], s[2], s[3], t[2], t[3]);
      const o3 = orient(t[0], t[1], t[2], t[3], s[0], s[1]), o4 = orient(t[0], t[1], t[2], t[3], s[2], s[3]);
      if (o1 * o2 < 0 && o3 * o4 < 0) hits++;                // proper crossing (touching points are left alone)
    }
  }
  return hits;
}

/* ---------- rasterise polygons to check coverage ---------- */

/* Paints polygons (later wins) into a w*h Uint8Array over lon/lat with the given step (degrees). Cell centres. Even-odd. */
function paint(features, step) {
  const w = Math.round(360 / step), h = Math.round(180 / step);
  const img = new Uint8Array(w * h);
  features.forEach((feat, fi) => {
    const id = fi + 1;
    for (const poly of feat.coordinates) {
      const edges = [];
      let minY = 1e9, maxY = -1e9;
      for (const ring of poly) {
        for (let i = 0; i < ring.length - 1; i++) {
          const a = ring[i], b = ring[i + 1];
          if (a[1] === b[1]) continue;
          edges.push(a[1] < b[1] ? [a[0], a[1], b[0], b[1]] : [b[0], b[1], a[0], a[1]]);
          minY = Math.min(minY, a[1], b[1]); maxY = Math.max(maxY, a[1], b[1]);
        }
      }
      const rowLo = Math.max(0, Math.floor((90 - maxY) / step - 0.5)), rowHi = Math.min(h - 1, Math.ceil((90 - minY) / step - 0.5));
      for (let row = rowLo; row <= rowHi; row++) {
        const lat = 90 - (row + 0.5) * step;
        const xs = [];
        for (const e of edges) if (lat >= e[1] && lat < e[3]) xs.push(e[0] + (lat - e[1]) / (e[3] - e[1]) * (e[2] - e[0]));
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const c0 = Math.max(0, Math.ceil((xs[k] + 180) / step - 0.5)), c1 = Math.min(w - 1, Math.floor((xs[k + 1] + 180) / step - 0.5));
          for (let c = c0; c <= c1; c++) img[row * w + c] = id;
        }
      }
    }
  });
  return { img, w, h };
}

module.exports = { BIOME_ORDER, W, H, CELL, fillHolesAndGrow, growOnce, floodOcean, buildLabels, contourBiome, clipToWorld, simplifyMulti, simplifyRing, densify, ringArea, ringCrosses, paint };
