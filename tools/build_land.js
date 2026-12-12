#!/usr/bin/env node
/* Felix Continents: builds js/data/land.js (dev-time only, never loaded by the page).
 *
 * SOURCE   Natural Earth 1:50m admin-0 countries (public domain), via the npm package world-atlas 2.0.2 (ISC licence),
 *          countries-50m.json. Everything else (the Europe/Asia line, the sea-ice cap, ocean borders) is hand-made here.
 * RUN      npm install world-atlas@2.0.2 topojson-client topojson-server d3-geo   (in a folder OUTSIDE the repo)
 *          FC_TOOLS_MODULES=<that folder> node tools/build_land.js        (writes js/data/land.js)
 *
 * WHAT IT DOES
 *  1. Every country part (polygon) gets a continent and a plate by Natural Earth name (tables below). The script throws if
 *     a country is unassigned or a name in a table matches nothing.
 *  2. Russia and Kazakhstan are cut along the hand-drawn Europe/Asia line LINE (Kara Sea coast near the Urals, the Urals,
 *     the Ural river, the Caspian, south of the Caucasus crest, the Black Sea). Turkey needs no cutting: Natural Earth
 *     already has the Bosphorus and Dardanelles as water, so Thrace and Imbros (Gokceada) are Europe, Anatolia is Asia.
 *     Georgia, Armenia, Azerbaijan, Cyprus are Asia. Each cut or split country becomes several country features that
 *     share properties.country (the display name) and the same id; properties.key is unique.
 *  3. Pieces are put in one shared-arc topology (topojson-server), simplified once per arc (Douglas-Peucker on the sphere,
 *     0.05 deg hi, 0.3 deg lo), rounded to 0.01 deg, then continents and plates are dissolved with topojson mergeArcs
 *     (no seams: neighbours share arcs). Small islands (< 0.01 deg2 hi, 0.06 deg2 lo) are dropped, except Hawaii and the
 *     Caribbean, which keep their islands.
 *  4. Antarctica: Natural Earth stores it as a ring at -89.999 plus the coast; only the coast ring is kept (it encloses the
 *     pole), so there is no hole or ring at the pole.
 *
 * SPECIAL CASES (the contract is docs/architecture.md 5.1)
 *  - Panama is north-america (NA), Colombia south-america (SA): the cut is the border. Egypt is wholly africa (AF), Sinai
 *    included, as the contract says; Israel and Palestine are asia (AR), so Africa and Asia part at the Egypt border.
 *  - Greenland: north-america, plate GL. Caribbean and Central America: NA. Bermuda, Bahamas, Aruba, Curacao: NA.
 *  - Arabia (asia, AR): Saudi Arabia, Yemen, Oman, UAE, Qatar, Kuwait, Bahrain, Jordan, Israel, Palestine, Lebanon, Syria, Iraq.
 *    Socotra (a Yemeni island off the Horn of Africa) is africa (AF).
 *  - India group (asia, IN): India, Pakistan, Bangladesh, Nepal, Bhutan, Sri Lanka, Maldives, Siachen, Chagos (Br. Indian Ocean Ter.).
 *  - Madagascar: africa, MG. Comoros, Mayotte, Reunion, Mauritius, Seychelles, Cabo Verde, Sao Tome, St Helena: africa, AF.
 *  - Australia, New Zealand, Papua New Guinea and every Pacific island nation: oceania, AU (there is no Pacific plate in
 *    the contract, so far Pacific islands ride with AU; drift code may want to hide them in the past).
 *  - Parts: Hawaii oceania; Canary Islands and Madeira africa; Azores europe; French Guiana south-america; Guadeloupe and
 *    Martinique north-america; Reunion and Mayotte africa; Dutch Caribbean north-america; Galapagos and Juan Fernandez
 *    south-america; Easter Island oceania; Aleutians north-america; Svalbard and Jan Mayen europe; Cyprus asia;
 *    Indonesia east of 130E (New Guinea, Aru, Kai, Tanimbar, Raja Ampat) oceania/AU, the rest asia/EA (Sumatra, Java,
 *    Borneo, Sulawesi, Maluku, Lesser Sundas); Falklands and South Georgia south-america; Prince Edward Is. africa;
 *    Kerguelen, Crozet, Amsterdam, Heard and McDonald: antarctica (AN).
 *  - Iceland, Faroes, Svalbard, Greenland-side islands: Iceland europe/EA (it really straddles NA/EA).
 *  - Ids are ISO numeric strings. Natural Earth entries without one get user-assigned codes 900-905 (ISO reserves 900-999).
 *  - Display names: Natural Earth abbreviations are spelled out (FRIENDLY table).
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const EXTRA = (process.env.FC_TOOLS_MODULES || '').split(path.delimiter).filter(Boolean);
function need(name) {
  try { return require(name); } catch (e) { /* try the tools folder */ }
  for (const d of EXTRA) { try { return require(require.resolve(name, { paths: [d] })); } catch (e) { /* next */ } }
  throw new Error('Cannot find ' + name + '. Install it outside the repo and set FC_TOOLS_MODULES=<folder holding node_modules>');
}
const tc = need('topojson-client'), ts = need('topojson-server'), d3 = need('d3-geo');
const world = need('world-atlas/countries-50m.json');
const THEME = (() => { const sb = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/core/theme.js'), 'utf8'), sb); return sb.window.FC.theme; })();

const PI = Math.PI, DEG2 = (180 / PI) * (180 / PI);
const r6 = v => Math.round(v * 1e6) / 1e6;
const vec = p => { const a = p[0] * PI / 180, b = p[1] * PI / 180, c = Math.cos(b); return [c * Math.cos(a), c * Math.sin(a), Math.sin(b)]; };

/* ---------------- tables ---------------- */
const L = s => s.split('|');
const LISTS = [
  ['africa', 'AF', L("Algeria|Angola|Benin|Botswana|Burkina Faso|Burundi|Cabo Verde|Cameroon|Central African Rep.|Chad|Comoros|Congo|Côte d'Ivoire|Dem. Rep. Congo|Djibouti|Egypt|Eq. Guinea|Eritrea|eSwatini|Ethiopia|Gabon|Gambia|Ghana|Guinea|Guinea-Bissau|Kenya|Lesotho|Liberia|Libya|Malawi|Mali|Mauritania|Mauritius|Morocco|Mozambique|Namibia|Niger|Nigeria|Rwanda|Saint Helena|São Tomé and Principe|Senegal|Seychelles|Sierra Leone|Somalia|Somaliland|South Africa|S. Sudan|Sudan|Tanzania|Togo|Tunisia|Uganda|W. Sahara|Zambia|Zimbabwe")],
  ['africa', 'MG', L('Madagascar')],
  ['asia', 'AR', L('Saudi Arabia|Yemen|Oman|United Arab Emirates|Qatar|Kuwait|Bahrain|Jordan|Israel|Palestine|Lebanon|Syria|Iraq')],
  ['asia', 'IN', L('India|Pakistan|Bangladesh|Nepal|Bhutan|Sri Lanka|Maldives|Siachen Glacier|Br. Indian Ocean Ter.')],
  ['asia', 'EA', L('Afghanistan|Armenia|Azerbaijan|Brunei|Cambodia|China|Cyprus|N. Cyprus|Georgia|Hong Kong|Indonesia|Iran|Japan|Kyrgyzstan|Laos|Macao|Malaysia|Mongolia|Myanmar|North Korea|Philippines|Singapore|South Korea|Taiwan|Tajikistan|Thailand|Timor-Leste|Turkey|Turkmenistan|Uzbekistan|Vietnam|Russia|Kazakhstan')],
  ['europe', 'EA', L("Albania|Andorra|Åland|Austria|Belarus|Belgium|Bosnia and Herz.|Bulgaria|Croatia|Czechia|Denmark|Estonia|Faeroe Is.|Finland|France|Germany|Greece|Guernsey|Hungary|Iceland|Ireland|Isle of Man|Italy|Jersey|Kosovo|Latvia|Liechtenstein|Lithuania|Luxembourg|Macedonia|Malta|Moldova|Monaco|Montenegro|Netherlands|Norway|Poland|Portugal|Romania|San Marino|Serbia|Slovakia|Slovenia|Spain|Sweden|Switzerland|Ukraine|United Kingdom|Vatican")],
  ['north-america', 'NA', L('Anguilla|Antigua and Barb.|Aruba|Bahamas|Barbados|Belize|Bermuda|British Virgin Is.|Canada|Cayman Is.|Costa Rica|Cuba|Curaçao|Dominica|Dominican Rep.|El Salvador|Grenada|Guatemala|Haiti|Honduras|Jamaica|Mexico|Montserrat|Nicaragua|Panama|Puerto Rico|Saint Lucia|Sint Maarten|St-Barthélemy|St-Martin|St. Kitts and Nevis|St. Pierre and Miquelon|St. Vin. and Gren.|Trinidad and Tobago|Turks and Caicos Is.|U.S. Virgin Is.|United States of America')],
  ['north-america', 'GL', L('Greenland')],
  ['south-america', 'SA', L('Argentina|Bolivia|Brazil|Chile|Colombia|Ecuador|Falkland Is.|Guyana|Paraguay|Peru|S. Geo. and the Is.|Suriname|Uruguay|Venezuela')],
  ['oceania', 'AU', L('American Samoa|Ashmore and Cartier Is.|Australia|Cook Is.|Fiji|Fr. Polynesia|Guam|Indian Ocean Ter.|Kiribati|Marshall Is.|Micronesia|N. Mariana Is.|Nauru|New Caledonia|New Zealand|Niue|Norfolk Island|Palau|Papua New Guinea|Pitcairn Is.|Samoa|Solomon Is.|Tonga|Vanuatu|Wallis and Futuna Is.')],
  ['antarctica', 'AN', L('Antarctica|Fr. S. Antarctic Lands|Heard I. and McDonald Is.')]
];
const COUNTRY = {};
LISTS.forEach(([continent, plate, names]) => names.forEach(n => { if (COUNTRY[n]) throw new Error('listed twice: ' + n); COUNTRY[n] = { continent, plate }; }));
const AF = { continent: 'africa', plate: 'AF' }, OC = { continent: 'oceania', plate: 'AU' }, SAm = { continent: 'south-america', plate: 'SA' }, NAm = { continent: 'north-america', plate: 'NA' }, EU = { continent: 'europe', plate: 'EA' }, AN = { continent: 'antarctica', plate: 'AN' };
const inBox = (c, b) => c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3];
const PART_RULES = {   // p.cen = centroid [lon,lat]
  'United States of America': p => inBox(p.cen, [-162, 18, -154, 23]) ? OC : null,
  'France': p => (p.cen[0] < -50 && p.cen[1] < 10) ? SAm : (p.cen[0] < -55 && p.cen[1] > 10) ? NAm : (p.cen[0] > 40 && p.cen[1] < 0) ? AF : null,
  'Netherlands': p => p.cen[0] < -50 ? NAm : null,
  'Spain': p => (p.cen[0] < -12 && p.cen[1] < 30) ? AF : null,
  'Portugal': p => (p.cen[0] < -15 && p.cen[1] < 34) ? AF : null,
  'Chile': p => p.cen[0] < -100 ? OC : null,
  'Yemen': p => p.cen[0] > 50 ? AF : null,
  'Indonesia': p => p.cen[0] >= 130 ? OC : null,
  'Turkey': p => p.cen[0] < 29.5 ? EU : null,
  'South Africa': p => p.cen[1] < -40 ? AF : null,
  'Fr. S. Antarctic Lands': () => AN
};
const FRIENDLY = { 'United States of America': 'United States', 'Dem. Rep. Congo': 'DR Congo', 'Central African Rep.': 'Central African Republic', 'Dominican Rep.': 'Dominican Republic', 'Bosnia and Herz.': 'Bosnia and Herzegovina', 'Eq. Guinea': 'Equatorial Guinea', 'S. Sudan': 'South Sudan', 'W. Sahara': 'Western Sahara', 'Macedonia': 'North Macedonia', 'eSwatini': 'Eswatini', 'Solomon Is.': 'Solomon Islands', 'Marshall Is.': 'Marshall Islands', 'N. Mariana Is.': 'Northern Mariana Islands', 'U.S. Virgin Is.': 'US Virgin Islands', 'S. Geo. and the Is.': 'South Georgia', 'Br. Indian Ocean Ter.': 'British Indian Ocean Territory', 'Pitcairn Is.': 'Pitcairn Islands', 'Falkland Is.': 'Falkland Islands', 'Cayman Is.': 'Cayman Islands', 'British Virgin Is.': 'British Virgin Islands', 'Turks and Caicos Is.': 'Turks and Caicos Islands', 'Faeroe Is.': 'Faroe Islands', 'Cook Is.': 'Cook Islands', 'St. Vin. and Gren.': 'St Vincent and the Grenadines', 'St. Kitts and Nevis': 'St Kitts and Nevis', 'Antigua and Barb.': 'Antigua and Barbuda', 'St. Pierre and Miquelon': 'St Pierre and Miquelon', 'Wallis and Futuna Is.': 'Wallis and Futuna', 'Fr. Polynesia': 'French Polynesia', 'Fr. S. Antarctic Lands': 'French Southern Lands', 'Indian Ocean Ter.': 'Christmas and Cocos Islands', 'Heard I. and McDonald Is.': 'Heard and McDonald Islands', 'Ashmore and Cartier Is.': 'Ashmore and Cartier Islands', 'St-Martin': 'Saint Martin', 'St-Barthélemy': 'Saint Barthélemy', 'N. Cyprus': 'Northern Cyprus' };
const USER_IDS = { 'Kosovo': '900', 'Somaliland': '901', 'N. Cyprus': '902', 'Indian Ocean Ter.': '903', 'Siachen Glacier': '904', 'Ashmore and Cartier Is.': '905' };
const PLATE_NAMES = { NA: 'North America', GL: 'Greenland', SA: 'South America', AF: 'Africa', MG: 'Madagascar', AR: 'Arabia', EA: 'Eurasia', IN: 'India', AU: 'Australia', AN: 'Antarctica' };
const CONT_IDS = THEME.continentOrder.slice().sort();

/* ---------------- Europe/Asia line (lon, lat), north to south ---------------- */
const LINE = [
  [69.8, 80.0], [69.8, 74.2], [66.2, 70.7], [65.5, 69.3],                                   // Kara Sea, then the coast near the Kara river
  [64.8, 68.2], [63.2, 66.9], [61.6, 65.8], [60.2, 65.0],                                   // Polar Urals toward Mount Narodnaya
  [59.6, 63.9], [59.4, 62.5], [59.5, 61.0], [59.4, 59.8], [59.4, 58.7],                     // Northern Urals
  [59.9, 57.2], [59.9, 56.5], [59.8, 55.6], [58.9, 54.5], [59.2, 53.8],                     // Middle and Southern Urals
  [59.0, 53.4], [58.8, 52.2], [58.6, 51.3],                                                 // Ural river past Magnitogorsk to Orsk
  [57.4, 51.2], [56.0, 51.8], [55.1, 51.7], [53.6, 51.5], [52.2, 51.4], [51.4, 51.2],        // west to Orenburg and Uralsk
  [51.2, 50.2], [51.7, 49.2], [51.8, 48.2], [51.9, 47.2], [52.6, 46.9],                     // south to Atyrau
  [53.2, 46.5], [52.0, 46.1], [50.4, 45.5], [49.2, 44.5], [49.0, 42.0], [49.6, 41.0],        // mouth, then across the Caspian (water)
  [47.0, 40.6], [44.0, 41.0], [41.9, 41.7],                                                 // south of the Caucasus crest (Georgia, Azerbaijan are Asia)
  [38.0, 42.2], [33.0, 42.2], [29.8, 41.5]                                                  // Black Sea to the Bosphorus
];
const EPOLY = LINE.concat([[29.8, 30], [-60, 30], [-60, 85], [69.8, 85]]);
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const inE = p => inPoly(p, EPOLY);
function segInter(a, b, c, d) {   // edge a-b against line segment c-d; canonical order so neighbours get identical points
  let flip = false, A = a, B = b;
  if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])) { A = b; B = a; flip = true; }
  const rx = B[0] - A[0], ry = B[1] - A[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx; if (den === 0) return null;
  const qx = c[0] - A[0], qy = c[1] - A[1];
  let t = (qx * sy - qy * sx) / den; const u = (qx * ry - qy * rx) / den;
  if (!(t > 0 && t < 1 && u >= 0 && u < 1)) return null;
  const p = [r6(A[0] + t * rx), r6(A[1] + t * ry)];
  return { t: flip ? 1 - t : t, u, p };
}
/* splits one closed ring by LINE; returns { west:[rings], east:[rings] }; vertices are never altered, only crossings added */
function splitRing(ring0) {
  const jumps = ring0.some((p, i) => i && Math.abs(p[0] - ring0[i - 1][0]) > 180);
  let pts = ring0.slice(0, -1).map(p => [p[0] < 0 && jumps ? p[0] + 360 : p[0], p[1]]);
  const n = pts.length, verts = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n]; verts.push({ p: a, s: null });
    const hits = [];
    for (let j = 0; j + 1 < LINE.length; j++) { const h = segInter(a, b, LINE[j], LINE[j + 1]); if (h) hits.push({ t: h.t, p: h.p, s: j + h.u }); }
    hits.sort((x, y) => x.t - y.t); hits.forEach(h => verts.push({ p: h.p, s: h.s }));
  }
  const m = verts.length, C = []; verts.forEach((v, i) => { if (v.s !== null) C.push(i); });
  if (!C.length) { const o = {}; o[inE(pts[0]) ? 'west' : 'east'] = [ring0]; return Object.assign({ west: [], east: [] }, o); }
  if (C.length % 2) throw new Error('odd number of crossings');
  const K = C.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const side = []; for (let k = 0; k < K; k++) side.push(inE(mid(verts[C[k]].p, verts[(C[k] + 1) % m].p)) ? 'west' : 'east');
  for (let k = 0; k < K; k++) if (side[k] === side[(k + K - 1) % K]) throw new Error('tangent crossing in ring');
  const order = C.map((_, k) => k).sort((x, y) => verts[C[x]].s - verts[C[y]].s), partner = [];
  for (let i = 0; i < K; i += 2) { partner[order[i]] = order[i + 1]; partner[order[i + 1]] = order[i]; }
  const chord = (k, k2) => {   // LINE vertices strictly between crossing k and k2
    const s1 = verts[C[k]].s, s2 = verts[C[k2]].s, out = [];
    if (s1 < s2) for (let j = Math.floor(s1) + 1; j <= Math.floor(s2); j++) out.push(LINE[j]);
    else for (let j = Math.floor(s1); j >= Math.floor(s2) + 1; j--) out.push(LINE[j]);
    return out;
  };
  const res = { west: [], east: [] }, used = new Array(K).fill(false);
  for (let r = 0; r < K; r++) {
    if (used[r]) continue;
    const S = side[r], ring = []; let cur = r, guard = 0;
    do {
      used[cur] = true;
      for (let i = C[cur], e = C[(cur + 1) % K]; ; i = (i + 1) % m) { ring.push(verts[i].p); if (i === e) break; }
      const k2 = partner[(cur + 1) % K];
      chord((cur + 1) % K, k2).forEach(p => ring.push(p));
      cur = k2; if (side[cur] !== S) throw new Error('ring/line orientation mismatch');
      if (++guard > K + 2) throw new Error('split loop');
    } while (cur !== r);
    ring.push(ring[0]); res[S].push(ring.map(p => [p[0] > 180 ? p[0] - 360 : p[0], p[1]]));
  }
  return res;
}

