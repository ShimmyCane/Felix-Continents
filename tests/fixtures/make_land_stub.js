/* Dev-time generator for tests/fixtures/land_stub.js (never loaded by the page; Node only).
 *
 * The stub exists only so the globe engine (js/globe/*) can be run and tested before, or without, the real
 * js/data/land.js (agent D1). It follows the shape in docs/architecture.md section 5.1 but is crude: continents
 * and plates are assigned by hand-written country lists, Russia is cut at 60 degrees east, France's overseas
 * part (French Guiana) goes to South America, the lakes are ellipses, and the oceans are boxes.
 *
 * Source data:  world-atlas 2.0.2 (countries-110m), ISC licence, which is Natural Earth data (public domain).
 * Packages are installed OUTSIDE the repo (scratch folder). Run:
 *   NODE_PATH=/tmp/claude-0/s/434304719499/scratchpad/G1/node_modules node tests/fixtures/make_land_stub.js
 * Packages used: world-atlas, topojson-client, polygon-clipping (MIT), d3-geo (ISC).
 */
const fs = require('fs');
const path = require('path');
const topo = require('topojson-client');
const pc = require('polygon-clipping');
const d3 = require('d3-geo');

const T = require('world-atlas/countries-110m.json');
const all = topo.feature(T, T.objects.countries).features;

const CONT = {
  africa: 'Tanzania|W. Sahara|Dem. Rep. Congo|Somalia|Kenya|Sudan|Chad|South Africa|Lesotho|Zimbabwe|Botswana|Namibia|Senegal|Mali|Mauritania|Benin|Niger|Nigeria|Cameroon|Togo|Ghana|Côte d\'Ivoire|Guinea|Guinea-Bissau|Liberia|Sierra Leone|Burkina Faso|Central African Rep.|Congo|Gabon|Eq. Guinea|Zambia|Malawi|Mozambique|eSwatini|Angola|Burundi|Madagascar|Gambia|Tunisia|Algeria|Morocco|Egypt|Libya|Ethiopia|Djibouti|Somaliland|Uganda|Rwanda|S. Sudan|Eritrea',
  asia: 'Kazakhstan|Uzbekistan|Indonesia|Timor-Leste|Israel|Lebanon|Palestine|Jordan|United Arab Emirates|Qatar|Kuwait|Iraq|Oman|Cambodia|Thailand|Laos|Myanmar|Vietnam|North Korea|South Korea|Mongolia|India|Bangladesh|Bhutan|Nepal|Pakistan|Afghanistan|Tajikistan|Kyrgyzstan|Turkmenistan|Iran|Syria|Armenia|Turkey|Sri Lanka|China|Taiwan|Azerbaijan|Georgia|Philippines|Malaysia|Brunei|Japan|Yemen|Saudi Arabia|Cyprus|N. Cyprus',
  europe: 'Norway|France|Sweden|Belarus|Ukraine|Poland|Austria|Hungary|Moldova|Romania|Lithuania|Latvia|Estonia|Germany|Bulgaria|Greece|Albania|Croatia|Switzerland|Luxembourg|Belgium|Netherlands|Portugal|Spain|Ireland|Italy|Denmark|United Kingdom|Iceland|Slovenia|Finland|Slovakia|Czechia|Bosnia and Herz.|Macedonia|Serbia|Montenegro|Kosovo',
  'north-america': 'Canada|United States of America|Haiti|Dominican Rep.|Bahamas|Greenland|Mexico|Panama|Costa Rica|Nicaragua|Honduras|El Salvador|Guatemala|Belize|Puerto Rico|Jamaica|Cuba|Trinidad and Tobago',
  'south-america': 'Argentina|Chile|Falkland Is.|Uruguay|Brazil|Bolivia|Peru|Colombia|Venezuela|Guyana|Suriname|Ecuador|Paraguay',
  oceania: 'Fiji|Papua New Guinea|Vanuatu|New Caledonia|Solomon Is.|New Zealand|Australia',
  antarctica: 'Antarctica|Fr. S. Antarctic Lands'
};
const contOf = {};
Object.keys(CONT).forEach(c => CONT[c].split('|').forEach(n => { contOf[n] = c; }));
const ARABIA = 'Saudi Arabia|Yemen|Oman|United Arab Emirates|Qatar|Kuwait|Jordan|Iraq|Syria|Lebanon|Israel|Palestine'.split('|');
const INDIA = 'India|Pakistan|Bangladesh|Nepal|Bhutan|Sri Lanka'.split('|');
function plateOf(name, cont) {
  if (name === 'Greenland') return 'GL';
  if (name === 'Madagascar') return 'MG';
  if (ARABIA.indexOf(name) >= 0) return 'AR';
  if (INDIA.indexOf(name) >= 0) return 'IN';
  return { africa: 'AF', antarctica: 'AN', asia: 'EA', europe: 'EA', 'north-america': 'NA', oceania: 'AU', 'south-america': 'SA' }[cont];
}

