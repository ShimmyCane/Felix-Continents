# Felix Continents: architecture contract (round 8, Worlds rebuild)

This is the contract every module is built against. It is owned by the orchestrator: do not edit it. If you need a change, say so in your report.
**Status (2026-12-21, round 10 clean-up):** checked against the code. Sections 2, 3, 5.4, 5.6 to 5.8, 8, 9 and 12 were updated to what is built; section 6 and 7 list the main API and were spot-checked, not line by line. Parts marked **[stale]** or **[changed]** describe the original plan.
Design and teaching goals are in `schematic.md` and `research/`. This file is only about how the pieces fit.

## 1. What we are building

An early-geography explorer for young children (iPad landscape first). One globe, five **worlds** (not versions):

| id | Title | One idea |
|---|---|---|
| `planet` | 🌍 Our Planet | Seven continents, five oceans, the poles. Tap, zoom in, find them. |
| `moving` | 🧩 Moving Land | Continents drift. Fit the pieces. Time machine back to Pangaea. |
| `shaky` | 🌋 Shaky Ground | Plates bump, pull apart and slide. Earthquakes, mountains, volcanoes. |
| `land` | 🌲 Land & Life | Flatlands, mountains, woods, jungle, desert, ice. |
| `weather` | ☀️ Sun, Wind & Rain | Why hot, cold, wet and dry places are where they are. |

Each world is a short guided lesson (4 to 6 steps) on top of free exploring. Each lesson is a **seed** (one idea, one sentence, one thing to do) with **go further** links to other people's articles, diagrams and videos (grown-up gate).

Hard constraints (from `CLAUDE.md` and the family preferences):
- Plain HTML, CSS and vanilla JavaScript. **No build step at run time, no bundler, no ES modules, no CDN, no network at run time.** The page must work when `index.html` is opened from `file://`. Everything is a classic `<script>` that attaches to `window.FC`.
- Pastel look, bold dark outlines (3 px), offset shadows, touch targets 48 px or more (68 px for main buttons), few words, ⚙️ lower right holds every secondary option, errors only at the bottom and only when "Show errors" is on, panels collapsible.
- Public repo. First names only. No photos, school or location details. Map and data sources must be open licence, with source and licence written in the header of the file that holds them.
- Dates in the past are approximate and the page says "about".
- Art inspiration from historical artists and traditions only.

## 2. Folder map and who writes where

```
index.html                  shell (U1)
css/tokens.css              design tokens (orchestrator, done)   css/app.css (U1)
css/play_planet.css play_moving.css guess.css duck.css p3.css   (toys and guess card)
vendor/                     d3-array, d3-geo, topojson-client (done, do not edit; see vendor/README.md)
js/core/theme.js            palette (orchestrator, done)         js/core/geomath.js  quaternions (orchestrator, done)
js/core/store.js settings.js log.js audio.js speech.js notes.js  (U1)
js/data/land.js             (D1)    js/data/features.js (D3)    js/data/drift.js (D2)
js/data/climate.js          (own climate model + biomes, built by tools/build_climate.js)
js/data/cities.js currents.js  (hand-made lists, CC0)
(js/data/biomes.js deleted 2026-12-21: Koppen biomes, replaced by climate.js)
js/data/lessons/<world>.js  (the world's own agent)
js/globe/globe.js layers.js (G1)
js/sim/crosssection.js      (X1)    js/sim/duck.js (rubber duck on sea currents)
js/ui/*.js  js/app.js       (U1; js/ui/guess.js is the guess-first helper)
js/worlds/<world>.js        (the world's own agent)
js/worlds/planet_play.js p3_play.js   (free-play toys: FC.planetPlay, FC.p3)
tools/                      dev-time Node scripts that generate js/data/*.js (never loaded by the page); see tools/README.md
tests/                      Playwright and Node tests (helpers.js and geomath.test.js exist)
research/                   curriculum and research notes (R-A, R-B)
archive/                    the old V1 to V5 pages, kept, not linked from the new app except in ⚙️
docs/                       this file, note-for-index-reaper.md
convo/                      Q&A with Jimmy (versions v0.1 to v0.5, never compacted)
supabase/                   SQL for the optional family notes table (fc_notes)
THIRD-PARTY.md LICENSE todo.md schematic.md   licences, GPL-3.0, plan, design
```
Write only inside the paths your brief gives you. Never edit another agent's files. Do not commit, stash, reset or checkout: the orchestrator commits. (Historical build rules; they describe how the agents worked.)

