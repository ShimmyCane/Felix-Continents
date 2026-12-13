#!/usr/bin/env node
/* tools/build_climate.js  (dev-time only: the page never loads this file)
 *
 * Builds js/data/climate.js: a small procedural climate model (temperature, rain, biome for every 1 degree cell) made from
 * our own land polygons and the hand-written tables in this script. Spec: research/06_earth_systems/model_spec.md.
 * It replaces js/data/biomes.js (Koppen data of unclear licence, tools/build_biomes.js). The output is ours (CC0).
 *
 * RUN (from any folder):
 *   node tools/build_climate.js [--seed N] [--check] [--no-shapes] [--out FILE] [--map]
 *     --check      run the sanity table and the rain / temperature checks, exit 1 on failure
 *     --no-shapes  skip the biome outline step (needs no npm packages at all; the model itself is Node only)
 *     --out FILE   write somewhere else than js/data/climate.js
 *     --map        print a coarse text map of the biomes
 *   Environment: FC_TUNE='{"K_BELT":0.06}' overrides parameters for quick tuning runs (the values are printed in the file header).
 *   The model needs no install and no network: vendor/d3-geo.min.js, vendor/d3-array.min.js, vendor/topojson-client.min.js and
 *   js/data/land.js are loaded through `vm` with a fake `window`.
 *   The outline step (biome polygons for the globe) reuses tools/build_biomes.js and its dev-time packages (d3-contour,
 *   polygon-clipping, @mapbox/geojson-rewind); set FC_TOOLS_DIR to the folder that holds node_modules (see that file's header).
 *   Without them the script still writes climate.js, but without FC.data.biomes (a warning says so).
 *
 * Deterministic: the only noise is a seeded mulberry32 generator (default seed 1).
 *
 * DEVIATIONS FROM THE SPEC (all written in the data file header too):
 *   - Land mask: a scan-line fill of the polygon rings of landGeo('hi') (even-odd, cell centre), not d3.geoContains: geoContains
 *     on the huge continent polygons took minutes. The 'hi' detail is used (islands such as Japan and the UK survive).
 *   - Constants were tuned against the sanity table (spec section 9); the shape of every formula is the spec's.
 *   - The sinking belt of the rain-lift formula moves with the Sun less than the rain belt (the spec used one shift).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const argVal = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const SEED = +argVal('--seed', 1);
const DEG = Math.PI / 180;

/* ===================================================================================================== *
 * 1. PARAMETERS (every number the model uses; printed into the file header)
 * ===================================================================================================== */
const P = Object.assign({
  // temperature
  T_EQ: 28, T_LATSQ: 0.0075, T_POLE_MIN: -30, T_ARCTIC_SEA: -20, LAPSE: 6.5, ICE_ALBEDO: 3,
  AMP_K: 0.36, AMP_MAX: 30, AMP_SEA: 0.6715, SEA_AMP: 0.1711, CONT_KM: 1321.2344, CONT_CAP_KM: 3000, LAG_SEA: 0.5,
  // winds
  WIND_SHIFT: 0.35, WIND_U: 6, MAXSTEPS: 40, STEP_KM: 100,
  MONSOON: 1, MON_K: 0.4712, MON_SHIFT: 1.2394, MON_OTHER: 0.1591, MON_FETCH_KM: 633.6112, MON_LAT: 35, MON_SPEED: 6, MON_SEA_KM: 3000,
  // currents
  CUR_REACH_KM: 800, SST_CAP: 8,
  // rain
  QSEA_A: 120, QSEA_B: 0.0475, QSEA_MIN: 18.5772, QSEA_MAX: 450, QSEA_LAND_START: 0.2265,
  BASE: 0.02, K_OROG: 0.4647, K_BELT: 0.0617, RAIN_MAX: 0.6, RECHARGE: 0.9079, RECHARGE_T0: 9.6742,
  SCALE: 7.5305, DESCENT: 0.1003, BREEZE_W: 0.258, MID_K: 1.5934, MID_C: 65, MID_SD: 8.7102, SINK_W: 1, SINK_SD: 10, SINK_C: 22, OROG_SD: 6.163, STORM_W: 0.8845, SNOW_K: 1.7142, K_HEAT: 0.0754, HEAT_T0: 15.7489, BREEZE_T0: 6.0578, BREEZE_T1: 30, RISE_CAP: 0.9087, OROG_DRY: 1.0,
  SHIFT_RAIN_LAND: 0.7, SHIFT_RAIN_SEA: 0.25, SHIFT_SINK: 0.1, RAIN_SD: 8.5173,
  CONVECT: 0.5, CONVECT_SCALE: 20.6757, CONVECT_WET: 100, P_MONTH_MAX: 1200, P_YEAR_MAX: 8000,
  // relief
  NOISE_DEG: 5, NOISE_AMP: 0.15, LOWLAND_M: 100, ANTARCTIC_BASE_M: 1800
}, JSON.parse(process.env.FC_TUNE || '{}'));

/* Biome thresholds (spec section 9), one object. */
const BIOME = {
  ICE_TWARM: 0, ICE_HIGH_ELEV: 5200, ICE_HIGH_TWARM: 2, TUNDRA_TWARM: 10,
  DRY_TANN_K: 22.7735, DRY_WARM_K: 280, DESERT_FRAC: 0.5,
  TROP_TCOLD: 15, RAINFOREST_P: 1800, RAINFOREST_PDRY: 40,
  TAIGA_MONTHS: 4, TAIGA_TCOLD: -10, TAIGA_TWARM: 22.4199, DRY_POLEWARD_LAT: 62, COLD_DRY_PANN: 250, HIGH_ELEV: 3500
};
const ASIA = 2;   // index in CONT_ORDER
const BIOME_ORDER = ['ice', 'tundra', 'taiga', 'forest', 'rainforest', 'grass', 'desert'];
const CONT_ORDER = ['africa', 'antarctica', 'asia', 'europe', 'north-america', 'oceania', 'south-america'];

/* ===================================================================================================== *
 * 2. HAND-WRITTEN TABLES (all approximate; qualitative; written from general knowledge, not from a data file)
 * ===================================================================================================== */
