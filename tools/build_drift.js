#!/usr/bin/env node
/* Felix Continents: builds js/data/drift.js (rigid-plate poses at five stages, poseAt(age), events) and tests/fixtures/drift_metrics.json.
 *
 *   FC_TOOLS_MODULES=<folder with node_modules: d3-geo, @napi-rs/canvas>  node tools/build_drift.js [--refit]
 *
 * Dev-time only, never loaded by the page. Deterministic (seeded). Needs js/data/land.js (agent D1) and vendor/topojson-client.min.js.
 * The plate shapes are D1's plates (Natural Earth 1:50m, public domain). Everything below is our own work from published facts.
 * Approximate and simplified: poses of rigid plates, not a research reconstruction.
 *
 * ------------------------------------------------------------------------------------------------------------------------------
 * HOW THE NUMBERS WERE CHOSEN (published fact vs our fit; the same text goes into the report)
 *
 * Frame: Africa-fixed (AF = identity at every age). A plate's pose = rotation taking a point of TODAY to where it was then.
 * Chain: every plate moves relative to a parent (PARENT below). Pose(plate, age) = Pose(parent, age) * slerp(identity, REL, f(age)).
 *   REL = the plate's rotation relative to its parent at 250 Ma (Pangaea), written as an Euler pole [lat, lon, angle in degrees].
 *   f(age) = fraction of that rotation still "undone" at that age (1 = Pangaea position, 0 = today), a monotone cubic (PCHIP)
 *   through the KNOTS table. A different curve per plate: India does not move like Africa's neighbours (see below).
 *
 * PUBLISHED FACTS USED (source, and "fetched" = page opened, "search" = seen in search results only):
 *   - South America against Africa: finite rotation 44 N, 30.6 W, 57 deg (Bullard, Everett and Smith 1965; Smith and Hallam 1970).
 *     Seen in a search-result table (virtualexplorer.com.au "Breakup of South America and Africa"; search). The fit used 500-fathom margins.
 *     Used only as the starting guess. Fitted to today's coastlines it became 47.1 N, 24.2 W, 51.6 deg (coasts, not shelf edges).
 *   - Central Atlantic opening: rifting 200 to 170 Ma, CAMP about 200 to 201 Ma (en.wikipedia.org/wiki/Atlantic_Ocean, fetched;
 *     en.wikipedia.org/wiki/Pangaea, fetched: "began to break apart about 175 Ma", Laurasia/Gondwana rifting about 190 Ma).
 *   - South Atlantic: rifting began about 190 Ma, fully open about 83 Ma; Madagascar/Africa oldest ocean floor about 150 Ma;
 *     India/Madagascar about 70 Ma (floor age), India/Antarctica about 120 Ma, East Gondwana breakup 132 to 96 Ma;
 *     Australia/Antarctica rifting from about 132 Ma, spreading from about 96 Ma, Tasman gateway opens about 40 to 30 Ma
 *     (en.wikipedia.org/wiki/Gondwana, fetched).
 *   - India: part of Gondwana until about 140 Ma, split from Madagascar about 100 Ma (Wikipedia; other papers say about 90 Ma),
 *     about 20 cm a year going north, now 5 cm a year, collision "as early as 55 Ma", soft collision about 50 Ma, hard about 25 Ma
 *     (en.wikipedia.org/wiki/Indian_Plate, fetched). Deccan dyke palaeolatitude about 24.6 S at about 66 Ma
 *     (Das et al. 2021, search result iris.unito.it "paleomag deccan"; search). Rapid motion from about 90 to about 50 Ma (search).
 *   - Arabia: rifting from Africa about 30 to 22 Ma, Gulf of Aden floor about 16 to 11 Ma (search: Leeds "Afar", Copernicus Solid Earth 15, 807).
 *   - Greenland from North America: starting guess 67.5 N, 118.5 W, 13.8 deg (Bullard et al. 1965, REMEMBERED, NOT OPENED, unverified).
 *
 * OUR FIT (not published values): Pangaea REL of every plate except the starting guesses above. Method: tie points (NA: Florida and
 *   Nova Scotia against NW Africa; Antarctica: Queen Maud Land against Natal and the Peninsula against Patagonia; Madagascar against
 *   Tanzania to Mozambique; India's west coast against Madagascar's east coast; Australia's south coast against Wilkes Land) gave
 *   starting poses; then a seeded (1+1) random search, each plate leashed within 3 to 14 degrees of its start, minimised
 *   30 x (area of overlap) + (area of narrow seas, closing of the land union by 300 km) over D1's plate polygons on a 1 and 2 degree grid.
 *   --refit repeats that last polish from the table below (the earlier tie-point search is not repeated).
 *   Intermediate stages (180, 100, 66 Ma) are NOT fitted: they follow from the KNOTS curves, which come from the dates above
 *   (see the notes per plate). Result checked by eye against textbook maps (Wegener, USGS This Dynamic Earth, Scotese style), to about 10 degrees.
 * ------------------------------------------------------------------------------------------------------------------------------ */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const M = require(path.join(ROOT, 'js/core/geomath.js'));