const polysOf = g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const box = (x0, y0, x1, y1) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
const rev = rings => rings.map(r => r.slice().reverse());
const round = (v, k) => Math.round(v * k) / k;

/* countries (one feature per part when a country is cut) */
const countries = [];
let anon = 0;
all.forEach(f => {
  const name = f.properties.name;
  const id = f.id != null ? String(f.id) : '-99' + (++anon);
  const base = contOf[name] || (name === 'Russia' ? 'asia' : null);
  if (!base) throw new Error('no continent for ' + name);
  if (name === 'Russia') {
    const west = pc.intersection(polysOf(f.geometry), box(-181, -91, 60, 91)).map(rev);
    const east = pc.intersection(polysOf(f.geometry), box(60, -91, 181, 91)).map(rev);
    countries.push({ id: id + '-europe', name, continent: 'europe', plate: 'EA', country: id, polys: west });
    // the far-east piece across the date line stays with the rest of Russia (Asia)
    countries.push({ id: id + '-asia', name, continent: 'asia', plate: 'EA', country: id, polys: east.concat(polysOf(f.geometry).filter(p => p[0].every(pt => pt[0] <= -150))) });
    return;
  }
  if (name === 'France') {
    const guiana = polysOf(f.geometry).filter(p => p[0][0][0] < -30);
    const rest = polysOf(f.geometry).filter(p => p[0][0][0] >= -30);
    countries.push({ id: id + '-europe', name, continent: 'europe', plate: 'EA', country: id, polys: rest });
    countries.push({ id: id + '-south-america', name, continent: 'south-america', plate: 'SA', country: id, polys: guiana });
    return;
  }
  countries.push({ id, name, continent: base, plate: plateOf(name, base), polys: polysOf(f.geometry) });
});

/* Russia: the piece across the date line is a separate part of the far east; avoid listing it twice */
const russiaEast = countries.find(c => c.id === '643-asia');
{
  const seen = new Set(); const out = [];
  russiaEast.polys.forEach(p => { const k = JSON.stringify(p[0][0]); if (!seen.has(k)) { seen.add(k); out.push(p); } });
  russiaEast.polys = out;
}

/* simplify a ring by Douglas-Peucker (planar degrees); keeps closure */
function dp(points, tol) {
  const n = points.length; if (n < 8) return points;
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let dmax = 0, idx = -1;
    const ax = points[a][0], ay = points[a][1], bx = points[b][0], by = points[b][1];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((points[i][0] - ax) * dy - (points[i][1] - ay) * dx) / L;
      if (d > dmax) { dmax = d; idx = i; }
    }
    if (dmax > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  const out = points.filter((p, i) => keep[i]);
  return out.length >= 4 ? out : points;
}
function shape(polys, k, tol) {         // polys -> rounded, optionally simplified coordinates (d3 orientation expected)
  const out = [];
  polys.forEach(poly => {
    const rings = [];
    poly.forEach(r => {
      let rr = tol ? dp(r, tol) : r;
      rr = rr.map(p => [round(p[0], k), round(p[1], k)]);
      const dedup = rr.filter((p, i) => i === 0 || p[0] !== rr[i - 1][0] || p[1] !== rr[i - 1][1]);
      if (dedup.length >= 4) rings.push(dedup);
    });
    if (rings.length) out.push(rings);
  });
  return out;
}
const geomOf = polys => ({ type: 'MultiPolygon', coordinates: polys });

