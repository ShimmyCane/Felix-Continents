/* Tests for js/data/biomes.js (FC.data.biomes, architecture 5.4). Pure Node, no browser, no npm install:
 *   node tests/data_biomes.test.js
 * It loads the SAME d3-array and d3-geo files the page loads (vendor/*.min.js) and the data file into one vm context,
 * so what is tested is exactly what the page gets. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { reporter, ROOT } = require('./helpers.js');
const R = reporter('data_biomes');

const ctx = vm.createContext({});
ctx.window = ctx; ctx.self = ctx;
['vendor/d3-array.min.js', 'vendor/d3-geo.min.js', 'js/data/biomes.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }));
const d3 = ctx.d3;
const data = ctx.FC && ctx.FC.data && ctx.FC.data.biomes;
R.ok('FC.data.biomes exists', !!data);
if (!data) { R.done(); process.exit(); }

const ORDER = ['ice', 'tundra', 'taiga', 'forest', 'rainforest', 'grass', 'desert'];

/* ---- contract (section 5.4) ---- */
R.eq('order', data.order, ORDER);
R.ok('meta has source, licence, licenceStatus, cite', ['source', 'licence', 'licenceStatus', 'cite'].every(k => typeof data.meta[k] === 'string' && data.meta[k].length > 5), JSON.stringify(Object.keys(data.meta)));
R.ok('licenceStatus is said out loud (ok or unclear)', ['ok', 'unclear'].indexOf(data.meta.licenceStatus) >= 0, data.meta.licenceStatus);
const fc = data.shapes;
R.ok('shapes is a FeatureCollection of 7', fc && fc.type === 'FeatureCollection' && fc.features.length === 7);
R.eq('features are in draw order (properties.biome)', fc.features.map(f => f.properties.biome), ORDER);
R.ok('every feature is a MultiPolygon', fc.features.every(f => f.geometry.type === 'MultiPolygon'));

/* ---- geometry ---- */
const feats = {}; fc.features.forEach(f => { feats[f.properties.biome] = f; });
const TWO_PI = 2 * Math.PI;
let badCoord = 0, notRounded = 0, notClosed = 0, shortRing = 0, dup = 0, badOrient = 0, inverted = 0, nPoly = 0, nVert = 0, badPole = 0;
const ringSigned = r => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s / 2; };   // planar, y up: negative = clockwise
const areaOf = {};
ORDER.forEach(b => {
  let total = 0;
  feats[b].geometry.coordinates.forEach(poly => {
    nPoly++;
    poly.forEach((ring, k) => {
      if (ring.length < 4) shortRing++;
      if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) notClosed++;
      ring.forEach((p, i) => {
        nVert++;
        if (!Number.isFinite(p[0]) || !Number.isFinite(p[1]) || Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90) badCoord++;
        if (Math.abs(p[0] * 20 - Math.round(p[0] * 20)) > 1e-6 || Math.abs(p[1] * 20 - Math.round(p[1] * 20)) > 1e-6) notRounded++;
        if (i && p[0] === ring[i - 1][0] && p[1] === ring[i - 1][1]) dup++;
      });
      const s = ringSigned(ring);
      if (k === 0 ? s >= 0 : s <= 0) badOrient++;                       // exterior clockwise, holes counter-clockwise
    });
    const a = d3.geoArea({ type: 'Polygon', coordinates: poly });
    total += a;
    if (a > 1) inverted++;                                              // the largest real polygon is under 0.5 sr; an inverted one is about 12
  });
  areaOf[b] = total;
});
R.eq('no coordinate out of range or not a number', badCoord, 0);
R.eq('coordinates rounded to 0.05', notRounded, 0);
R.eq('every ring is closed', notClosed, 0);
R.eq('every ring has at least 4 points', shortRing, 0);
R.eq('no repeated points in a row', dup, 0);
R.eq('exterior rings clockwise, holes counter-clockwise (d3-geo)', badOrient, 0);
R.eq('no inverted polygon (d3.geoArea under 1 sr each)', inverted, 0);
R.ok('feature areas are sane (sr): none above 2 pi, total land-ish between 2 and 6', ORDER.every(b => d3.geoArea(feats[b]) < TWO_PI) && ORDER.reduce((s, b) => s + areaOf[b], 0) > 2 && ORDER.reduce((s, b) => s + areaOf[b], 0) < 6, JSON.stringify(areaOf));
// every biome appears, with a believable size (steradians; the whole sphere is 12.57)
const RANGE = { ice: [0.3, 0.6], tundra: [0.2, 0.5], taiga: [0.4, 0.9], forest: [0.8, 1.6], rainforest: [0.4, 1.0], grass: [0.8, 1.6], desert: [0.5, 1.1] };
ORDER.forEach(b => R.ok('biome ' + b + ' appears, area ' + areaOf[b].toFixed(3) + ' sr in ' + RANGE[b].join('..'), feats[b].geometry.coordinates.length > 0 && areaOf[b] >= RANGE[b][0] && areaOf[b] <= RANGE[b][1], areaOf[b]));
R.ok('some data (more than 3000 vertices)', nVert > 3000, nVert + ' vertices in ' + nPoly + ' polygons');

