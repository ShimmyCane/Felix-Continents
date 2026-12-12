/* Felix Continents: small TEST FIXTURES for the globe layers (classic script, sets FC.fixtures). Not shipped.
 * They follow the shapes in docs/architecture.md sections 5.3 and 5.4 closely enough to exercise pins, lines, dots,
 * biomes and plate poses before the real data files (D2, D3, D4) exist. Hand-made, coarse, for tests only.
 * Licence: project code; no third-party data inside. */
(function () {
  var FC = (window.FC = window.FC || {});
  var T = FC.theme || {};
  var feat = T.feature || {}, mv = T.move || {};

  var pins = [
    { id: 'lion',    lonlat: [20, -2],    emoji: '🦁', plate: 'AF', label: 'Lion' },
    { id: 'panda',   lonlat: [104, 30],   emoji: '🐼', plate: 'EA' },
    { id: 'llama',   lonlat: [-70, -15],  emoji: '🦙', plate: 'SA', pulse: true },
    { id: 'eagle',   lonlat: [-100, 45],  emoji: '🦅', plate: 'NA' },
    { id: 'roo',     lonlat: [134, -25],  emoji: '🦘', plate: 'AU' },
    { id: 'penguin', lonlat: [10, -78],   emoji: '🐧', plate: 'AN' },
    { id: 'fox',     lonlat: [15, 50],    emoji: '🦊', plate: 'EA' },
    { id: 'volcano', lonlat: [-72, -37],  emoji: '🌋', plate: 'SA', minZoom: 2 },
    { id: 'peak',    lonlat: [86.9, 28],  emoji: '⛰️', plate: 'EA', minZoom: 2.4 },
    { id: 'desert',  lonlat: [12, 24],    emoji: '🏜️', plate: 'AF', since: 250, until: 0 },
    { id: 'dino',    lonlat: [-105, 40],  emoji: '🦖', plate: 'NA', since: 230, until: 66 }
  ];

  var lines = [
    { id: 'nile', path: [[32.5, 31.5], [31.2, 30], [32.6, 25.7], [32.9, 24], [32.5, 19], [33.5, 15.6], [31, 10], [31.6, 4.8], [32.5, 0.4]], color: feat.river || '#4fb3ee', width: 3, plate: 'AF' },
    { id: 'ridge', path: [[-30, 65], [-25, 50], [-30, 40], [-35, 25], [-40, 10], [-15, -5], [-15, -20], [-10, -40], [0, -52], [0, -60]], color: (mv.pull && mv.pull.color) || '#4fb3ee', width: 4.5 },
    { id: 'sanandreas', paths: [[[-124, 40.4], [-122.5, 37.5], [-120.5, 35.5], [-117.5, 33.8]]], color: (mv.slide && mv.slide.color) || '#ffbe3d', width: 4, dash: [8, 6], plate: 'NA' }
  ];

  var dots = [
    { id: 'q1', lonlat: [-72, -33], color: feat.quake || '#ffbe3d', r: 6, pulse: true },
    { id: 'q2', lonlat: [139, 36],  color: feat.quake || '#ffbe3d', r: 6, pulse: true },
    { id: 'q3', lonlat: [-122, 37.5], color: feat.quake || '#ffbe3d', r: 5, pulse: true },
    { id: 'q4', lonlat: [105, -6],  color: feat.quake || '#ffbe3d', r: 5 },
    { id: 'q5', lonlat: [-155, 19], color: feat.volcano || '#ff8a65', r: 5 }
  ];

  /* coarse biome cells: 30 degree wide columns, bands by latitude, a few hand-made exceptions (Sahara and Arabia, Amazon, Congo) */
  function biomeFor(lon, lat) {
    var a = Math.abs(lat);
    if (a >= 70) return 'ice';
    if (lat >= 62) return 'tundra';
    if (lat >= 52) return 'taiga';
    if (lat >= 38) return 'forest';
    if (lat >= 14 && lat < 36 && lon >= -20 && lon < 65) return 'desert';
    if (lat > -12 && lat < 12 && ((lon >= -75 && lon < -45) || (lon >= 10 && lon < 30) || (lon >= 95 && lon < 150))) return 'rainforest';
    if (lat >= -36 && lat < 38) return 'grass';
    if (lat >= -56) return 'forest';
    return 'tundra';
  }
  var shapes = [];
  for (var lon0 = -180; lon0 < 180; lon0 += 15) {
    for (var lat0 = -90; lat0 < 90; lat0 += 12) {
      var lat1 = Math.min(90, lat0 + 12), lon1 = lon0 + 15, id = biomeFor(lon0 + 7.5, lat0 + 6);
      shapes.push({ type: 'Feature', properties: { biome: id }, geometry: { type: 'Polygon', coordinates: [[[lon0, lat0], [lon0, lat1], [lon1, lat1], [lon1, lat0], [lon0, lat0]]] } });
    }
  }
  var biomes = { meta: { source: 'test fixture, hand-made', licence: 'none (made up for tests)', licenceStatus: 'n/a', cite: '' },
    order: ['ice', 'tundra', 'taiga', 'forest', 'rainforest', 'grass', 'desert'], shapes: { type: 'FeatureCollection', features: shapes } };

  /* South America turned 40 degrees about the north pole (it moves east); everything else stays */
  function pose(id) { return id === 'SA' && FC.math ? FC.math.qFromEuler(90, 0, 40) : null; }

  FC.fixtures = { pins: pins, lines: lines, dots: dots, biomes: biomes, pose: pose };
})();
