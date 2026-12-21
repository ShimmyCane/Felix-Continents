# Felix Continents — schematic

**Track:** A. Family play (Felix learns about the Earth by turning a globe; the family plays it, the grown-ups set it up).
**Status:** Round 8 (2026-12-11): rebuilt as five **worlds**, an early-geography class for young children. Rounds 1 to 7 (versions V1 to V5) are kept at the bottom as history, and their pages are in `archive/`. The contract between the parts is `docs/architecture.md`; the to-do list is `todo.md`; the teaching base is `research/`; Jimmy's questions are in `convo/convo v0.3.md`.

## Round 8: Worlds (current design)

### Idea

Map apps (Google, Apple) show everything at once, which is overwhelming for a small child. This one is dialled down: **one globe, few words, five worlds**. Each world is a short guided lesson on top of free exploring. A lesson plants a **seed** (one idea, one sentence, one thing to do) and then points to other people's articles, diagrams and videos ("go further", behind a grown-up press-and-hold). We do not try to be the expert; we start the curiosity in a friendly, fun way.

Audience: about 5 to 8 years old (a grown-up reads along at 5, the child reads alone by 8). Every guide line is at most 14 words and has a 🔊 read-aloud button.

### The five worlds

| World | One idea | What the child does |
|---|---|---|
| 🌍 **Our Planet** (`planet`) | Seven continents, five oceans, two poles. | Spin it, tap a continent and meet it, find them all, tap the oceans, visit the poles, zoom in to see countries and landmarks. |
| 🧩 **Moving Land** (`moving`) | The continents slowly drift. | See that South America and Africa fit, close the Atlantic, slide a time machine back to Pangaea (about 250 million years ago), watch India meet Asia, fit the pieces. |
| 🌋 **Shaky Ground** (`shaky`) | The ground is cracked into plates that bump, pull apart and slide. | Push plates in a slice-of-the-Earth toy: a mountain crumples up, a volcano pops, new sea floor appears, the ground shakes (gently). See on the globe that quakes and volcanoes line up on plate edges. Learn Drop, Cover, Hold On. |
| 🌲 **Land & Life** (`land`) | Flat land, mountains, woods, jungle, desert and ice are where they are for reasons. | Tap coloured patches (from a real climate map) to meet each place and who lives there; find mountains; match animals to homes. |
| ☀️ **Sun, Wind & Rain** (`weather`) | The Sun, the wind and mountains decide what is hot, cold, wet and dry. | See sunlight hit the equator straight and the poles slanted; move the Sun north and south; watch wind carry rain up a mountain and leave the far side dry; match deserts and jungles to the map. |

Wording note: these are **worlds**, not versions. The old V1 to V5 names appear only in the history below and in ⚙️ → "Old versions".

### Lesson shape (seed, sprout, tree)

1. **Seed:** one sentence and one thing to do (for example "Push the two lands together. What rises?"). The app waits for the child to do it, then a soft chime and the next step.
2. **Sprout:** free exploring in that world (tap, zoom, play with the toy) with a small hint.
3. **Tree:** "go further" sheet: 📖 read, 🎬 watch, 🧪 make, 💬 ask, all from `research/*/links.md`, each with its source and level. Opening a link needs a press-and-hold (1.5 s), so a small finger cannot leave by accident.
4. A ⭐ stamp in the passport when the world is finished. No scores, no timers, no losing.

### Screen (iPad landscape)

```
┌ 🌍 Felix Continents                                      ⭐ 2/5 ┐
│ ┌ guide card ─────────┐                                         │
│ │ 🧭 Tap a continent. │              ( globe )                 ＋│
│ │ [🔊]  ◀ ● ○ ○ ○ ▶   │                                        −│
│ └─────────────────────┘                                        🌍│
│            ( controls tray: slider, mode buttons )              │
│      [🌍] [🧩] [🌋] [🌲] [☀️]  (world dock)                   ⚙️ │
└─────────────────────────────────────────────────────────────────┘
```

Portrait and phone: guide card across the top, globe in the middle, tray and dock below (icons only on the phone). The page never scrolls. ⚙️ lower right holds every secondary option: sound, read aloud, spin, names, borders, gentle mode, reduce motion, "For grown-ups" (curriculum and links), "Old versions", Family login, Notes for improvement, version, About (data sources and licences), and Show errors (errors show only at the bottom, only when on).

### Look