/* ---- size ---- */
const size = fs.statSync(path.join(ROOT, 'js/data/biomes.js')).size;
R.ok('js/data/biomes.js at most 400 KB (is ' + Math.round(size / 1024) + ' KB)', size <= 400 * 1024, size);

/* ---- which biome is drawn at a place: the last feature (draw order) that contains it ----
 * A bounding-box test first (cheap) then d3.geoContains on the polygon; a polygon that circles a pole has a box that spans all longitudes. */
const boxes = {};
ORDER.forEach(b => { boxes[b] = feats[b].geometry.coordinates.map(poly => {
  const xs = poly[0].map(p => p[0]), ys = poly[0].map(p => p[1]);
  return { poly, x0: Math.min.apply(null, xs) - 0.6, x1: Math.max.apply(null, xs) + 0.6, y0: Math.min.apply(null, ys) - 0.6, y1: Math.max.apply(null, ys) + 0.6 };
}); });
const inBiome = (b, lat, lon) => boxes[b].some(o => lon >= o.x0 && lon <= o.x1 && lat >= o.y0 && lat <= o.y1 && d3.geoContains({ type: 'Polygon', coordinates: o.poly }, [lon, lat]));
const containing = (lat, lon) => ORDER.filter(b => inBiome(b, lat, lon));
const biomeAt = (lat, lon) => { const c = containing(lat, lon); return c.length ? c[c.length - 1] : null; };
R.ok('d3.geoContains on whole features agrees with the box-filtered test (3 places)', [[23, 12], [-80, 0], [48, 2]].every(([la, lo]) => ORDER.filter(b => d3.geoContains(feats[b], [lo, la])).join() === containing(la, lo).join()));

// [name, lat, lon, expected biome]  (lat first, as people say it; GeoJSON below is [lon, lat])
const SPOTS = [
  ['Sahara', 23, 12, 'desert'], ['Amazon', -3, -60, 'rainforest'], ['Congo', 0, 22, 'rainforest'], ['Siberia', 62, 100, 'taiga'],
  ['central Greenland', 72, -40, 'ice'], ['Antarctica', -80, 0, 'ice'], ['Gobi', 43, 103, 'desert'], ['Australian outback', -25, 135, 'desert'],
  ['Serengeti', -2.5, 34.8, 'grass'], ['western Europe', 48, 2, 'forest'], ['high Arctic coast of Canada', 72, -100, 'tundra'],
  // more places a child will tap
  ['Tibetan plateau (high and cold)', 32, 88, 'tundra'], ['Mongolian steppe', 47, 105, 'grass'], ['Borneo', 1, 114, 'rainforest'],
  ['Brazilian cerrado', -15, -47, 'grass'], ['Canadian woods', 55, -100, 'taiga'], ['Arabian desert', 22, 48, 'desert'], ['Patagonian steppe', -45, -70, 'grass'],
  ['east of the US dry line (honest limit: woods)', 38.5, -85, 'forest'], ['Kalahari edge', -24, 22, 'desert'], ['Alaska north slope (Koppen says dry, we say tundra)', 70.3, -148.5, 'tundra'],
  ['Baffin Island', 68, -70, 'tundra'], ['Svalbard', 78.5, 16, 'tundra']
];
SPOTS.forEach(([name, lat, lon, want]) => { const got = biomeAt(lat, lon); R.ok(name + ' (' + lat + ', ' + lon + ') is ' + want, got === want, 'got ' + got + ' (' + containing(lat, lon).join(',') + ')'); });