/* dissolve by group (planar union, then reverse rings back to the d3 clockwise convention) */
function dissolve(list) {
  const u = pc.union(list[0], ...list.slice(1));
  const area = r => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(s / 2); };
  // drop zero-area slivers that the planar union can leave as holes, then flip to the d3 clockwise convention
  const polys = u.map(poly => poly.filter((r, i) => i === 0 || area(r) > 1e-3)).filter(poly => area(poly[0]) > 1e-4).map(rev);
  // stub only: a planar sliver with very long edges can be read as the other side of the sphere; drop those
  return polys.filter(poly => { const a = d3.geoArea({ type: 'Polygon', coordinates: poly }); return a > 0 && a < 2 * Math.PI; });
}
function group(key) {
  const m = {};
  countries.forEach(c => { (m[c[key]] = m[c[key]] || []).push(...c.polys); });
  return m;
}
const byCont = group('continent'), byPlate = group('plate');

function feature(id, props, polys) { return { type: 'Feature', id, properties: Object.assign({ id }, props), geometry: geomOf(polys) }; }

const NAMES = { africa: 'Africa', antarctica: 'Antarctica', asia: 'Asia', europe: 'Europe', 'north-america': 'North America', oceania: 'Oceania', 'south-america': 'South America' };
const PNAMES = { NA: 'North American plate', GL: 'Greenland', SA: 'South American plate', AF: 'African plate', MG: 'Madagascar', AR: 'Arabian plate', EA: 'Eurasian plate', IN: 'Indian plate', AU: 'Australian plate', AN: 'Antarctic plate' };

const contPolys = {}, platePolys = {};
Object.keys(byCont).forEach(c => { contPolys[c] = dissolve(byCont[c]); });
Object.keys(byPlate).forEach(p => { platePolys[p] = dissolve(byPlate[p]); });

/* a wobbly ice cap above about 75 north, wound the d3 way (clockwise seen from above the sphere = west to east along the cap edge reversed) */
function cap() {
  const pts = [];
  for (let lon = 180; lon >= -180; lon -= 4) {
    const a = lon * Math.PI / 180;
    pts.push([lon, 76.5 + 2.2 * Math.sin(3 * a + 0.4) + 1.3 * Math.sin(7 * a + 1.1) + 0.8 * Math.cos(11 * a)]);
  }
  return [[pts]];
}
/* a few lakes as ellipses (stub only) */
function lake(id, name, c, rx, ry) {
  const ring = [];
  for (let i = 0; i <= 24; i++) { const a = -i / 24 * 2 * Math.PI; ring.push([round(c[0] + rx * Math.cos(a), 100), round(c[1] + ry * Math.sin(a), 100)]); }
  ring[ring.length - 1] = ring[0].slice();
  return { type: 'Feature', id, properties: { id, name }, geometry: { type: 'Polygon', coordinates: [ring] } };
}

function build(k, tol) {
  const fc = f => ({ type: 'FeatureCollection', features: f });
  const out = {
    meta: { source: 'world-atlas 2.0.2 countries-110m (Natural Earth, public domain); stub assignment by hand', licence: 'ISC (world-atlas); Natural Earth public domain', generated: '2026-12-11', simplify: tol ? 'Douglas-Peucker ' + tol + ' deg' : 'none', stub: true },
    continents: fc(Object.keys(contPolys).map(c => feature(c, { name: NAMES[c] }, shape(contPolys[c], k, tol)))),
    countries: fc(countries.map(c => ({ type: 'Feature', id: c.id, properties: { name: c.name, continent: c.continent, plate: c.plate, country: c.country || c.id }, geometry: geomOf(shape(c.polys, k, tol).filter(poly => { const a = d3.geoArea({ type: 'Polygon', coordinates: poly }); return a > 0 && a < 2 * Math.PI; })) })).filter(f => f.geometry.coordinates.length)),
    plates: fc(Object.keys(platePolys).map(p => feature(p, { name: PNAMES[p] }, shape(platePolys[p], k, tol)))),
    seaIce: { type: 'Feature', id: 'sea-ice', properties: { id: 'sea-ice', name: 'Arctic sea ice' }, geometry: geomOf(shape(cap(), k, 0)) },
    lakes: fc([lake('superior', 'Lake Superior', [-87.5, 47.6], 3.3, 1.3), lake('victoria', 'Lake Victoria', [33, -1.3], 1.6, 1.6), lake('baikal', 'Lake Baikal', [108, 53.5], 2.2, 0.55), lake('caspian', 'Caspian Sea', [50.5, 41.5], 2.4, 4.8)]),
    centers: { 'africa': [20, 5], 'antarctica': [80, -80], 'asia': [95, 45], 'europe': [15, 50], 'north-america': [-100, 45], 'oceania': [135, -25], 'south-america': [-60, -12] }
  };
  return out;
}
const HI = build(100, 0.0), LO = build(10, 0.55);