const MODS = process.env.FC_TOOLS_MODULES || path.join(ROOT, 'node_modules');
const req = (n) => require(require.resolve(n, { paths: [MODS] }));
const R_KM = 6371;
const PLATES = ['NA', 'GL', 'SA', 'AF', 'MG', 'AR', 'EA', 'IN', 'AU', 'AN'];
const ORDER = ['AF', 'NA', 'SA', 'MG', 'AR', 'AN', 'GL', 'EA', 'IN', 'AU'];   // parents before children
const PARENT = { NA: 'AF', SA: 'AF', MG: 'AF', AR: 'AF', AN: 'AF', GL: 'NA', EA: 'AF', IN: 'AN', AU: 'AN' };
const STAGES = [
  { id: 'pangaea', age: 250, name: 'Pangaea', blurb: 'One big land, about 250 million years ago.' },
  { id: 'breaking', age: 180, name: 'Pangaea starts to split', blurb: 'A crack opens, about 180 million years ago.' },
  { id: 'wide', age: 100, name: 'The Atlantic grows', blurb: 'South America drifts from Africa, about 100 million years ago.' },
  { id: 'dinosaurs', age: 66, name: 'End of the dinosaurs', blurb: 'India sails north, about 66 million years ago.' },
  { id: 'today', age: 0, name: 'Today', blurb: 'The land as it is now.' }
];

/* ---- TABLE 1: Pangaea rotation of each plate relative to its parent, Euler pole [lat, lon, angle deg] (OUR FIT, see above) ---- */
const REL = {
  SA: [47.14, -24.16, 51.6],   // start: Bullard et al. 1965 (44 N, 30.6 W, 57); refitted to coastlines
  NA: [75.61, -51.44, 58.6],   // North America to Africa. Tie points Florida and Nova Scotia against NW Africa, then polished
  GL: [51.94, -157.89, 13.98],  // Greenland to North America (closes Davis Strait and Labrador Sea). Start 67.5 N, 118.5 W, 13.8
  EA: [-23.54, -146.81, 7.39],  // Europe and Asia to Africa (a small turn: Europe against Greenland and Canada, Tethys left open). First fitted relative to North America, then re-chained to Africa so Eurasia keeps close to Africa at every age
  AN: [1.58, -29.9, 52.43],    // Antarctica to Africa (Queen Maud Land against Natal and Mozambique)
  MG: [-28.43, -54.19, 5.76],   // Madagascar to Africa (slid north-west against Tanzania to Mozambique; chosen by a scan of shifts and yaws for the least sea within 300 km of both)
  AR: [29.83, 102.87, 1.74],    // Arabia to Africa (Red Sea closed)
  IN: [2.68, -164.8, 91.57],    // India to Antarctica (west coast against Madagascar, south against Antarctica)
  AU: [-0.64, -142.67, 32.49]    // Australia to Antarctica (south coast against Wilkes Land)
};

/* ---- TABLE 2: timing curves. KNOTS[id] = [[age Ma, f], ...] (f = share of the Pangaea rotation still undone; 1 at 250, 0 today).
 * Each curve is a monotone cubic through its knots, so a plate never overshoots and its speed is continuous. Notes say why. ---- */
