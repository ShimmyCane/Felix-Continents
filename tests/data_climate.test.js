/* Tests for js/data/climate.js (FC.data.climate and the biomes made from it) and tools/build_climate.js.
 *   node tests/data_climate.test.js
 * Pure Node, no browser, no npm install. The data file is loaded the way the page loads it (vm, fake window), so what is
 * tested is what the page gets. The builder is re-run twice with --no-shapes to prove it is deterministic and that the
 * committed file is not stale. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const cp = require('child_process');
const { reporter, ROOT } = require('./helpers.js');
const R = reporter('data_climate');

const FILE = path.join(ROOT, 'js/data/climate.js');
const text = fs.readFileSync(FILE, 'utf8');
const ORDER = ['ice', 'tundra', 'taiga', 'forest', 'rainforest', 'grass', 'desert'];

function load(src) {
  const ctx = vm.createContext({});
  ctx.window = ctx; ctx.self = ctx;
  ctx.atob = b => Buffer.from(b, 'base64').toString('latin1');                 // the browser has atob; Node's vm context does not
  ['vendor/d3-array.min.js', 'vendor/d3-geo.min.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }));
  vm.runInContext(src, ctx, { filename: 'climate.js' });
  return ctx;
}
const ctx = load(text);
const C = ctx.FC && ctx.FC.data && ctx.FC.data.climate;
R.ok('FC.data.climate exists', !!C);
if (!C) { R.done(); process.exit(); }

/* ---- header and meta ---- */
const head = text.slice(0, text.indexOf('(function'));
R.ok('header names the source (our land.js and build script)', /SOURCE:[\s\S]*tools\/build_climate\.js[\s\S]*js\/data\/land\.js/.test(head));
R.ok('header says CC0 and lists the input licences', /LICENCE: CC0/.test(head) && /Natural Earth/.test(head) && /ISC/.test(head));
R.ok('header lists the parameters and the known limits', /PARAMETERS:/.test(head) && /KNOWN LIMITS:/.test(head) && /not land cover/.test(head));
R.ok('meta has source, licence, licenceStatus ok, cite, generated, limits', ['source', 'licence', 'cite', 'generated'].every(k => typeof C.meta[k] === 'string' && C.meta[k].length > 5) && C.meta.licenceStatus === 'ok' && /CC0/.test(C.meta.licence) && Array.isArray(C.meta.limits) && C.meta.limits.length >= 4);
R.eq('meta.order is the biome order', C.meta.order, ORDER);
R.eq('grid is 1 degree, 360 x 180, row 0 = lat 89.5', C.grid, { res: 1, nx: 360, ny: 180, lat0: 89.5, lon0: -179.5 });

/* ---- size ---- */
const size = fs.statSync(FILE).size;
R.ok('js/data/climate.js at most 450 KB, 450,000 bytes (is ' + size + ')', size <= 450000, size);

/* ---- decode every array through the shipped decoder, then check them cell by cell ---- */
const N = 360 * 180;
let bad = { landBiome: 0, seaBiome: 0, tann: 0, pann: 0, elev: 0, cont: 0 }, nLand = 0, perBiome = {};
ORDER.forEach(b => { perBiome[b] = 0; });
let a0;
try {
  for (let r = 0; r < 180; r++) for (let c = 0; c < 360; c++) {
    const lon = -179.5 + c, lat = 89.5 - r, a = C.at(lon, lat);
    if (a.land) {
      nLand++;
      if (ORDER.indexOf(a.biome) < 0) bad.landBiome++; else perBiome[a.biome]++;
      if (!(a.tann >= -80 && a.tann <= 45)) bad.tann++;
      if (!(a.pann >= 0 && a.pann <= 6375 && a.pann % 25 === 0)) bad.pann++;
      if (!(a.elev >= 0 && a.elev <= 5100)) bad.elev++;
      if (['africa', 'antarctica', 'asia', 'europe', 'north-america', 'oceania', 'south-america'].indexOf(a.cont) < 0) bad.cont++;
    } else if (a.biome !== null) bad.seaBiome++;
  }
  a0 = C.at(-62, -4);
} catch (e) { R.ok('decoding runs without error', false, e.message); }
R.ok('land cell count is plausible (19,000 to 23,000 of 64,800)', nLand > 19000 && nLand < 23000, nLand);
R.eq('every land cell has a valid biome', bad.landBiome, 0);
R.eq('no sea cell has a biome', bad.seaBiome, 0);
R.eq('no land cell with an invalid temperature (-80..45 C)', bad.tann, 0);
R.eq('no land cell with an invalid rain (0..6375 mm, 25 mm steps)', bad.pann, 0);
R.eq('no land cell with an invalid elevation (0..5100 m)', bad.elev, 0);
R.eq('every land cell has a continent', bad.cont, 0);
ORDER.forEach(b => R.ok('biome ' + b + ' appears (' + perBiome[b] + ' cells)', perBiome[b] >= 150, perBiome[b]));