/* sanity: windings and areas */
['hi', 'lo'].forEach((n, i) => {
  const D = i ? LO : HI;
  D.continents.features.forEach(f => {
    const a = d3.geoArea(f);
    if (!(a > 0 && a < 2 * Math.PI)) throw new Error(n + ' continent winding wrong: ' + f.id + ' area ' + a);
  });
  D.plates.features.forEach(f => { const a = d3.geoArea(f); if (!(a > 0 && a < 2 * Math.PI)) throw new Error(n + ' plate winding wrong: ' + f.id + ' ' + a); });
  const sa = d3.geoArea(D.seaIce); if (!(sa > 0 && sa < 2 * Math.PI)) throw new Error(n + ' sea ice winding wrong ' + sa);
  D.lakes.features.forEach(f => { const a = d3.geoArea(f); if (!(a > 0 && a < 1)) throw new Error(n + ' lake winding wrong ' + f.id + ' ' + a); });
});
const count = D => { let n = 0; const walk = f => polysOf(f.geometry).forEach(p => p.forEach(r => { n += r.length; })); D.continents.features.forEach(walk); return n; };
console.log('continent points hi/lo:', count(HI), count(LO));

const header = `/* Felix Continents: TEST STUB for the land data (classic script, sets FC.data.landGeo and FC.data.oceans).
 *
 * This file only exists so the globe engine can be run and tested without the real js/data/land.js (agent D1).
 * It is NOT shipped by index.html. It follows docs/architecture.md section 5.1 but is rough: countries are
 * assigned to continents and plates by hand-written lists, Russia is cut at 60 degrees east (two features that
 * share properties.country), French Guiana is its own South America part, lakes are ellipses, oceans are boxes.
 *
 * Source:  world-atlas 2.0.2, countries-110m (https://github.com/topojson/world-atlas), ISC licence.
 *          The map data inside is Natural Earth (https://www.naturalearthdata.com), public domain.
 * Made by: tests/fixtures/make_land_stub.js (polygon-clipping union, planar), 2026-12-11. 'lo' is Douglas-Peucker 0.55 deg.
 */
`;
const body = `(function () {
  var FC = (window.FC = window.FC || {}); FC.data = FC.data || {};
  var HI = ${JSON.stringify(HI)};
  var LO = ${JSON.stringify(LO)};
  FC.data.land = { stub: true };
  FC.data.landGeo = function (detail) { return detail === 'lo' ? LO : HI; };
  FC.data.landGeo.isStub = true;
  var list = [
    { id: 'pacific',  name: 'Pacific Ocean',  label: [-150, 4],  blurb: 'The biggest ocean.' },
    { id: 'atlantic', name: 'Atlantic Ocean', label: [-32, 12],  blurb: 'Between the Americas, Europe and Africa.' },
    { id: 'indian',   name: 'Indian Ocean',   label: [78, -22],  blurb: 'Warm water south of Asia.' },
    { id: 'southern', name: 'Southern Ocean', label: [20, -62],  blurb: 'Cold water around Antarctica.' },
    { id: 'arctic',   name: 'Arctic Ocean',   label: [0, 86],    blurb: 'Frozen sea around the North Pole.' }
  ];
  FC.data.oceans = {
    list: list,
    at: function (lon, lat) {
      if (lat <= -60) return 'southern';
      if (lat >= 66) return 'arctic';
      if (lon >= -98 && lon < -60 && lat > 8 && lat < 32) return 'atlantic';
      if (lon >= -70 && lon < 20) return 'atlantic';
      if (lon >= 20 && lon < 120 && lat < 31) return 'indian';
      return 'pacific';
    }
  };
})();
`;
const out = path.join(__dirname, 'land_stub.js');
fs.writeFileSync(out, header + body);
console.log('wrote', out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