const RANGES = [
  { name: 'Andes (north and centre)', pts: [[-72, 11], [-76, 5], [-78, -2], [-77, -10], [-71, -16], [-67, -22], [-68, -30], [-70, -38]], hw: 170, peak: 5000 },
  { name: 'Andes (south)', pts: [[-70, -38], [-72, -46], [-73.5, -54]], hw: 150, peak: 3000 },
  { name: 'Rockies', pts: [[-125, 60], [-117, 52], [-111, 45], [-107, 38], [-106, 32]], hw: 400, peak: 3200 },
  { name: 'Sierra Madre', pts: [[-107, 30], [-104, 24], [-101, 19]], hw: 250, peak: 2800 },
  { name: 'Cascades and Sierra Nevada', pts: [[-121.5, 49], [-121.7, 46], [-121.5, 42], [-120, 38], [-118.5, 36]], hw: 120, peak: 2500 },
  { name: 'Coast Ranges', pts: [[-124, 48], [-123.5, 41], [-121, 36]], hw: 60, peak: 600 },
  { name: 'Alaska Range and Brooks', pts: [[-150, 63], [-140, 62], [-155, 68]], hw: 300, peak: 3000 },
  { name: 'Appalachians', pts: [[-85, 34], [-79, 38], [-72, 44]], hw: 150, peak: 1000 },
  { name: 'Alps', pts: [[6, 45], [11, 46.5], [16, 47]], hw: 200, peak: 3500 },
  { name: 'Pyrenees', pts: [[-2, 43], [3, 42.5]], hw: 100, peak: 2500 },
  { name: 'Scandes', pts: [[6, 60], [14, 66], [20, 69]], hw: 200, peak: 1700 },
  { name: 'Carpathians and Balkans', pts: [[19, 49], [25, 47], [23, 43]], hw: 150, peak: 1800 },
  { name: 'Caucasus', pts: [[38, 44], [46, 42]], hw: 150, peak: 4000 },
  { name: 'Urals', pts: [[60, 52], [59, 60], [62, 67]], hw: 120, peak: 1200 },
  { name: 'Atlas', pts: [[-9, 30], [-3, 33], [9, 36]], hw: 200, peak: 3000 },
  { name: 'Ethiopian Highlands', pts: [[36, 6], [38, 12]], hw: 350, peak: 3000 },
  { name: 'East African highlands', pts: [[34, -10], [36.5, -4], [37, 0], [36, 5]], hw: 130, peak: 2500 },
  { name: 'Drakensberg', pts: [[28, -30], [30, -25]], hw: 200, peak: 2500 },
  { name: 'Zagros', pts: [[46, 36], [52, 30], [58, 26]], hw: 250, peak: 3000 },
  { name: 'Elburz', pts: [[50, 36.5], [56, 36]], hw: 250, peak: 3000 },
  { name: 'Hindu Kush, Pamir, Tian Shan', pts: [[68, 34], [73, 38], [80, 42], [87, 43.5]], hw: 350, peak: 5000 },
  { name: 'Khangai and Gobi Altai', pts: [[91, 46], [96, 46.5], [101, 47.5]], hw: 150, peak: 2800 },
  { name: 'Himalaya', pts: [[73, 35], [80, 31], [88, 28], [95, 28.5]], hw: 250, peak: 6500 },
  { name: 'Kunlun', pts: [[80, 36], [95, 36]], hw: 300, peak: 3500 },
  { name: 'Altai and Sayan', pts: [[86, 49], [100, 51]], hw: 300, peak: 3500 },
  { name: 'Hengduan and Yunnan', pts: [[98, 30], [100, 23]], hw: 250, peak: 3500 },
  { name: 'Western Ghats', pts: [[73.5, 20], [76, 11]], hw: 100, peak: 1500 },
  { name: 'Great Dividing Range', pts: [[146, -16], [150, -28], [148, -37]], hw: 200, peak: 1200 },
  { name: 'Southern Alps (NZ)', pts: [[167, -45], [172, -42]], hw: 100, peak: 2500 },
  { name: 'Japan', pts: [[130, 32], [135, 35], [138, 36.5], [141, 40]], hw: 100, peak: 2000 },
  { name: 'Taiwan', pts: [[121, 22.5], [121, 25]], hw: 100, peak: 3000 },
  { name: 'Sumatra', pts: [[96, 3], [101, -2], [104, -5]], hw: 100, peak: 2500 },
  { name: 'New Guinea', pts: [[134, -3], [141, -5], [148, -7]], hw: 200, peak: 3500 }
];
/* Flat-topped highlands. poly: {pts, h, edge}; ell: {c:[lon,lat], rx, ry (km), h, edge}; ice: lowers the temperature (white surface) */
const PLATEAUS = [
  { name: 'Tibetan Plateau', poly: [[78, 36], [100, 36], [100, 30], [78, 30]], h: 4500, edge: 250, warm: 5 },
  { name: 'Altiplano', poly: [[-70, -15], [-66, -15], [-66, -22], [-69, -22]], h: 3700, edge: 200, warm: 3 },
  { name: 'Colorado Plateau', poly: [[-113, 38.5], [-108, 38.5], [-108, 35], [-113, 35]], h: 1900, edge: 200 },
  { name: 'Great Basin', poly: [[-118, 41], [-112, 41], [-112, 37], [-117, 37]], h: 1500, edge: 200 },
  { name: 'Iranian Plateau', poly: [[50, 36], [62, 36], [62, 28], [52, 28]], h: 1500, edge: 200 },
  { name: 'Mongolian Plateau', poly: [[90, 50], [118, 50], [118, 42], [90, 42]], h: 1500, edge: 200 },
  { name: 'Anatolia', poly: [[30, 40], [42, 40], [42, 37.5], [30, 37.5]], h: 1100, edge: 150 },
  { name: 'Deccan', poly: [[74, 20], [80, 20], [79, 13], [76, 13]], h: 700, edge: 200 },
  { name: 'Southern African plateau', poly: [[16, -20], [32, -20], [30, -30], [18, -30]], h: 1100, edge: 250 },
  { name: 'Brazilian Highlands', poly: [[-50, -12], [-40, -12], [-44, -22], [-50, -22]], h: 800, edge: 250 },
  { name: 'Greenland ice sheet', ell: { c: [-40, 74], rx: 600, ry: 1050 }, h: 2500, edge: 350, ice: true },
  { name: 'Antarctic plateau', ell: { c: [90, -82], rx: 2000, ry: 2000 }, h: 3000, edge: 800, ice: true }
];

const CURRENTS = [
  { name: 'Gulf Stream and North Atlantic Drift', pts: [[-80, 26], [-75, 35], [-60, 40], [-40, 48], [-20, 54], [-5, 58], [10, 66]], w: 500, dT: 6 },
  { name: 'Kuroshio and North Pacific Current', pts: [[125, 20], [135, 32], [150, 38], [170, 42], [-150, 45]], w: 500, dT: 4 },
  { name: 'Brazil Current', pts: [[-40, -8], [-45, -25], [-52, -35]], w: 400, dT: 2 },
  { name: 'Agulhas', pts: [[40, -20], [34, -30], [25, -37]], w: 350, dT: 3 },
  { name: 'East Australian', pts: [[153, -20], [154, -30], [152, -38]], w: 350, dT: 2 },
  { name: 'Peru (Humboldt)', pts: [[-76, -40], [-80, -20], [-85, -8], [-95, -2]], w: 400, dT: -5 },
  { name: 'Benguela', pts: [[15, -35], [10, -20], [6, -8]], w: 400, dT: -4 },
  { name: 'California', pts: [[-125, 43], [-122, 35], [-115, 25]], w: 450, dT: -3 },
  { name: 'Canary', pts: [[-12, 40], [-17, 25], [-20, 15]], w: 400, dT: -3 },
  { name: 'West Australian', pts: [[112, -34], [110, -22]], w: 350, dT: -2 },
  { name: 'Labrador', pts: [[-55, 60], [-55, 50], [-65, 43]], w: 400, dT: -5 },
  { name: 'Oyashio (Kamchatka)', pts: [[160, 58], [150, 48]], w: 400, dT: -4 },
  { name: 'Falkland (Malvinas)', pts: [[-62, -54], [-60, -47], [-55, -40]], w: 400, dT: -4 },
  { name: 'Antarctic Circumpolar', pts: (() => { const a = []; for (let l = -180; l <= 180; l += 30) a.push([l, -55]); return a; })(), w: 800, dT: -2 }
];

/* El Nino warm-phase patches. Qualitative, each needs a source check before it ships (facts E-21 to E-27). */
const ENSO = [
  { name: 'central and east tropical Pacific warm water', c: [-140, 0], rx: 50, ry: 8, dP: 50, dT: 2 },
  { name: 'coastal Peru and Ecuador', c: [-80, -5], rx: 8, ry: 8, dP: 80, dT: 1.5 },
  { name: 'Indonesia, northern and eastern Australia', c: [130, -8], rx: 20, ry: 12, dP: -35, dT: 0.5 },
  { name: 'southern USA', c: [-95, 31], rx: 20, ry: 6, dP: 25, dT: 0 },
  { name: 'southern Africa', c: [25, -20], rx: 15, ry: 8, dP: -25, dT: 0.5 },
  { name: 'India', c: [78, 20], rx: 10, ry: 8, dP: -15, dT: 0 },
  { name: 'northern South America', c: [-55, 3], rx: 15, ry: 6, dP: -25, dT: 0 }
];

