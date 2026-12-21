# Third-party code and data

Everything here is open licence. The page loads no code or data from the network: all of it is in this repo, so `index.html` works from `file://`.
This repo is GPL-3.0 (`LICENSE`, chosen by Jimmy 2026-12-12).

## Used by the new app (round 8)

| What | Version | Licence | Where it is | Notes |
|---|---|---|---|---|
| d3-geo | 3.1.2 | ISC (with MIT-licensed GeographicLib parts) | `vendor/d3-geo.min.js`, `vendor/LICENSE-d3-geo.txt` | Map projection and drawing. https://github.com/d3/d3-geo |
| d3-array | 3.2.5 | ISC | `vendor/d3-array.min.js`, `vendor/LICENSE-d3-array.txt` | Needed by d3-geo. https://github.com/d3/d3-array |
| Natural Earth, 1:50m land and countries | via npm `world-atlas` 2.0.2 (ISC package) | Public domain (Natural Earth terms) | built into `js/data/land.js` by `tools/build_land.js` | https://www.naturalearthdata.com/about/terms-of-use/ . Simplified, continents and plates assigned by our own rules. Exact details are in the file header. |
| topojson-client | 3.1.0 | ISC | `vendor/topojson-client.min.js`, `vendor/LICENSE-topojson-client.txt` | Decodes the compact land data in the browser (loaded by `index.html` before `land.js`). https://github.com/topojson/topojson-client |
| Our own climate model (current data) | none: made by `tools/build_climate.js` from `js/data/land.js` (Natural Earth, public domain) and hand-written tables | CC0 (ours) | `js/data/climate.js` (sets `FC.data.climate` and `FC.data.biomes`; loaded by `index.html`) | The Land & Life and Sun, Wind & Rain worlds use this. No third-party climate data. |
| Köppen–Geiger climate grid (no longer used by the page) | via npm `koppen-climate-lookup` 2.0.0 (ISC package) | Package ISC; upstream data terms still unclear (see `js/data/biomes.js` header, `meta.licenceStatus`) | `js/data/biomes.js` (kept in the repo, NOT loaded by `index.html`), built by `tools/build_biomes.js` | Upstream: Kottek et al. 2006, Rubel and Kottek 2010 and Rubel et al. 2017. Owner decides whether to keep or delete this file before the repo goes public; the climate model does not depend on it (it only reuses the outline code of `tools/build_biomes.js`). |

Our own data files (each names its source and licence in its header):

| File | What | Licence | Notes |
|---|---|---|---|
| `js/data/features.js` | mountains, rivers, volcanoes, quakes, plate edges | facts only, text original; river courses traced from Natural Earth rivers (public domain) read through npm `sane-topojson` 4.0.0 (MIT, dev-time, not shipped) | Sources in the file header and `research/features_sources.md`. `meta.licence` repeats it. |
| `js/data/cities.js` | 65 well-known cities | CC0 (facts) | Cross-checked against Natural Earth populated places and Wikipedia; no text copied. |
| `js/data/currents.js` | sea-current loops for the duck toy | CC0 (own work) | Hand-drawn from the plain fact of ocean gyres. |
| `js/data/drift.js` | plate poses through time | Own work from published facts | Plate shapes from Natural Earth (public domain); sources in `meta.sources`. |
| `js/data/lessons/*.js` | lesson text and go-further links | Original text | Links point to other people's pages; nothing is copied. |

Dev-time npm packages (used only by `tools/`, never shipped, installed outside the repo): world-atlas, topojson-server, d3-contour, polygon-clipping, @mapbox/geojson-rewind, @napi-rs/canvas, koppen-climate-lookup. Details in `tools/README.md`.

Not third-party but worth knowing: `supabase/` holds our own SQL for the optional family notes table.

## In `archive/` only (the old V1 to V5 pages; not used by the new app)

| What | Licence | Where |
|---|---|---|
| three.js 0.170.0 | MIT | loaded from unpkg by the old pages; not copied into this repo |
| aourednik/historical-basemaps (historical boundaries) | GPL-3.0 | `archive/js/history_geo.js` (about 2.6 MB) |
| Natural Earth 1:50m via world-atlas 2.0.2 | Public domain / ISC | `archive/js/coast.js` |

## Updating

- d3 files: see `vendor/README.md`.
- Data files are generated. Never edit `js/data/land.js`, `js/data/biomes.js` or `js/data/climate.js` by hand: change the script in `tools/` and run it (`tools/README.md`).
