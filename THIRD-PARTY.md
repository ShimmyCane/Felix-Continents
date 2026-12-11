# Third-party code and data

Everything here is open licence. The page loads no code or data from the network: all of it is in this repo, so `index.html` works from `file://`.
The licence of this repo itself is an open question (see `convo/convo v0.3.md`): `schematic.md` round 7 says GPL-3.0 and a `LICENSE` file, but no `LICENSE` file has ever been committed.

## Used by the new app (round 8)

| What | Version | Licence | Where it is | Notes |
|---|---|---|---|---|
| d3-geo | 3.1.2 | ISC (with MIT-licensed GeographicLib parts) | `vendor/d3-geo.min.js`, `vendor/LICENSE-d3-geo.txt` | Map projection and drawing. https://github.com/d3/d3-geo |
| d3-array | 3.2.5 | ISC | `vendor/d3-array.min.js`, `vendor/LICENSE-d3-array.txt` | Needed by d3-geo. https://github.com/d3/d3-array |
| Natural Earth, 1:50m land and countries | via npm `world-atlas` 2.0.2 (ISC package) | Public domain (Natural Earth terms) | built into `js/data/land.js` by `tools/build_land.js` | https://www.naturalearthdata.com/about/terms-of-use/ . Simplified, continents and plates assigned by our own rules. Exact details are in the file header. |
| topojson-client | see `vendor/README.md` | ISC | `vendor/topojson-client.min.js` (only if the data build needs it) | Decodes the compact land data in the browser. |
| Köppen–Geiger climate grid | via npm `koppen-climate-lookup` 2.0.0 (ISC package) | Package ISC; upstream data terms to be confirmed (see `js/data/biomes.js` header, `meta.licenceStatus`) | built into `js/data/biomes.js` by `tools/build_biomes.js` | Upstream: Kottek et al. 2006, Rubel and Kottek 2010 and Rubel et al. 2017. Citation is kept in the file header and in ⚙️ About. |

Features (mountains, rivers, volcanoes, quakes, plate edges) in `js/data/features.js` are our own short lists written from public facts. Their sources are listed in the header of that file and in `research/`.

## In `archive/` only (the old V1 to V5 pages; not used by the new app)

| What | Licence | Where |
|---|---|---|
| three.js 0.170.0 | MIT | loaded from unpkg by the old pages; not copied into this repo |
| aourednik/historical-basemaps (historical boundaries) | GPL-3.0 | `archive/js/history_geo.js` (about 2.6 MB) |
| Natural Earth 1:50m via world-atlas 2.0.2 | Public domain / ISC | `archive/js/coast.js` |

## Updating

- d3 files: see `vendor/README.md`.
- Data files are generated. Never edit `js/data/land.js` or `js/data/biomes.js` by hand: change the script in `tools/` and run it (`tools/README.md`).