const KNOTS = {
  NA: [[250, 1], [195, 1], [180, 0.93], [100, 0.52], [66, 0.34], [0, 0]],      // Central Atlantic opens from about 195 Ma, then about steady (2 to 3 cm a year)
  SA: [[250, 1], [135, 1], [100, 0.74], [66, 0.48], [0, 0]],                    // South Atlantic opens from about 135 Ma (rift 190, ocean by 83 Ma)
  GL: [[250, 1], [100, 1], [66, 0.6], [35, 0], [0, 0]],                          // Labrador Sea and Baffin Bay open about 80 to 35 Ma (own timing: Greenland leaves North America)
  EA: [[250, 1], [180, 0.9], [100, 0.55], [66, 0.22], [50, 0], [0, 0]],                  // Eurasia moves little against Africa (about 8 deg in all), the North Atlantic opens because North America leaves
  AN: [[250, 1], [180, 0.95], [130, 0.5], [100, 0.28], [66, 0.1], [50, 0], [0, 0]],  // Antarctica leaves Africa from about 180 Ma (East Gondwana), mostly done by 100 Ma, home by 50 (slow spreading after that is left out, so India and Australia, which ride on it, stay simple)
  MG: [[250, 1], [180, 0.9], [150, 0.6], [120, 0], [0, 0]],                      // Madagascar slides south along East Africa about 165 to 120 Ma, then stays
  AR: [[250, 1], [35, 1], [15, 0], [0, 0]],                                      // Arabia leaves Africa about 30 to 15 Ma (Red Sea)
  IN: [[250, 1], [130, 1], [100, 0.88], [90, 0.8], [66, 0.5], [50, 0.14], [40, 0], [0, 0]],  // stays in Gondwana to about 130 Ma, leaves Madagascar about 90, races north, reaches Asia about 50 Ma (rigid shape: fully home by 40; Asia home by 50, so they never overlap)
  AU: [[250, 1], [132, 1], [100, 0.97], [66, 0.85], [45, 0.62], [0, 0]]          // Australia: slow spreading from about 96 Ma, fast from about 45 Ma
};

const EVENTS = [
  { id: 'pangaea-breaks', age: 200, name: 'Pangaea starts to break', blurb: 'The big land cracks, about 200 million years ago.' },
  { id: 'atlantic-opens', age: 180, plate: 'NA', name: 'The Atlantic starts to open', blurb: 'North America drifts from Africa, about 180 million years ago.' },
  { id: 'madagascar-leaves', age: 150, plate: 'MG', name: 'Madagascar sets off', blurb: 'Madagascar slides away from Africa, about 150 million years ago.' },
  { id: 'south-atlantic', age: 130, plate: 'SA', name: 'The South Atlantic opens', blurb: 'South America leaves Africa, about 130 million years ago.' },
  { id: 'india-sets-off', age: 90, plate: 'IN', name: 'India sails north', blurb: 'India leaves Madagascar and races north, about 90 million years ago.' },
  { id: 'india-meets-asia', age: 50, plate: 'IN', name: 'India meets Asia', blurb: 'India bumps Asia and the Himalayas rise, about 50 million years ago.' },
  { id: 'australia-leaves', age: 40, plate: 'AU', name: 'Australia leaves Antarctica', blurb: 'Australia sails north, away from Antarctica, about 40 million years ago.' },
  { id: 'arabia-leaves', age: 25, plate: 'AR', name: 'Arabia leaves Africa', blurb: 'The Red Sea opens, about 25 million years ago.' }
];

/* ---------------------------------------------------------------------------------------------------------------------------
 * poseAt: this exact function is copied into js/data/drift.js (via toString), so the page, the tests and this tool agree.
 * T[id] = { p: parent id, ax: [x,y,z], an: angle in radians, k: [[age, f], ...] ascending age }.
 * --------------------------------------------------------------------------------------------------------------------------- */
function makePoseAt(T, order) {
  var K = {};
  order.forEach(function (id) {
    if (id === 'AF') return;
    var k = T[id].k, n = k.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d[i] = (k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]);
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) {
      var h0 = k[i][0] - k[i - 1][0], h1 = k[i + 1][0] - k[i][0];
      m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
    }
    K[id] = { k: k, m: m };
  });
  function fOf(c, age) {
    var k = c.k, m = c.m, n = k.length, i = 0;
    if (age <= k[0][0]) return k[0][1];
    if (age >= k[n - 1][0]) return k[n - 1][1];
    while (age > k[i + 1][0]) i++;
    var h = k[i + 1][0] - k[i][0], t = (age - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
  }
  return function poseAt(age, out) {
    out = out || {};
    age = +age; if (!(age > 0)) age = 0; if (age > 250) age = 250;
    for (var j = 0; j < order.length; j++) {
      var id = order[j], q = out[id] || (out[id] = [1, 0, 0, 0]);
      if (id === 'AF') { q[0] = 1; q[1] = q[2] = q[3] = 0; continue; }
      var t = T[id], half = fOf(K[id], age) * t.an / 2, s = Math.sin(half), w = Math.cos(half), x = t.ax[0] * s, y = t.ax[1] * s, z = t.ax[2] * s;
      var a = out[t.p], aw = a[0], ax = a[1], ay = a[2], az = a[3];
      q[0] = aw * w - ax * x - ay * y - az * z;
      q[1] = aw * x + ax * w + ay * z - az * y;
      q[2] = aw * y - ax * z + ay * w + az * x;
      q[3] = aw * z + ax * y - ay * x + az * w;
    }
    return out;
  };
}