/* The sanity table (spec section 9) plus extras the task asked for. exp = allowed biomes. */
const SANITY = [
  ['Sahara', 10, 24, ['desert']], ['Arabian interior', 45, 22, ['desert']], ['Gobi', 103, 43, ['desert']],
  ['Atacama', -69, -24, ['desert']], ['Namib', 15, -23, ['desert']], ['Central Australia', 134, -25, ['desert']],
  ['Patagonia steppe', -70, -46, ['grass', 'desert']],
  ['Amazon', -62, -4, ['rainforest']], ['Congo', 22, 0, ['rainforest']], ['Borneo', 114, 1, ['rainforest']],
  ['Sahel', 0, 14, ['grass']], ['Serengeti', 35, -3, ['grass']], ['Great Plains', -100, 40, ['grass']],
  ['Pampas', -62, -35, ['grass', 'forest']], ['Ukrainian steppe', 35, 49, ['grass', 'forest']],
  ['Siberia', 110, 62, ['taiga']], ['Canada boreal', -95, 55, ['taiga']], ['Scandinavia', 16, 62, ['taiga']],
  ['Western Europe', 2, 48, ['forest']], ['Eastern USA', -80, 38, ['forest']], ['Pacific Northwest', -123.5, 46, ['forest']],
  ['Japan central', 138, 36, ['forest']],
  ['Greenland interior', -40, 72, ['ice']], ['Antarctica', 0, -80, ['ice']],
  ['Arctic coast Siberia', 110, 72, ['tundra']], ['Tibet', 88, 33, ['tundra', 'desert']], ['Himalaya crest', 86, 28, ['ice', 'tundra']],
  // extras: rain shadows and wet coasts
  ['Great Basin (rain shadow)', -116, 39.5, ['desert', 'grass']], ['Atlantic coast, Ireland', -8, 53, ['forest']],
  // the places the Land & Life world (anchors) and tests/land.test.js name; the page needs these to read right
  ['page: Gobi', 105, 43, ['desert']], ['page: Sahara 12E', 12, 24, ['desert']], ['page: Nile', 31, 27, ['desert']], ['page: Arabia', 45, 23, ['desert']],
  ['page: Siberia 100E', 100, 60, ['taiga']], ['page: Canada 100W', -100, 56, ['taiga']], ['page: Lapland', 26, 68, ['taiga']],
  ['page: Antarctica 100E', 100, -80, ['ice']], ['page: Greenland', -40, 74, ['ice']], ['page: Sahel 13N', 0, 13, ['grass']], ['page: Sahel 11N', -2, 11, ['grass']],
  ['page: Tibet 90E', 90, 33, ['tundra']], ['page: Himalaya 85E', 85, 34, ['tundra']], ['page: Canadian Arctic', -110, 70, ['tundra']], ['page: Taimyr', 85, 72, ['tundra']],
  ['page: France', 2, 47, ['forest']], ['page: Germany', 10, 49, ['forest']], ['page: Eastern USA 85W', -85, 34, ['forest']], ['page: Virginia', -80, 40, ['forest']]
];
const SPEC_SANITY_COUNT = 27;
/* annual rain bands, mm (spec section 9, "rain checks") */
const RAIN_BANDS = [
  ['Amazon', -62, -4, 1800, 3500], ['Sahara', 10, 24, 0, 100], ['Atacama', -69, -24, 0, 50], ['Congo', 22, 0, 1500, 3000],
  ['Western Europe', 2, 48, 600, 1500], ['Tibet', 88, 33, 0, 500]
];
/* softer annual rain bands (mm), general knowledge and unverified, used while tuning and printed as notes only */
const RAIN_SOFT = [
  ['Sahel', 0, 14, 300, 900], ['Serengeti', 35, -3, 500, 1300], ['Great Plains', -100, 40, 350, 900], ['Pampas', -62, -35, 500, 1300],
  ['Siberia', 110, 62, 200, 600], ['Canada boreal', -95, 55, 300, 800], ['Patagonia', -70, -46, 100, 450], ['Gobi', 103, 43, 20, 220],
  ['Scandinavia', 16, 62, 400, 1000], ['Eastern USA', -80, 38, 800, 1600], ['Japan central', 138, 36, 1000, 2600], ['Borneo', 114, 1, 2000, 4200],
  ['Pacific Northwest', -123.5, 46, 900, 3000], ['Great Basin', -116, 39.5, 100, 400], ['Arabian interior', 45, 22, 0, 120],
  ['Central Australia', 134, -25, 100, 350], ['Namib', 15, -23, 0, 100], ['Ukrainian steppe', 35, 49, 350, 700], ['Ireland', -8, 53, 800, 1600], ['Germany', 10, 49, 450, 950], ['Lapland', 26, 68, 300, 750], ['Taimyr', 85, 72, 100, 400], ['Canadian Arctic', -110, 70, 80, 300], ['India Ganges', 82, 26, 800, 1800]
];
const RAIN_PAIRS = [   // [name, lonA, latA, lonB, latB, minRatio]: A must get at least minRatio times B
  ['Cascades windward vs Great Basin', -123.5, 46, -116, 40, 2], ['Atlas windward vs leeward', -6, 35.5, -2, 31, 1.3]
];
const TEMP_CITIES = [   // general knowledge, unverified, loose bands of 4 C (spec section 12)
  ['London', -0.1, 51.5, 11], ['Cairo', 31.2, 30, 22], ['Singapore', 103.8, 1.3, 27], ['Moscow', 37.6, 55.8, 6], ['Sydney', 151.2, -33.9, 18]
];

/* ===================================================================================================== *
 * 3. HELPERS
 * ===================================================================================================== */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const NX = 360, NY = 180, N = NX * NY;
const DEBUG_CELL = process.env.FC_DEBUG_CELL ? +process.env.FC_DEBUG_CELL : -1;
const latOf = r => 89.5 - r, lonOf = c => -179.5 + c;
const cellKm = lat => Math.max(20, 111.2 * Math.cos(lat * DEG));
const wrap180 = d => { d = ((d + 180) % 360 + 360) % 360 - 180; return d; };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const G = (x, mu, sd) => Math.exp(-0.5 * ((x - mu) / sd) * ((x - mu) / sd));
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DOY = []; { let s = 0; for (let m = 0; m < 12; m++) { DOY.push(s + MDAYS[m] / 2); s += MDAYS[m]; } }
const DEC = DOY.map(d => 23.44 * Math.sin(2 * Math.PI * (d - 80) / 365));

