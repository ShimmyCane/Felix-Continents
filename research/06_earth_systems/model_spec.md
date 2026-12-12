# Procedural climate model: spec for `tools/build_climate.js`

Status: spec, 2026-12-12 (R-C). Implementer: a builder agent. Replaces `js/data/biomes.js` built from Koppen data of unclear licence (`tools/build_biomes.js`). Output is ours (CC0), made from our own land polygons plus hand-written tables in the script.

Goal: temperature, rainfall and biome for every grid cell, that (a) is well spread (no empty regions, plausible everywhere), (b) follows the real land (mountains, coasts, size of continents), (c) is explained by causes a child can be told: Sun angle, wind belts, mountains, sea currents, distance from sea. It is a teaching model, not a forecast. Known errors are listed in section 11 and go in the data file header.

## 1. What our data holds (checked)

| File | Holds | Useful for |
|---|---|---|
| `js/data/land.js` | Natural Earth 1:50m country polygons as TopoJSON (`hi`, `lo`), cut into continents and plates. No elevation. No coast distance. No lakes (`lakes = null`). | Land mask, continent id, plate id. |
| `js/data/biomes.js` | 7 biome polygons from Koppen (licence unclear). | Biome ids and colour order to keep (`ice tundra taiga forest rainforest grass desert`). |
| `js/data/features.js` | Landmarks incl. `mountain` pins, `boundaries` (plate edges, type `bump`), volcanoes. | Optional hints for ranges. |

There is no elevation anywhere. So the model needs its own relief: a hand-written range table (section 3). Later swap for a public-domain grid (links.md 06-D03).

## 2. Files and interface

- `tools/build_climate.js` (new, dev-time only, never loaded by the page). Needs Node only; load `vendor/d3-geo.min.js` and `vendor/d3-array.min.js` through `vm` with a fake `window`, and `js/data/land.js` the same way, then call `FC.data.landGeo('lo')`. No npm install, so the build is reproducible from the repo alone. Use `d3.geoContains` for the mask (fast enough at 1 degree: 64,800 tests).
- Run: `node tools/build_climate.js [--seed N] [--check]` writes `js/data/climate.js`. `--check` runs the sanity table (section 9) and exits non-zero on failure. Deterministic: no `Math.random` without a seeded PRNG (mulberry32).
- Output `js/data/climate.js` sets `FC.data.climate` (section 8). Header: source (our own land.js + this script), licence CC0 for the output, inputs' licences (Natural Earth public domain, world-atlas ISC), generated date, parameter table, known limits.
- `FC.data.biomes` stays as the contract (docs/architecture 5.4). A second small step in the same script (or `tools/build_biomes2.js`) vectorises the biome grid into `shapes` exactly as `build_biomes.js` does from step "blurred mask per biome" onward, so `layers.biomes()` needs no change. Reuse that code (d3-contour is needed there; it stays a dev-time npm tool outside the repo, as now). Set `meta.licenceStatus: 'ours (CC0)'`.
- Test: `tests/climate.test.js` (Node): header present, grid sizes, every land cell has a biome, sanity table passes, build is deterministic (hash equal on two runs), file size under budget.

## 3. Grid and relief

Grid: 1 degree cells, centres at (lon, lat) = (-179.5 .. 179.5, -89.5 .. 89.5): 360 x 180. Cell width in km: `111.2 * cos(lat)` east-west (floor at 20 km near poles), 111.2 km north-south. Arrays are row-major, row 0 = lat 89.5.

Land mask `land[i]`: 1 if the cell centre is inside any country polygon (from `landGeo('lo')`). Also store `cont[i]` (continent id index). Antarctica has no ring at the pole: cells poleward of 85 S are land by rule.

Relief `elev[i]` in metres, for land cells only (sea = 0). Built from a table `RANGES` in the script. Each entry: `{ name, pts:[[lon,lat],...], halfWidthKm, peakM }`. Cell elevation = max over ranges of `peakM * w(d / halfWidthKm)`, where `d` = distance in km from the cell centre to the polyline and `w(x) = exp(-x*x*1.2)` (smooth ridge; `w(1)` about 0.3). A second list `PLATEAUS` adds a flat top: `{ name, poly or centre+radii, heightM, edgeKm }` with a soft edge `smoothstep`. Add `0.03 * peakM` of seeded noise (low-frequency, 5 degree) so ridges are not perfect. Cells below 200 m get 0 to 150 m by default lowland (`elev = max(elev, 100)` on land).