function tracks() {
  const T = {};
  Object.keys(REL).forEach((id) => {
    const aa = M.qToAxisAngle(M.qFromEuler(REL[id][0], REL[id][1], REL[id][2]));
    let ax = aa.axis, an = aa.angleDeg;
    if (an > 180) { ax = ax.map((v) => -v); an = 360 - an; }
    T[id] = { p: PARENT[id], ax: ax.map((v) => +v.toFixed(9)), an: +(an * M.RAD).toFixed(9), k: KNOTS[id].slice().sort((a, b) => a[0] - b[0]) };
  });
  return T;
}

/* ------------------------------ geometry tools (rasters of D1's plates, overlap and gap) ------------------------------ */
function loadLand(detail) {
  const win = { FC: { data: {} } }, ctx = vm.createContext({ window: win, console });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor/topojson-client.min.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data/land.js'), 'utf8'), ctx);
  return JSON.parse(JSON.stringify(win.FC.data.landGeo(detail || 'hi')));
}
function rasterise(geo, W) {            // plate id raster (1..10 = index in PLATES + 1) in each plate's own frame
  const d3 = req('d3-geo'), { createCanvas } = req('@napi-rs/canvas'), H = W / 2, ras = new Uint8Array(W * H);
  const proj = d3.geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]).precision(0.1);
  const c = createCanvas(W, H).getContext('2d'), pth = d3.geoPath(proj, c);
  geo.plates.features.forEach((f) => {
    const k = PLATES.indexOf(f.properties.id); if (k < 0) return;
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.beginPath(); pth(f); c.fill();
    const px = c.getImageData(0, 0, W, H).data;
    for (let i = 0; i < W * H; i++) if (px[i * 4] > 127) ras[i] = k + 1;
  });
  return { W, H, ras };
}
function makeGrid(W) {
  const H = W / 2, n = W * H, vec = new Float64Array(n * 3), area = new Float64Array(n), lat = new Float64Array(H), step = 360 / W;
  for (let j = 0; j < H; j++) {
    const la = 90 - (j + 0.5) * step; lat[j] = la;
    const a = R_KM * R_KM * (step * M.RAD) * (Math.sin((la + step / 2) * M.RAD) - Math.sin((la - step / 2) * M.RAD));
    for (let i = 0; i < W; i++) { const k = j * W + i, v = M.toVec(-180 + (i + 0.5) * step, la); vec[3 * k] = v[0]; vec[3 * k + 1] = v[1]; vec[3 * k + 2] = v[2]; area[k] = a; }
  }
  return { W, H, n, vec, area, lat, step };
}
function masks(grid, rast, poses, only) {  // inverse mapping: for each cell, where does it come from on the plate? no holes
  const out = {}, { n, vec } = grid, RW = rast.W, RH = rast.H;
  PLATES.forEach((id, p) => {
    if (only && only.indexOf(id) < 0) return;
    const q = M.qInv(poses[id]), qw = q[0], qx = q[1], qy = q[2], qz = q[3], m = new Uint8Array(n), code = p + 1;
    for (let k = 0; k < n; k++) {
      const x = vec[3 * k], y = vec[3 * k + 1], z = vec[3 * k + 2];
      const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
      const vx = x + qw * tx + (qy * tz - qz * ty), vy = y + qw * ty + (qz * tx - qx * tz), vz = z + qw * tz + (qx * ty - qy * tx);
      const lo = Math.atan2(vy, vx) * M.DEG, la = Math.asin(Math.max(-1, Math.min(1, vz))) * M.DEG;
      const ix = Math.min(RW - 1, Math.floor((lo + 180) / 360 * RW)), iy = Math.min(RH - 1, Math.floor((90 - la) / 180 * RH));
      if (rast.ras[iy * RW + ix] === code) m[k] = 1;
    }
    out[id] = m;
  });
  return out;
}
function dilate(grid, m, rKm) {            // box dilation, longitude window widened with latitude, periodic in longitude
  const { W, H, step, lat } = grid, dy = Math.max(1, Math.round(rKm / (111.19 * step))), tmp = new Uint8Array(W * H), out = new Uint8Array(W * H), pre = new Int32Array(W * 3 + 1);
  for (let j = 0; j < H; j++) {
    const dx = Math.min(W / 2 - 1, Math.max(1, Math.round(rKm / (111.19 * step * Math.max(0.02, Math.cos(lat[j] * M.RAD))))));
    for (let i = 0; i < W * 3; i++) pre[i + 1] = pre[i] + m[j * W + (i % W)];
    for (let i = 0; i < W; i++) tmp[j * W + i] = pre[i + W + dx + 1] - pre[i + W - dx] > 0 ? 1 : 0;
  }
  const col = new Int32Array(H + 1);
  for (let i = 0; i < W; i++) {
    for (let j = 0; j < H; j++) col[j + 1] = col[j] + tmp[j * W + i];
    for (let j = 0; j < H; j++) out[j * W + i] = col[Math.min(H, j + dy + 1)] - col[Math.max(0, j - dy)] > 0 ? 1 : 0;
  }
  return out;
}
const erode = (grid, m, r) => dilate(grid, m.map((v) => 1 - v), r).map((v) => 1 - v);
function areaOf(grid, a, b) { let s = 0; for (let k = 0; k < grid.n; k++) if (a[k] && (!b || b[k])) s += grid.area[k]; return s; }
function closingGap(grid, any, rKm) { const c = erode(grid, dilate(grid, any, rKm), rKm); let s = 0; for (let k = 0; k < grid.n; k++) if (c[k] && !any[k]) s += grid.area[k]; return s; }