Pastel, bold dark outlines (3 px), offset shadows, rounded shapes, big buttons (68 px, never under 48 px). Each continent has a colour and an animal (🦁 Africa, 🐧 Antarctica, 🐼 Asia, 🦊 Europe, 🦅 North America, 🦘 Oceania, 🦙 South America). The globe is flat, crisp and toy-like (soft shine, soft shadow). The slice-of-the-Earth toy is drawn like a picture book: coloured layers, bold outlines, tiny houses and trees that wobble.

### Data

| File | What | Source |
|---|---|---|
| `js/data/land.js` | 7 continents, 10 plates, countries, Arctic sea ice, 5 oceans, label points | Natural Earth 1:50m (public domain), our own continent and plate assignment; `tools/build_land.js` |
| `js/data/climate.js` | our own small climate model (temperature, rain, biome per 1 degree cell) and the biome shapes (ice, tundra, taiga, forest, rainforest, grass, desert) | made by `tools/build_climate.js` from our land polygons and hand-written tables; CC0 |
| `js/data/cities.js` | 65 well-known cities, shown when zoomed in | hand-made, CC0 |
| `js/data/currents.js` | simple sea-current loops for the rubber duck | hand-made, CC0 |
| `js/data/biomes.js` | **Deleted 2026-12-21** (old Köppen–Geiger biome shapes, upstream licence unclear; was not loaded). Biomes now come from `js/data/climate.js` | none (`tools/build_biomes.js` is outline code only) |
| `js/data/drift.js` | rigid plate poses at about 250, 180, 100, 66 million years ago and today; `poseAt(age)` | published approximate rotations and fits; `tools/build_drift.js` |
| `js/data/features.js` | landmarks, rivers, volcanoes, quakes, plate edges | short lists written from public facts, each with its source in `research/` |
| `js/data/lessons/*.js` | each world's steps, vocabulary and go-further links | `research/` |

Rules: dates are "about"; shapes are simplified and the page says so; data sources are open licence and named in the header of the file that holds them (`THIRD-PARTY.md`).

### Where it stands now (round 10, 2026-12-21)