/* ---- monthly cube and ENSO: finite, in range, seasons go the right way ---- */
let badM = 0, badE = 0;
for (let m = 0; m < 12; m++) for (let lat = -88; lat <= 88; lat += 4) for (let lon = -178; lon <= 178; lon += 4) {
  const q = C.atMonth(lon, lat, m);
  if (!Number.isFinite(q.t) || !Number.isFinite(q.p) || q.t < -50 || q.t > 77 || q.p < 0 || q.p > 1200) badM++;
}
for (let lat = -88; lat <= 88; lat += 4) for (let lon = -178; lon <= 178; lon += 4) {
  const w = C.atEnso(lon, lat, 'warm'), c = C.atEnso(lon, lat, 'cool');
  if (!Number.isFinite(w.dP) || Math.abs(w.dP) > 100 || Math.abs(w.dT) > 12.7 || w.dP !== -c.dP || w.dT !== -c.dT) badE++;
}
R.eq('monthly t and p are finite and in range everywhere', badM, 0);
R.eq('ENSO deltas finite, in range, La Nina is the mirror of El Nino', badE, 0);
const mo = (lon, lat) => Array.from({ length: 12 }, (_, m) => C.atMonth(lon, lat, m));
R.ok('seasons: London warmer in July than January; Sydney the other way', mo(0, 51)[6].t > mo(0, 51)[0].t + 6 && mo(151, -34)[0].t > mo(151, -34)[6].t + 4);
R.ok('seasons: Sahel wet in summer, dry in winter', mo(0, 14)[7].p > 100 && mo(0, 14)[0].p < 20, JSON.stringify(mo(0, 14).map(x => x.p)));
R.ok('equator is warm all year (Singapore 24..31 C in every month)', mo(104, 1).every(x => x.t > 24 && x.t < 31));
R.ok('El Nino: Peru coast wetter, Indonesia drier, central Pacific warmer', C.atEnso(-80, -5, 'warm').dP > 20 && C.atEnso(130, -8, 'warm').dP < -15 && C.atEnso(-140, 0, 'warm').dT > 1);

/* ---- the builder: sanity table, rain bands, determinism, freshness ---- */
const B = require(path.join(ROOT, 'tools/build_climate.js'));
const M = B.buildModel(() => {});
const res = B.runChecks(M);
res.sanity.forEach(s => { if (!s.ok) console.log('  sanity miss: ' + s.name + ' got ' + s.got + ', want ' + s.exp.join('/')); });
R.ok('sanity table: at least 90 percent of the 27 spec places pass (' + res.specPass + '/' + res.specTotal + ')', res.specPass / res.specTotal >= 0.9);
res.sanity.forEach(s => R.ok('place ' + s.name + ' is ' + s.exp.join(' or ') + ' (model says ' + s.got + ')', s.ok));
res.rain.forEach(s => R.ok('rain ' + s.name + ' between ' + s.lo + ' and ' + s.hi + ' mm (model ' + Math.round(s.p) + ')', s.ok));
res.pairs.forEach(s => R.ok('rain shadow: ' + s.name + ' at least ' + s.ratio + 'x (' + Math.round(s.a) + ' vs ' + Math.round(s.b) + ')', s.ok));
res.temps.forEach(s => R.ok('temperature ' + s.name + ' within 4 C of ' + s.want + ' (model ' + s.t.toFixed(1) + ')', s.ok));
R.ok('tallest cell per continent is "feel", not a real peak (Africa 3000 to 5000, none above 7500 m)', res.tallest.africa >= 2500 && res.tallest.africa <= 5000 && Math.max.apply(null, Object.values(res.tallest)) <= 7500, JSON.stringify(res.tallest));
R.ok('shipped data agrees with the model for the sanity places (stale file check)', res.sanity.every(s => { const p = B.SANITY.find(x => x[0] === s.name); return C.at(p[1], p[2]).biome === s.got; }));