/* Pairwise overlap and gap, areas in km2 (6371 km sphere) and in percent of the smaller plate.
 * gap = sea cells that are within gapKm of both plates and belong to no plate ("narrow sea between the two"). */
function measure(grid, rast, poses, opt) {
  opt = opt || {}; const gapKm = opt.gapKm || 300, mk = masks(grid, rast, poses), res = { plates: {}, pairs: [] }, any = new Uint8Array(grid.n), dil = {};
  PLATES.forEach((id) => { for (let k = 0; k < grid.n; k++) any[k] |= mk[id][k]; dil[id] = dilate(grid, mk[id], gapKm); res.plates[id] = areaOf(grid, mk[id]); });
  for (let a = 0; a < PLATES.length; a++) for (let b = a + 1; b < PLATES.length; b++) {
    const A = PLATES[a], B = PLATES[b], ov = areaOf(grid, mk[A], mk[B]); let gap = 0;
    for (let k = 0; k < grid.n; k++) if (!any[k] && dil[A][k] && dil[B][k]) gap += grid.area[k];
    const small = Math.min(res.plates[A], res.plates[B]);
    res.pairs.push({ a: A, b: B, overlapKm2: Math.round(ov), overlapPct: +(100 * ov / small).toFixed(3), gapKm2: Math.round(gap), gapPct: +(100 * gap / small).toFixed(2) });
  }
  // touching graph: plates are neighbours if their 150 km dilations meet; count connected pieces
  const near = {}; PLATES.forEach((id) => { near[id] = dilate(grid, mk[id], 150); });
  const adj = {}; PLATES.forEach((id) => { adj[id] = []; });
  for (let a = 0; a < PLATES.length; a++) for (let b = a + 1; b < PLATES.length; b++) { if (areaOf(grid, near[PLATES[a]], near[PLATES[b]]) > 20000) { adj[PLATES[a]].push(PLATES[b]); adj[PLATES[b]].push(PLATES[a]); } }
  const seen = {}; let comps = 0; PLATES.forEach((id) => { if (seen[id]) return; comps++; const st = [id]; seen[id] = 1; while (st.length) { const u = st.pop(); adj[u].forEach((v) => { if (!seen[v]) { seen[v] = 1; st.push(v); } }); } });
  const landArea = areaOf(grid, any);
  res.components = comps; res.landKm2 = Math.round(landArea); res.closingGapKm2 = Math.round(closingGap(grid, any, 300)); res.closingGapPct = +(100 * res.closingGapKm2 / landArea).toFixed(2);
  res.maxOverlapPct = Math.max.apply(null, res.pairs.filter((p) => !(p.a === 'EA' && p.b === 'IN')).map((p) => p.overlapPct));
  return res;
}

