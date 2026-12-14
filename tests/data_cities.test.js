/* Data test for js/data/cities.js (pure Node, no browser). Run: node tests/data_cities.test.js
 * Checks schema, counts per continent, unique ids, and that each city lies on land on the right continent (FC.data.land).
 * Licence: original test code for this project. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT, reporter } = require('./helpers.js');
const t = reporter('cities data');
function load(files) {
  const ctx = { window: {}, console }; ctx.window.window = ctx.window; vm.createContext(ctx);
  files.forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }));
  ctx.window.__global = ctx; return ctx.window;
}
const w = load(['js/data/cities.js']);
const C = w.FC && w.FC.data && w.FC.data.cities;
t.ok(Array.isArray(C), 'FC.data.cities exists');
if (!Array.isArray(C)) { t.done(); return; }
const INHABITED = ['africa', 'asia', 'europe', 'north-america', 'oceania', 'south-america'];
t.ok(C.length >= 55 && C.length <= 80, 'about 60 cities (' + C.length + ')');
t.eq('ids are unique', new Set(C.map(c => c.id)).size, C.length);
t.eq('names are unique', new Set(C.map(c => c.name)).size, C.length);
INHABITED.forEach(k => t.ok(C.filter(c => c.continent === k).length >= 5, k + ' has at least 5 cities'));
t.eq('antarctica has none', C.filter(c => c.continent === 'antarctica').length, 0);
t.ok(C.filter(c => c.rank === 1).length >= 10, 'at least 10 rank-1 cities');
C.forEach(c => {
  t.ok(typeof c.id === 'string' && /^[a-z-]+$/.test(c.id), c.id + ': id');
  t.ok(/^[A-Za-z .,'-]+$/.test(c.name), c.id + ': plain English name, no digits');
  t.ok(Array.isArray(c.lonlat) && Math.abs(c.lonlat[0]) <= 180 && Math.abs(c.lonlat[1]) <= 90, c.id + ': lonlat in range');
  t.ok(INHABITED.indexOf(c.continent) >= 0, c.id + ': continent');
  t.ok([1, 2, 3].indexOf(c.rank) >= 0, c.id + ': rank');
  t.ok(typeof c.capital === 'boolean', c.id + ': capital flag');
  t.ok(!('population' in c) && !('pop' in c), c.id + ': no population number');
});
try {
  const land = load(['vendor/d3-array.min.js', 'vendor/d3-geo.min.js', 'js/data/land.js']);
  const d3 = land.__global.d3, geo = land.FC.data.landGeo('hi');
  if (!d3 || !geo || !geo.countries) throw new Error('land.js is still a placeholder');
  const feats = geo.countries.features || geo.countries;
  let n = 0;
  C.forEach(c => {
    const hit = feats.filter(f => d3.geoContains(f, c.lonlat))[0];
    if (!hit) { t.ok(false, c.id + ': is on land'); return; }
    n++; t.eq(c.id + ': continent matches land.js (' + hit.properties.country + ')', hit.properties.continent, c.continent);
  });
  t.ok(n === C.length, 'all ' + n + ' cities picked on land');
} catch (e) { t.ok(false, 'land check failed: ' + e.message); }
t.done();