## 3. Script order in `index.html`

Checked against `index.html` (2026-12-21). Stylesheets: `tokens, app, play_planet, play_moving, guess, ask_more, duck, p3`.
```
vendor/d3-array.min.js, vendor/d3-geo.min.js
js/core/theme.js, geomath.js, log.js, store.js, settings.js, audio.js, speech.js, notes.js
vendor/topojson-client.min.js
js/data/land.js, features.js, cities.js, climate.js, drift.js, currents.js
js/data/lessons/planet.js, moving.js, shaky.js, land.js, weather.js, js/data/ideas.js
js/globe/globe.js, layers.js
js/sim/crosssection.js, duck.js
js/ui/dom.js, worlds.js, modal.js, toast.js, confetti.js, guide.js, tray.js, card.js, dock.js, zoom.js, passport.js, gofurther.js, ask_more.js, guess.js, lesson.js, placeholder.js, notes_panel.js, drawer.js
js/worlds/planet_play.js, planet.js, moving.js, shaky.js, p3_play.js, land.js, weather.js
js/app.js
```
[changed] `js/data/biomes.js` is no longer loaded; `FC.data.biomes` now comes from `js/data/climate.js`. `topojson-client` loads before `land.js` (as `vendor/README.md` says). The shake-table files added in round 10 (see `todo.md`) will extend the `js/worlds/` and `css/` lists; this section does not list them until they are in `index.html`.
Every file is an IIFE that reads and writes `window.FC`. Order matters only as listed. A file that needs another must feature-detect it (`FC.audio && FC.audio.play(...)`) so it still loads in a test page without it.

## 4. Conventions

- Places are `[lon, lat]` degrees, lon -180..180 (east +), lat -90..90 (north +). GeoJSON uses the same order.
- Rotations are unit quaternions `[w,x,y,z]` (see the header of `js/core/geomath.js`). A plate's **pose** is the rotation that takes a point of TODAY to where it was in the past. Identity = today.
- Ages are in millions of years ago (Ma). Today = 0. Pangaea = 250.
- Plate ids: `NA` North America, `GL` Greenland, `SA` South America, `AF` Africa, `MG` Madagascar, `AR` Arabia, `EA` Eurasia (Europe and Asia, without India and Arabia), `IN` India, `AU` Australia (with New Zealand and Papua New Guinea), `AN` Antarctica.
- Continent ids: `africa`, `antarctica`, `asia`, `europe`, `north-america`, `oceania`, `south-america`.
- GeoJSON polygons for d3-geo: exterior rings clockwise (the d3 / world-atlas convention). If you clip with a planar library, re-wind afterwards (`@mapbox/geojson-rewind`, clockwise = true).
- CSS pixels everywhere in APIs. The canvas backing store is scaled by `min(devicePixelRatio, 2)` inside the module.
- Colours come from `FC.theme`. Do not invent a second palette.
- Errors: `FC.log.error(message)`; never `alert()`. A `try/catch` must log, not swallow.
- Reduced motion: honour `FC.settings.S.reduceMotion` and `prefers-reduced-motion`.
- Every module that draws exposes a way to read its state for tests (section 9).

## 5. Data contracts

All data files are classic scripts that set a global. Header comment: source, licence, how generated, date.