/* ------------------------------------------------ seeded polish (--refit) ------------------------------------------------ */
function refit(geo) {
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const gs = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const rast = rasterise(geo, 3600), rel = {}, ids = Object.keys(REL);
  ids.forEach((id) => { rel[id] = M.qFromEuler(REL[id][0], REL[id][1], REL[id][2]); });
  const poses = () => { const P = { AF: M.qIdentity() }; ORDER.forEach((id) => { if (id !== 'AF') P[id] = M.qMul(P[PARENT[id]], rel[id]); }); return P; };
  const cen = {}; { const P0 = poses(); PLATES.forEach((id) => { const s = [0, 0, 0]; let n = 0; for (let j = 0; j < rast.H; j += 6) for (let i = 0; i < rast.W; i += 6) if (rast.ras[j * rast.W + i] === PLATES.indexOf(id) + 1) { const v = M.toVec(-180 + (i + 0.5) * 360 / rast.W, 90 - (j + 0.5) * 180 / rast.H); s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; n++; } cen[id] = M.toLonLat(s); });
    ids.forEach((id) => { cen[id + '0'] = M.qRotateLonLat(P0[id], cen[id]); }); }
  const leash = { SA: 3, NA: 4, EA: 4, GL: 4, AN: 5, MG: 5, AR: 4, IN: 6, AU: 6 };
  const NEIGHBOURS = [['NA', 'AF'], ['SA', 'AF'], ['NA', 'SA'], ['NA', 'GL'], ['NA', 'EA'], ['GL', 'EA'], ['EA', 'AF'], ['AR', 'AF'], ['AR', 'EA'], ['MG', 'AF'], ['MG', 'IN'], ['MG', 'AN'],
    ['AN', 'AF'], ['AN', 'SA'], ['IN', 'AN'], ['AU', 'AN'], ['IN', 'AU'], ['IN', 'AF'], ['SA', 'AN']];
  const total = (grid) => {
    const P = poses(), mk = masks(grid, rast, P), any = new Uint8Array(grid.n), dil = {}; let ov = 0, gap = 0;
    PLATES.forEach((A, a) => { for (let k = 0; k < grid.n; k++) any[k] |= mk[A][k]; for (let b = a + 1; b < 10; b++) ov += areaOf(grid, mk[A], mk[PLATES[b]]); dil[A] = dilate(grid, mk[A], 300); });
    NEIGHBOURS.forEach((pr) => { const x = dil[pr[0]], y = dil[pr[1]]; for (let k = 0; k < grid.n; k++) if (!any[k] && x[k] && y[k]) gap += grid.area[k]; });
    let pen = 0; ids.forEach((id) => { const d = M.distance(M.qRotateLonLat(P[id], cen[id]), cen[id + '0']); if (d > leash[id]) pen += 1e6 * (d - leash[id]) ** 2; });
    return 30 * ov + gap + 0.2 * closingGap(grid, any, 300) + pen;
  };
  [[makeGrid(360), 4, 40, 1.5, 0.2], [makeGrid(720), 2, 30, 0.6, 0.1]].forEach((st) => {
    const [grid, rounds, its, s0, s1] = st; let best = total(grid);
    for (let r = 0; r < rounds; r++) { ids.forEach((id) => { for (let t = 0; t < its; t++) {
      const s = s0 * Math.pow(s1 / s0, (r * its + t) / (rounds * its)), old = rel[id];
      rel[id] = M.qNormalize(M.qMul(M.qFromAxisAngle([gs(), gs(), gs()], s * M.RAD * gs()), old));
      const c = total(grid); if (c < best) best = c; else rel[id] = old; } }); }
  });
  const out = {}; ids.forEach((id) => { const e = M.qToEuler(rel[id]); out[id] = [+e.lat.toFixed(2), +e.lon.toFixed(2), +e.angle.toFixed(2)]; });
  return out;
}

/* ------------------------------------------------------ build ------------------------------------------------------ */
function stagePoses(poseAt) {
  const poses = {};
  STAGES.forEach((s) => { const P = poseAt(s.age), o = {}; PLATES.forEach((id) => { o[id] = P[id].map((v) => +v.toFixed(7)); }); poses[s.id] = o; });
  return poses;
}
const fmtQ = (q) => '[' + q.map((v) => (Math.abs(v) < 5e-8 ? 0 : v)).join(',') + ']';
const fmtLL = (c) => '[' + c.map((v) => +v.toFixed(1)).join(', ') + ']';

function keyPlaces(poseAt) {            // facts shown in the report and checked by eye: widths and where India is
  const out = {}, pt = (P, id, ll) => M.qRotateLonLat(P[id], ll);
  STAGES.forEach((s) => {
    const P = poseAt(s.age);
    out[s.id] = {
      atlanticNorthKm: Math.round(M.distance(pt(P, 'NA', [-74, 40.7]), pt(P, 'AF', [-7.6, 33.6])) * M.RAD * R_KM),   // New York to Casablanca
      atlanticSouthKm: Math.round(M.distance(pt(P, 'SA', [-34.9, -8.05]), pt(P, 'AF', [13.2, -8.8])) * M.RAD * R_KM),  // Recife to Luanda
      deccanLat: +pt(P, 'IN', [74, 19.5])[1].toFixed(1),                              // Deccan Traps place (about 74 E, 19.5 N today)
      indiaToAsiaKm: Math.round(M.distance(pt(P, 'IN', [77, 33]), pt(P, 'EA', [77, 33])) * M.RAD * R_KM)           // Kashmir today, India's north edge to Asia's
    };
  });
  return out;
}

