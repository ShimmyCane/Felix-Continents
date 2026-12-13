/* Felix Continents: simple sea-current loops for the rubber duck toy (classic script, sets FC.data.currents).
 * SOURCE: hand-made for this project from the plain facts that surface currents circle in big loops (gyres), clockwise in the
 * northern half and counter-clockwise in the southern half (research/06_earth_systems/facts.md E-16, E-17; Wikipedia "Ocean current").
 * Routes are drawn by eye on our own land polygons, in the spirit of research/06_earth_systems/model_spec.md section 7. They are a
 * feel for the idea, not a survey: real currents are wider, wobble, and change.
 * LICENCE: CC0 (own work, no third-party data).
 * Shape: FC.data.currents = { meta, loops: [{ id, name, dir: 'cw'|'ccw'|'east', pts: [[lon,lat],...] (closed: last = first) }], drops: [{ id, name, lonlat }] }
 * Points are in travel order. Longitudes may jump across the date line; the duck code unwraps them. */
(function () {
  var FC = (window.FC = window.FC || {}); FC.data = FC.data || {};
  var ring = []; for (var lo = 0; lo <= 360; lo += 45) ring.push([lo > 180 ? lo - 360 : lo, -58]);
  FC.data.currents = {
    meta: { source: 'Hand-made by this project from E-16 and E-17 (gyres turn clockwise in the north, counter-clockwise in the south)', licence: 'CC0', limits: 'Simplified loops; no inland seas; no tides; no wind' },
    loops: [
      { id: 'natl', name: 'North Atlantic gyre', dir: 'cw', pts: [[-78, 25], [-70, 35], [-50, 44], [-25, 50], [-12, 40], [-17, 25], [-25, 15], [-45, 15], [-65, 18], [-78, 25]] },
      { id: 'npac', name: 'North Pacific gyre', dir: 'cw', pts: [[130, 22], [140, 33], [160, 40], [-170, 42], [-145, 43], [-130, 40], [-125, 28], [-140, 18], [-170, 15], [170, 15], [150, 15], [130, 22]] },
      { id: 'satl', name: 'South Atlantic gyre', dir: 'ccw', pts: [[8, -6], [-15, -5], [-30, -8], [-37, -20], [-45, -33], [-35, -40], [-10, -40], [5, -36], [10, -26], [8, -14], [8, -6]] },
      { id: 'spac', name: 'South Pacific gyre', dir: 'ccw', pts: [[-92, -8], [-130, -10], [-170, -12], [158, -14], [158, -30], [160, -40], [175, -50], [-150, -46], [-110, -42], [-84, -36], [-80, -20], [-86, -10], [-92, -8]] },
      { id: 'indian', name: 'Indian Ocean gyre', dir: 'ccw', pts: [[95, -8], [70, -10], [55, -17], [50, -28], [38, -34], [22, -39], [60, -40], [100, -36], [108, -28], [104, -16], [95, -8]] },
      { id: 'acc', name: 'Southern Ocean ring', dir: 'east', pts: ring }
    ],
    drops: [
      { id: 'natl', name: 'Atlantic', lonlat: [-40, 30] }, { id: 'npac', name: 'Pacific', lonlat: [-150, 30] },
      { id: 'indian', name: 'Indian Ocean', lonlat: [80, -25] }, { id: 'satl', name: 'South Atlantic', lonlat: [-15, -20] }
    ]
  };
})();
