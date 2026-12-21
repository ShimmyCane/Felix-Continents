# tools/

Dev-time Node scripts that generate the data files in `js/data/`, plus one helper page. **The page never loads anything in this folder.** The generated files are committed, so you only need these when you want to change the data.

General rules:
- Never edit a generated file by hand (`js/data/land.js`, `climate.js`, `drift.js`, `biomes.js`): change the script and run it again.
- Install npm packages in a scratch folder **outside the repo** (`npm init -y && npm install ...`) and point the script at it with the environment variable named below. Nothing is installed in the repo and there is no `package.json`.
- Run from the repo root (`node tools/<script>.js`). Tested with Node 22.
- Scripts are deterministic (seeded where there is noise), so a second run gives the same file.

| Script | Writes | Needs the network? |
|---|---|---|
| `build_land.js` | `js/data/land.js` | Only to `npm install` the packages |
| `build_climate.js` | `js/data/climate.js` (`FC.data.climate` and `FC.data.biomes`) | No (outline step needs npm packages, see below) |
| `build_drift.js` | `js/data/drift.js`, `tests/fixtures/drift_metrics.json` | Only to `npm install` |
| `build_biomes.js` | `js/data/biomes.js` (old, no longer loaded by the page) | Only to `npm install` |
| `build_answer_app.js` | `tools/answer_app.html` | No |

Order if you rebuild everything: `build_land`, then `build_drift` and `build_climate` (both read `js/data/land.js`).

## build_land.js

Today's land: 7 continents, 10 plates, countries, Arctic sea ice, 5 oceans, label points.

```
mkdir -p /some/scratch && cd /some/scratch && npm init -y
npm install world-atlas@2.0.2 topojson-client topojson-server d3-geo
cd <repo> && FC_TOOLS_MODULES=/some/scratch node tools/build_land.js
```
- Input: `world-atlas/countries-50m.json` (Natural Earth 1:50m admin-0 countries).
- Dev-time packages: `world-atlas` 2.0.2, `topojson-client`, `topojson-server`, `d3-geo`.
- Output: `js/data/land.js` (TopoJSON, shared arcs, `hi` and `lo` detail; size budget 1.2 MB).
- Licences: Natural Earth is public domain; `world-atlas` is ISC; the Europe/Asia line, sea-ice cap, ocean borders and the continent and plate tables are our own. Written in the file header.

## build_climate.js

Our own small climate model (temperature, rain and a biome for every 1 degree cell) and the biome outlines drawn on the globe. Spec: `research/06_earth_systems/model_spec.md`.

```
node tools/build_climate.js [--seed N] [--check] [--no-shapes] [--out FILE] [--map]
```
- `--check` runs the sanity table and exits 1 on failure; `--no-shapes` skips the outline step (then no npm packages are needed at all); `--map` prints a text map; `FC_TUNE='{"K_BELT":0.06}'` overrides parameters for tuning.
- Inputs: `js/data/land.js` plus `vendor/d3-geo.min.js`, `vendor/d3-array.min.js`, `vendor/topojson-client.min.js` (loaded through `vm`), and hand-written tables inside the script (mountain ranges, sea currents, El Nino patches).
- Dev-time packages, only for the outline step (it reuses `build_biomes.js`): `d3-contour`, `d3-geo`, `d3-array`, `@mapbox/geojson-rewind`, `polygon-clipping`. Set `FC_TOOLS_DIR` to the folder holding `node_modules`. Without them the script still writes `climate.js`, without `FC.data.biomes`, and warns.
- Output: `js/data/climate.js`.
- Licence: the output is CC0 (ours); inputs are Natural Earth (public domain) and `world-atlas` (ISC). No third-party climate data.

## build_drift.js

Rigid plate poses at five stops (about 250, 180, 100, 66 million years ago, and today), `poseAt(age)` and events. Approximate and simplified.

```
npm install d3-geo @napi-rs/canvas      (in the scratch folder)
FC_TOOLS_MODULES=/some/scratch node tools/build_drift.js [--refit]
```
- Inputs: `js/data/land.js`, `js/core/geomath.js`, `vendor/topojson-client.min.js`. `--refit` repeats the last seeded polish of the Pangaea turns against the coastlines (slow); without it the turns in the script's table are used as they are.
- Dev-time packages: `d3-geo`, `@napi-rs/canvas`.
- Outputs: `js/data/drift.js` and `tests/fixtures/drift_metrics.json` (overlap and gap numbers that `tests/data_drift.test.js` checks).
- Licence: own work from published facts (sources named in the script header and in `meta.sources`); plate shapes are Natural Earth (public domain).

## build_biomes.js (old)

The first biome map, from the Koeppen-Geiger climate grid. **Replaced by `build_climate.js` and not loaded by `index.html`.** Kept only because `build_climate.js` reuses its outline code. The upstream data terms are unclear (`meta.licenceStatus: 'unclear'` in `js/data/biomes.js`), so do not ship a new build of it.

```
npm install koppen-climate-lookup@2.0.0 d3-contour d3-geo d3-array @mapbox/geojson-rewind polygon-clipping
FC_TOOLS_DIR=/some/scratch node tools/build_biomes.js
```
- Output: `js/data/biomes.js`. Licences: package ISC; data cite Kottek et al. 2006 and Rubel et al. 2017.

## build_answer_app.js and answer_app.html

Turns the open questions of a `convo/` file into one offline page where answers are typed and exported. Answers stay in the browser (`localStorage`).

```
node tools/build_answer_app.js "convo/convo v0.5.md"      (default: convo/convo v0.3.md)
```
- No packages, no network. Output: `tools/answer_app.html` (generated; open it from `file://`). Our own code, no third-party parts.