/* ---- date line and poles ---- */
const both = (name, lat, lon) => R.ok(name + ' is covered on both sides of the date line', !!biomeAt(lat, lon) && !!biomeAt(lat, -lon), 'east ' + biomeAt(lat, lon) + ', west ' + biomeAt(lat, -lon));
both('Chukotka', 66, 179.8);
both('Antarctica (82 S, Ross Ice Shelf)', -82, 179.9);
both('Antarctica (88 S)', -88, 179.9);
both('Fiji', -16.8, 179.9);
R.ok('the south pole is ice', biomeAt(-89.9, 0) === 'ice' && biomeAt(-89.9, 90) === 'ice' && biomeAt(-89.9, -135) === 'ice');
R.ok('the open Arctic Ocean is not covered (the sea ice layer has it)', biomeAt(88, 0) === null);
R.ok('the open Pacific is not covered', biomeAt(0, -150) === null && biomeAt(-40, -120) === null);

/* ---- every real land place is covered, also on coasts and islands (the layer clips to the land when it draws) ---- */
const PLACES = [
  ['London', 51.5, -0.1], ['Cape Town', -33.9, 18.4], ['Sydney', -33.9, 151.2], ['Tokyo', 35.7, 139.7], ['Reykjavik', 64.1, -21.9], ['Honolulu', 21.3, -157.9],
  ['Singapore', 1.35, 103.8], ['Wellington', -41.3, 174.8], ['Hobart', -42.9, 147.3], ['Punta Arenas', -53.2, -70.9], ['Nuuk', 64.2, -51.7],
  ['Longyearbyen', 78.2, 15.6], ['Male, Maldives', 4.2, 73.5], ['Havana', 23.1, -82.4], ['Manila', 14.6, 121], ['Colombo', 6.9, 79.9],
  ['Anchorage', 61.2, -149.9], ['Dakar', 14.7, -17.5], ['Lagos', 6.5, 3.4], ['Perth', -31.95, 115.9], ['Darwin', -12.5, 130.8],
  ['Port Moresby', -9.5, 147.2], ['Port Louis, Mauritius', -20.2, 57.5], ['Tahiti', -17.65, -149.4], ['Cairo', 30, 31.2], ['Istanbul', 41, 29],
  ['Vancouver', 49.3, -123.1], ['Lima', -12, -77], ['Rio de Janeiro', -22.9, -43.2], ['Mumbai', 19.1, 72.9], ['Madagascar east coast', -18, 49.4],
  ['Sicily', 37.5, 14], ['Crete', 35.2, 25], ['Sri Lanka', 7.5, 80.7], ['Newfoundland', 48.8, -56], ['Tierra del Fuego', -54, -68], ['Svalbard', 78.5, 16],
  ['Hokkaido', 43.2, 142.8], ['Cuba', 21.8, -79.5], ['Iceland interior', 64.8, -18.5], ['Ellesmere Island', 79.5, -80], ['Baffin Island', 68, -70]
];
const missing = PLACES.filter(([n, lat, lon]) => !biomeAt(lat, lon)).map(p => p[0]);
R.eq('every one of ' + PLACES.length + ' coastal and island places is inside some biome', missing, []);

/* ---- neighbours overlap only a little (draw order decides; no big double cover) ---- */
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
let covered = 0, multi = 0, triple = 0;
for (let i = 0; i < 6000; i++) {
  const lat = Math.asin(2 * rnd() - 1) * 180 / Math.PI, lon = rnd() * 360 - 180;
  const n = containing(lat, lon).length;
  if (n) covered++; if (n > 1) multi++; if (n > 2) triple++;
}
R.ok('about a third of the globe is covered (' + (100 * covered / 6000).toFixed(1) + '%)', covered > 6000 * 0.2 && covered < 6000 * 0.45);
R.ok('overlap is slight: ' + (100 * multi / covered).toFixed(1) + '% of covered points are in 2 biomes (under 6%)', multi / covered < 0.06);
R.ok('three-way overlap is rare (' + triple + ' points)', triple / covered < 0.005);

R.done();
