# vendor/

Third-party code that the page loads as classic scripts, so the site opens from `file://` with no network and no build.

| File | Package | Licence | Source |
|---|---|---|---|
| `d3-array.min.js` | d3-array 3.2.5 | ISC (`LICENSE-d3-array.txt`) | https://github.com/d3/d3-array |
| `d3-geo.min.js` | d3-geo 3.1.2 | ISC, with MIT-licensed GeographicLib parts (`LICENSE-d3-geo.txt`) | https://github.com/d3/d3-geo |
| `topojson-client.min.js` | topojson-client 3.1.0 | ISC (`LICENSE-topojson-client.txt`) | https://github.com/topojson/topojson-client |

Load order: `d3-array.min.js` first, then `d3-geo.min.js`. Both add to the global `d3`.
`topojson-client.min.js` (global `topojson`) is optional: `js/data/land.js` uses it when loaded (before land.js) and has its own small decoder otherwise.
Do not edit these files. To update: `npm pack d3-geo d3-array`, copy `dist/*.min.js` and each `LICENSE`, and record the new versions here and in `THIRD-PARTY.md`.