/* ---------------- parts ---------------- */
const normRing = ring => {
  const out = [];
  ring.forEach(p => {
    const q = [r6(p[0]), r6(p[1])], l = out[out.length - 1];
    if (l && ((l[0] === q[0] && l[1] === q[1]) || (Math.abs(Math.abs(l[0] - q[0]) - 360) < 1e-9 && l[1] === q[1]))) return;
    out.push(q);
  });
  if (out.length && (out[0][0] !== out[out.length - 1][0] || out[0][1] !== out[out.length - 1][1])) out.push(out[0].slice());
  return out.length >= 4 ? out : null;
};
const sphArea = (ring) => d3.geoArea({ type: 'Polygon', coordinates: [ring] });
function orient(rings) {   // exterior clockwise (d3), holes counter-clockwise
  return rings.map((r, i) => { const a = sphArea(r), small = a < 2 * PI; if (i === 0 ? !small : small) return r.slice().reverse(); return r; });
}
const parts = [];
world.objects.countries.geometries.forEach(g => {
  const polys = g.type === 'Polygon' ? [g.arcs] : g.arcs;
  polys.forEach(arcs => {
    let rings = tc.feature(world, { type: 'Polygon', arcs }).geometry.coordinates;
    if (g.properties.name === 'Antarctica' && rings.length === 2 && rings[0].every(p => p[1] < -89)) rings = [rings[1]];
    const cen = d3.geoCentroid({ type: 'Polygon', coordinates: rings });
    parts.push({ ne: g.properties.name, id: g.id, rings, cen });
  });
});
const used = new Set();
const pieceMap = new Map();
function addPiece(ne, ct, rings) {
  const rs = rings.map(normRing).filter(Boolean); if (!rs.length) return;
  const key = ne + '|' + ct.continent + '|' + ct.plate;
  if (!pieceMap.has(key)) pieceMap.set(key, { ne, continent: ct.continent, plate: ct.plate, polys: [] });
  pieceMap.get(key).polys.push(orient(rs));
}
parts.forEach(p => {
  const base = COUNTRY[p.ne]; if (!base) throw new Error('unassigned country: ' + p.ne);
  used.add(p.ne);
  if (p.ne === 'Russia' || p.ne === 'Kazakhstan') {
    if (p.rings.length > 1) throw new Error('holes in a country to be cut');
    const s = splitRing(p.rings[0]);
    s.west.forEach(r => addPiece(p.ne, EU, [r])); s.east.forEach(r => addPiece(p.ne, { continent: 'asia', plate: 'EA' }, [r]));
    return;
  }
  const rule = PART_RULES[p.ne], r = rule && rule(p);
  addPiece(p.ne, r || base, p.rings);
});
Object.keys(COUNTRY).forEach(n => { if (!used.has(n)) throw new Error('name in a table matches nothing: ' + n); });
Object.keys(PART_RULES).concat(Object.keys(FRIENDLY), Object.keys(USER_IDS)).forEach(n => { if (!used.has(n)) throw new Error('name in a rule matches nothing: ' + n); });

