/* Data test for js/data/features.js (pure Node, no browser). Run: node tests/data_features.test.js
 * Checks the schema of every entry, the counts, spot-check coordinates, river waypoints, and (when js/data/land.js
 * is the real file) that every land pin falls inside a country of the right continent and plate. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, reporter } = require('./helpers.js');

const t = reporter('features data');

function load(files) {
  const ctx = { window: {}, console };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  files.forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }));
  ctx.window.__global = ctx;
  return ctx.window;
}

const w = load(['js/data/features.js']);
const F = w.FC && w.FC.data && w.FC.data.features;
t.ok(!!F, 'FC.data.features exists');
if (!F) { t.done(); return; }

const KINDS = ['mountain', 'volcano', 'river', 'desert', 'forest', 'canyon', 'falls', 'reef', 'lake', 'island', 'animal', 'wonder'];
const CONTINENTS = ['africa', 'antarctica', 'asia', 'europe', 'north-america', 'oceania', 'south-america'];
const PLATES10 = ['NA', 'GL', 'SA', 'AF', 'MG', 'AR', 'EA', 'IN', 'AU', 'AN'];
const PLATES_ALL = PLATES10.concat(['PA', 'NZ', 'CO', 'CA', 'PH', 'JF', 'NU', 'SO']);
const ZOOM = { 1: 1, 2: 1.8, 3: 2.6 };

const words = s => String(s).trim().split(/\s+/).length;
const lonlatOk = p => Array.isArray(p) && p.length === 2 && typeof p[0] === 'number' && typeof p[1] === 'number' &&
  p[0] >= -180 && p[0] <= 180 && p[1] >= -90 && p[1] <= 90;
const near = (p, lon, lat, tol) => Math.abs(p[0] - lon) <= tol && Math.abs(p[1] - lat) <= tol;

// ---------- counts ----------
t.ok(F.landmarks.length >= 52, 'at least 52 landmarks (' + F.landmarks.length + ')');
CONTINENTS.forEach(c => {
  const n = F.landmarks.filter(l => l.continent === c).length;
  t.ok(c === 'antarctica' ? n >= 4 : n >= 8, c + ' has enough landmarks (' + n + ')');
});
t.eq('12 rivers', F.rivers.length, 12);
t.eq('25 volcanoes', F.volcanoes.length, 25);
t.eq('15 quakes', F.quakes.length, 15);
t.eq('16 boundaries', F.boundaries.length, 16);

// ---------- unique ids ----------
const ids = [].concat(F.landmarks, F.rivers, F.volcanoes, F.quakes, F.boundaries).map(e => e.id);
t.eq('all ids are unique across the five lists', new Set(ids).size, ids.length);

// ---------- landmarks ----------
F.landmarks.forEach(l => {
  const w0 = l.id + ': ';
  t.ok(typeof l.id === 'string' && l.name && l.emoji && l.blurb, w0 + 'has id, name, emoji, blurb');
  t.ok(KINDS.indexOf(l.kind) >= 0, w0 + 'kind ' + l.kind);
  t.ok(lonlatOk(l.lonlat), w0 + 'lonlat in range');
  t.ok(CONTINENTS.indexOf(l.continent) >= 0, w0 + 'continent');
  t.ok(PLATES10.indexOf(l.plate) >= 0, w0 + 'plate ' + l.plate);
  t.ok(words(l.blurb) <= 12, w0 + 'blurb at most 12 words (' + words(l.blurb) + ')');
  t.ok(!l.fact || words(l.fact) <= 14, w0 + 'fact at most 14 words');
  t.ok(l.level >= 1 && l.level <= 3 && ZOOM[l.level] === l.minZoom, w0 + 'level matches minZoom');
  if (l.kind === 'wonder') t.eq(w0 + 'wonders are level 3', l.level, 3);
  if (l.since !== undefined || l.until !== undefined) {
    t.ok(l.kind === 'mountain' || l.kind === 'volcano', w0 + 'since/until only on mountains or volcanoes');
    t.ok(typeof l.since === 'number' && l.since > 0 && (l.until === undefined || (l.until >= 0 && l.until <= l.since)), w0 + 'since/until sane');
  }
  t.ok(!/\b(died|dead|killed|deaths?)\b/i.test(l.blurb), w0 + 'calm wording');
});

// ---------- rivers ----------
F.rivers.forEach(r => {
  t.ok(CONTINENTS.indexOf(r.continent) >= 0 && PLATES10.indexOf(r.plate) >= 0, r.id + ': continent and plate');
  t.ok(r.path.length >= 12 && r.path.length <= 25 && r.path.every(lonlatOk), r.id + ': 12 to 25 valid points (' + r.path.length + ')');
  t.ok(words(r.blurb) <= 12, r.id + ': blurb at most 12 words');
});
// waypoints well known cities and mouths that each river must pass within 0.6 degrees of a vertex or segment
function segDist(p, a, b) {
  const c = Math.cos(p[1] * Math.PI / 180);
  const ax = a[0] * c, ay = a[1], bx = b[0] * c, by = b[1], px = p[0] * c, py = p[1];
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  let u = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0; u = Math.max(0, Math.min(1, u));
  return Math.hypot(px - (ax + u * dx), py - (ay + u * dy));
}
function riverDist(r, p) { let m = 1e9; for (let i = 0; i + 1 < r.path.length; i++) m = Math.min(m, segDist(p, r.path[i], r.path[i + 1])); return m; }
const PASS = {
  'r-nile': [['Khartoum', 32.5, 15.6], ['Aswan', 32.9, 24.09], ['Cairo', 31.23, 30.05]],
  'r-congo': [['Kisangani', 25.2, 0.52], ['Kinshasa', 15.3, -4.3]],
  'r-zambezi': [['Victoria Falls', 25.86, -17.92], ['Tete', 33.58, -16.15]],
  'r-yangtze': [['Chongqing', 106.55, 29.56], ['Wuhan', 114.3, 30.55], ['Nanjing', 118.78, 32.06]],
  'r-ganges': [['Haridwar', 78.16, 29.95], ['Varanasi', 83.0, 25.3], ['Patna', 85.1, 25.6]],
  'r-mekong': [['Vientiane', 102.6, 17.97], ['Phnom Penh', 104.93, 11.57]],
  'r-danube': [['Vienna', 16.4, 48.2], ['Budapest', 19.05, 47.5], ['Belgrade', 20.45, 44.8]],
  'r-volga': [['Kazan', 49.1, 55.8], ['Volgograd', 44.5, 48.7], ['Astrakhan', 48.0, 46.35]],
  'r-mississippi': [['St Louis', -90.2, 38.63], ['Memphis', -90.05, 35.15], ['New Orleans', -90.07, 29.95]],
  'r-colorado': [['Moab', -109.55, 38.57], ['Grand Canyon', -112.1, 36.1]],
  'r-amazon': [['Iquitos', -73.25, -3.75], ['Manaus', -60.0, -3.1]],
  'r-murray': [['Albury', 146.9, -36.08], ['Mildura', 142.15, -34.2]]
};
F.rivers.forEach(r => (PASS[r.id] || []).forEach(q => {
  const d = riverDist(r, [q[1], q[2]]);
  t.ok(d <= 0.6, r.id + ' passes ' + q[0] + ' (' + d.toFixed(2) + ' deg)');
}));

// ---------- volcanoes ----------
F.volcanoes.forEach(v => {
  t.ok(lonlatOk(v.lonlat) && PLATES_ALL.indexOf(v.plate) >= 0, v.id + ': lonlat and plate');
  t.ok(words(v.blurb) <= 12, v.id + ': blurb at most 12 words (' + words(v.blurb) + ')');
  t.ok(!/\b(1[0-9]|20)\d\d\b/.test(v.blurb), v.id + ': no exact year in blurb');
});

// ---------- quakes (place on a plate edge only: no year, no name, no story; convo v0.5 q1) ----------
F.quakes.forEach(q => {
  t.ok(lonlatOk(q.lonlat) && q.mag >= 7 && q.mag <= 9.6, q.id + ': mag (dot size only) and lonlat');
  t.ok(q.year === undefined && q.name === undefined && q.blurb === undefined, q.id + ': no year, name or story fields');
  t.ok(!/\d{4}/.test(q.id), q.id + ': id has no year');
  t.eq(q.id + ': kind line', q.kind, 'A big shake long ago');
  t.eq(q.id + ': edge line', q.edge, 'Plates met here');
});

// ---------- boundaries ----------
F.boundaries.forEach(b => {
  t.ok(['bump', 'pull', 'slide'].indexOf(b.type) >= 0, b.id + ': type');
  t.ok(b.between.length === 2 && b.between.every(p => PLATES_ALL.indexOf(p) >= 0), b.id + ': between plates');
  t.ok(b.paths.length >= 1 && b.paths.every(p => p.length >= 2 && p.every(lonlatOk)), b.id + ': paths valid');
  t.ok(words(b.blurb) <= 12 && b.name, b.id + ': name and blurb');
  // no jump over 25 degrees of longitude inside one path (catches antimeridian wraps)
  t.ok(b.paths.every(p => p.every((pt, i) => !i || Math.abs(pt[0] - p[i - 1][0]) < 25)), b.id + ': no antimeridian jump');
});
['bump', 'pull', 'slide'].forEach(k => t.ok(F.boundaries.some(b => b.type === k), 'has a ' + k + ' boundary'));

// ---------- spot checks ----------
function pin(id) { return F.landmarks.filter(l => l.id === id)[0]; }
t.ok(near(pin('everest').lonlat, 86.93, 27.99, 0.05), 'Everest');
t.ok(near(pin('kilimanjaro').lonlat, 37.36, -3.07, 0.05), 'Kilimanjaro');
t.ok(near(pin('fuji').lonlat, 138.73, 35.36, 0.05), 'Fuji');
t.ok(near(pin('vinson').lonlat, -85.62, -78.53, 0.05), 'Vinson');
t.ok(near(pin('uluru').lonlat, 131.04, -25.34, 0.05), 'Uluru');
t.eq('Everest since 50 Ma', pin('everest').since, 50);
t.eq('Fuji since 0.1 Ma', pin('fuji').since, 0.1);

// ---------- every land pin falls on the right continent and plate (needs the real land.js) ----------
try {
  const land = load(['vendor/d3-array.min.js', 'vendor/d3-geo.min.js', 'js/data/land.js']);
  const geo = land.FC.data.landGeo && land.FC.data.landGeo('lo');
  const d3 = land.__global.d3;
  if (!geo || !d3 || !geo.countries) throw new Error('land.js is still a placeholder');
  const feats = geo.countries.features || geo.countries;
  const EXEMPT = { reef: 1, lake: 1 };
  const SKIP = { 'polar-bear': 1, 'south-pole': 1 };
  let checked = 0;
  const check = (id, kind, p, continent, plate, strictPlate) => {
    if (EXEMPT[kind] || SKIP[id]) return;
    const hit = feats.filter(f => d3.geoContains(f, p))[0];
    if (!hit) { t.ok(false, id + ': pin is inside some country polygon'); return; }
    checked++;
    if (continent) t.eq(id + ': continent matches land.js (' + hit.properties.country + ')', hit.properties.continent, continent);
    if (strictPlate) t.eq(id + ': plate matches land.js (' + hit.properties.country + ')', hit.properties.plate, plate);
  };
  // Everest sits on the Nepal/China border: land.js says EA (China side), the rock is the India plate, so skip its plate check
  F.landmarks.forEach(l => check(l.id, l.kind, l.lonlat, l.continent, l.plate, l.id !== 'everest'));
  F.volcanoes.forEach(v => check(v.id, 'volcano', v.lonlat, null, v.plate, v.plate !== 'PA'));
  t.ok(checked > 60, 'checked ' + checked + ' pins against land.js');
} catch (e) {
  console.log('SKIP land check: ' + e.message);
}

t.done();