/* distance in km from a point to a polyline (local flat approximation; lon wrapped) */
function distToLine(lon, lat, pts) {
  const k = Math.max(0.05, Math.cos(lat * DEG)) * 111.2;
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const ax = wrap180(pts[i][0] - lon) * k, ay = (pts[i][1] - lat) * 111.2;
    const bx = ax + wrap180(pts[i + 1][0] - pts[i][0]) * k, by = (pts[i + 1][1] - lat) * 111.2;   // unwrap from the first end, so a long edge never jumps across the far side
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    let t = L ? -(ax * dx + ay * dy) / L : 0; t = clamp(t, 0, 1);
    const px = ax + t * dx, py = ay + t * dy, d = Math.hypot(px, py);
    if (d < best) best = d;
  }
  return best;
}
function inPoly(lon, lat, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > lat) !== (b[1] > lat) && lon < (b[0] - a[0]) * (lat - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/* ===================================================================================================== *
 * 4. LAND MASK from our own polygons (scan-line fill; cell centre inside)
 * ===================================================================================================== */
function loadLand() {
  const ctx = vm.createContext({});
  ctx.window = ctx; ctx.self = ctx;
  ['vendor/d3-array.min.js', 'vendor/d3-geo.min.js', 'vendor/topojson-client.min.js', 'js/data/land.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }));
  return ctx.FC.data.landGeo('hi');
}
/* returns Int8Array w*h: -1 sea, else the continent index (CONT_ORDER). Row 0 = north. */
function rasterise(geo, step) {
  const w = Math.round(360 / step), h = Math.round(180 / step);
  const img = new Int8Array(w * h).fill(-1);
  geo.continents.features.forEach(feat => {
    const id = CONT_ORDER.indexOf(feat.id); if (id < 0) throw new Error('unknown continent ' + feat.id);
    for (const poly of feat.geometry.coordinates) {
      const edges = []; let minY = 1e9, maxY = -1e9;
      for (const ring of poly) for (let i = 0; i < ring.length - 1; i++) {
        const a = ring[i], b = ring[i + 1]; if (a[1] === b[1]) continue;
        edges.push(a[1] < b[1] ? [a[0], a[1], b[0], b[1]] : [b[0], b[1], a[0], a[1]]);
        minY = Math.min(minY, a[1], b[1]); maxY = Math.max(maxY, a[1], b[1]);
      }
      const r0 = Math.max(0, Math.floor((90 - maxY) / step - 0.5)), r1 = Math.min(h - 1, Math.ceil((90 - minY) / step - 0.5));
      for (let row = r0; row <= r1; row++) {
        const lat = 90 - (row + 0.5) * step, xs = [];
        for (const e of edges) if (lat >= e[1] && lat < e[3]) xs.push(e[0] + (lat - e[1]) / (e[3] - e[1]) * (e[2] - e[0]));
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const c0 = Math.max(0, Math.ceil((xs[k] + 180) / step - 0.5)), c1 = Math.min(w - 1, Math.floor((xs[k + 1] + 180) / step - 0.5));
          for (let c = c0; c <= c1; c++) img[row * w + c] = id;
        }
      }
    }
  });
  const ant = CONT_ORDER.indexOf('antarctica');
  for (let row = 0; row < h; row++) if (90 - (row + 0.5) * step < -85) for (let c = 0; c < w; c++) img[row * w + c] = ant;   // no ring at the pole
  return img;
}

/* ===================================================================================================== *
 * 5. THE MODEL
 * ===================================================================================================== */
function buildModel(log) {
  log = log || (() => {});
  const rnd = mulberry32(SEED);
  const geo = loadLand();
  const cont = rasterise(geo, 1);
  const land = new Uint8Array(N); for (let i = 0; i < N; i++) land[i] = cont[i] >= 0 ? 1 : 0;

  /* ---- relief ---- */
  // low-frequency noise on a 5 degree lattice, bilinear
  const nLon = Math.ceil(360 / P.NOISE_DEG) + 2, nLat = Math.ceil(180 / P.NOISE_DEG) + 2;
  const lattice = new Float64Array(nLon * nLat); for (let i = 0; i < lattice.length; i++) lattice[i] = rnd() * 2 - 1;
  const noiseAt = (lon, lat) => {
    const fx = (lon + 180) / P.NOISE_DEG, fy = (lat + 90) / P.NOISE_DEG, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const v = (x, y) => lattice[y * nLon + x];
    return (v(x0, y0) * (1 - tx) + v(x0 + 1, y0) * tx) * (1 - ty) + (v(x0, y0 + 1) * (1 - tx) + v(x0 + 1, y0 + 1) * tx) * ty;
  };
  const elev = new Float32Array(N), iceSheet = new Uint8Array(N), plateauWarm = new Float32Array(N);
  const rangeLoc = RANGES.map(r => ({ r, minLon: Math.min(...r.pts.map(p => p[0])) - 12, maxLon: Math.max(...r.pts.map(p => p[0])) + 12, minLat: Math.min(...r.pts.map(p => p[1])) - 12, maxLat: Math.max(...r.pts.map(p => p[1])) + 12 }));
  for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) {
    const i = r * NX + c; if (!land[i]) continue;
    const lat = latOf(r), lon = lonOf(c);
    let e = 0;
    for (const o of rangeLoc) {
      if (lat < o.minLat || lat > o.maxLat || lon < o.minLon || lon > o.maxLon) continue;
      const x = distToLine(lon, lat, o.r.pts) / o.r.hw;
      e = Math.max(e, o.r.peak * Math.exp(-x * x * 1.2));
    }
    for (const pl of PLATEAUS) {
      let v = 0;
      if (pl.poly) {
        if (inPoly(lon, lat, pl.poly)) v = pl.h;
        else { const ring = pl.poly.concat([pl.poly[0]]); const d = distToLine(lon, lat, ring); v = pl.h * (1 - smooth(0, pl.edge, d)); }
      } else {
        const k = Math.max(0.05, Math.cos(lat * DEG)) * 111.2;
        const dx = wrap180(lon - pl.ell.c[0]) * k / pl.ell.rx, dy = (lat - pl.ell.c[1]) * 111.2 / pl.ell.ry;
        const d = Math.hypot(dx, dy);                       // 1 = the edge of the ellipse
        const soft = pl.edge / ((pl.ell.rx + pl.ell.ry) / 2);
        v = pl.h * (1 - smooth(1 - soft, 1, d));
      }
      if (v > 1) { if (pl.warm) plateauWarm[i] = Math.max(plateauWarm[i], pl.warm * v / pl.h); if (v > e) e = v; if (pl.ice && v > 0.35 * pl.h) iceSheet[i] = 1; }
    }
    if (cont[i] === CONT_ORDER.indexOf('antarctica')) e = Math.max(e, P.ANTARCTIC_BASE_M * (lat < -70 ? 1 : 0.4));
    e *= 1 + P.NOISE_AMP * noiseAt(lon, lat);
    elev[i] = Math.max(e, P.LOWLAND_M);
  }
  // iceSheet flag only where ice really sits (Greenland and Antarctica land)
  for (let i = 0; i < N; i++) if (iceSheet[i] && !land[i]) iceSheet[i] = 0;

  /* ---- distance to the sea: multi-source Dijkstra over 8 neighbours; remember which sea cell is nearest ---- */
  const coastKm = new Float32Array(N).fill(Infinity), nearSea = new Int32Array(N).fill(-1);
  {
    const heap = [];                                           // binary min-heap of [d, i]
    const push = (d, i) => { heap.push([d, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let l = 2 * k + 1, r = l + 1, s = k; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === k) break; [heap[s], heap[k]] = [heap[k], heap[s]]; k = s; } } return top; };
    for (let i = 0; i < N; i++) if (!land[i]) { coastKm[i] = 0; nearSea[i] = i; push(0, i); }
    while (heap.length) {
      const [d, i] = pop(); if (d > coastKm[i]) continue;
      const r = (i / NX) | 0, c = i % NX;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue; const rr = r + dr; if (rr < 0 || rr >= NY) continue;
        const cc = (c + dc + NX) % NX, j = rr * NX + cc;
        const stepKm = Math.hypot(dr * 111.2, dc * cellKm(latOf(r)));
        if (d + stepKm < coastKm[j]) { coastKm[j] = d + stepKm; nearSea[j] = nearSea[i]; push(coastKm[j], j); }
      }
    }
  }

  /* ---- sea surface anomaly from the currents ---- */
  const sst = new Float32Array(N);
  for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) {
    const i = r * NX + c; if (land[i]) continue;
    const lat = latOf(r), lon = lonOf(c); let s = 0;
    for (const cu of CURRENTS) { const d = distToLine(lon, lat, cu.pts); if (d < 3 * cu.w) s += cu.dT * Math.exp(-(d / cu.w) * (d / cu.w)); }
    sst[i] = clamp(s, -P.SST_CAP, P.SST_CAP);
  }

  /* ---- winds ---- */
  const windAt = (phi, m) => {
    const phiW = phi - P.WIND_SHIFT * DEC[m], sg = phiW < 0 ? -1 : 1;
    let u = -P.WIND_U * Math.sin(6 * Math.abs(phiW) * DEG), v = 0.5 * u * sg;
    if (Math.hypot(u, v) < 1.5) { u = -1.5; v = -0.1 * sg; }          // doldrums: keep a direction
    return [u, v];
  };
  const trajBuf = new Int32Array(P.MAXSTEPS + 2);
  /* walk upwind from cell i in month m. Fills trajBuf[0..n]; returns n; hitSea says whether trajBuf[n] is a sea cell. */
  function trajectory(i, m, mon) {
    let r = (i / NX) | 0, c = i % NX, lat = latOf(r), lon = lonOf(c), n = 0, hit = false; trajBuf[0] = i;
    for (let s = 1; s <= P.MAXSTEPS; s++) {
      let [u, v] = windAt(lat, m);
      if (mon) { const k = mon.k; u = (1 - k) * u + k * mon.u * P.MON_SPEED; v = (1 - k) * v + k * mon.v * P.MON_SPEED; }
      const sp = Math.hypot(u, v) || 1;
      lat -= (v / sp) * P.STEP_KM / 111.2;
      lon -= (u / sp) * P.STEP_KM / cellKm(lat);
      if (lat > 89.99 || lat < -89.99) break;
      lon = wrap180(lon);
      const rr = clamp(Math.floor(90 - lat), 0, NY - 1), cc = clamp(Math.floor(lon + 180), 0, NX - 1), j = rr * NX + cc;
      if (j === trajBuf[n]) { /* same cell again: keep walking, but do not repeat it */ continue; }
      trajBuf[++n] = j;
      if (!land[j]) { hit = true; break; }
    }
    return { n, hit };
  }
  /* monsoon blend for a cell (spec 5): wind blows from the nearest sea toward the cell */
  const monInfo = new Array(N).fill(null);
  if (P.MONSOON) for (let i = 0; i < N; i++) {
    if (!land[i]) continue; const r = (i / NX) | 0, lat = latOf(r);
    if (Math.abs(lat) >= P.MON_LAT || coastKm[i] < P.MON_FETCH_KM || coastKm[i] > P.MON_SEA_KM) continue;
    const j = nearSea[i], jr = (j / NX) | 0, jc = j % NX, c = i % NX;
    let dx = wrap180(lonOf(jc) - lonOf(c)) * Math.cos(lat * DEG), dy = latOf(jr) - lat, L = Math.hypot(dx, dy) || 1;
    monInfo[i] = { u: -dx / L, v: -dy / L, lat };                    // wind direction = away from the sea
  }
  /* the "sea breeze" path: straight toward the nearest sea, for every land cell (air from the closest water) */
  const seaDir = new Array(N).fill(null);
  for (let i = 0; i < N; i++) {
    if (!land[i] || nearSea[i] < 0) continue; const r = (i / NX) | 0, lat = latOf(r), j = nearSea[i], jr = (j / NX) | 0, jc = j % NX, c = i % NX;
    const dx = wrap180(lonOf(jc) - lonOf(c)) * Math.cos(lat * DEG), dy = latOf(jr) - lat, L = Math.hypot(dx, dy) || 1;
    seaDir[i] = { u: -dx / L, v: -dy / L, k: 1 };
  }
  const summerness = (m, lat) => lat >= 0 ? Math.max(0, Math.sin(2 * Math.PI * (m - 3) / 12)) : Math.max(0, Math.sin(2 * Math.PI * (m - 9) / 12));

  /* ---- monthly temperature and rain ---- */
  const T = new Float32Array(12 * N), PR = new Float32Array(12 * N), CONT = new Float32Array(12 * N);
  const QSEA = t => clamp(P.QSEA_A * Math.exp(P.QSEA_B * (t - 20)), P.QSEA_MIN, P.QSEA_MAX);
  const T0 = (phi, isLand) => { let t = P.T_EQ - P.T_LATSQ * phi * phi; t = Math.max(t, P.T_POLE_MIN); if (!isLand && phi > 0) t = Math.max(t, P.T_ARCTIC_SEA); return t; };
  const landIdx = []; for (let i = 0; i < N; i++) if (land[i]) landIdx.push(i);
  const paths = landIdx.map(() => null);

  for (let m = 0; m < 12; m++) {
    const o = m * N;
    // pass 1: temperature. Sea cells first (their sea temperature feeds the land cells' current effect).
    for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) {
      const i = r * NX + c; if (land[i]) continue;
      const phi = latOf(r), A = Math.min(P.AMP_MAX, P.AMP_K * Math.abs(phi)) * P.SEA_AMP;
      const season = Math.cos(2 * Math.PI * (m + 0.5 - 6.5 - P.LAG_SEA) / 12) * (phi >= 0 ? 1 : -1);
      T[o + i] = T0(phi, false) + A * season + sst[i];
    }
    for (let q = 0; q < landIdx.length; q++) {
      const i = landIdx[q], r = (i / NX) | 0, phi = latOf(r), mi = monInfo[i];
      const mon = mi ? { u: mi.u, v: mi.v, k: P.MON_K * summerness(m, phi) } : null;
      const tr = trajectory(i, m, mon && mon.k > 0 ? mon : null);
      let landRun = 0, dTcur = 0;
      if (tr.hit) { landRun = Math.min(P.CONT_CAP_KM, (tr.n - 1) * P.STEP_KM); dTcur = sst[trajBuf[tr.n]] * Math.exp(-landRun / P.CUR_REACH_KM); }
      else landRun = P.CONT_CAP_KM;
      const cn = 1 - Math.exp(-landRun / P.CONT_KM);
      CONT[o + i] = cn;
      paths[q] = paths[q] || [];
      paths[q][m] = { n: tr.n, hit: tr.hit, cells: Int32Array.from(trajBuf.subarray(0, tr.n + 1)) };
      const A = Math.min(P.AMP_MAX, P.AMP_K * Math.abs(phi)) * (P.AMP_SEA + (1 - P.AMP_SEA) * cn);
      const lag = P.LAG_SEA * (1 - cn);
      const season = Math.cos(2 * Math.PI * (m + 0.5 - 6.5 - lag) / 12) * (phi >= 0 ? 1 : -1);
      T[o + i] = T0(phi, true) + A * season + dTcur - P.LAPSE * elev[i] / 1000 + plateauWarm[i] - P.SNOW_K * cn * smooth(35, 65, Math.abs(phi)) - (iceSheet[i] ? P.ICE_ALBEDO : 0);
    }
    // pass 2: rain by marching the wet-air budget downwind along each stored trajectory (wind path, plus the sea-breeze path)
    const march = (cells, n, hit, monK) => {
      let q0 = QSEA(T[o + cells[n]]); if (!hit) q0 *= P.QSEA_LAND_START;
      let wet = q0, rainHere = 0;
      for (let k = n - 1; k >= 0; k--) {
        const cl = cells[k], pv = cells[k + 1], phi = latOf((cl / NX) | 0);
        const rise = Math.min(P.RISE_CAP, Math.max(0, elev[cl] - (land[pv] ? elev[pv] : 0)) / 1000);
        const pW = phi - P.SHIFT_RAIN_LAND * DEC[m] * (1 + P.MON_SHIFT * monK), pS = phi - P.SHIFT_SINK * DEC[m];
        const L = G(Math.abs(pW), 0, P.RAIN_SD) - P.SINK_W * G(Math.abs(pS), P.SINK_C, P.SINK_SD) + P.STORM_W * G(Math.abs(phi - P.SHIFT_RAIN_SEA * DEC[m]), 52, 12);
        const frac = clamp(P.BASE + P.K_OROG * rise * (1 - P.OROG_DRY * G(Math.abs(phi), P.SINK_C, P.OROG_SD)) + P.K_BELT * L + (land[cl] ? P.K_HEAT * Math.max(0, T[o + cl] - P.HEAT_T0) / 10 * (1 - P.OROG_DRY * G(Math.abs(phi), P.SINK_C, P.OROG_SD)) : 0), 0, P.RAIN_MAX);
        const rain = wet * frac; wet -= rain;
        if (k === 0) rainHere = rain;
        wet += P.RECHARGE * 0.1 * QSEA(T[o + cl]) * clamp((T[o + cl] - P.RECHARGE_T0) / 12, 0, 1);
        if (wet > q0) wet = q0;
        const drop = (land[pv] ? elev[pv] : 0) - elev[cl];
        if (drop > 0) wet *= Math.max(0, 1 - P.DESCENT * drop / 1000);
      }
      return { rain: rainHere, wet };
    };
    for (let q = 0; q < landIdx.length; q++) {
      const i = landIdx[q], pth = paths[q][m];
      const monK = monInfo[i] ? summerness(m, latOf((i / NX) | 0)) * (cont[i] === ASIA ? 1 : P.MON_OTHER) : 0;
      const mw = march(pth.cells, pth.n, pth.hit, monK), rw = mw.rain; let rb = 0, rain = rw, wetEnd = mw.wet;
      if (P.BREEZE_W > 0 && seaDir[i]) { const tb = trajectory(i, m, seaDir[i]); const mb = march(Int32Array.from(trajBuf.subarray(0, tb.n + 1)), tb.n, tb.hit, monK); rb = mb.rain; wetEnd = Math.max(wetEnd, mb.wet); rain += P.BREEZE_W * (0.25 + 0.75 * smooth(P.BREEZE_T0, P.BREEZE_T1, T[o + trajBuf[tb.n]])) * rb; }
      const phi = latOf((i / NX) | 0), pW = phi - P.SHIFT_RAIN_LAND * DEC[m] * (1 + P.MON_SHIFT * monK), tc = T[o + i];
      const convect = P.CONVECT * G(Math.abs(pW), 0, P.RAIN_SD) * QSEA(tc) * Math.max(0, tc - 24) / 10 * 0.1 * P.CONVECT_SCALE * clamp(wetEnd / P.CONVECT_WET, 0, 1) * (1 - P.OROG_DRY * G(Math.abs(phi), P.SINK_C, P.OROG_SD));
      if (DEBUG_CELL === i) console.log('debug m' + m + ' wind-path ' + rw.toFixed(2) + ' (n ' + pth.n + ' hit ' + pth.hit + ') breeze ' + rb.toFixed(2) + ' convect ' + convect.toFixed(1) + ' T ' + tc.toFixed(1));
      PR[o + i] = clamp(rain * P.SCALE * (1 + P.MID_K * G(Math.abs(phi), P.MID_C, P.MID_SD)) + convect, 0, P.P_MONTH_MAX);
    }
  }

  /* ---- annual numbers and biomes ---- */
  const tann = new Float32Array(N), tcold = new Float32Array(N), twarm = new Float32Array(N), pann = new Float32Array(N), pdry = new Float32Array(N), pwarm = new Float32Array(N);
  const above10 = new Uint8Array(N), biome = new Uint8Array(N).fill(255);
  for (let i = 0; i < N; i++) {
    let s = 0, mn = 1e9, mx = -1e9, ps = 0, pd = 1e9, a10 = 0; const tm = [];
    for (let m = 0; m < 12; m++) { const t = T[m * N + i], p = PR[m * N + i]; s += t; mn = Math.min(mn, t); mx = Math.max(mx, t); ps += p; pd = Math.min(pd, p); if (t > 10) a10++; tm.push([t, p]); }
    tann[i] = s / 12; tcold[i] = mn; twarm[i] = mx; pann[i] = Math.min(P.P_YEAR_MAX, ps); pdry[i] = pd; above10[i] = a10;
    tm.sort((a, b) => b[0] - a[0]); let pw = 0; for (let k = 0; k < 6; k++) pw += tm[k][1]; pwarm[i] = pw;
    if (land[i]) biome[i] = biomeOf({ tann: tann[i], tcold: mn, twarm: mx, pann: ps, pdry: pd, pwarm: pw, above10: a10, elev: elev[i], lat: latOf((i / NX) | 0) });
  }
  log('model done: land cells ' + landIdx.length);
  return { geo, cont, land, elev, iceSheet, coastKm, sst, T, PR, tann, tcold, twarm, pann, pdry, pwarm, above10, biome, monInfo };
}