/* each biome rule on its own, on made-up cells */
const cell = o => Object.assign({ tann: 15, tcold: 8, twarm: 22, pann: 900, pdry: 40, pwarm: 500, above10: 7, elev: 100 }, o);
const bn = (o) => B.biomeName(cell(o));
R.eq('rule ice: every month freezing', bn({ twarm: -3, tann: -20, tcold: -40 }), 'ice');
R.eq('rule ice: very high and nearly freezing', bn({ elev: 5500, twarm: 1 }), 'ice');
R.eq('rule tundra: warmest month under 10 C', bn({ twarm: 6, tann: -5, tcold: -18 }), 'tundra');
R.eq('rule dry: very dry is desert', bn({ pann: 40, pwarm: 20 }), 'desert');
R.eq('rule dry: a bit dry is steppe (grass)', bn({ pann: 330, pwarm: 200 }), 'grass');
R.eq('rule rainforest: hot, wet, no dry season', bn({ tann: 26, tcold: 24, twarm: 28, pann: 2500, pdry: 100, pwarm: 1300 }), 'rainforest');
R.eq('rule savanna: hot with a dry season', bn({ tann: 26, tcold: 22, twarm: 30, pann: 1200, pdry: 5, pwarm: 1000 }), 'grass');
R.eq('rule taiga: short cool summer', bn({ tann: 0, tcold: -20, twarm: 15, pann: 500, above10: 3, pwarm: 330 }), 'taiga');
R.eq('rule cold-dry: cold winters and little rain is steppe, not taiga', bn({ tann: 2, tcold: -20, twarm: 18, pann: 220, above10: 4, pwarm: 150 }), 'grass');
R.eq('rule polar: cold and dry far north is tundra, not steppe', bn({ tann: -4, tcold: -25, twarm: 13, pann: 120, above10: 3, pwarm: 90, lat: 70 }), 'tundra');
R.eq('rule forest: mild and wet', bn({}), 'forest');

const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fc-climate-'));
const outA = path.join(tmp, 'a.js'), outB = path.join(tmp, 'b.js');
const run = out => cp.execFileSync(process.execPath, [path.join(ROOT, 'tools/build_climate.js'), '--no-shapes', '--out', out], { env: Object.assign({}, process.env, { FC_DATE: '2000-01-01' }), stdio: 'pipe' });
try {
  run(outA); run(outB);
  R.ok('build is deterministic (two runs, same hash)', sha(outA) === sha(outB));
  const fresh = load(fs.readFileSync(outA, 'utf8')).FC.data.climate;
  const same = ['land', 'cont', 'elev', 'tann', 'pann', 'biome'].every(k => fresh[k] === C[k]) && JSON.stringify(fresh.monthly) === JSON.stringify(C.monthly) && JSON.stringify(fresh.enso) === JSON.stringify(C.enso);
  R.ok('committed js/data/climate.js matches a fresh build (not stale)', same);
} catch (e) { R.ok('builder runs', false, String(e.message).slice(0, 300)); }

/* ---- biomes made from it: same contract as biomes.js (architecture 5.4) ---- */
const Bm = ctx.FC.data.biomes;
R.ok('FC.data.biomes is provided too (drop-in for biomes.js)', !!Bm);
if (Bm) {
  R.eq('biomes order', Bm.order, ORDER);
  R.ok('biomes meta has source, licence, licenceStatus, cite', ['source', 'licence', 'cite'].every(k => typeof Bm.meta[k] === 'string' && Bm.meta[k].length > 5) && Bm.meta.licenceStatus === 'ok');
  const fc = Bm.shapes;
  R.ok('shapes is a FeatureCollection of 7 MultiPolygons in draw order', fc && fc.type === 'FeatureCollection' && fc.features.length === 7 && fc.features.every((f, i) => f.properties.biome === ORDER[i] && f.geometry.type === 'MultiPolygon'));
  const d3 = ctx.d3, feats = fc.features;
  let inv = 0; feats.forEach(f => f.geometry.coordinates.forEach(poly => { if (d3.geoArea({ type: 'Polygon', coordinates: poly }) > 1) inv++; }));
  R.eq('no inverted polygon (d3.geoArea under 1 sr each)', inv, 0);
  // the polygon that wins (last in draw order) at each sanity place matches the grid biome in most places
  const win = (lon, lat) => { let w = null; feats.forEach(f => { if (d3.geoContains(f, [lon, lat])) w = f.properties.biome; }); return w; };
  let agree = 0, tot = 0; B.SANITY.forEach(p => { const a = C.at(p[1], p[2]); if (!a.land) return; tot++; if (p[3].indexOf(win(p[1], p[2])) >= 0) agree++; });
  R.ok('drawn outlines agree with the grid at ' + agree + ' of ' + tot + ' sanity places (at least 85 percent)', tot > 0 && agree / tot >= 0.85, agree + '/' + tot);
}
try { fs.rmSync(tmp, { recursive: true }); } catch (e) { /* ignore */ }
R.done();
