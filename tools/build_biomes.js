#!/usr/bin/env node
/* tools/build_biomes.js  (dev-time only: the page never loads this file)
 *
 * Builds js/data/biomes.js: a simple world biome map for children (FC.data.biomes, docs/architecture.md 5.4).
 *
 * HOW TO RUN (from any folder; nothing is installed inside the repo):
 *   1. mkdir /some/scratch && cd /some/scratch && npm init -y
 *      npm install koppen-climate-lookup@2.0.0 d3-contour d3-geo d3-array @mapbox/geojson-rewind polygon-clipping
 *   2. FC_TOOLS_DIR=/some/scratch node tools/build_biomes.js
 *      (FC_TOOLS_DIR is the folder that holds node_modules. Needs Node 22+, or any Node that can load d3-contour.)
 *
 * SOURCE AND LICENCE
 *   Data: Koppen-Geiger climate classes, 0.5 degree grid, land cells only (92,416 cells), period 1986-2010,
 *   Kottek et al. 2006 / Rubel et al. 2017, "World Maps of Koppen-Geiger climate classification"
 *   (koeppen-geiger.vu-wien.ac.at). We read the grid from the npm package koppen-climate-lookup 2.0.0
 *   (code licence ISC, Andrei Gec; the package README asks users of the data to cite the two papers).
 *   The terms of the UPSTREAM data (the vu-wien site) could not be read when this was built, so meta.licenceStatus
 *   is 'unclear' and the owner must decide before this is committed. See the header of js/data/biomes.js.
 *   Build tools (dev-time only, never shipped): d3-contour, d3-geo, d3-array (ISC), @mapbox/geojson-rewind (ISC),
 *   polygon-clipping (MIT).
 *
 * WHAT IT DOES
 *   30 Koppen classes -> 7 biomes (table below) -> 720x360 grid of biome ids -> ice shelves south of 79 S become ice, fill lakes and inland seas, grow
 *   the grid 2 cells over the sea -> soft, organic outlines: a blurred mask per biome, upsampled 4x, "which biome
 *   is strongest here" -> one crisp mask per biome, lightly blurred, vectorised with d3-contour just below the
 *   0.5 level so neighbours overlap by about about 0.17 degrees (no hairline gaps) -> cut at lon +-180 -> simplify
 *   (Douglas-Peucker, 0.04 degrees) -> round to 0.05 -> exterior rings clockwise (d3-geo convention) ->
 *   checks (no inverted polygon, no self-crossing ring, every grid cell covered) -> write js/data/biomes.js.
 *
 * HONEST LIMITS (also written into the data file as meta.limits): this is CLIMATE, not land cover.
 */
'use strict';
const fs = require('fs');
const path = require('path');

/* =====================================================================================================
 * 1. EDIT HERE: which Koppen class becomes which biome.
 *    Biomes (draw order, bottom first): ice, tundra, taiga, forest, rainforest, grass, desert.
 *    Mountains are not a biome here (they are landmarks plus FC.theme.biomes.mountain).
 *    Koppen letters: 1st A tropical, B dry, C mild, D cold winter, E polar.
 *    2nd: W desert, S steppe, f wet all year, s dry summer, w dry winter, m monsoon.
 *    3rd: h hot, k cold (dry zones); a hot summer, b warm summer, c cool summer (1-3 months above 10 C), d very cold winter.
 * ===================================================================================================== */
const BIOME_ORDER = ['ice', 'tundra', 'taiga', 'forest', 'rainforest', 'grass', 'desert'];