/* ids and features */
const isoOf = new Map(); world.objects.countries.geometries.forEach(g => { isoOf.set(g.properties.name, USER_IDS[g.properties.name] || String(g.id)); });
const perCountry = {}; pieceMap.forEach(pc => { perCountry[pc.ne] = (perCountry[pc.ne] || 0) + 1; });
const features = [];
pieceMap.forEach(pc => {
  const id = isoOf.get(pc.ne), name = FRIENDLY[pc.ne] || pc.ne;
  features.push({ type: 'Feature', id, properties: { name, country: name, continent: pc.continent, plate: pc.plate, key: perCountry[pc.ne] > 1 ? id + '-' + pc.continent : id }, geometry: { type: 'MultiPolygon', coordinates: pc.polys } });
});
const keySeen = new Set(); features.forEach(f => { if (keySeen.has(f.properties.key)) throw new Error('duplicate key ' + f.properties.key); keySeen.add(f.properties.key); });

/* ---------------- topology ---------------- */
const topo0 = ts.topology({ pieces: { type: 'FeatureCollection', features } });
const PIECES = topo0.objects.pieces.geometries;
console.log('pieces', PIECES.length, 'arcs', topo0.arcs.length, 'points', topo0.arcs.reduce((n, a) => n + a.length, 0));