function main() {
  const doRefit = process.argv.includes('--refit'), geo = loadLand('hi');
  if (doRefit) { console.log('refit ->', JSON.stringify(refit(geo))); return; }
  const T = tracks(), poseAt = makePoseAt(T, ORDER), poses = stagePoses(poseAt);
  const rast = rasterise(geo, 3600), grid = makeGrid(1440), metrics = { grid: '0.25 degree equal-angle grid, area weighted, 6371 km sphere; plate masks by inverse mapping from a 0.1 degree raster of D1 plates', gapKm: 300, stages: {} };
  STAGES.forEach((s) => {
    const P = {}; PLATES.forEach((id) => { P[id] = poses[s.id][id]; });
    const r = measure(grid, rast, P);
    metrics.stages[s.id] = { age: s.age, maxOverlapPct: r.maxOverlapPct, components: r.components, closingGapPct: r.closingGapPct, closingGapKm2: r.closingGapKm2,
      overlaps: r.pairs.filter((p) => p.overlapPct > 0.02).map((p) => ({ pair: p.a + '-' + p.b, pct: p.overlapPct, km2: p.overlapKm2 })),
      gaps: r.pairs.filter((p) => p.gapPct > 1).map((p) => ({ pair: p.a + '-' + p.b, pct: p.gapPct, km2: p.gapKm2 })) };
    console.log(s.id.padEnd(10), 'maxOverlap%', r.maxOverlapPct, 'pieces', r.components, 'closingGap%', r.closingGapPct, ' overlaps:', metrics.stages[s.id].overlaps.map((o) => o.pair + ' ' + o.pct).join(', '));
    if (s.id === 'pangaea') metrics.pangaeaPairs = r.pairs.filter((p) => p.overlapKm2 > 0 || p.gapKm2 > 0);
  });
  metrics.indiaAsiaOverlapPct = {};   // India and Asia are the one pair allowed to overlap: measured between 60 Ma and today
  [60, 55, 50, 45, 40, 35, 30, 20, 10, 5, 0].forEach((a) => { const P = poseAt(a), mk = masks(grid, rast, P, ['IN', 'EA']); metrics.indiaAsiaOverlapPct[a] = +(100 * areaOf(grid, mk.IN, mk.EA) / areaOf(grid, mk.IN)).toFixed(3); });
  console.log('India/Asia overlap % by age', JSON.stringify(metrics.indiaAsiaOverlapPct));
  metrics.keyPlaces = keyPlaces(poseAt);
  console.log('key places', JSON.stringify(metrics.keyPlaces));
  // speed: biggest angular step of any plate over 0.5 Ma (degrees)
  let maxStep = 0, maxWho = ''; let prev = poseAt(250, {}), cur = {};
  for (let a = 249.5; a >= -0.001; a -= 0.5) { poseAt(Math.max(a, 0), cur); PLATES.forEach((id) => { const d = 2 * Math.acos(Math.min(1, Math.abs(prev[id][0] * cur[id][0] + prev[id][1] * cur[id][1] + prev[id][2] * cur[id][2] + prev[id][3] * cur[id][3]))) * M.DEG; if (d > maxStep) { maxStep = d; maxWho = id + '@' + a; } }); prev = JSON.parse(JSON.stringify(cur)); }
  metrics.maxStepDegPer0_5Ma = +maxStep.toFixed(3); metrics.maxStepWho = maxWho; console.log('max step deg per 0.5 Ma', metrics.maxStepDegPer0_5Ma, maxWho);

  const date = process.env.FC_BUILD_DATE || new Date().toISOString().slice(0, 10);
  const meta = {
    method: 'Africa-fixed chain of rigid plates. Pangaea (250 Ma) rotations fitted to D1 plate shapes (overlap heavy, narrow seas light), starting from published fits where known; later stages from per-plate timing curves built from published dates. Not a research reconstruction.',
    frame: 'Africa fixed (AF is identity at every age). pose = rotation taking a point of today to where it was then.',
    generated: date, parents: PARENT, relativePangaeaEuler: REL, timing: KNOTS,
    sources: [
      { what: 'South America to Africa fit 44 N 30.6 W 57 deg (Bullard, Everett and Smith 1965, Phil. Trans. R. Soc. A 258:41-51)', url: 'https://www.virtualexplorer.com.au/article/2007/163/breakup-of-south-america-and-africa/headings.html', seen: 'search' },
      { what: 'Central Atlantic opening 200 to 170 Ma', url: 'https://en.wikipedia.org/wiki/Atlantic_Ocean', seen: 'fetched' },
      { what: 'Pangaea breaks from about 200 to 175 Ma; South Atlantic in the Cretaceous', url: 'https://en.wikipedia.org/wiki/Pangaea', seen: 'fetched' },
      { what: 'Gondwana break-up dates: South Atlantic 190 to 83 Ma, Madagascar 150 Ma, India 120 to 70 Ma, Australia 132 to 96 Ma, Tasman gateway 40 to 30 Ma', url: 'https://en.wikipedia.org/wiki/Gondwana', seen: 'fetched' },
      { what: 'India: Gondwana until about 140 Ma, about 20 cm a year, collision 55 to 50 Ma', url: 'https://en.wikipedia.org/wiki/Indian_Plate', seen: 'fetched' },
      { what: 'Deccan palaeolatitude about 24.6 S (Das et al. 2021)', url: 'https://iris.unito.it/retrieve/328936e6-cd47-482e-8d72-b5b2176640c4/Das%20et%20al.%2c%202021_paleomag_deccan.pdf', seen: 'search' },
      { what: 'Red Sea and Gulf of Aden rifting about 30 to 11 Ma', url: 'https://se.copernicus.org/articles/15/807/2024/', seen: 'search' }
    ],
    metrics: { grid: metrics.grid, stages: metrics.stages, indiaAsiaOverlapPct: metrics.indiaAsiaOverlapPct, keyPlaces: metrics.keyPlaces, maxStepDegPer0_5Ma: metrics.maxStepDegPer0_5Ma }
  };
  const poseLines = STAGES.map((s) => '    ' + s.id + ': { ' + PLATES.map((id) => id + ': ' + fmtQ(poses[s.id][id])).join(', ') + ' }').join(',\n');
  const src = '/* Felix Continents: rigid plate poses through time (classic script; sets FC.data.drift).\n' +
    ' * Approximate and simplified: poses of rigid plates, not a research reconstruction.\n' +
    ' * METHOD: Africa-fixed frame. Each plate moves relative to a parent plate by one turn (an Euler pole) whose share still undone at an age\n' +
    ' *   is read from a per-plate monotone curve (meta.timing). Pangaea turns are our fit to the land shapes in js/data/land.js (overlap heavy,\n' +
    ' *   narrow seas light); the curves come from published dates. Details and every number: tools/build_drift.js (do not edit by hand).\n' +
    ' * SOURCES (published facts only, nothing copied): Bullard, Everett and Smith 1965 (South America to Africa); Wikipedia pages Atlantic Ocean,\n' +
    ' *   Pangaea, Gondwana, Indian Plate (opened); Das et al. 2021 and Copernicus Solid Earth 15, 807 (seen in search results). Full list in meta.sources.\n' +
    ' * LICENCE: own work from published facts, released with the project; plate shapes come from js/data/land.js (Natural Earth, public domain).\n' +
    ' * GENERATED by tools/build_drift.js on ' + date + '. Ages in millions of years (Ma); dates are approximate.\n' +
    ' * poses.<stage>.<plate> = quaternion [w,x,y,z]: turns a point of today to where it was. poseAt(age[, out]) gives all ten plates (age clamped 0..250).\n' +
    ' */\n(function () {\n  var FC = (window.FC = window.FC || {}); FC.data = FC.data || {};\n' +
    '  var TRACKS = ' + JSON.stringify(T) + ';\n  var ORDER = ' + JSON.stringify(ORDER) + ';\n' +
    '  var makePoseAt = ' + makePoseAt.toString() + ';\n' +
    '  FC.data.drift = {\n    meta: ' + JSON.stringify(meta) + ',\n    anchor: \'AF\',\n    stages: ' + JSON.stringify(STAGES) + ',\n    poses: {\n' + poseLines + '\n    },\n' +
    '    poseAt: makePoseAt(TRACKS, ORDER),\n    events: ' + JSON.stringify(EVENTS) + '\n  };\n})();\n';
  fs.writeFileSync(path.join(ROOT, 'js/data/drift.js'), src);
  fs.mkdirSync(path.join(ROOT, 'tests/fixtures'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'tests/fixtures/drift_metrics.json'), JSON.stringify(metrics, null, 1));
  console.log('wrote js/data/drift.js', src.length, 'bytes and tests/fixtures/drift_metrics.json');
}
module.exports = { makePoseAt, tracks, REL, KNOTS, ORDER, PARENT, STAGES, EVENTS, PLATES };
if (require.main === module) main();