/* ---- biome rules (spec section 9): first match wins. Each rule is a function so it can be tested alone. ---- */
const rules = {
  ice: c => c.twarm < BIOME.ICE_TWARM || (c.elev > BIOME.ICE_HIGH_ELEV && c.twarm < BIOME.ICE_HIGH_TWARM),
  tundra: c => c.twarm < BIOME.TUNDRA_TWARM,
  dry: c => { const pth = BIOME.DRY_TANN_K * c.tann + BIOME.DRY_WARM_K * (c.pann > 0 ? c.pwarm / c.pann : 0.5); return c.pann < BIOME.DESERT_FRAC * pth ? 'desert' : c.pann < pth ? 'grass' : null; },
  rainforest: c => c.tcold >= BIOME.TROP_TCOLD && c.pann >= BIOME.RAINFOREST_P && c.pdry >= BIOME.RAINFOREST_PDRY,
  savanna: c => c.tcold >= BIOME.TROP_TCOLD,
  coldDry: c => c.tcold < BIOME.TAIGA_TCOLD && c.pann < BIOME.COLD_DRY_PANN,
  taiga: c => c.above10 <= BIOME.TAIGA_MONTHS || (c.tcold < BIOME.TAIGA_TCOLD && c.twarm < BIOME.TAIGA_TWARM)
};
function biomeName(c) {
  if (rules.ice(c)) return 'ice';
  if (rules.tundra(c)) return 'tundra';
  const polar = Math.abs(c.lat || 0) >= BIOME.DRY_POLEWARD_LAT;      // cold and dry far north is tundra, not steppe
  const d = rules.dry(c); if (d) return polar ? 'tundra' : d;
  if (rules.rainforest(c)) return 'rainforest';
  if (rules.savanna(c)) return 'grass';
  if (rules.coldDry(c)) return polar ? 'tundra' : 'grass';
  if (rules.taiga(c)) return 'taiga';
  return 'forest';
}
function biomeOf(c) { return BIOME_ORDER.indexOf(biomeName(c)); }