/* ---------------- simplification ---------------- */
function dpKeep(pts, tol) {
  const n = pts.length, keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  if (n < 3) return keep;
  const V = pts.map(vec), stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); if (b - a < 2) continue;
    const va = V[a], vb = V[b];
    let nx = va[1] * vb[2] - va[2] * vb[1], ny = va[2] * vb[0] - va[0] * vb[2], nz = va[0] * vb[1] - va[1] * vb[0];
    const nl = Math.hypot(nx, ny, nz), degenerate = nl < 1e-12;
    if (!degenerate) { nx /= nl; ny /= nl; nz /= nl; }
    const ta = degenerate ? 0 : [ny * va[2] - nz * va[1], nz * va[0] - nx * va[2], nx * va[1] - ny * va[0]];
    const tb = degenerate ? 0 : [ny * vb[2] - nz * vb[1], nz * vb[0] - nx * vb[2], nx * vb[1] - ny * vb[0]];
    let dmax = -1, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const p = V[i], da = Math.acos(Math.min(1, p[0] * va[0] + p[1] * va[1] + p[2] * va[2])), db = Math.acos(Math.min(1, p[0] * vb[0] + p[1] * vb[1] + p[2] * vb[2]));
      let d;
      if (degenerate || (p[0] * ta[0] + p[1] * ta[1] + p[2] * ta[2]) < 0 || (p[0] * tb[0] + p[1] * tb[1] + p[2] * tb[2]) > 0) d = Math.min(da, db);
      else d = Math.abs(Math.asin(Math.max(-1, Math.min(1, p[0] * nx + p[1] * ny + p[2] * nz))));
      if (d > dmax) { dmax = d; idx = i; }
    }
    if (dmax > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return keep;
}
const HAWAII = [-162, 18, -154, 23], CARIB = [-90, 9.5, -58, 28];
const firstPt = (topo, arcsOfRing) => { const i = arcsOfRing[0]; const a = topo.arcs[i < 0 ? ~i : i]; return a[0]; };
const q = v => Math.round(v * 100) / 100;
const cx = v => Math.floor((v + 180) * 100 + 1e-7) * 0.01 - 179.995, cy = v => Math.floor((v + 90) * 100 + 1e-7) * 0.01 - 89.995;   // cell centres: half-cell offset keeps vertices off the equator and ±90 meridians (d3 clips badly exactly on the horizon)