const CLASS_TO_BIOME = {
  // E polar. EF: every month below 0 C, so ice caps and glaciers. Includes the tops of the highest mountains.
  EF: 'ice',
  // ET: warmest month 0 to 10 C, too cold for trees. Includes high mountain plateaus (Tibet, Andes, Rockies tops):
  // "high and cold, no trees" is true there too, so alpine areas honestly show as tundra.
  ET: 'tundra',

  // D cold winters. Cool short summers (c) and very cold winters (d) are the northern conifer woods: taiga.
  Dfc: 'taiga', Dfd: 'taiga', Dwc: 'taiga', Dwd: 'taiga', Dsc: 'taiga', Dsd: 'taiga',
  // D with a warm summer (a, b): broadleaf and mixed woods. (US Midwest and the Ukrainian steppe also land here: honest limit.)
  Dfa: 'forest', Dfb: 'forest', Dwa: 'forest', Dwb: 'forest', Dsa: 'forest', Dsb: 'forest',

  // C mild winters. Wet all year or dry summer or dry winter: all of them can grow woods, so forest.
  // (Mediterranean scrub and the Argentine pampas and the US Great Plains east of the dry line also land here: honest limit.)
  Cfa: 'forest', Cfb: 'forest', Csa: 'forest', Csb: 'forest', Cwa: 'forest', Cwb: 'forest',
  // Improvement on the starting table: the cool-summer C classes (c) sit at the tree line, like the D "c" classes,
  // and are the cold woods of Chile's south, Norway's coast and the Alaska panhandle: taiga. (Iceland, the Aleutians and
  // the Falklands are treeless but share this class: honest limit.)
  Cfc: 'taiga', Csc: 'taiga', Cwc: 'taiga',

  // A tropical (every month above 18 C). Wet all year (f) or monsoon (m): jungle. Dry season (s, w): savanna, grassy flatlands.
  Af: 'rainforest', Am: 'rainforest',
  As: 'grass', Aw: 'grass',

  // B dry. Real desert (W) is desert. Semi-arid steppe (S) is grassy flatland.
  BWh: 'desert', BWk: 'desert',
  BSh: 'grass', BSk: 'grass'
  // One exception, in classify(): dry (B) cells poleward of DRY_POLEWARD_LAT (60 degrees, in practice only Alaska's North Slope) are tundra.
};

/* =====================================================================================================
 * 2. Tuning (every number has a visible effect; change, rebuild, look at the contact sheet).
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
const POLAR_ICE_LAT = tune('POLAR_ICE_LAT', -79);                 // the Koppen grid calls ice shelves (Ross, Ronne) sea; south of this latitude there is no open sea, so it is all ice
const DRY_POLEWARD_LAT = tune('DRY_POLEWARD_LAT', 60);           // dry (B) cells poleward of this are tundra: Alaska's North Slope is "cold semi-arid" in Koppen but is Arctic tundra to a child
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

function loadKoppen() {
  const mod = need('koppen-climate-lookup');
  const Cls = mod.default || mod.KoppenLookup || mod;
  const inst = Cls.getInstance();
  const grid = inst && inst.grid;
  if (!(grid instanceof Map)) throw new Error('koppen-climate-lookup: the "grid" Map was not found (is it version 2.0.0?)');
  const cls = new Array(W * H).fill(null);
  let n = 0;
  for (const p of grid.values()) {
    const x = Math.floor((p.longitude + 180) / CELL), y = H - 1 - Math.floor((p.latitude + 90) / CELL);
    if (x < 0 || x >= W || y < 0 || y >= H) throw new Error('cell outside the grid: ' + JSON.stringify(p));
    cls[y * W + x] = p.koppenClass; n++;
  }
  return { cls, count: n };
}

function classify(cls) {
  const B = new Uint8Array(W * H);
  const unknown = {};
  const counts = {};
  for (let i = 0; i < cls.length; i++) {
    const c = cls[i];
    if (c === null) continue;
    const lat = 90 - (Math.floor(i / W) + 0.5) * CELL;
    const b = c[0] === 'B' && Math.abs(lat) >= DRY_POLEWARD_LAT ? 'tundra' : CLASS_TO_BIOME[c];
    if (!b) { unknown[c] = (unknown[c] || 0) + 1; continue; }
    const id = BIOME_ORDER.indexOf(b) + 1;
    if (!id) throw new Error('table maps ' + c + ' to unknown biome ' + b);
    B[i] = id;
    counts[c] = (counts[c] || 0) + 1;
  }
  if (Object.keys(unknown).length) throw new Error('classes missing from CLASS_TO_BIOME: ' + JSON.stringify(unknown));
  return { B, counts };
}

/* Ice shelves are "sea" in the Koppen grid, but for a child they are Antarctic ice: south of POLAR_ICE_LAT every empty cell is ice. */
function fillPolarIce(B) {
  const id = BIOME_ORDER.indexOf('ice') + 1;
  let n = 0;
  for (let y = 0; y < H; y++) {
    if (90 - (y + 0.5) * CELL >= POLAR_ICE_LAT) continue;
    for (let x = 0; x < W; x++) if (!B[y * W + x]) { B[y * W + x] = id; n++; }
  }
  return n;
}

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