Starter table (approximate crest lines: enter from memory, check with the map; peaks in metres are round figures):

| Range | Polyline (lon,lat) | halfWidthKm | peakM |
|---|---|---|---|
| Andes (north to south) | (-72,11) (-76,5) (-78,-2) (-77,-10) (-72,-16) (-68,-22) (-69,-30) (-71,-38) (-72,-46) (-73,-54) | 250 | 5000 |
| Rockies | (-125,60) (-117,52) (-111,45) (-107,38) (-106,32) | 400 | 3200 |
| Sierra Madre | (-107,30) (-104,24) (-101,19) | 250 | 2800 |
| Coast Ranges, Cascades, Sierra Nevada | (-123,48) (-121,40) (-118,36) | 150 | 2500 |
| Alaska Range / Brooks | (-150,63) (-140,62) (-155,68) | 300 | 3000 |
| Appalachians | (-85,34) (-79,38) (-72,44) | 250 | 1200 |
| Alps | (6,45) (11,46.5) (16,47) | 200 | 3500 |
| Pyrenees | (-2,43) (3,42.5) | 100 | 2500 |
| Scandes | (6,60) (14,66) (20,69) | 200 | 1700 |
| Carpathians / Balkans | (19,49) (25,47) (23,43) | 150 | 1800 |
| Caucasus | (38,44) (46,42) | 150 | 4000 |
| Urals | (60,52) (59,60) (62,67) | 120 | 1200 |
| Atlas | (-9,30) (-3,33) (9,36) | 200 | 3000 |
| Ethiopian Highlands | (36,6) (38,12) | 350 | 3000 |
| East African Rift highlands | (30,-10) (36,-3) (35,5) | 250 | 2500 |
| Drakensberg | (28,-30) (30,-25) | 200 | 2500 |
| Zagros / Elburz | (46,36) (52,30) (58,26); (50,36.5) (56,36) | 250 | 3000 |
| Hindu Kush / Pamir / Tian Shan | (68,34) (73,38) (80,42) | 350 | 5000 |
| Himalaya | (73,35) (80,31) (88,28) (95,28.5) | 250 | 6500 |
| Kunlun / Altai / Sayan | (80,36) (95,36); (86,49) (100,51) | 300 | 3500 |
| Hengduan / Yunnan | (98,30) (100,23) | 250 | 3500 |
| Western Ghats | (73.5,20) (76,11) | 100 | 1500 |
| Great Dividing Range | (146,-16) (150,-28) (148,-37) | 200 | 1200 |
| Southern Alps (NZ) | (167,-45) (172,-42) | 100 | 2500 |
| Japan, Taiwan, Sumatra, New Guinea spines | one entry each | 100 to 200 | 2000 to 3500 |
| Greenland ice sheet dome | centre (-40,72), radius 700 km | n/a | 2500 (plateau) |
| Antarctic plateau | centre (90,-82), radius 2000 km | n/a | 3000 (plateau) |
| Tibetan Plateau | polygon about (78,36) (100,36) (100,30) (78,30) | edge 250 | 4500 |
| Altiplano, Colorado Plateau, Iranian Plateau, Mongolian Plateau, Deccan | one entry each | edge 200 | 1500 to 3700 |

The builder must print a check: tallest cell per continent (`africa` about 4000 to 5000 near Ethiopia is fine; do not hit real peaks). Elevation is "feel", not survey. Mark it so.

Optional: a hint that `features.js` mountain pins lie within 300 km of a range line (test only).

## 4. Distances and wind marching helpers

Two precomputed fields:
1. `coastKm[i]`: great-circle distance to the nearest sea cell (multi-source BFS in cell steps, converted to km). Used for tests and the "near the sea" kid card.
2. Upwind marching: for a cell at `(lon, lat)` and month `m`, get wind direction `(u, v)` (section 5). Walk **upwind** (opposite the wind) in steps of one cell (about 100 km), at most `MAXSTEPS = 40` (about 4000 km), recording the cells passed. This list is the **trajectory** for that cell and month. Cache by (cell, month-class) to keep the build to seconds (64,800 cells x 12 months x 40 steps = 31 M visits; fine in Node). Sample the wind at each step so the path bends with the belts (curved through trades to westerlies is not needed; straight-line is acceptable).