function buildDetail(opt) {
  const arcs = topo0.arcs.map(a => a.map(p => p.slice()));
  const T = { arcs };
  // protected polygons (kept even when tiny; their arcs get a finer tolerance)
  const prot = new Set();
  const isProt = (ring, geom) => { const f = firstPt(T, ring); return inBox(f, HAWAII) || inBox(f, CARIB); };
  const arcTol = new Array(arcs.length).fill(opt.tol);
  PIECES.forEach(g => g.arcs.forEach(poly => { if (isProt(poly[0])) { prot.add(poly); poly.forEach(r => r.forEach(i => { arcTol[i < 0 ? ~i : i] = opt.tol / 4; })); } }));
  const dead = new Set();
  arcs.forEach((a, i) => {
    const keep = dpKeep(a, arcTol[i] * PI / 180), out = [];
    a.forEach((p, k) => { if (!keep[k]) return; const s = [cx(p[0]), cy(p[1])], l = out[out.length - 1]; if (l && l[0] === s[0] && l[1] === s[1]) return; out.push(s); });
    arcs[i] = out; if (out.length < 2) dead.add(i);
  });
  const clean = polys => polys.map(poly => poly.map(r => r.filter(i => !dead.has(i < 0 ? ~i : i))));
  const ringCoords = r => { const pts = []; r.forEach((i, n) => { let a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; if (n) a = a.slice(1); a.forEach(p => pts.push(p)); }); return pts; };
  const ringArea = r => { const c = ringCoords(r); if (c.length < 4) return 0; const a = sphArea(c); return (a > 2 * PI ? 4 * PI - a : a) * DEG2; };
  const filterPolys = (polys, protectedFn) => {
    const out = [];
    polys.forEach(poly => {
      if (!poly[0] || !poly[0].length) return;
      const a = ringArea(poly[0]);
      if (a < opt.minIsland && !(protectedFn(poly) && a >= opt.minProtected)) return;
      out.push(poly.filter((r, k) => k === 0 || ringArea(r) >= opt.minIsland));
    });
    return out;
  };
  const protFn = poly => { const f = firstPt(T, poly[0]); return inBox(f, HAWAII) || inBox(f, CARIB); };
  const geoms = PIECES.map(g => ({ type: 'MultiPolygon', arcs: clean(g.arcs), id: g.id, properties: g.properties }));
  const groupBy = key => {
    const m = {}; geoms.forEach(g => { (m[g.properties[key]] = m[g.properties[key]] || []).push(g); });
    return Object.keys(m).sort().map(k => {
      const mp = tc.mergeArcs(T, m[k]);
      const props = key === 'continent' ? { id: k, name: THEME.continents[k].name, short: THEME.continents[k].short || THEME.continents[k].name } : (() => { const cs = [...new Set(m[k].map(g => g.properties.continent))].sort(); const o = { id: k, name: PLATE_NAMES[k] }; if (cs.length === 1) o.continent = cs[0]; else o.continents = cs; return o; })();
      return { type: 'MultiPolygon', arcs: filterPolys(mp.arcs, protFn), id: k, properties: props };
    });
  };
  const continents = groupBy('continent'), plates = groupBy('plate');
  const countries = geoms.map(g => ({ type: 'MultiPolygon', arcs: filterPolys(g.arcs, protFn), id: g.id, properties: g.properties })).filter(g => g.arcs.length);
  const colObj = { type: 'GeometryCollection', geometries: countries };
  const bl = tc.meshArcs(T, colObj, (a, b) => a !== b && a.properties.country !== b.properties.country);
  const borders = { type: 'MultiLineString', arcs: bl.arcs };
  // compaction + quantisation
  const map = new Map(), outArcs = [];
  const re = i => { const j = i < 0 ? ~i : i; if (!map.has(j)) { map.set(j, outArcs.length); outArcs.push(arcs[j]); } return i < 0 ? ~map.get(j) : map.get(j); };
  const walk = (a, d) => d === 0 ? re(a) : a.map(x => walk(x, d - 1));
  const fix = g => { g.arcs = walk(g.arcs, g.type === 'MultiPolygon' ? 3 : g.type === 'Polygon' ? 2 : 2); return g; };
  [continents, plates, countries].forEach(list => list.forEach(fix)); fix(borders);
  let points = 0;
  const enc = outArcs.map(a => { let px = 0, py = 0; points += a.length; return a.map(p => { const x = Math.round((p[0] + 179.995) / 0.01), y = Math.round((p[1] + 89.995) / 0.01), o = [x - px, y - py]; px = x; py = y; return o; }); });
  const topology = { type: 'Topology', transform: { scale: [0.01, 0.01], translate: [-179.995, -89.995] }, arcs: enc, objects: { continents: { type: 'GeometryCollection', geometries: continents }, plates: { type: 'GeometryCollection', geometries: plates }, countries: { type: 'GeometryCollection', geometries: countries }, borders } };
  return { topology, points, arcCount: enc.length };
}
const HI = buildDetail({ tol: 0.05, minIsland: 0.01, minProtected: 0.0008 });
const LO = buildDetail({ tol: 0.3, minIsland: 0.06, minProtected: 0.03 });
console.log('hi points', HI.points, 'arcs', HI.arcCount, ' lo points', LO.points, 'arcs', LO.arcCount);