/* ---------- main ---------- */

function build(log) {
  log = log || (() => {});
  const { cls, count } = loadKoppen();
  log('Koppen land cells read: ' + count);
  const { B: B0, counts } = classify(cls);
  log('polar ice-shelf cells filled with ice: ' + fillPolarIce(B0));
  const { B, afterHoles, ocean, ring1 } = fillHolesAndGrow(B0);
  const tally = a => { const t = new Array(BIOME_ORDER.length + 1).fill(0); for (const v of a) t[v]++; return t; };
  log('cells per biome, raw     : ' + JSON.stringify(tally(B0)));
  log('cells per biome, grown   : ' + JSON.stringify(tally(B)));

  const lab = buildLabels(B);
  const rd = need('@mapbox/geojson-rewind');
  const d3 = need('d3-geo');
  const features = [];
  const report = [];
  BIOME_ORDER.forEach((name, bi) => {
    const id = bi + 1;
    let multi = contourBiome(lab, id);
    const nRaw = multi.reduce((s, p) => s + p.reduce((q, r) => q + r.length, 0), 0);
    multi = clipToWorld(multi);
    multi = simplifyMulti(multi);
    const geom = rd({ type: 'MultiPolygon', coordinates: multi }, true);
    const feat = { type: 'Feature', properties: { biome: name }, geometry: geom };
    features.push(feat);
    const verts = multi.reduce((s, p) => s + p.reduce((q, r) => q + r.length, 0), 0);
    const rings = multi.reduce((s, p) => s + p.length, 0);
    let crossings = 0, inverted = 0, maxPoly = 0;
    geom.coordinates.forEach(poly => {
      poly.forEach(r => { crossings += ringCrosses(r); });
      const a = d3.geoArea({ type: 'Polygon', coordinates: poly });
      if (a > 2 * Math.PI) inverted++;
      maxPoly = Math.max(maxPoly, a);
    });
    report.push({ biome: name, polygons: multi.length, rings, vertsRaw: nRaw, verts, area: d3.geoArea(feat), maxPolyArea: maxPoly, crossings, inverted });
  });

  // expected area from the grid itself (steradians): sum over cells of cos(lat) * dLon * dLat
  const exp = new Array(BIOME_ORDER.length + 1).fill(0);
  for (let y = 0; y < H; y++) {
    const lat = (90 - (y + 0.5) * CELL) * Math.PI / 180;
    const a = Math.cos(lat) * (CELL * Math.PI / 180) * (CELL * Math.PI / 180);
    for (let x = 0; x < W; x++) exp[B[y * W + x]] += a;
  }
  report.forEach((r, i) => { r.expectedArea = exp[i + 1]; });

  // coverage: every land cell (and filled lake cell) must be covered at its centre and four corners (a little inside);
  // the first ring grown over the sea should be covered at its centre; the outer rim is spill and may be missed
  const coords = features.map(f => ({ coordinates: f.geometry.coordinates }));
  const step = 0.125;
  const { img, w } = paint(coords, step);
  const at = (lon, lat) => img[Math.floor((90 - lat) / step) * w + Math.min(w - 1, Math.floor((lon + 180) / step))];
  const cov = { landCells: 0, landCovered: 0, landSame: 0, ring1Cells: 0, ring1Covered: 0, rimCells: 0, rimCovered: 0, uncovered: [] };
  const q = 0.45 * CELL;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, b = B[i];
    if (!b) continue;
    const lon = -180 + (x + 0.5) * CELL, lat = 90 - (y + 0.5) * CELL;
    if (afterHoles[i]) {
      cov.landCells++;
      const pts = [[lon, lat], [lon - q, lat - q], [lon + q, lat - q], [lon - q, lat + q], [lon + q, lat + q]];
      const vs = pts.map(p => at(Math.max(-179.99, Math.min(179.99, p[0])), Math.max(-89.99, Math.min(89.99, p[1]))));
      if (vs.every(v => v)) cov.landCovered++; else if (cov.uncovered.length < 20) cov.uncovered.push([lat, lon]);
      if (vs[0] === b) cov.landSame++;
    } else if (ring1[i]) { cov.ring1Cells++; if (at(lon, lat)) cov.ring1Covered++; }
    else { cov.rimCells++; if (at(lon, lat)) cov.rimCovered++; }
  }
  return { features, report, coverage: cov, counts, B, B0, afterHoles, ocean, lab, count };
}