/* ---- ENSO delta fields at 3 degrees ---- */
function buildEnso() {
  const nx = 120, ny = 60, dP = new Int8Array(nx * ny), dT = new Int8Array(nx * ny);
  for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) {
    const lat = 89.5 - 3 * r - 1, lon = -180 + 3 * c + 1.5; let p = 0, t = 0;
    for (const e of ENSO) { const dx = wrap180(lon - e.c[0]) / e.rx, dy = (lat - e.c[1]) / e.ry, w = Math.exp(-(dx * dx + dy * dy)); p += e.dP * w; t += e.dT * w; }
    dP[r * nx + c] = clamp(Math.round(p), -100, 100); dT[r * nx + c] = clamp(Math.round(t * 10), -127, 127);
  }
  return { nx, ny, dP, dT };
}

/* ===================================================================================================== *
 * 6. CHECKS (the sanity table and the loose numeric bands)
 * ===================================================================================================== */
function idxAt(lon, lat) { const r = clamp(Math.floor(90 - lat), 0, NY - 1), c = clamp(Math.floor(lon + 180), 0, NX - 1); return r * NX + c; }

function runChecks(M, log) {
  const res = { sanity: [], rain: [], pairs: [], temps: [], tallest: {}, failed: 0 };
  for (const [name, lon, lat, exp] of SANITY) {
    const i = idxAt(lon, lat), b = M.biome[i] === 255 ? 'sea' : BIOME_ORDER[M.biome[i]], ok = exp.indexOf(b) >= 0;
    res.sanity.push({ name, got: b, exp, ok, tann: M.tann[i], pann: M.pann[i], elev: M.elev[i], twarm: M.twarm[i], tcold: M.tcold[i] });
  }
  for (const [name, lon, lat, lo, hi] of RAIN_BANDS) { const p = M.pann[idxAt(lon, lat)]; res.rain.push({ name, p, lo, hi, ok: p >= lo && p <= hi }); }
  res.soft = RAIN_SOFT.map(([name, lon, lat, lo, hi]) => { const p = M.pann[idxAt(lon, lat)]; return { name, p, lo, hi, ok: p >= lo && p <= hi }; });
  for (const [name, la, lb, lc, ld, ratio] of RAIN_PAIRS) { const a = M.pann[idxAt(la, lb)], b = M.pann[idxAt(lc, ld)]; res.pairs.push({ name, a, b, ratio, ok: a >= ratio * b }); }
  for (const [name, lon, lat, t] of TEMP_CITIES) { const v = M.tann[idxAt(lon, lat)]; res.temps.push({ name, t: v, want: t, ok: Math.abs(v - t) <= 4 }); }
  for (let i = 0; i < N; i++) if (M.land[i]) { const k = CONT_ORDER[M.cont[i]]; if (!(k in res.tallest) || M.elev[i] > res.tallest[k]) res.tallest[k] = M.elev[i]; }
  const spec = res.sanity.slice(0, SPEC_SANITY_COUNT);
  res.specPass = spec.filter(s => s.ok).length; res.specTotal = spec.length;
  res.failed = res.sanity.filter(s => !s.ok).length + res.rain.filter(s => !s.ok).length + res.pairs.filter(s => !s.ok).length;
  return res;
}
function printChecks(res, log) {
  log('--- sanity table (' + res.specPass + '/' + res.specTotal + ' of the spec table) ---');
  res.sanity.forEach(s => log((s.ok ? 'ok   ' : 'FAIL ') + s.name.padEnd(26) + s.got.padEnd(11) + '(want ' + s.exp.join('/') + ')  Tann ' + s.tann.toFixed(1) + '  Twarm ' + s.twarm.toFixed(1) + '  Tcold ' + s.tcold.toFixed(1) + '  P ' + Math.round(s.pann) + '  elev ' + Math.round(s.elev)));
  log('--- annual rain bands ---'); res.rain.forEach(s => log((s.ok ? 'ok   ' : 'FAIL ') + s.name.padEnd(20) + Math.round(s.p) + ' mm (band ' + s.lo + ' to ' + s.hi + ')'));
  res.pairs.forEach(s => log((s.ok ? 'ok   ' : 'FAIL ') + s.name.padEnd(36) + Math.round(s.a) + ' vs ' + Math.round(s.b) + ' (need ratio ' + s.ratio + ')'));
  log('--- softer rain bands (notes only, unverified general knowledge) ---'); res.soft.forEach(s => { if (!s.ok) log('note ' + s.name.padEnd(20) + Math.round(s.p) + ' mm (loose band ' + s.lo + ' to ' + s.hi + ')'); });
  log('--- city temperatures (loose, 4 C) ---'); res.temps.forEach(s => log((s.ok ? 'ok   ' : 'note ') + s.name.padEnd(12) + s.t.toFixed(1) + ' C (about ' + s.want + ')'));
  log('--- tallest cell per continent (m) ---  ' + Object.keys(res.tallest).map(k => k + ' ' + Math.round(res.tallest[k])).join(', '));
}

/* ===================================================================================================== *
 * 7. OUTPUT
 * ===================================================================================================== */