### 5.1 `FC.data.land` and `FC.data.landGeo()` (D1)
`FC.data.land` is the stored form (any compact form, TopoJSON recommended, decoded with `vendor/topojson-client.min.js` if D1 vendors it). `FC.data.landGeo(detail)` returns decoded GeoJSON, cached; `detail` is `'hi'` (default) or `'lo'` (about one quarter of the points, for fast spinning):
```js
{ meta:       { source, licence, generated, simplify },
  continents: FeatureCollection,   // 7 features, borderless MultiPolygon. id and properties.id = continent id; properties.name
  countries:  FeatureCollection,   // one per country. id = ISO numeric string. properties { name, continent, plate }
  plates:     FeatureCollection,   // 10 features (plate ids in section 4), borderless. properties { id, name, continent? }
  seaIce:     Feature,             // Arctic sea-ice cap (polar cap around the north pole, an irregular edge about 75N): ocean, not land
  lakes:      FeatureCollection|null,   // optional: Great Lakes, Victoria, Baikal and other big lakes
  centers:    { 'africa': [lon,lat], ... }   // good label points for the 7 continents, inside the land, hand-checked
}
```
Rules: every country has a continent and a plate. Panama belongs to North America and Colombia to South America (the isthmus is cut), Egypt to Africa, Russia and Turkey are cut along the Ural, Caspian and Black Sea line (European parts in `europe`), Greenland and the Caribbean are North America, Arabia is Asia (plate `AR`), India Pakistan Bangladesh Nepal Bhutan Sri Lanka are plate `IN` (continent `asia`), Australia New Zealand and Papua New Guinea are `oceania` (plate `AU`), Antarctica has plate `AN`.
`FC.data.oceans = { list:[{ id, name, label:[lon,lat], blurb }], at(lon,lat) -> id|null }` with ids `pacific atlantic indian southern arctic` (IHO-style borders, rough is fine; `at` returns null on land is NOT required, callers test land first).
Size budget: `js/data/land.js` at most 1.2 MB raw.

### 5.2 `FC.data.drift` (D2)
```js
{ meta, anchor: 'AF',
  stages: [ { id:'pangaea', age:250, name:'Pangaea', blurb:'...' }, ... { id:'today', age:0 } ],   // 5 stops, oldest first
  poses:  { pangaea: { NA:[w,x,y,z], GL:..., SA:..., AF:..., MG:..., AR:..., EA:..., IN:..., AU:..., AN:... }, ..., today: {all identity} },
  poseAt(age)  -> { NA:[w,x,y,z], ... }   // slerp between the two stages either side of `age` (clamped 0..250); smooth in age
  events: [ { id, age, plate?, name, blurb } ]   // e.g. India meets Asia about 50 Ma, Atlantic starts to open about 180 Ma
}
```
Plates are rigid. Overlaps are allowed only where plates really collide (India and Asia) and are measured, not guessed.

### 5.3 `FC.data.features` (D3)
```js
{ landmarks:  [ { id, kind, name, lonlat, continent, plate, emoji, blurb, fact?, since?, until?, level, minZoom } ],
  // kind: 'mountain'|'volcano'|'river'|'desert'|'forest'|'canyon'|'falls'|'reef'|'lake'|'island'|'animal'|'wonder'
  // blurb: at most 12 words, present tense, a child can read it. since/until in Ma: it exists only when until <= age <= since. level 1 (show first) .. 3.
  rivers:     [ { id, name, continent, plate, path:[[lon,lat],...], blurb } ],
  volcanoes:  [ { id, name, lonlat, plate, blurb } ],
  quakes:     [ { id, name, year, mag, lonlat, blurb } ],          // big, well known, no casualty numbers
  boundaries: [ { id, name, type:'bump'|'pull'|'slide', paths:[[[lon,lat],...],...], between:['PA','NA'], blurb } ]  // simplified plate edges
}
```

### 5.4 `FC.data.biomes` [changed: now made by `tools/build_climate.js` and set by `js/data/climate.js`; same shape]
```js
{ meta:{ source, licence, licenceStatus, cite }, order:['ice','tundra','taiga','forest','rainforest','grass','desert'],
  shapes: FeatureCollection   // properties { biome }; polygons cover every land cell and spill a little over the coast; the biomes layer clips them to the land path when it draws
}
```
Mountains are not a biome here: they are `landmarks` of kind `mountain` plus the `FC.theme.biomes.mountain` colour for overlays.