/* standard normal quantile by bisection (build-time only): used to say how far OUTSET_T pushes each edge out */
function normInv(p) {
  const erf = x => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
  let lo = -8, hi = 8;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (0.5 * (1 + erf(m / Math.SQRT2)) < p) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

function writeFile(result, outFile) {
  const outsetDeg = EDGE_BLUR * normInv(1 - OUTSET_T) * CELL / UP;          // how far each polygon is pushed past the exact edge
  const overlapTxt = (2 * outsetDeg).toFixed(2);
  const today = new Date().toISOString().slice(0, 10);
  const classTable = BIOME_ORDER.map(b => '    ' + (b + ':').padEnd(12) + Object.keys(CLASS_TO_BIOME).filter(c => CLASS_TO_BIOME[c] === b).join(' ')).join('\n');
  const header = `/* Felix Continents: world biomes for children (FC.data.biomes, docs/architecture.md section 5.4).
 *
 * SOURCE: Koppen-Geiger climate classes, 0.5 degree grid (land cells only), period 1986-2010.
 *   Kottek, M., J. Grieser, C. Beck, B. Rudolf and F. Rubel, 2006: World Map of the Koppen-Geiger climate classification
 *   updated. Meteorol. Z., 15, 259-263. DOI 10.1127/0941-2948/2006/0130
 *   Rubel, F., K. Brugger, K. Haslinger and I. Auer, 2017: The climate of the European Alps: Shift of very high resolution
 *   Koppen-Geiger climate zones 1800-2100. Meteorol. Z. DOI 10.1127/metz/2016/0816
 *   Upstream site: https://koeppen-geiger.vu-wien.ac.at (World Maps of Koppen-Geiger climate classification).
 *   The grid was read from the npm package koppen-climate-lookup 2.0.0 (Andrei Gec).
 *
 * LICENCE
 *   The npm package code is ISC (read in its LICENSE file). Its README says: "If you use this data, please cite:" and then names
 *   the two papers above; they are cited here and in FC.data.biomes.meta.cite.
 *   The terms of the UPSTREAM data (the vu-wien site) could NOT be read when this file was built (the site was not reachable
 *   from the build session), so no licence for the data is claimed. FC.data.biomes.meta.licenceStatus is 'unclear':
 *   the owner decides before this file is committed. What is shipped is a heavy simplification, not the original data:
 *   30 climate classes merged into 7 biomes and redrawn as smooth shapes.
 *
 * HOW GENERATED: node tools/build_biomes.js (see its header for how to run). Generated ${today}. Do not edit by hand.
 *   Koppen class -> biome:
${classTable}
 *   Exception: dry classes poleward of ${DRY_POLEWARD_LAT} degrees (Alaska's North Slope) are tundra.
 *   Grid 720x360 (0.5 degrees); ice shelves south of ${-POLAR_ICE_LAT} S counted as ice; lakes and inland seas filled; grown 2 cells over the sea; outlines are smooth (blurred masks,
 *   contour at ${OUTSET_T}, so neighbours overlap by about ${overlapTxt} degrees); cut at lon +-180; simplified to ${SIMPLIFY_DEG} degrees and rounded to ${ROUND_DEG}.
 *
 * HONEST LIMITS: this is climate, not land cover. Alpine areas (Tibet, high Andes) show as tundra; Mediterranean scrub, the
 *   US Great Plains east of the dry line, the Argentine pampas and the Ukrainian steppe show as woods; the coasts of Iceland, the Aleutians and
 *   the Falklands (cool, windy, few trees) show as cold woods; Alaska's North Slope (dry in Koppen) is tundra here; cropland is not shown. Draw the shapes clipped to the land.
 *
 * SHAPE: { meta, order, shapes } with shapes a FeatureCollection of 7 MultiPolygons (properties.biome), in draw order, bottom first.
 *   Exterior rings clockwise (d3-geo). Polygons cover every land cell and spill about 1 degree over the coast (and over lakes
 *   and seas); neighbouring biomes overlap by about ${overlapTxt} degrees so no gap shows (draw them opaque, in order). Antarctica's ice runs to the pole and is cut
 *   at lon +-180 like the world-atlas land data. */
`;
  const meta = {
    source: 'Koppen-Geiger climate classes, 0.5 degree grid, 1986-2010 (Kottek et al. 2006; Rubel et al. 2017), read from npm koppen-climate-lookup 2.0.0',
    licence: 'Package code ISC. Terms of the upstream data not verified (vu-wien site not reachable at build time). This file is a heavy simplification of the data.',
    licenceStatus: 'unclear',
    cite: 'Kottek, M., J. Grieser, C. Beck, B. Rudolf and F. Rubel, 2006: World Map of the Koppen-Geiger climate classification updated. Meteorol. Z., 15, 259-263. Rubel, F., K. Brugger, K. Haslinger and I. Auer, 2017: The climate of the European Alps: Shift of very high resolution Koppen-Geiger climate zones 1800-2100. Meteorol. Z.',
    generated: today,
    method: 'Koppen class to 7 biomes, 0.5 degree grid, smooth outlines, simplified ' + SIMPLIFY_DEG + ' degrees, neighbours overlap about ' + overlapTxt + ' degrees',
    limits: [
      'Climate, not land cover.',
      'High mountains (Tibet, Andes) show as cold tundra.',
      'Mediterranean scrub, the US Great Plains east of the dry line, the pampas and the Ukrainian steppe show as woods.',
      'The coasts of Iceland, the Aleutians and the Falklands show as cold woods although they have few trees.',
      'Cropland and cities are not shown.'
    ],
    order: BIOME_ORDER.slice()
  };
  const lines = [];
  lines.push(header.trimEnd());
  lines.push('(function () {');
  lines.push('  var FC = (window.FC = window.FC || {});');
  lines.push('  FC.data = FC.data || {};');
  lines.push('  FC.data.biomes = {');
  lines.push('    meta: ' + JSON.stringify(meta) + ',');
  lines.push('    order: ' + JSON.stringify(BIOME_ORDER) + ',');
  lines.push("    shapes: { type: 'FeatureCollection', features: [");
  result.features.forEach((f, i) => lines.push('      ' + JSON.stringify(f) + (i < result.features.length - 1 ? ',' : '')));
  lines.push('    ] }');
  lines.push('  };');
  lines.push('})();');
  const text = lines.join('\n') + '\n';
  fs.writeFileSync(outFile, text);
  return text.length;
}

function main() {
  const out = path.join(__dirname, '..', 'js', 'data', 'biomes.js');
  const t0 = Date.now();
  const result = build(m => console.log(m));
  console.log('\nbiome        polygons rings  vertsRaw -> verts   area(sr)  expected   maxPoly  crossings inverted');
  for (const r of result.report) {
    console.log(r.biome.padEnd(12), String(r.polygons).padStart(8), String(r.rings).padStart(5), String(r.vertsRaw).padStart(9), '->', String(r.verts).padStart(6),
      r.area.toFixed(4).padStart(10), r.expectedArea.toFixed(4).padStart(9), r.maxPolyArea.toFixed(4).padStart(9), String(r.crossings).padStart(9), String(r.inverted).padStart(8));
  }
  const c = result.coverage;
  const pct = (a, b) => (100 * a / b).toFixed(2) + '%';
  console.log('\ncoverage: land+lake cells ' + c.landCovered + '/' + c.landCells + ' fully covered (' + pct(c.landCovered, c.landCells) + '), centre in the right biome ' + pct(c.landSame, c.landCells));
  console.log('          first ring over the sea ' + c.ring1Covered + '/' + c.ring1Cells + ' (' + pct(c.ring1Covered, c.ring1Cells) + '), outer rim ' + c.rimCovered + '/' + c.rimCells + ' (' + pct(c.rimCovered, c.rimCells) + ', spill: fine)');
  if (c.uncovered.length) console.log('first uncovered land cells [lat, lon]:', JSON.stringify(c.uncovered));
  const bad = result.report.some(r => r.crossings || r.inverted) || c.landCells - c.landCovered > 0.0005 * c.landCells;
  const size = writeFile(result, out);
  console.log('wrote ' + out + ' (' + size + ' bytes) in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  if (bad) { console.error('CHECKS FAILED: see crossings / inverted / coverage above'); process.exitCode = 1; }
}

module.exports = { BIOME_ORDER, CLASS_TO_BIOME, W, H, CELL, build, loadKoppen, classify, fillHolesAndGrow, buildLabels, contourBiome, clipToWorld, simplifyMulti, paint, writeFile };
if (require.main === module) main();