const rle = a => { const out = []; let i = 0; while (i < a.length) { let j = i; while (j < a.length && a[j] === a[i] && j - i < 255) j++; out.push(j - i, a[i] & 255); i = j; } return Buffer.from(out); };
const b64 = buf => Buffer.from(buf).toString('base64');
const MON_RES = +argVal('--monthly-res', 5);

function encode(M) {
  const land = new Uint8Array(N / 8);
  for (let i = 0; i < N; i++) if (M.land[i]) land[i >> 3] |= 128 >> (i & 7);
  const contA = new Uint8Array(N), elevA = new Uint8Array(N), tannA = new Int8Array(N), pannA = new Uint8Array(N), biomeA = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    contA[i] = M.land[i] ? M.cont[i] : 255;
    elevA[i] = M.land[i] ? clamp(Math.round(M.elev[i] / 20), 0, 255) : 0;
    tannA[i] = M.land[i] ? clamp(Math.round(M.tann[i]), -127, 127) : 0;                // sea: 0 (long runs, small file)
    pannA[i] = M.land[i] ? clamp(Math.round(M.pann[i] / 25), 0, 255) : 0;
    biomeA[i] = M.biome[i];
  }
  // monthly cube at MON_RES degrees: mean over the land cells of the block (or over all cells if the block is sea)
  const mx = 360 / MON_RES, my = 180 / MON_RES, tA = new Uint8Array(12 * mx * my), pA = new Uint8Array(12 * mx * my), lnMax = Math.log(1 + P.P_MONTH_MAX);
  for (let m = 0; m < 12; m++) for (let r = 0; r < my; r++) for (let c = 0; c < mx; c++) {
    let st = 0, sp = 0, n = 0, nl = 0, stl = 0;
    for (let dr = 0; dr < MON_RES; dr++) for (let dc = 0; dc < MON_RES; dc++) {
      const i = (r * MON_RES + dr) * NX + c * MON_RES + dc; st += M.T[m * N + i]; n++;
      if (M.land[i]) { nl++; stl += M.T[m * N + i]; sp += M.PR[m * N + i]; }
    }
    const t = nl ? stl / nl : st / n, p = nl ? sp / nl : 0, k = (m * my + r) * mx + c;
    tA[k] = clamp(Math.round((t + 50) * 2), 0, 255);
    pA[k] = clamp(Math.round(255 * Math.log(1 + p) / lnMax), 0, 255);
  }
  const E = buildEnso();
  return {
    land: b64(land), cont: b64(rle(contA)), elev: b64(rle(elevA)), tann: b64(rle(tannA)), pann: b64(rle(pannA)), biome: b64(rle(biomeA)),
    monthly: { res: MON_RES, nx: mx, ny: my, t: b64(rle(tA)), p: b64(rle(pA)) },
    enso: { res: 3, nx: E.nx, ny: E.ny, dP: b64(rle(E.dP)), dT: b64(rle(E.dT)) }
  };
}

/* the runtime part of the data file (plain ES5, runs in the page) */
const RUNTIME = `
  function unb(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function unrle(s, n) { var a = unb(s), o = new Uint8Array(n), k = 0; for (var i = 0; i + 1 < a.length; i += 2) for (var j = 0; j < a[i]; j++) o[k++] = a[i + 1]; return o; }
  var C = FC.data.climate, memo = null;
  function dec() {
    if (memo) return memo;
    var N = 360 * 180, m = C.monthly, e = C.enso;
    memo = { land: unb(C.land), cont: unrle(C.cont, N), elev: unrle(C.elev, N), tann: new Int8Array(unrle(C.tann, N).buffer), pann: unrle(C.pann, N), biome: unrle(C.biome, N),
      mt: unrle(m.t, 12 * m.nx * m.ny), mp: unrle(m.p, 12 * m.nx * m.ny), dP: new Int8Array(unrle(e.dP, e.nx * e.ny).buffer), dT: new Int8Array(unrle(e.dT, e.nx * e.ny).buffer) };
    return memo;
  }
  function ix(lon, lat) { lon = ((lon + 540) % 360) - 180; var r = Math.max(0, Math.min(179, Math.floor(90 - lat))), c = Math.max(0, Math.min(359, Math.floor(lon + 180))); return r * 360 + c; }
  C.at = function (lon, lat) {
    var d = dec(), i = ix(lon, lat), ls = (d.land[i >> 3] & (128 >> (i & 7))) !== 0;
    return { land: ls, biome: ls ? C.meta.order[d.biome[i]] : null, tann: ls ? d.tann[i] : null, pann: ls ? d.pann[i] * 25 : 0, elev: ls ? d.elev[i] * 20 : 0, cont: ls ? C.meta.continents[d.cont[i]] : null };
  };
  C.atMonth = function (lon, lat, m) {
    var d = dec(), M = C.monthly; lon = ((lon + 540) % 360) - 180;
    var r = Math.max(0, Math.min(M.ny - 1, Math.floor((90 - lat) / M.res))), c = Math.max(0, Math.min(M.nx - 1, Math.floor((lon + 180) / M.res))), k = ((m % 12) * M.ny + r) * M.nx + c;
    var p = Math.exp(d.mp[k] / 255 * Math.log(1 + C.meta.pMonthMax)) - 1;
    return { t: d.mt[k] / 2 - 50, p: d.mp[k] ? Math.round(p) : 0 };
  };
  C.atEnso = function (lon, lat, phase) {
    var d = dec(), e = C.enso; lon = ((lon + 540) % 360) - 180;
    var r = Math.max(0, Math.min(e.ny - 1, Math.floor((90 - lat) / e.res))), c = Math.max(0, Math.min(e.nx - 1, Math.floor((lon + 180) / e.res))), k = r * e.nx + c, s = phase === 'cool' ? -1 : 1;
    return { dP: s * d.dP[k], dT: s * d.dT[k] / 10 };
  };`;