## 5. Winds (the "belts")

Use signed latitude `phi` in degrees, all of this shifted by the season (the Sun's lean moves the belts):
- Declination `dec(m) = 23.44 * sin(2*pi*(doy(m) - 80)/365)` with `doy(m)` = middle day of month m (m = 0 Jan).
- Belt shift `shift(m) = 0.35 * dec(m)` degrees (belts follow the Sun, partly). So `phiW = phi - shift`.
- Eastward wind `u = -6 * sin(6 * phiW_rad)` (so: trades blow from the east between 0 and 30; westerlies from the west 30 to 60; polar easterlies 60 to 90). Units: m/s, only the direction and a relative strength are used.
- Northward wind `v = 0.5 * u * sgn(phiW)`.
  Check: 15 N: u < 0, v < 0 gives a north-east wind blowing toward the south-west (north-east trade wind). 45 N: u > 0, v > 0 gives a south-west wind (westerly). 45 S: u > 0, v < 0 gives a north-west wind. Matches facts E-10, E-11.
- Doldrums: speed is near zero at the equator, which is right for the rain belt, but force the marching direction to the trade direction there (`u = -1.5`, `v = -0.1*sgn`) so the path is defined.
- Monsoon switch (option `MONSOON = true`, default on, only for the big warm-season land masses): for a land cell with `contFetch` (section 6) above 0.5 and `|phi| < 35`, in the summer half of the year blend the wind toward onshore: `(u,v) = (1-k)*(u,v) + k * onshoreDir * 4`, with `k = 0.6 * summerness` where `summerness = max(0, sin(2*pi*(m - 3)/12))` for the north and shifted 6 months for the south, and `onshoreDir` = unit vector from the cell to the nearest sea cell found within 3000 km by BFS. This makes the Indian and West African wet seasons and a dry winter without a full model. If it misbehaves, ship with `MONSOON = false` and list it as a known limit.

## 6. Temperature

For each cell, month `m` (0..11).

1. Sea-level baseline for the latitude (annual): `T0(phi) = 28 - 0.0075 * phi^2` (C). Check: 0 deg 28; 30 deg 21.3; 45 deg 12.8; 60 deg 1; 90 deg -32.7 (too cold at the pole; clamp to -30, and for the Arctic cap, which is ocean, use -20). Antarctic plateau is then colder by the lapse rate (below), which gives about -55 to -60 at 3,000 m, close to the real cold interior (unverified; fine).
2. Continentality `cont[i, m]` in 0..1: how land-like the air is. Using the upwind trajectory, `landRun` = km walked over land before the first sea cell (capped at 3000 km); `cont = 1 - exp(-landRun / 1200)`. Sea cells have 0. Computed per month because wind belts shift.
3. Seasonal swing half-amplitude `A = min(24, 0.30 * |phi|) * (0.35 + 0.65 * cont)` for |phi| less than 70; for |phi| 70 to 90 taper to `0.3*70*...` is fine (keep formula, capped at 24). The tropics get a small swing (about 2 to 4 C for land at 10 degrees; because 0.3 * 10 * 1 = 3). Equator: 0.
4. Phase: the northern maximum is in July, minimum in January, with a lag of half a month at sea and none on land: `season(m, phi) = cos(2*pi*(m + 0.5 - 6.5 - lag)/12)` for the north; negated for the south. Use `lag = 0.5 * (1 - cont)`.
5. Current anomaly (section 7): `+ dTcur[i, m]`.
6. Height: `- 6.5 * elev_km` (fact E-14). On ice sheets add `-3` for the white surface.
7. Result: `T[i, m] = T0 + A*season + dTcur - 6.5*elev/1000`.
8. Sea ice flag: sea cells with `T_annual < -2` become `ice` surface (for sea ice layer only; not part of land biomes).

## 7. Ocean currents

Currents are polylines with a signed temperature effect on the **sea surface** next to them; the effect then reaches land by the upwind trajectory.

Table `CURRENTS`: `{ name, pts, widthKm, dT }`. `dT` is the SST anomaly in C at the line centre (positive warm). Starter set (qualitative; directions follow facts E-16, E-17: clockwise gyres in the north, counter-clockwise in the south):

| Current | Path (lon,lat) | widthKm | dT |
|---|---|---|---|
| Gulf Stream and North Atlantic Drift (warm) | (-80,26) (-75,35) (-60,40) (-40,48) (-20,54) (-5,58) (10,66) | 500 | +6 |
| Kuroshio and North Pacific Current (warm) | (125,20) (135,32) (150,38) (170,42) (-150,45) | 500 | +4 |
| Brazil Current (warm) | (-40,-8) (-45,-25) (-52,-35) | 400 | +2 |
| Agulhas (warm) | (40,-20) (34,-30) (25,-37) | 350 | +3 |
| East Australian (warm) | (153,-20) (154,-30) (152,-38) | 350 | +2 |
| Peru / Humboldt (cold) | (-76,-40) (-80,-20) (-85,-8) (-95,-2) | 400 | -5 |
| Benguela (cold) | (15,-35) (10,-20) (6,-8) | 400 | -4 |
| California (cold) | (-127,48) (-122,35) (-115,25) | 450 | -3 |
| Canary (cold) | (-12,40) (-17,25) (-20,15) | 400 | -3 |
| West Australian (cold) | (112,-34) (110,-22) | 350 | -2 |
| Labrador (cold) | (-55,60) (-55,50) (-65,43) | 400 | -5 |
| Oyashio / Kamchatka (cold) | (160,58) (150,48) | 400 | -4 |
| Antarctic Circumpolar (cold) | lat -55 all longitudes | 800 | -2 |

Sea field: `sst_anom[j] = sum over currents of dT * exp(-(d/widthKm)^2)` for sea cells j (d = distance to the polyline). Cap at +-8.

Reach over land: for land cell `i`, month `m`, walk the upwind trajectory. Let `kSea` be the first sea cell and `n` the km walked over land. Then `dTcur[i,m] = sst_anom[kSea] * exp(-n / 800)`. So a warm current strengthens warm onshore winds (western Europe, in the westerlies) and a cold current cools coastal deserts (Atacama, Namib) but not a coast with offshore wind. This is the only place currents enter, which keeps it explainable: "wind carries the sea's warmth ashore".

Also feed `sst_anom` into moisture (section 8): a warm sea gives more evaporation, a cold one less.

Sea temperature itself (for kids' "warm sea" shading, not needed for V1): `SST = T0(phi) + sst_anom` with no seasonal term below 40 degrees.

## 8. Rainfall

Idea: air picks up water over the sea, is carried by the wind, and loses it as rain when it is lifted (mountains, convergence) or cooled (heading poleward, or rising over warm ground). Computed by marching **downwind** from the sea over each trajectory; equivalent and cheaper: compute per month one wet-air budget per cell by relaxing along trajectories (two passes). Specification as a per-cell loop (clear, fast enough):

For each land cell `i`, month `m`, take the upwind trajectory `c_0 (the cell), c_1, ... c_n` ending at the first sea cell `c_n` (or `MAXSTEPS`). Process from `c_n` toward `c_0`:

```
q = QSEA(T_sea(c_n,m))                    // moisture content of sea air, mm-equivalent, see below
for k = n-1 down to 0:                    // walk toward the cell
    c = c_k
    // 1. relief lift: rising ground in the wind's direction
    rise = max(0, elev[c_k] - elev[c_{k+1}]) / 1000        // km, climbing from the previous cell to this one
    // 2. zonal lift factor from the Hadley and storm-track belts (section 8.2)
    L = LIFT(phiW(c), m)
    // 3. rain taken out at this step
    rain = q * clamp( BASE + K_OROG * rise + K_BELT * L , 0, 0.6 )
    q -= rain
    P_acc += rain  (only for k == 0, the cell itself; other steps are the budget)
    // 4. land recharge: land gives back a little (plants, soil)
    q += RECHARGE * (c is land ? 1 : 0) * QSEA(T(c,m)) * 0.1   (cap q <= QSEA(T_sea(c_n)))
    // 5. descent drying: sinking air takes water back
    if elev[c_k] < elev[c_{k+1}]: q *= (1 - 0.15 * (elev[c_{k+1}] - elev[c_k]) / 1000)
```
Rain at the cell: `P[i,m] = rain taken at c_0` times a monthly scale `S = 1` (mm/month). Because earlier steps also lose water in the budget, deserts appear deep inland and behind ranges (rain shadow), wet coasts appear where wind meets land.

8.1 Moisture of the sea air: `QSEA(T) = 120 * exp(0.065 * (T - 20))` mm per step-column, T of the sea cell at the start including `sst_anom` (warm sea = more water; cold currents give dry air; fact E-19). Clamp 15 to 450. Cold polar seas give little water, so polar deserts are dry (correct: Antarctica and Greenland get little snow).

8.2 Lift from belts: `LIFT(phiW, m) = 1.0 * G(phiW, 0, 9) - 0.9 * G(|phiW|, 28, 9) + 0.55 * G(|phiW|, 52, 12)` where `G(x, mu, sd) = exp(-0.5*((x-mu)/sd)^2)`. (Rising and rain at the equator, sinking and dry at 28, storm tracks and rain in the westerlies at 52. Facts E-12.) `phiW` uses the seasonal belt shift for the equator belt and a larger shift over land: `shiftLand = 0.6*dec`, ocean `0.25*dec` (belts move more over land: monsoons).

8.3 Parameters (start values, tune with the sanity table): `BASE = 0.015`, `K_OROG = 0.30` per km of climb, `K_BELT = 0.055`, `RECHARGE = 0.5`, `MAXSTEPS = 40`. Add a small convective term in the tropics: `P += 0.5 * LIFT_equator(phiW,m) * QSEA(T(i,m)) * max(0, T(i,m) - 24)/10 * 0.1` for hot, wet-belt land, so deep inland Amazon and Congo stay wet (recharge by forest). Document every number in the file header.

8.4 Snow: months with `T < 0` count as precipitation but is marked snow; the annual total is kept as water. Polar and ice-sheet cells keep the same formula (it gives low values).

8.5 Units: `P[i,m]` is mm per month; annual `P = sum`. Clamp 0 to 1,200 per month, 8,000 per year (uint16 in tenths of a metre is enough: store annual in decimetres? store in 10 mm steps).

## 9. Biome rules

Per land cell compute `Tann`, `Tcold`, `Twarm` (coldest, warmest month mean), `Pann`, `Pdry` (driest month), `Pwarm`, `Pcold` (rain in the 6 warmest or 6 coldest months), `elev`. Then, in order (first match wins; ids as in docs/architecture 5.4):

1. `ice`: `Twarm < 0` C (every month freezing; ice sheets, glaciers), or `elev > 5200` and `Twarm < 2`.
2. `tundra`: `Twarm < 10`.
3. Dry test (our own simple dryness line, tuned by us): threshold `Pth = 20 * Tann + 280 * (Pwarm / Pann)` in mm (more of the rain in the warm half raises the line; this resembles the published Koppen dryness idea, which is a formula, not data; confirm its wording on the Wikipedia Koppen page, fact L-06 in folder 04). If `Pann < 0.5 * Pth` -> `desert`. If `Pann < Pth` -> `grass` (steppe).
4. `rainforest`: `Tcold >= 18` and `Pann >= 1800` and `Pdry >= 40`.
5. `grass` (savanna): `Tcold >= 18` and not rainforest (dry season long: `Pdry < 40` or `Pann < 1800`).
6. `taiga`: `monthsAbove10 <= 4`, or (`Tcold < -10` and `Twarm < 20`).
7. `forest`: everything else mild or cool and wet enough.
8. Cold-dry rule (apply it before rule 6, so it is not dead code): `Tcold < -10` and `Pann < 400` -> `grass` (steppe) rather than `taiga` (Mongolia, Canadian prairies).
9. High mountains: any cell with `elev > 3500` and not `ice` is at best `tundra` unless in a dry belt (then `desert`); this honours "treeless above the tree line". Tree line proxy: `Twarm < 10` already covers it; this rule is a safety.

Implementation note: rules 1 to 3 are the rain and cold limits, rules 4 to 7 the tropical and temperate woods. Keep each as one function and unit test each with cell examples. Keep every threshold in one `BIOME` object at the top of the file.

Sanity table (`--check`), cell at the place must give the listed biome. Tolerance: at least 90 percent of the table must pass at the first release; log every failure.

| Place (lon, lat) | Expect |
|---|---|
| Sahara (10, 24) | desert |
| Arabian interior (45, 22) | desert |
| Gobi (103, 43) | desert |
| Atacama (-69, -24) | desert |
| Namib (15, -23) | desert |
| Central Australia (134, -25) | desert |
| Patagonia steppe (-70, -46) | grass or desert |
| Amazon (-62, -4) | rainforest |
| Congo (22, 0) | rainforest |
| Borneo (114, 1) | rainforest |
| Sahel (0, 14) | grass |
| Serengeti (35, -3) | grass |
| Great Plains (-100, 40) | grass |
| Pampas (-62, -35) | grass or forest |
| Ukrainian steppe (35, 49) | grass or forest |
| Siberia (110, 62) | taiga |
| Canada boreal (-95, 55) | taiga |
| Scandinavia (18, 62) | taiga |
| Western Europe (2, 48) | forest |
| Eastern USA (-80, 38) | forest |
| Pacific Northwest (-123, 46) | forest |
| Japan central (138, 36) | forest |
| Greenland interior (-40, 72) | ice |
| Antarctica (0, -80) | ice |
| Arctic coast Siberia (110, 72) | tundra |
| Tibet (88, 33) | tundra or desert |
| Himalaya crest (86, 28) | ice or tundra |

Rain checks (annual, mm, loose bands) for tuning: Amazon 1800 to 3500; Sahara under 100; Atacama under 50; Congo 1500 to 3000; western Europe 600 to 1500; Seattle side of Cascades more than twice the interior; Tibet under 500; Atlas windward more than leeward.

## 10. Seasons and ENSO scenario

Monthly cube: `T[m]` and `P[m]` per cell at coarse grid (3 degree) for the month slider (seasons topic T1 and climate cards). Annual at 1 degree for biomes.

El Nino and La Nina: a precomputed **delta field**, not a dynamic rerun (cheap, explainable, optional). `ENSO = [ { name, centre:[lon,lat], rx, ry (deg), dP (percent), dT (C), months:[...] , phase:'warm' } , ... ]`. For each cell `delta = sum dP * exp(-((dx/rx)^2 + (dy/ry)^2))`. Warm phase (El Nino) starter patches, **qualitative** (facts E-21 to E-27; each patch needs a source check before it ships):

| Patch | Centre | rx, ry | dP % | dT C | Note |
|---|---|---|---|---|---|
| Central and east tropical Pacific warm water | (-140, 0) | 50, 8 | +50 | +2 | the warm patch moves east (fact E-22) |
| Coastal Peru and Ecuador | (-80, -5) | 8, 8 | +80 | +1.5 | wetter (E-23) |
| Indonesia, northern and eastern Australia | (130, -8) | 20, 12 | -35 | +0.5 | drier (E-23) |
| Southern USA (Gulf coast, southwest) | (-95, 31) | 20, 6 | +25 | 0 | wetter in winter (E-27, to verify) |
| Southern Africa | (25, -20) | 15, 8 | -25 | +0.5 | drier (to verify) |
| India | (78, 20) | 10, 8 | -15 | 0 | weaker monsoon (to verify) |
| Northern South America (Colombia to Brazil NE) | (-55, 3) | 15, 6 | -25 | 0 | drier (to verify) |

La Nina = `-1 * delta` for rain and temperature (simple mirror; E-25 says opposite). Output arrays `enso.dP` (int8 percent) and `enso.dT` (int8 tenths C) at 3 degrees. The app applies them to the shown rain and temperature of a place: `P' = P * (1 + dP/100)`. Biome never changes for one ENSO year (it is weather-scale); only the number on the card.

A tiny teaching animation (the warm patch sliding east on the equator) is drawn by the app, not stored.

Moon and tides need no climate data. Tides are a separate small sim (T9): `h(t) = A * cos(2*pi*t/12.42h) * (1 + 0.4*cos(2*pi*t/14.77d))`, with 12.42 h from E-30 and 14.77 d the new-to-full spacing (about half the 29.5-day month; fact E-31 gives about 7 days between spring and neap, so spring-to-spring is about 14 to 15 days). Teaching numbers, not predictions.

## 11. Output format and size

`js/data/climate.js`:
```js
FC.data.climate = {
  meta: { source, licence:'CC0 (ours); inputs Natural Earth public domain, world-atlas ISC', generated, version, params:{...}, limits:[...] },
  grid: { res:1, nx:360, ny:180, lat0:89.5, lon0:-179.5 },
  land:  'base64 uint8 bitmask rows',          // 64,800 bits = 8.1 KB
  elev:  'base64 uint8, decametres/2 (0..255 -> 0..5,100 m)',   // land only; 64.8 KB raw, run-length encoded
  tann:  'base64 int8, C rounded',
  pann:  'base64 uint8, 25 mm steps (0..6,375)',
  biome: 'base64 uint8 index into biomes order (255 = sea)',   // RLE
  monthly: { res:3, nx:120, ny:60, t:'base64 int8 (0.5 C steps, offset -50)', p:'base64 uint8 (log scale mm/month)' },  // 12 months each
  enso:   { res:3, dP:'base64 int8 percent', dT:'base64 int8 tenths C' },
  at(lon, lat) -> { land, biome, tann, pann, elev, cont },
  atMonth(lon, lat, m) -> { t, p },
  atEnso(lon, lat, phase) -> { dP, dT }
}
```
Budget: whole file at most 450 KB raw (RLE on land, elev, biome gets most of it under 120 KB; monthly about 170 KB base64). If over, drop monthly to 4 degrees. Biome `shapes` go in `biomes.js` as now.

Known limits to write in `meta.limits` (be honest): it is climate not land cover; elevation is hand-made; currents and ENSO patches are qualitative; lakes and inland seas are land or sea by the polygon mask (Caspian is sea only if the polygons say so); small islands may be dropped by `landGeo('lo')`, so keep the `hi` mask for islands (Japan, UK, NZ, Caribbean), and use the `lo` only for continents; Mediterranean winter rain, monsoon timing and mountain valleys are rough; polar numbers are rough.

## 12. Work plan for the builder

1. Load data in Node (vm). Land mask, continents (30 min).
2. `RANGES`, `PLATEAUS`, elevation, test of maxima.
3. Wind, trajectories, continentality, temperature; check `T` against a few cities (London about 11 C annual, Cairo about 22, Singapore about 27, Moscow about 6, Sydney about 18: all general knowledge, use loose bands of 4 C; mark unverified).
4. Currents, current reach.
5. Rain marching, belts, orographic lift; tune the sanity table.
6. Biome rules and checks; output writer; RLE; header; test file.
7. Biome shapes via the existing contour code; compare with `build_biomes.js` output side by side (screenshot) and keep the Koppen file in `archive/` or remove it before commit (the owner's choice, since its licence is unclear).
8. Optional later: rerun on Pangaea poses for the time machine (rotate cell centres with `FC.data.drift.poseAt`, recompute mask and relief from rotated ranges; heavy; parked).

## 13. Alternatives for later checking (not used now)

| Option | Use | Licence to verify |
|---|---|---|
| Beck et al. 2018 Koppen-Geiger 1 km | Swap-in biome source or a validation layer for the sanity table. | CC BY 4.0 (to confirm on figshare; NOAA record says CC BY). Needs attribution in file header and a credits line. |
| Natural Earth physical themes | Glaciated areas, physical regions, bathymetry. Same family as land.js. | Public domain. |
| Public global relief grid (ETOPO and similar) | Replace the hand-made `RANGES` with real elevation. | Check each. |
| WorldClim, CHELSA normals | Validation only. | Different terms: read before use. |
| Keep Koppen-via-npm data | Not recommended: upstream licence unclear (see `js/data/biomes.js` header). | Unclear. |

Measured data would give a better map; the model is chosen because it is ours, explainable to a child, and reacts to what we show (mountains, currents, El Nino toggle).