### 5.4b More data files (added after round 8)
- `FC.data.climate` (`js/data/climate.js`): `{ meta, grid, land (bit mask), cont, elev, tann, ... }` for every 1 degree cell, packed (base64 and run-length); decoded lazily inside the file. Spec: `research/06_earth_systems/model_spec.md`. Used by the Land & Life and Sun, Wind & Rain worlds.
- `FC.data.cities` (`js/data/cities.js`): `[{ id, name, lonlat, continent, capital:bool, rank:1|2|3 }]`, 65 well-known cities, no population numbers. Drawn by `FC.layers.cities` (see section 6).
- `FC.data.currents` (`js/data/currents.js`): `{ meta, loops:[{ id, name, dir, pts }], drops:[...] }`, hand-made sea-current loops for the duck toy (`FC.Duck`).

### 5.5 Lessons: `FC.data.lessons.<world>` (the world's agent)
```js
{ id, title, emoji, tagline,
  steps: [ { id, guide:'≤ 14 words', speak:'optional longer text for read-aloud', hint:'optional' } ],
  vocab: [ { word, emoji, say:'≤ 10 words' } ],                    // at most 5
  goFurther: [ { type:'read'|'watch'|'make'|'ask', title, source, url, level:'eli5'|'101', minutes, note, checked:'YYYY-MM-DD' } ],
  grownups: { goal, misconceptions:[...], ask:[...] },
  quiet?: true }                                                    // optional: a quiet lesson hides the cities layer while it runs (see FC.ui.lesson.quiet below)
```
Only use URLs that appear in `research/*/links.md` (they are checked there).

## 6. Globe engine (G1): `FC.Globe` and `FC.layers`

Canvas 2D, orthographic projection from `d3.geoOrthographic()`, vector drawing, hi-DPI. No WebGL, no three.js.

```js
const globe = new FC.Globe(canvas, { theme: FC.theme, minZoom: 1, maxZoom: 8, autoSpin: false });
globe.view                       // { lon, lat, zoom } centre of the globe and zoom (1 = whole globe fills about 86% of the shorter side)
globe.setView(v, { ms, ease })   // tween; returns a Promise; ms 0 = jump
globe.flyTo([lon,lat] | 'africa' | {bbox}, { zoom, ms })   // continent ids fit the continent in view
globe.setAutoSpin(bool)          // slow spin when idle; stops on touch; resumes after 4 s
globe.setLayers([layer,...])     // draw order, bottom first; replaces all
globe.addLayer(layer) / removeLayer(id) / getLayer(id) / setLayerVisible(id,bool)
globe.setPose(fn | null)         // fn(plateId) -> quaternion or null. Plate-bound layers move with it
globe.setPointerHook(fn | null)  // fn(ev) first sees pointer down/move/up: ev { type, x, y, lonlat|null, pointerId, count }; return true on 'down' to claim the gesture (no rotate)
globe.project([lon,lat]) -> [x,y] | null     // CSS px in the canvas; null on the far side
globe.invert(x,y) -> [lon,lat] | null        // null off the globe
globe.pick(x,y) -> { lonlat, continent, country:{id,name}|null, ocean, plate, pin } | null   // continent/country null over sea; ocean null over land; pin = layer item hit
globe.on(type, fn) / off(type, fn)           // 'tap' (info as pick plus x,y), 'viewchange', 'dragstart', 'dragend', 'zoomend', 'frame'
globe.resize() / requestRender() / destroy()
globe.stats()                    // { frames, lastFrameMs, avgFrameMs, drawn: {...} } for tests
```
Gestures: one finger or mouse drag spins the globe so the point under the finger stays under the finger (not a fixed angle per pixel); a quick flick keeps turning and slows down; two-finger pinch zooms about the centre; mouse wheel and trackpad pinch zoom; double tap zooms in on the tapped point; north stays up; latitude is clamped to ±88.
A tap is a move of under 8 px. `tap` fires after pointer up. Dragging must not scroll the page (`touch-action: none`).