/* ---------------- sea ice, centres ---------------- */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry32(20261211), ph = [0, 1, 2, 3, 4].map(() => rnd() * PI * 2), amp = [2.0, 1.3, 0.9, 0.55, 0.35], frq = [2, 3, 5, 8, 13];
let ice = [];
for (let lon = 180; lon > -180; lon -= 3) { const l = lon * PI / 180; let lat = 75.2; for (let i = 0; i < 5; i++) lat += amp[i] * Math.sin(frq[i] * l + ph[i]); ice.push([lon, q(Math.max(72, Math.min(78, lat)))]); }
ice.push(ice[0].slice());
if (sphArea(ice) > 2 * PI) ice.reverse();
const seaIce = { type: 'Feature', id: 'sea-ice', properties: { id: 'sea-ice', name: 'Arctic sea ice' }, geometry: { type: 'Polygon', coordinates: [ice] } };
const centers = { 'africa': [20, 4], 'antarctica': [90, -80], 'asia': [90, 45], 'europe': [27, 52], 'north-america': [-100, 46], 'oceania': [134, -25], 'south-america': [-60, -12] };

const data = { meta: { source: 'Natural Earth 1:50m admin-0 countries via npm world-atlas 2.0.2 (countries-50m.json)', licence: 'Natural Earth: public domain. world-atlas: ISC. Europe/Asia line, sea ice, ocean borders: hand-made for this project (CC0).', generated: new Date().toISOString().slice(0, 10), simplify: { hi: '0.05 deg (Douglas-Peucker, coordinates rounded to 0.01)', lo: '0.3 deg' }, tool: 'tools/build_land.js' }, hi: HI.topology, lo: LO.topology, seaIce, centers };

