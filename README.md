# Felix Continents

An early-geography class for young children, on one vector globe. Five worlds: Our Planet, Moving Land, Shaky Ground, Land & Life, and Sun, Wind & Rain. Each world is a short guided lesson (one idea, one sentence, one thing to do) with free play toys on top, and "go further" links to other people's articles and videos behind a grown-up press-and-hold. Made for a family, iPad landscape first; works on phones and desktops too.

## Run it

Open `index.html` in a browser. There is no server, no build step and no network use: it works from `file://`.

## Tests

```
node tests/<name>.test.js        e.g. node tests/data_land.test.js
```
Data and logic tests need only Node. Page tests (`play_*`, `world_*`, `shell`, `globe`, `crosssection`, `cities_layer`) drive headless Chromium through Playwright, so Chromium must be installed. Screenshots go to the folder named in `FC_SHOTS`, never into the repo.

## Where things are

- `js/` app code (classic scripts on `window.FC`), `css/`, `vendor/` (d3-geo, d3-array, topojson-client)
- `tools/` dev-time data builders (see `tools/README.md`)
- `docs/architecture.md` how the parts fit; `schematic.md` the design; `todo.md` the plan
- `research/` curriculum, facts and link lists; `archive/` the old V1 to V5 pages
- `THIRD-PARTY.md` every library and dataset with its licence

## Licence

GPL-3.0, see `LICENSE`. Third-party code and open data are listed in `THIRD-PARTY.md`.