Layer interface: `{ id, order?, visible?, draw(ctx, g), hit?(x, y, g) }` where `g` (the frame helper) gives `g.proj` (the d3 projection), `g.path` (`d3.geoPath(g.proj, ctx)`), `g.zoom`, `g.scale`, `g.w`, `g.h`, `g.cx`, `g.cy`, `g.r` (globe radius in px), `g.project(lonlat)`, `g.visible(lonlat)`, `g.pose(plateId)`, `g.pathForPlate(plateId)` (a `geoPath` that applies the plate's pose), `g.theme`, `g.now`, `g.age` (set by `globe.setAge(age)`, used for features that exist only between `since` and `until`), `g.ink` (stroke colour). `hit` returns an item or null (top layer first).

Built-in layers (`FC.layers.*(opts)` return layer objects):
- `ocean()` sphere fill with soft radial gradient, rim stroke, glow, ground shadow, shine (this is what makes it look round and toy-like)
- `graticule({ step: 30, equator: true, poles: true })`
- `land({ colorBy: 'continent' | 'plate' | 'flat', dim: [ids], highlight: id, outline: true })`
- `countries({ borders: true, minZoom: 2.4 })`  hairline borders
- `seaIce()`  Arctic cap (white, soft edge, dashed outline), so the Arctic reads as frozen ocean and Antarctica as a frozen continent
- `biomes({ only: [ids], alpha })`
- `labels({ continents: true, oceans: true, countries: false, size })`  names with a white halo, hidden near the edge and when they would overlap
- `pins({ items: [{ id, lonlat, emoji, label?, plate?, since?, until?, minZoom?, size?, pulse? }], onTap })`  emoji in a white ink-outlined disc; tappable (`hit`); follows its plate's pose
- `lines({ items: [{ id, path | paths, color, width, dash?, plate? }] })`  plate edges, rivers
- `dots({ items: [{ id, lonlat, color, r, pulse? }] })`  pulsing earthquake rings
- `sunlight({ lat })` (for `weather`): day side, rays, terminator
- `cities({ items?, minZoom: 2.2, max: 15, onTap(city, info) })`  small dot and name for well-known cities (`FC.data.cities`) once zoomed in; biggest first, overlapping names dropped. Off when the `cities` setting is 0, in a **quiet** lesson, when a past age or a plate pose is set. Added after round 8.

Poles and the date line must draw correctly at every view. Antarctica must not show a hole or a ring at the pole. Continents must not have hairline seams.
Budget: an average frame of 8 ms or less at 1180×820 with `lastFrameMs` measured in headless Chromium while spinning at zoom 1 (real iPad is faster than software rendering). If over, use `detail: 'lo'` data while a drag or tween is running.

## 7. Cross-section sim (X1): `FC.CrossSection`

A side-view toy: a slice through the Earth. Sky, sea, crust in coloured layers with bold outlines, hot mantle below, little houses and trees on top that wobble in a quake.
```js
const xs = new FC.CrossSection(canvas, { theme: FC.theme, gentle: true, onEvent(e){} });
xs.setMode('bump' | 'dive' | 'pull' | 'slide' | 'rain')   // bump: continent meets continent (Himalayas); dive: ocean plate goes under a continent (Andes, Japan); pull: plates split (mid-ocean ridge, rift valley); slide: side by side (San Andreas); rain: wind, mountain, wet side and dry side (weather world)
xs.getMode(); xs.setProgress(p) (0..1); xs.getProgress(); xs.setGentle(bool)
xs.play(ms) / xs.pause() / xs.reset()
xs.getState() -> { mode, progress, mountainHeight, quakeLevel, volcano:bool, gap, stress }
xs.resize(); xs.destroy()
onEvent: { type:'progress', p } | { type:'quake', size:0..1 } | { type:'mountain', height:0..1 } | { type:'volcano' } | { type:'milestone', id } | { type:'mode', mode }
```
The child moves the plates by dragging them (or a big grab handle) sideways; the drawing responds continuously; letting go leaves it where it is; a big ↺ reset. 'slide' builds stress as you push, then slips with a quake (screen shake and sound, scaled down in gentle mode). The module draws its own captions of at most six words (for example "Crumple!", "Pop!", "Snap!"). It calls `FC.audio.play(name, opts)` if present (`rumble`, `crack`, `pop`, `whoosh`). Default state is `idle` with the plates apart and a pulsing hint on the handle.

## 8. Core services (U1)

```js
FC.store.get(key, fallback) / set(key, value) / remove(key)      // localStorage under 'felixContinents.', JSON, try/catch, works if blocked
FC.settings.S   // { sound:1, read:0, spin:1, labels:1, borders:0, cities:1, gentle:1, reduceMotion:0, showErrors:0 }, each 0 or 1. Only changed keys are saved (store key 'settings'); reduceMotion follows the device setting until changed.
                // FC.settings.set(key,val); FC.settings.on('change', fn(key,value,S)) returns an off function; FC.settings.reduced(); FC.VERSION is set here (0.5.0)
FC.log.error(msg) / FC.log.list()          // feeds the bottom error panel (opt-in from ⚙️)
FC.audio.play(name, { gain, rate })        // names: tap pop chime win snap whoosh rumble crack boing page. Web Audio synthesis, no files. No-op if sound is off, not unlocked yet, or unsupported. unlock() on first gesture.
FC.speak.say(text) / stop() / supported    // speechSynthesis, rate 0.9, picks an English voice; no-op if unsupported or on its own error
FC.notes  // the "Notes for improvement" box and Family sign-in, ported from archive/js/common.js. Same storage keys, same fc_notes row shape.
```

## 9. UI shell and worlds (U1, then each world's agent)

```js
FC.worlds.register({ id, title, emoji, tagline, color, enter(ctx), exit(), onResize?() })
ctx = { globe, stage, ui, audio: FC.audio, speak: FC.speak, store: FC.store, settings: FC.settings, data: FC.data, theme: FC.theme, log: FC.log, world: { id } }
FC.app = { start(), go(worldId), current, globe, ctx }
```
The shell owns one `FC.Globe` (reused by every world), the dock, the guide card, the controls tray, the ⚙️ drawer, the passport, the info card and the go-further sheet. A world's `enter(ctx)` sets the globe's layers and view and builds its steps; `exit()` must remove its layers, listeners, timers and tray controls so the next world starts clean.

```js
FC.ui.guide.say({ text, emoji?, speak?, buttons?: [{ label, icon?, kind:'primary'|'ghost', onClick }] })   // the card top-left; has a 🔊 button
FC.ui.guide.hide()
FC.ui.runLesson({ id, steps: [{ id, text, speak?, enter?(), exit?(), done?: () => Promise|boolean, nextLabel?, autoNext?: bool }], onFinish })
    // shows step dots and ◀ ▶; a step's `done` promise advances when the child does the thing (with a chime); ends with the stamp, the go-further sheet and "Next world"
FC.ui.tray.mount(element) -> element   // world controls (slider, mode buttons, game status) sit in a row above the dock; tray.clear()
FC.ui.card.show({ title, emoji, color?, body (html string), actions?: [{label, onClick}], anchor?: {x,y} }) / hide()   // continent and feature cards (bubble)
FC.ui.toast(text, { ms, kind })  FC.ui.confetti(x,y)
FC.ui.lesson.quiet() -> bool   // true while a lesson that is quiet is running: runLesson opts.quiet, or FC.data.lessons[id].quiet. Layers such as cities read it to stay out of the way.
FC.ui.goFurther.show(linksArray, { title?, worldId? })   // grown-up gate: press and hold 1.5 s to open an outside link in a new tab.
                                             // worldId adds that world's References at the bottom of the sheet (honest status; no fetch)
FC.ui.goFurther.referenceList(container, worldId) / hasReferences(worldId) / close()   // the References cards; close() only closes a go-further sheet
FC.ui.askMore.open(worldId) -> modal handle | null   // "Ask more" sheet (js/ui/ask_more.js, css/ask_more.css): 3 questions, one tap reveals a one-line answer, 🔊 reads it
FC.ui.askMore.questions(worldId) -> [{ q, a, fact }] / close() / feedback(worldId) -> 'love'|'not'|null / setFeedback(worldId, 'love'|'not'|null) / renderFeedback()
    // page marks live in FC.store under 'pageFeedback' (on this device only, nothing is sent). renderFeedback fills the settings "This page" buttons and the "Pages marked" list.
FC.data.ideas = { meta, askMore: { worldId: [{ q, a, fact }] }, references: { worldId: [{ title, source, url, type, level, status: 'opened'|'not yet opened', checked }] } }
    // js/data/ideas.js: questions written from research facts (the 'fact' names the row); references from research/0x/links.md. 'opened' only where research/link_status.md records a live check.
// Lessons: the guide nav gets an "Ask more" button on every step of a world that has questions; the finale has "Ask more" and "Go further" (the sheet ends with References).
// Settings drawer: a "References" panel (one block per world, same press-and-hold gate); "Notes for improvement" holds the "This page: Love it / Not yet" buttons and the "Pages marked" list.
FC.ui.passport.stamp(worldId) / FC.ui.passport.has(worldId)
FC.ui.dock.setProgress(worldId, 0..1)
FC.ui.guess({ question, speak?, options: [{ id, emoji, label }] (2 or 3), answer: id, kindLine?, rightLine?, parent? }) -> Promise<{ choice, correct }>   // js/ui/guess.js, css/guess.css: "Guess first, then watch". Big buttons (at least 88 px), keys 1-3, never scolds: a wrong pick only glows the right button and shows kindLine. FC.ui.guess.cancel() in exit().
```
Layout (iPad landscape 1180×820): small title top-left, ⭐ passport top-right, globe fills the stage, guide card top-left under the title (max 38% width), zoom buttons (＋ − and 🌍 reset) mid-right, controls tray above the dock, **world dock** bottom centre (five round 72 px buttons with a label), ⚙️ lower right (68 px). Portrait and phone: guide card on top, globe in the middle, tray and dock under it (icons only on the phone). The page never scrolls. Nothing overlaps the gear.
Reading level: guide text at most 14 words, short words, one idea. Every guide line has a 🔊. Emoji for animals and things, inline SVG for control icons that must render everywhere (▶ ⏸ ↺ ↻ ＋ −).

## 10. Test hooks and tests

Every page exposes `window.__fc = { ready:true|false, app, globe, world: () => id, step: () => index, ... }` (U1 creates it; modules add to it). Tests wait on `window.__fc && window.__fc.ready`.
Use `tests/helpers.js` (`launch`, `openPage`, `shot`, `noHScroll`, `pinch`, `touchDrag`, `reporter`). Screenshots go to `FC_SHOTS` (set it to your own folder under the scratchpad), never into the repo.
A change is not done until: zero page errors at 1180×820, 768×1024 and 390×844; no sideways scroll; the thing you built works with a **touch** test (CDP touch events), not only the mouse; and you have looked at the screenshots yourself and fixed what is ugly.

## 11. Voice and tone (all child-facing text)

Read-aloud friendly. Short words. At most 14 words per guide line, one idea per screen. Present tense, active, concrete. Ask, then show. Numbers worked out ("as fast as your fingernails grow"). No scary framing, no casualty numbers, no "disaster". Earthquakes are natural, mostly small, and we know how to stay safe. Dates are "about". Never invent a fact: if it is not in `research/`, leave it out and say so in the report.

## 12. Added after round 8 (what else exists)

- Toys: `FC.planetPlay` (`js/worlds/planet_play.js`: sticker book, dig a hole, ice-age time dial for Our Planet), `FC.p3` (`js/worlds/p3_play.js`: volcano pressure for Shaky Ground; plant a seed is in the Land & Life world, `js/worlds/land.js`), `FC.Duck` (`js/sim/duck.js`: rubber duck on `FC.data.currents`), fossil bridge and time dial in Moving Land (`js/worlds/moving.js`). Every world uses `FC.ui.guess` for a guess-first step.
- Tests: see `tests/` (`node tests/<name>.test.js`; Playwright tests need Chromium). `tests/globe_demo.html` and `tests/crosssection_demo.html` are demo pages the globe and cross-section tests load; `tests/fixtures/` holds stubs and `drift_metrics.json`.
- Storage keys (all under `felixContinents.`): `settings`, `lastWorld`, `passport`, `planet.stickers`, and the notes and session keys of `js/core/notes.js` (`notes`, `session`). No database in V1; `supabase/` only holds the optional notes table.
- Data builders and how to run them: `tools/README.md`.
