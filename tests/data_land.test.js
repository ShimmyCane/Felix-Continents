/* Node test for js/data/land.js. Run: node tests/data_land.test.js (no network, no npm needed). */
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.resolve(__dirname, '..');
const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['vendor/d3-array.min.js', 'vendor/d3-geo.min.js', 'js/data/land.js'])
  vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8'), ctx, { filename: f });
const d3 = ctx.d3, FC = ctx.FC;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const names = ['africa', 'antarctica', 'asia', 'europe', 'north-america', 'oceania', 'south-america'];
const PL = ['AF', 'AN', 'AR', 'AU', 'EA', 'GL', 'IN', 'MG', 'NA', 'SA'];

ok(fs.statSync(path.join(R, 'js/data/land.js')).size <= 1.2e6, 'land.js <= 1.2 MB');
let t = Date.now(); const g = FC.data.landGeo('hi'); const ms = Date.now() - t;
ok(ms < 150, 'landGeo hi under 150 ms (' + ms + ')');
ok(FC.data.landGeo('hi') === g, 'landGeo cached');
const lo = FC.data.landGeo('lo'); ok(lo && lo.continents.features.length === 7, 'lo detail has 7 continents');

const cont = {}; g.continents.features.forEach(f => cont[f.id || f.properties.id || f.properties.continent || f.properties.name] = f);
const cf = g.continents.features;
ok(cf.length === 7, '7 continents');
const cid = f => f.id || f.properties.id || f.properties.continent;
const contOf = (lo_, la) => cf.filter(f => d3.geoContains(f, [lo_, la])).map(cid);
const range = { africa: [28, 32], antarctica: [11, 14], asia: [40, 46], europe: [9, 11], 'north-america': [22, 26], oceania: [8, 10], 'south-america': [17, 19] };
cf.forEach(f => {
  const a = d3.geoArea(f) * 6371.0088 ** 2 / 1e6, id = cid(f), r = range[id];
  ok(r && a >= r[0] && a <= r[1], 'area ' + id + ' ' + a.toFixed(2));
  ok(d3.geoArea(f) < 2 * Math.PI, 'winding ' + id);
});
ok(g.plates.features.length === 10 && g.plates.features.every(f => PL.includes(f.id || f.properties.plate)), '10 plates');
g.plates.features.forEach(f => ok(d3.geoArea(f) < 2 * Math.PI, 'plate winding'));
ok(d3.geoArea(g.seaIce) < 2 * Math.PI && d3.geoContains(g.seaIce, [0, 90]), 'sea ice contains north pole');

const cs = g.countries.features;
ok(cs.length > 150, 'countries ' + cs.length);
ok(cs.every(f => names.includes(f.properties.continent) && PL.includes(f.properties.plate) && f.properties.country), 'every country has continent, plate, country');
const keys = new Set(cs.map(f => f.properties.key)); ok(keys.size === cs.length, 'unique keys');

const pts = [
  ['Brasilia', -47.9, -15.8, 'south-america'], ['Buenos Aires', -58.4, -34.6, 'south-america'], ['Lima', -77.0, -12.0, 'south-america'], ['Bogota', -74.1, 4.7, 'south-america'],
  ['Mexico City', -99.1, 19.4, 'north-america'], ['Panama City', -79.5, 9.0, 'north-america'], ['Nuuk', -50.0, 64.5, 'north-america'],
  ['New York', -75.0, 41.5, 'north-america'], ['Toronto', -79.4, 43.7, 'north-america'], ['Havana', -82.4, 23.1, 'north-america'], ['Anchorage', -150, 61.2, 'north-america'],
  ['Honolulu', -158.0, 21.45, 'oceania'], ['Sydney', 151.0, -33.8, 'oceania'], ['Wellington', 175.5, -40.5, 'oceania'], ['Port Moresby', 147.2, -9.4, 'oceania'], ['Perth', 116.0, -32.0, 'oceania'],
  ['Cairo', 31.2, 30.0, 'africa'], ['Cape Town', 18.6, -34.0, 'africa'], ['Nairobi', 36.8, -1.3, 'africa'], ['Lagos', 3.4, 6.5, 'africa'], ['Antananarivo', 47.5, -18.9, 'africa'], ['Suez', 32.55, 29.97, 'africa'],
  ['Istanbul Europe', 27.5, 41.2, 'europe'], ['Moscow', 37.6, 55.8, 'europe'], ['Reykjavik', -21.9, 64.1, 'europe'], ['Paris', 2.3, 48.8, 'europe'], ['Madrid', -3.7, 40.4, 'europe'], ['Perm', 56.2, 58.0, 'europe'], ['Atyrau', 51.9, 47.1, 'europe'],
  ['Ankara', 32.9, 39.9, 'asia'], ['Novosibirsk', 83.0, 55.0, 'asia'], ['Yekaterinburg', 60.6, 56.8, 'asia'], ['Tbilisi', 44.8, 41.7, 'asia'], ['Delhi', 77.2, 28.6, 'asia'], ['Tokyo', 139.7, 35.7, 'asia'], ['Beijing', 116.4, 39.9, 'asia'], ['Riyadh', 46.7, 24.7, 'asia'], ['Vladivostok', 132.5, 44.0, 'asia'], ['Jerusalem', 35.2, 31.8, 'asia'], ['Jakarta', 106.8, -6.2, 'asia'],
  ['South Pole', 0, -89.5, 'antarctica'], ['McMurdo', 166.7, -77.8, 'antarctica']];
ok(pts.length >= 40, '40+ points');
pts.forEach(([nm, lo_, la, want]) => { const c = contOf(lo_, la); ok(c.length === 1 && c[0] === want, nm + ' -> ' + c.join('|') + ' (want ' + want + ')'); });
const plOf = (lo_, la) => g.plates.features.filter(f => d3.geoContains(f, [lo_, la])).map(f => f.id || f.properties.plate);
[['Delhi', 77.2, 28.6, 'IN'], ['Riyadh', 46.7, 24.7, 'AR'], ['Antananarivo', 47.5, -18.9, 'MG'], ['Nuuk', -50.0, 64.5, 'GL'], ['Cairo', 31.2, 30, 'AF']]
  .forEach(([nm, a, b, w]) => ok(plOf(a, b).join() === w, 'plate ' + nm + ' ' + plOf(a, b)));
for (let la = -80; la <= 80; la += 4) for (let lo_ = -180; lo_ < 180; lo_ += 4) ok(contOf(lo_, la).length <= 1, 'double claim ' + lo_ + ',' + la);
const ctr = g.centers; names.forEach(k => ok(ctr[k] && contOf(ctr[k][0], ctr[k][1]).join() === k, 'center ' + k));
const O = FC.data.oceans;
ok(O.list.length === 5 && O.list.every(o => o.label && o.blurb.split(/\s+/).length <= 12), 'oceans list/blurbs');
[[-150, 0, 'pacific'], [-30, 30, 'atlantic'], [80, -20, 'indian'], [0, -70, 'southern'], [0, 85, 'arctic']].forEach(([a, b, w]) => { const r = O.at(a, b); ok(r && (r.id || r) === w || (r && r.id === w), 'ocean ' + w); });
console.log(fails ? fails + ' of ' + n + ' FAILED' : 'all ' + n + ' checks passed'); process.exit(fails ? 1 : 0);