- **Play toys** (free play after each lesson, no scores): Our Planet has a sticker book (drag each continent's animal home), dig a hole (where do you come out on the other side?) and an ice-age dial; Moving Land has a time dial, a fossil bridge and a guess-first step; Shaky Ground has volcano pressure (press and hold, let go, it puffs); Land & Life has plant a seed; Sun, Wind & Rain has the rubber duck that rides sea currents. Every world starts a step with **guess first, then watch** (`FC.ui.guess`, never scolds).
- **Cities:** about 65 famous cities appear when you zoom in (names at most about 15 at a time); ⚙️ has a switch. Quiet lessons hide them.
- **Climate model:** the Land & Life and Sun, Wind & Rain worlds use our own procedural climate (`js/data/climate.js`), not the old Köppen data. Known weak spots are listed in `todo.md` (a few regions a little dry).
- **Shake kit (in progress, agent S1):** a build-and-shake-test activity (a small structure of toothpicks and marshmallows, or spaghetti and glue, tested on a shaking table). Not yet part of the shipped page; see `todo.md`.
- Clean-up: repo and docs tidy-up with no behaviour change; the architecture file now matches what is built (`docs/architecture.md`), the data builders are explained in `tools/README.md`.

### Stack

Plain HTML, CSS and vanilla JavaScript. No build step, no server, no CDN, no network at run time: `index.html` works from `file://`. Classic scripts on `window.FC`. d3-geo and d3-array are vendored in `vendor/`. The globe is Canvas 2D (no WebGL). Sounds are made with Web Audio (no sound files). Data files are generated by Node scripts in `tools/` (never loaded by the page).

### Tests

Playwright (headless Chromium) and Node scripts in `tests/`; run each file with `node tests/<name>.test.js`. Every part is checked at 1180×820, 768×1024 and 390×844, with zero console errors, with a **touch** test as well as a mouse test, and screenshots that a person looks at. Real iPad testing is Jimmy's.

### Not in round 8

Rodinia and earlier stops, the Moon-forming impact, human history, countries over time and random worlds (the last three are in `archive/`). See `todo.md` ("Parked") and the convo.

### Notes saved in the family database

Note 6 (zoom into a continent; South America not tappable; the Arctic and Antarctica need fixing) and note 3 (playing should move the slider; continents distorting; mountains with dates) were the two open notes at the start of round 8. How each was handled is in `convo/convo v0.3.md` section 8.

## History: rounds 1 to 7 (versions V1 to V5)

Everything below is the earlier plan and what was built, kept for the record. The pages are in `archive/`.

Correction (2026-12-11): round 7 below says `LICENSE` and `THIRD-PARTY.md` exist. Neither was ever committed. `THIRD-PARTY.md` now exists (round 8). The repo licence is an open question (`convo/convo v0.3.md`, question 18).

**Track:** A. Family play (Felix learns about continents by turning a globe; the family plays it, the grown-ups set it up).
**Status:** Round 2 (2026-11-24): V1 timeline runs Pangaea → today; V2 (drag the continents) and V5 (random worlds) built as pages; Family login and `fc_notes` SQL written, not pasted. V3 (human history) and V4 (countries) not built (questions in `convo/convo v0.2.md`). Earlier: V1 first build 0.1.0 (2026-11-24). `index.html` with the spinning globe, today's continents, the ⚙️ Time travel slider with five moments, climate colours, and notes for improvement. Headless-tested in Chromium, not yet on an iPad. Answers from `convo/convo v0.1.md` (proposals taken as recommended; two deviations recorded there: no Rodinia, and hand-drawn sketch outlines).

### Idea

A 3-D globe in three.js that Felix can spin, showing the continents as they are today. A settings (⚙️) switch turns on a time slider that takes him back through geological history in animated **moments**, not in a straight line: Pangaea forming, the mountains that rose and wore away, volcanoes, continental drift, and the oceans opening and closing.

Teaching aim: each moment says what happened, in plain words, with its date and the numbers worked out. Dates are approximate and say so.

### Versions

| Version | What it adds |
|---|---|
| **V1** | Spinning globe. Today's continents. ⚙️ **Time travel** switch shows a slider with named moments. Each moment animates: drift, mountains, volcanoes, sea level. A simple climate on the land (deserts, wet forests, woodland, grassland, ice) that follows from latitude, wind and mountains. |
| **V2** | Drag a continent on the globe to fit it against its neighbours (a puzzle). |
| **V3** | Human settlement animated on the timeline: spread, maps, early civilisations, dynasties, conflicts. |
| **V4** | Countries over time. Zoom into a country. Milestones to snap to (modern, medieval, Roman, Asian dynasties). Civilisations grow one nation or people at a time. |
| **V5** | Random worlds: sliders (in ⚙️ or a panel) and a Generate button. Animate the random world over eons; civilisations grow and spread. |

Only V1 is in scope for the first build. Later versions are kept here so the V1 data fits them.

### Track defaults (A. Family play)

| Setting | Felix Continents |
|---|---|
| Words on screen | few: the globe, a moment's name and date, a one-line note |
| Options visible | the globe, the ▶ / back-to-start buttons and slider when time travel is on |
| ⚙️ holds | Time travel switch, moment list, speed, autoplay, climate colours, labels, notes, errors, database check |
| Panels | collapsible with ▸/▾ |
| Palette | pastel (see `jimmy_preferences.md` §1), or the family look (§5). Felix to choose — see convo |
| Database | none in V1 (device storage only). See convo question on notes |
| Skills | `ipad-website`, `settings-gear`, `feedback-notes`, `smoke-test`, `project-track` |

### Screen (iPad, landscape)

```
┌ Felix Continents      [moment name · about 66 million years ago] ┐
│                                                                  │
│                 ( spinning globe )                               │
│                                                                  │
│  ◀ slider ▶  [⏮] [▶]  (time travel on only)                  ⚙️ │
└──────────────────────────────────────────────────────────────────┘
```

- Drag to spin. Tap a continent to see its name.
- ⚙️ (lower right, the same as every app) opens the drawer: Time travel switch, moment list, speed, autoplay, labels, climate, notes for improvement, errors (bottom, opt-in).
- The slider sits under the globe only when Time travel is on. Its moments snap; it does not move in a straight line.

### Moments (V1 as built)

Each moment is a set of plate positions (a move and a turn from today's place), with the mountains, the volcanoes and the sea level for that time. Built in `js/data.js`:

1. Today
2. The last ice age (about 20,000 years ago): the sea is lower, a sandy shelf appears, and ice covers the north
3. The end of the dinosaurs (about 66 million years ago): India is further south, and the Deccan traps volcanoes show
4. Pangaea starts to break (about 175 million years ago)
5. Pangaea (about 250 million years ago)

Rodinia (about 750 million years ago) is not in V1: there is no checked source for its shapes yet. It comes with the source choice.

Loops: an animation always loops and closes on itself (`jimmy_preferences.md` §2c). Each moment plays twice, then pauses and waits for ▶.

### Climate (simple, shown as simple)

- Land colour follows latitude (cold at the poles, warm at the equator), then wind belts, then mountains. Wind sides that face the ocean are wet; the far side of a mountain range is dry (rain shadow). Interiors far from the sea are dry.
- Colours: ice, tundra, grassland, woodland, wet forest, desert.
- A line on the page says this is a simplified model, not a weather forecast (`jimmy_preferences.md` §6: show the limits with the result).

### Data

- **Today and past:** the outlines are rough sketches drawn by hand (nine plates, about 30 points each), in `js/data.js`. They are not from a checked source. The page's About panel says so.
- **Next:** choose an open-licence source for today's coastlines and a published reconstruction for the past, check the licence, then replace the sketches. Each moment gets its source note.
- All data loads with the three-tier offline pattern where it comes from a remote source: live, then cached, then the bundled JSON. In V1 everything is bundled, so the page works offline from `file://` once built.

### Stack

- Plain HTML, CSS and vanilla JavaScript. No build step, no Node server (`CLAUDE.md`).
- three.js 0.170.0 as an ES module from unpkg (`https://unpkg.com/three@0.170.0/build/three.module.js`). The module code sits inline in `index.html`, so the page still opens from `file://`. `js/data.js` is a classic script.
- Web Audio for any sound (optional; not in V1 unless asked).

### Feedback notes (planned; built in the first increment)

- A notes box in ⚙️ labelled "Notes for improvement". Each note saves the moment or view it is about, and the time.
- A way to read the notes back in the same panel.
- Stored on the device first. Notes are never sent anywhere else. A family database table only if Felix's or the family's notes must follow them across devices (convo question).

### Settings gear

Yes. ⚙️ in the lower right holds the options and extensions. Errors appear at the bottom and show only when opened from ⚙️ (`settings-gear.md`).

### Open

- See the questions in `convo/convo v0.1.md`.
- Home page tile: not yet. It goes on the Nursery list in the same change as the first page that opens (step 9 of `start_project.md`).

### Built so far (2026-11-24, round 3)

- **V1** `index.html`: the globe with the time slider (Pangaea left, today right).
- **V2** `v2.html`: drag the continents; snap within 3°; no dashed outline by default.
- **V3** `v3.html`: peoples over time, year slider from 3500 BCE to 1900 CE. Shaded areas grow, then fade. Hand sketches, approximate.
- **V4** `v4.html`: countries at milestones (500 BCE to 2000). Snap bar, play, and tap a country to zoom in and read its story. Modern milestone shows today's continents (modern countries not drawn yet).
- **V5** `v5.html`: random worlds with drift, mountains and volcanoes.
- Every page has a V1 to V5 strip at the top. Data in `js/data.js` and `js/history.js`; shared code in `js/engine.js` and `js/common.js`.
- Limits: all shapes are rough sketches. The V3 and V4 shapes are not checked by historians.

### Decisions from convo v0.2 (answered 2026-11-24)

- **V2:** a piece let go within 3° of its place snaps to it, with a ✓ (done). The dashed outline of today's map is off by default; ⚙️ can turn it on (done).
- **V3 human history:** about 8 regions with a few dates each, hand-sketched and marked "approximate". Spread is shown as shaded areas that grow, with a dot at each city or capital (go with the recommendations).
- **V4 countries:** milestones 2000, 1200, 100, 1300 and 1800, plus Greek, Mayan, Incan, African kingdoms, Indonesian and Aleutian. A "country" can be a group, tribe or collective, not a modern state name. Tapping an area zooms in with a short story card.
- **V5 random worlds:** sliders stay in ⚙️. The "made-up world" sentence stays on screen (done). Jimmy also asked for a hex code: meaning not yet confirmed.
- **Maps and events (planned, not built):** show Rodinia once a source is chosen. Future animations: the Moon-forming impact, tectonic shifts, volcanic eruptions, and ice ages.
- **Family login and notes:** done. `fc_notes` is live in the Family project: row-level security on, 3 policies, 1 registry row, nothing unregistered (read-only check, 2026-11-24).

### Round 4 (2026-11-25): saved notes acted on

- **Notes 1 and 3, features (done):** named mountains, volcanoes and natural features (waterfalls, the Grand Canyon, the Great Barrier Reef) on every continent, each shown only in its years (`js/data.js`). ⚙️ "Mountains and features" turns them on and off.
- **Note 1, legend (done):** the legend is in ⚙️ ("Legend", off by default). When on, it sits in a line at the bottom-left of the globe, so the globe stays large.
- **Note 2, bar (done):** V1, V3 and V4 buttons are "« Past", "▶ Play" and "Now »". V3 now runs to 2000 CE.
- **Note 3, play (partly done):** Play moves the slider and sweeps from the oldest moment to today, one transition after another. Still open: continents that deform, rather than moving as rigid shapes. Real deformation needs reconstruction data for the in-between shapes, which we don't have yet. The overlaps you saw are rigid sketches overlapping.
- **Note 4, V2 (done):** no top panel. The status line and Reset sit in one line at the bottom-left.
- **Note 5, V5 (done):** Play uses the V1 method: forward to today, back, then forward again. The world's number is shown as a hex code (for example "World 41C98").
- **Source decision (chosen by Claude, 2026-11-25):** today's coastlines will come from Natural Earth through the npm package `world-atlas` 2.0.2 (Natural Earth data, public domain; the package is ISC). Not swapped in yet: the sketches are still the outlines. Past shapes: no licence-checked reconstruction chosen yet, so Rodinia stays out.
- **Planned, not built:** the Moon-forming impact, tectonic shifts, volcanic eruptions, and ice ages as animated events (convo v0.2, Q9).

### Round 5 (2026-11-25): countries and peoples hold still

- **V4 outlines and zoom:** countries have thicker outlines. Tapping a country zooms in and tilts the globe to its latitude, so the whole country is in view.
- **V4 Play:** the globe no longer turns at each milestone. A manual pick still turns it. Each milestone's countries fade in together, while the previous ones fade out (about 0.8 s).
- **V3 peoples:** each people fades in over its first 60 years and out over its last 60, and grows gradually, so nothing pops in or out.
- Still open: continental deformation (note 3), the swap to Natural Earth outlines, and a reconstruction source for the past.

### Round 6 (2026-11-25): detail and the top card

- **Detail (today):** today's coastlines are Natural Earth 1:50m land (public domain, via the npm package `world-atlas` 2.0.2, ISC). Simplified to about 0.06°, with islands under 0.25 deg² dropped: 229 landmasses and about 13,900 points, against about 300 points before (`js/coast.js`, built by a script). Each landmass moves with the hand plate it sits on.
- **Detail (past and historical regions):** still rough sketches. A real historical boundary set exists (`aourednik/historical-basemaps`, country and cultural-region boundaries by year), but its licence needs checking against the repo's LICENSE file: a secondary site lists GPL-3.0. Not added until Jimmy decides.
- **Card:** on V1, V3, V4 and V5, the text card sits bottom-left over the globe, so the globe fills the screen (V2 already had this).
- **V1 legend:** top-left of the globe when on.
- **V2 counter:** counts continents, not landmasses.
- **Open:** continental deformation (note 3); the past shapes (historical licence decision; Rodinia).

### Round 7 (2026-11-25): real historical boundaries; GPL-3.0

- **Licence:** the repository is GPL-3.0 (`LICENSE`, the full text from the dataset's own copy). Third-party files keep their own licences (`THIRD-PARTY.md`).
- **Historical boundaries:** V3 and V4 now use real boundaries from aourednik/historical-basemaps (GPL-3.0): snapshots at 100, 500, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900 and 2000 CE (`js/history_geo.js`, about 2.6 MB, simplified to about 0.05°). These replace the hand sketches.
- **Lost:** the sketches before 100 CE (Egypt, Mesopotamia, the Indus, Chinese dynasties before 100 CE, and others) and their story cards. The source starts at 100 CE, so V3 now runs from 100 to 2000 CE. Earlier history needs another source.
- **V3:** the year slider blends the two nearest snapshots, so shapes change smoothly. Tap a shaded area to see its name.
- **V4:** ten milestones, one per snapshot year. Tapping a country zooms in on it. The stories are removed for now: the source names are used.
- **Open:** continental deformation (note 3); the pre-100 CE history (another source); the V1 coastline already uses Natural Earth.