function writeFile(M, enc, shapes, outFile, log) {
  const today = process.env.FC_DATE || new Date().toISOString().slice(0, 10);
  const params = Object.assign({}, P);
  const header = `/* Felix Continents: a small procedural climate for the globe (FC.data.climate), and the world biomes made from it (FC.data.biomes,
 * docs/architecture.md section 5.4). Drop-in for js/data/biomes.js: same shape (meta, order, shapes), so layers.biomes(), the Land & Life
 * world and the Sun, Wind & Rain world need no change. Spec: research/06_earth_systems/model_spec.md.
 *
 * SOURCE: made by tools/build_climate.js from this project's own land polygons (js/data/land.js) and hand-written tables in that
 *   script (mountain ranges, ocean currents, El Nino patches). No third-party climate data was read.
 * LICENCE: CC0 for this output (ours). Inputs: Natural Earth land polygons are public domain, world-atlas is ISC (see js/data/land.js).
 *   Replaces js/data/biomes.js, which was built from Koppen-Geiger data whose upstream terms are unclear (that file stays in the repo
 *   for now, unused when this file is loaded). licenceStatus: 'ok'.
 * GENERATED: ${today}, seed ${SEED}, node tools/build_climate.js. Do not edit by hand.
 *
 * HOW THE MODEL THINKS (a teaching model, not a forecast): Sun angle sets the base temperature by latitude; wind belts (trade winds,
 *   westerlies, polar easterlies, moved by the seasons) carry air in from the sea; air that has travelled over land for long is
 *   more land-like (hotter summers, colder winters, drier); warm and cold sea currents warm or cool the air that blows ashore;
 *   air cools 6.5 C per km of height; moist air loses its rain when it is lifted (mountains, rain belts) and dries when it sinks.
 *   Biomes come from simple rules on yearly and monthly temperature and rain.
 * PARAMETERS: ${JSON.stringify(params)}
 *   Biome thresholds: ${JSON.stringify(BIOME)}
 * KNOWN LIMITS: ${[
    'It is climate, not land cover.', 'Elevation is hand-made from a table of ranges and plateaus: a feel, not a survey (no real elevation data was used).',
    'Currents and El Nino patches are qualitative; every El Nino patch needs a source check before it is shown to children.',
    'Lakes and inland seas follow the polygon mask (the Caspian Sea is sea). Small islands can be missing from the 1 degree grid.',
    'Mediterranean winter rain, monsoon timing and mountain valleys are rough; polar numbers are rough.', 'The Indian monsoon is too weak (the Ganges plain comes out too dry, a grass or forest edge) and central Australia, Germany, Lapland and the pampas are a little dry against general knowledge.',
    'The monthly cube is coarse (' + MON_RES + ' degrees), so mountain and coast cells are averaged.'].join(' ')}
 *
 * SHAPE: FC.data.climate = { meta, grid, land (bit mask), cont, elev, tann, pann, biome (run-length encoded, base64), monthly, enso,
 *   at(lon, lat), atMonth(lon, lat, month 0..11), atEnso(lon, lat, 'warm'|'cool') }. Units: elev metres (20 m steps), tann degrees C,
 *   pann mm per year (25 mm steps), monthly t degrees C (0.5 steps), p mm per month (log scale), enso dP percent, dT degrees C.
 *   FC.data.biomes = { meta, order, shapes } with shapes a FeatureCollection of 7 MultiPolygons (properties.biome), in draw order,
 *   bottom first; exterior rings clockwise (d3-geo); polygons spill about 1 degree over the coast and the layer clips to the land.
 */
`;
  const meta = {
    source: 'Procedural climate model of this project (tools/build_climate.js) on its own land polygons and hand-written tables; no third-party climate data',
    licence: 'CC0 (ours); inputs Natural Earth public domain, world-atlas ISC',
    licenceStatus: 'ok',
    cite: 'Made by Felix Continents (CC0). Land polygons: Natural Earth (public domain) through world-atlas (ISC).',
    generated: today, version: 1, seed: SEED, params, biome: BIOME,
    method: 'Sun angle, wind belts, sea distance, currents, mountains: a teaching model, not a forecast',
    limits: [
      'Climate, not land cover.', 'Elevation is hand-made (a feel, not a survey).', 'Currents and El Nino patches are qualitative.',
      'Lakes and inland seas follow the polygon mask; small islands can be missing.', 'Mediterranean winter rain, monsoon timing and mountain valleys are rough; polar numbers are rough.',
      'The Indian monsoon is too weak (Ganges plain too dry); central Australia, Germany, Lapland and the pampas are a little dry.'
    ],
    order: BIOME_ORDER.slice(), continents: CONT_ORDER.slice(), pMonthMax: P.P_MONTH_MAX
  };
  const lines = [header.trimEnd(), '(function () {', '  var FC = (window.FC = window.FC || {});', '  FC.data = FC.data || {};'];
  const climate = { meta: '__META__', grid: { res: 1, nx: 360, ny: 180, lat0: 89.5, lon0: -179.5 }, land: enc.land, cont: enc.cont, elev: enc.elev, tann: enc.tann, pann: enc.pann, biome: enc.biome, monthly: enc.monthly, enso: enc.enso };
  lines.push('  FC.data.climate = ' + JSON.stringify(climate).replace('"__META__"', JSON.stringify(meta)) + ';');
  lines.push(RUNTIME.replace(/^\n/, ''));
  if (shapes) {
    lines.push('  FC.data.biomes = {');
    lines.push('    meta: ' + JSON.stringify(Object.assign({}, meta, { method: meta.method + '; outlines: smooth blurred masks, simplified, neighbours overlap a little' })) + ',');
    lines.push('    order: ' + JSON.stringify(BIOME_ORDER) + ',');
    lines.push("    shapes: { type: 'FeatureCollection', features: [");
    shapes.forEach((f, i) => lines.push('      ' + JSON.stringify(f) + (i < shapes.length - 1 ? ',' : '')));
    lines.push('    ] }');
    lines.push('  };');
  }
  lines.push('})();');
  const text = lines.join('\n') + '\n';
  fs.writeFileSync(outFile, text);
  return text.length;
}

/* ===================================================================================================== *
 * 8. BIOME OUTLINES: reuse the vectoriser of tools/build_biomes.js (0.5 degree grid of biome ids -> smooth polygons)
 * ===================================================================================================== */
function buildShapes(M, log) {
  let B;
  try { B = require('./build_biomes.js'); } catch (e) { log('outline step skipped: ' + e.message); return null; }
  const W = B.W, H = B.H;                                   // 720 x 360, row 0 = lat 89.75
  const mask = rasterise(M.geo, 0.5);                       // land at 0.5 degrees
  const grid = new Uint8Array(W * H);
  // nearest land cell of the 1 degree model for each 0.5 degree land cell (rings 0..5)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (mask[y * W + x] < 0) continue;
    const lat = 90 - (y + 0.5) * 0.5, lon = -180 + (x + 0.5) * 0.5, r0 = clamp(Math.floor(90 - lat), 0, NY - 1), c0 = clamp(Math.floor(lon + 180), 0, NX - 1);
    let b = 255;
    for (let rad = 0; rad <= 8 && b === 255; rad++) {
      let bestD = 1e9;
      for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
        const rr = r0 + dr; if (rr < 0 || rr >= NY) continue; const j = rr * NX + ((c0 + dc + NX) % NX);
        if (M.biome[j] === 255) continue;
        const d = Math.hypot(dr + (r0 + 0.5 - (90 - lat)), dc + (c0 + 0.5 - (lon + 180)));
        if (d < bestD) { bestD = d; b = M.biome[j]; }
      }
    }
    if (b === 255) b = Math.abs(lat) > 66 ? 1 : Math.abs(lat) < 25 ? 5 : 3;       // tiny islands far from any 1 degree land cell
    grid[y * W + x] = b + 1;
  }
  // ice shelves are sea in the polygons: south of 79 S call everything ice (as build_biomes.js does)
  for (let y = 0; y < H; y++) if (90 - (y + 0.5) * 0.5 < -79) for (let x = 0; x < W; x++) if (!grid[y * W + x]) grid[y * W + x] = 1;
  const { B: Bg } = B.fillHolesAndGrow(grid);
  const lab = B.buildLabels(Bg);
  let rewind; try { rewind = requireTool('@mapbox/geojson-rewind'); } catch (e) { log('outline step skipped: ' + e.message); return null; }
  const feats = [];
  BIOME_ORDER.forEach((name, bi) => {
    let multi = B.contourBiome(lab, bi + 1);
    multi = B.clipToWorld(multi);
    multi = B.simplifyMulti(multi);
    feats.push({ type: 'Feature', properties: { biome: name }, geometry: rewind({ type: 'MultiPolygon', coordinates: multi }, true) });
  });
  return feats;
}
function requireTool(name) {
  const dirs = [process.env.FC_TOOLS_DIR, path.join(__dirname, 'node_modules'), path.join(ROOT, 'node_modules')].filter(Boolean);
  for (const d of dirs) { try { return require(require.resolve(name, { paths: [d] })); } catch (e) { /* next */ } }
  throw new Error('missing dev-time package ' + name + ' (set FC_TOOLS_DIR)');
}

function textMap(M) {
  const ch = { ice: 'I', tundra: 't', taiga: 'T', forest: 'f', rainforest: 'R', grass: 'g', desert: 'D' }; const out = [];
  for (let r = 0; r < NY; r += 4) { let s = ''; for (let c = 0; c < NX; c += 3) { const i = r * NX + c + 1; s += M.biome[i] === 255 ? ' ' : ch[BIOME_ORDER[M.biome[i]]]; } out.push(s); }
  return out.join('\n');
}

module.exports = { RAIN_SOFT, buildModel, runChecks, encode, biomeName, rules, BIOME, BIOME_ORDER, CONT_ORDER, SANITY, SPEC_SANITY_COUNT, RAIN_BANDS, RAIN_PAIRS, idxAt, P };

function main() {
  const t0 = Date.now(), log = s => console.log(s);
  const out = path.resolve(argVal('--out', path.join(ROOT, 'js', 'data', 'climate.js')));
  const M = buildModel(log);
  const res = runChecks(M);
  printChecks(res, log);
  if (argv.indexOf('--map') >= 0) log(textMap(M));
  const enc = encode(M);
  const shapes = argv.indexOf('--no-shapes') >= 0 ? null : buildShapes(M, log);
  if (argv.indexOf('--check') >= 0 && res.failed) { console.error('CHECK FAILED: ' + res.failed + ' item(s)'); }
  if (argv.indexOf('--dry') < 0) { const size = writeFile(M, enc, shapes, out, log); log('wrote ' + out + ' (' + size + ' bytes) in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s'); }
  const specOk = res.specPass / res.specTotal >= 0.9;
  if (argv.indexOf('--check') >= 0 && (!specOk || res.sanity.slice(SPEC_SANITY_COUNT).some(s => !s.ok))) process.exitCode = 1;
}
if (require.main === module) main();
