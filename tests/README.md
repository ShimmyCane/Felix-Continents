# Felix Continents tests

All tests run from the repo root with plain Node. No server, no build, no network. Browser tests need Playwright and Chromium
(pre-installed in the cloud container; `helpers.js` falls back to `/opt/node-tools`). Screenshots go to `FC_SHOTS`
(default: `fc-shots` in the OS temp folder), never into the repo.

## Run

```
node tests/run_all.js                # every tests/*.test.js, one at a time (never parallel), 600 s timeout each
node tests/run_all.js globe shell    # only files whose name matches
node tests/run_all.js --fast         # Node data tests only (about 2 minutes), no browser
node tests/run_all.js --timeout=300 --verbose
node tests/<name>.test.js            # a single file
```

`run_all.js` prints a table (name, passed/total, seconds, status) and exits non-zero on any new failure, crash, timeout or missing result.
Status `KNOWN-FAIL` means only the failures listed in `KNOWN` inside `run_all.js` happened. Remove an entry when its check is fixed;
never add one to hide a new failure.

Flags for `globe.test.js`: `--stub` (use `fixtures/land_stub.js`), `--perf` (more frame-time configurations).

## Shared helpers (`helpers.js`)

`launch`, `openPage` (collects page and console errors), `SIZES` (iPad landscape 1180x820, iPad portrait 768x1024, phone 390x844),
`tap`, `hold`, `touchDrag`, `pinch` (real CDP touch), `collectErrors`, `until` (poll a page condition instead of a fixed sleep;
resolves true/false so the following assertion reports the failure), `shot`, `noHScroll`, `reporter`.

## What each file covers

Node data tests (no browser):
- `content_lint` child-visible text in lessons and features: word limits, forbidden words, no emoji-only strings.
- `data_climate` climate data, the biomes made from it (`FC.data.biomes`), and the climate builder.
- `data_cities`, `data_features` schema, counts, coordinates, on-land checks.
- `data_drift` plate drift poses, speed of `poseAt`.
- `data_land` land geometry, continent lookup, ocean list, load time.
- `geomath` vector and quaternion maths.

Browser tests (Playwright, headless Chromium, `file://`):
- `globe` globe engine: drag, pinch, wheel, tap, double tap, inertia, flyTo, poles, reduced motion, frame times. Uses `globe_demo.html`.
- `crosssection` the cross-section simulation (bump, dive, pull, slide, rain), via `crosssection_demo.html`.
- `shell` the app shell with a fake globe: menu, gear, modals, toasts, settings, layout at three sizes.
- `cities_layer` city names past the zoom threshold, tap cards.
- `land` world 4 Land & Life (biome table in Node, then the lesson by touch).
- `world_planet`, `world_moving` (also the Moving Land time dial and fossil bridge), `world_shaky`, `world_weather` each world's full lesson at three sizes, clean exit, world switching, text lint.
- `play_planet`, `play_planet2`, `play_duck`, `play_guess`, `play_p3` the play toys (sticker book, dig a hole, ice ages, eruptions,
  rubber duck, guess-first cards, volcano pressure, plant a seed).
- `qa_offline_a11y` offline use and accessibility checks (added by QA).

## Known failures (in `KNOWN`, `globe.test.js`)

- Pole ink, four checks: north and south pole, "no ink run wider than 6 px" and "no blob thicker than 8 px". Real drawing issue at the poles.
- Frame time including rasterising (software rendering): measured against a fixed reference raster workload on the same machine
  (limit 1.5x), averaged over 6 s of spinning. Software GL is about 2.8x the reference, so it still fails here; it would pass on a real GPU.
- Double tap zooms in on the tapped point.
- A flick keeps turning after release (inertia).

## Notes on timing

Do not add fixed sleeps before assertions. Use `H.until(page, () => condition)`. Short sleeps that only let a CSS animation or a
settle happen (and that precede a poll or a screenshot) remain in the world and play tests; many are about 300 to 600 ms.
Weak spots: see the report for tests with vacuous checks.