const HEADER = '/* Felix Continents: today\'s land (classic script; sets FC.data.land, FC.data.landGeo(detail) and FC.data.oceans).\n' +
' * SOURCE: Natural Earth 1:50m admin-0 countries (public domain) through the npm package world-atlas 2.0.2 (ISC licence).\n' +
' *   The Europe/Asia line, the sea-ice cap and the ocean borders are hand-made for this project.\n' +
' * LICENCE: Natural Earth data is public domain; world-atlas is ISC; the rest is the project\'s own.\n' +
' * HOW: generated by tools/build_land.js on ' + data.meta.generated + ' (do not edit by hand). TopoJSON with shared arcs, 0.01 degree grid,\n' +
' *   hi = about 0.05 deg simplification, lo = about 0.3 deg. Decoded by landGeo() with vendor/topojson-client.min.js when loaded,\n' +
' *   otherwise by a small built-in decoder. Antarctica has no ring at the pole. Dates and borders are schematic, not survey grade.\n' +
' * API: FC.data.landGeo(detail) -> { meta, continents, countries, plates, borders, seaIce, lakes, centers }   (cached; detail "hi" or "lo")\n' +
' *   borders = MultiLineString Feature of country borders only (no coast, no Europe/Asia cut). lakes = null.\n' +
' *   countries: id = ISO numeric string; properties { name, country, continent, plate, key }; a country in several continents\n' +
' *   or cut (Russia, Kazakhstan, Turkey, France...) has several features with the same id and properties.country.\n' +
' */\n';
const RUNTIME = "(function () {\n  var FC = (window.FC = window.FC || {}); FC.data = FC.data || {};\n  var DATA = /*DATA*/;\n  FC.data.land = DATA;\n  var cache = {};\n\n  /* small TopoJSON decoder (used when vendor/topojson-client.min.js is not loaded) */\n  function miniDecode(t) {\n    var k = t.transform.scale, s = t.transform.translate;\n    var arcs = t.arcs.map(function (a) { var x = 0, y = 0; return a.map(function (p) { x += p[0]; y += p[1]; return [x * k[0] + s[0], y * k[1] + s[1]]; }); });\n    function line(ids) {\n      var pts = [];\n      ids.forEach(function (i, n) { var a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; for (var j = n ? 1 : 0; j < a.length; j++) pts.push(a[j]); });\n      return pts;\n    }\n    function ring(ids) { var pts = line(ids); while (pts.length < 4) pts.push(pts[0]); return pts; }\n    function geom(g) {\n      if (g.type === 'MultiPolygon') return { type: 'MultiPolygon', coordinates: g.arcs.map(function (poly) { return poly.map(ring); }) };\n      if (g.type === 'Polygon') return { type: 'Polygon', coordinates: g.arcs.map(ring) };\n      return { type: 'MultiLineString', coordinates: g.arcs.map(line) };\n    }\n    return function (o) {\n      if (o.type === 'GeometryCollection') return { type: 'FeatureCollection', features: o.geometries.map(function (g) { var f = { type: 'Feature', properties: g.properties || {}, geometry: geom(g) }; if (g.id != null) f.id = g.id; return f; }) };\n      return { type: 'Feature', properties: {}, geometry: geom(o) };\n    };\n  }\n\n  FC.data.landGeo = function (detail) {\n    var key = detail === 'lo' ? 'lo' : 'hi';\n    if (cache[key]) return cache[key];\n    var t = DATA[key], tj = window.topojson;\n    var dec = tj && tj.feature ? function (o) { return tj.feature(t, o); } : miniDecode(t);\n    var out = {\n      meta: DATA.meta, detail: key,\n      continents: dec(t.objects.continents), countries: dec(t.objects.countries), plates: dec(t.objects.plates),\n      borders: dec(t.objects.borders), seaIce: DATA.seaIce, lakes: null, centers: DATA.centers\n    };\n    cache[key] = out;\n    return out;\n  };\n\n  /* oceans: rough IHO-style borders. at(lon, lat) is meant for points that are not land. Inland waters give null. */\n  var D = [[-125, 70], [-125, 66], [-115, 55], [-110, 45], [-106, 35], [-103, 26], [-101, 21], [-98.5, 18.8], [-94.8, 17.2], [-92, 15.7], [-89.8, 14.5], [-87.6, 14.2], [-85.2, 12], [-83.4, 9.9], [-80, 8.95], [-78, 8.7], [-77.2, 7.9], [-76.2, 5], [-77.2, 0], [-78.2, -5], [-76.5, -10], [-69.5, -18], [-69.9, -30], [-71.5, -45], [-72, -50], [-70, -54], [-67.27, -56], [-67.27, -60]];\n  var ATL = D.concat([[20, -60], [20, 28], [24, 29.5], [32.3, 30.2], [35.5, 30.4], [36.5, 33], [37, 36.5], [42.5, 40.5], [42.5, 47.5], [42.5, 70]]);\n  var PAC_W = [[-180, 70]].concat(D, [[-180, -60]]);\n  var PAC_E = [[98.95, 70], [98.95, 9], [99.5, 6.5], [102.5, 2.5], [104, 1.2], [103.4, -2.5], [105.8, -6], [114.4, -8.3], [125, -8.6], [127, -8.5], [133, -11], [135, -14.8], [140, -30], [143.5, -38.9], [146.9, -43.6], [146.9, -60], [180, -60], [180, 70]];\n  var LAKES = [[46.5, 36.4, 54.9, 47.2], [-93, 41.2, -75.8, 49.1], [31.5, -3.2, 35, 0.7], [103.4, 51.3, 110.2, 56]];\n  function inPoly(x, y, poly) {\n    var c = false;\n    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {\n      var a = poly[i], b = poly[j];\n      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;\n    }\n    return c;\n  }\n  function at(lon, lat) {\n    lon = ((lon + 540) % 360) - 180;\n    for (var i = 0; i < LAKES.length; i++) { var b = LAKES[i]; if (lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]) return null; }\n    if (lat < -60) return 'southern';\n    if (lat >= 66) return 'arctic';\n    if (inPoly(lon, lat, ATL)) return 'atlantic';\n    if (inPoly(lon, lat, PAC_W) || inPoly(lon, lat, PAC_E)) return 'pacific';\n    return 'indian';\n  }\n  FC.data.oceans = {\n    list: [\n      { id: 'pacific', name: 'Pacific Ocean', label: [-150, 8], blurb: 'The biggest ocean. It covers a third of the whole planet.' },\n      { id: 'atlantic', name: 'Atlantic Ocean', label: [-32, 20], blurb: 'A long ocean between the Americas, Europe and Africa.' },\n      { id: 'indian', name: 'Indian Ocean', label: [80, -15], blurb: 'The warm ocean between Africa, Asia and Australia.' },\n      { id: 'southern', name: 'Southern Ocean', label: [30, -62], blurb: 'Icy water that circles Antarctica at the bottom of the world.' },\n      { id: 'arctic', name: 'Arctic Ocean', label: [0, 84], blurb: 'A small, icy ocean around the North Pole.' }\n    ],\n    at: at\n  };\n})();\n";
fs.writeFileSync(path.join(ROOT, 'js/data/land.js'), HEADER + RUNTIME.replace('/*DATA*/', () => JSON.stringify(data)));
console.log('wrote js/data/land.js', fs.statSync(path.join(ROOT, 'js/data/land.js')).size, 'bytes');
