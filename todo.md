# Felix Continents — to-do (round 8: Worlds rebuild)

Started 2026-12-11. Updated by the orchestrating Claude as work lands. `[x]` done and checked, `[~]` in progress, `[ ]` not started, `[-]` dropped or parked (with the reason).
Owners are agent short names (see `docs/architecture.md` section 2 for who writes which file). Questions for Jimmy are in `convo/convo v0.3.md`.

## Why this round exists

The old site grew five versions (V1 to V5) and a pile of ideas, and "isn't working" for a young child: too dense, wrong tap targets (South America answered as North America), polar artefacts (rings and a hole), no real zoom, hard-edged climate squares. The new brief: dial it down into an **early geography class made of worlds**, calm and exploratory, with lessons that plant a seed and point to others' articles, diagrams and videos.

## Design decisions (all reversible; the ones that need Jimmy are in the convo)

- Five worlds: planet, moving, shaky, land, weather. Always-visible dock. One globe reused by every world.
- Lesson = 4 to 6 steps, each one idea, at most 14 words, 🔊 read-aloud, ends with a stamp and "go further" links behind a press-and-hold gate.
- Engine: vector globe (Canvas 2D + d3-geo), not three.js. Exact picking, crisp zoom, no polar artefacts, headless-testable.
- Data: Natural Earth 1:50m land and countries assigned to 7 continents and 10 rigid plates by our own rules; Köppen–Geiger climate grid for biomes; rigid-plate drift with 5 keyframes.
- Earthquakes, mountains and volcanoes: a side-view "slice of the Earth" toy (bump, dive, pull, slide) plus real plate edges, quakes and volcanoes on the globe.
- Gentle mode (default on), reduced motion, no casualty numbers, "Drop, Cover, Hold On" content from public safety agencies.
- The old V1 to V5 pages live in `archive/`, linked only from ⚙️.

## Phase 0: review and plan

- [x] Read the repo (`CLAUDE.md`, `schematic.md`, convo v0.1 and v0.2, old code) and the owner's workflow repo (read-only clone).
- [x] Read the family notes (`fc_notes`: 6 rows, 2 open) and the to-do sources (nursery tracker, brief, lessons, schematic "still open").
- [x] Baseline screenshots of the old site; root causes written down (continent/plate bug, polar rings, hole, blocky climate, dense UI).
- [x] Plan and contract: `docs/architecture.md`.
- [x] Foundation committed: archive, palette (`js/core/theme.js`, `css/tokens.css`), quaternion maths (`js/core/geomath.js`, 18 tests), vendored d3.

## Phase 1: wave 1 (parallel; each agent leaves a report in the session scratchpad)

Research (`research/`):
- [~] R-B: `research/README.md`, `00_curriculum/` (curriculum, pedagogy, standards), `01_our_planet/`, `04_land_and_life/`, `05_sun_wind_rain/`, `research/ideas.md`.
- [~] R-A: `02_moving_land/`, `03_shaky_ground/` (eli5, facts, links, activities, misconceptions; safety, datasets, ideas).
- Note: both research agents were blocked on a web-tool permission prompt; see the status line at the bottom.

Data:
- [~] D1: `tools/build_land.js`, `js/data/land.js`: 7 continents, 10 plates, countries, sea ice, ocean areas, label points; tests.
- [~] D3: `js/data/features.js`: landmarks, rivers, volcanoes, quakes, plate boundaries; tests and a preview page.
- [~] D4: `tools/build_biomes.js`, `js/data/biomes.js`: 7 biome shapes from the Köppen grid, licence check; tests.

Engine and shell:
- [~] G1: `js/globe/globe.js`, `layers.js`: orthographic vector globe; drag, inertia, pinch, wheel, double tap; flyTo; layers (ocean, graticule, land, countries, seaIce, biomes, labels, pins, lines, dots, sunlight); pick; plate poses; tests and a demo page.
- [~] X1: `js/sim/crosssection.js`: slice-of-Earth toy with bump, dive, pull, slide, rain; gentle mode; tests and a demo page.
- [~] U1: `index.html`, `css/app.css`, `js/app.js`, `js/ui/*`, core services (store, settings, log, audio, speech, notes with Family sign-in), the ⚙️ drawer, dock, guide card, lesson runner, passport, go-further gate, placeholder worlds; tests.

Orchestrator review of wave 1 (me, before wave 2):
- [ ] Read each report; run each agent's tests; open each screenshot set; reject or send back what is ugly or wrong.
- [ ] Commit and push wave 1 (agents do not commit).

## Phase 2: wave 2 (needs wave 1 data and engine)

- [~] D2 (started early, fits against D1's plates when they land): `tools/build_drift.js`, `js/data/drift.js`: 5 stages (about 250, 180, 100, 66 Ma, today), poses per plate, `poseAt(age)`, overlap metrics (only India and Asia may overlap).
- [ ] W1 Our Planet (`js/worlds/planet.js`, `js/data/lessons/planet.js`, tests). Steps: spin it; tap a continent (card with colour, animal, one fact); find them all (7 rounds, tap the named one); five oceans; poles (Arctic ice floats on the sea, Antarctica is land under ice); zoom in to a continent to see countries and landmarks. Fixes: tappable South America, poles, zoom.
- [ ] W2 Moving Land: look (South America and Africa fit); close the Atlantic; the time machine slider through five stops with "about N million years ago"; speed ("as fast as fingernails grow"); India meets Asia (Himalayas); a fit-the-pieces puzzle.
- [ ] W3 Shaky Ground: plates are cracked pieces (edges on the globe); the slice toy in four modes (mountain, volcano, new sea floor, earthquake with a shake-o-meter); Ring of Fire (quakes and volcanoes line up on edges); stay safe (Drop, Cover, Hold On).
- [ ] W4 Land & Life: biome patches; tap a patch to meet it (what grows, what lives there); mountains and flat land; woods and jungle; "who lives here?" match game with animals.
- [ ] W5 Sun, Wind & Rain: sunlight rays (straight at the equator, slanted at the poles); move the sun north and south (seasons); hot and cold places; wind brings rain; mountain rain shadow with the toy ('rain' mode); where deserts and jungles are, with the biome layer.
- [ ] C1 content and reading-level review of every child-facing line: at most 14 words, present tense, "about" dates, no scary framing, every fact traced to `research/`, every link from `links.md`.

## Phase 3: quality

- [ ] QA-visual: all five worlds at 1180×820, 768×1024 and 390×844; every step; screenshots reviewed.
- [ ] QA-touch: CDP touch tests for drag, pinch, tap, double tap, hold gate, toy dragging.
- [ ] QA-a11y: keyboard, focus rings, labels, contrast ratios, reduced motion, read-aloud.
- [ ] QA-offline: open from `file://` with all network blocked; zero requests to other hosts; zero console errors.
- [ ] QA-perf: average frame times (globe at zoom 1 and 4, toy), page weight, load time.
- [ ] QA-links: every go-further URL appears in `research/*/links.md` and (where reachable) answers.
- [ ] Fix pass for everything above, then a final full run of every test.

## Phase 4: docs and close-out

- [x] `THIRD-PARTY.md` (draft; finish after D1 and D4).
- [~] `convo/convo v0.3.md`: all my questions in one new file (sections 7 and 8 get filled in last).
- [ ] `schematic.md`: new "Worlds" top section; old rounds kept as history.
- [ ] `CLAUDE.md`: how to run, structure, tests, research and archive pointers.
- [ ] `tools/README.md`: how each data file is generated.
- [ ] `research/README.md`: index and reading order (R-B writes it; I update at the end).
- [ ] Commit and push on `claude/loving-ride-xt8go5`; open a draft pull request; watch it.
- [ ] Final report to Jimmy: what is built, what was verified and how, what was not, what I need from him.

## Parked or later (not in this MVP)

- [-] Rodinia and earlier stops: no licence-checked reconstruction. See convo question 21.
- [-] Moon-forming impact, ice ages, eruptions as stand-alone animations (convo v0.2 Q9): parked until the five worlds are used.
- [-] Cities, human history, countries over time, random worlds: in `archive/`; see convo question 2.
- [-] A named mascot with drawn art: convo question 8.
- [-] Printables and take-home activities: ideas live in `research/*/activities.md`.
- [-] Real iPad testing: only Jimmy can do this; notes go to ⚙️ → Notes for improvement.

## Open items carried over

- [ ] No `LICENSE` file exists although `schematic.md` round 7 says there is one (convo question 18).
- [ ] The Index repo's tracker and the home tile are not updated (convo question 23).
- [ ] Notes 3 and 6 in `fc_notes` stay open until Jimmy says to mark them done (convo question 22).

## Status line

2026-12-12: all five worlds built and pushed; tests pass except globe pole-ink and frame-time checks. Remaining: content review, a11y/offline QA, link check, globe centre offset.

## Round 9 (from Jimmy's answers to convo v0.3, 2026-12-12)

- [x] LICENSE: GPL-3.0 (keep all); THIRD-PARTY.md updated
- [x] fc_notes: both open notes marked done (read back)
- [x] Note for the Index follow-up: `docs/note-for-index-reaper.md`
- [x] Hosts list for approval: `research/hosts_to_allow.md`
- [ ] Earth-systems research and model spec (winds, currents, El Niño, terrain, sun distance, moon, living things) in `research/06_earth_systems/`; replaces Köppen data with our own procedural climate (also fixes the licence doubt)
- [ ] Ice ages, eruptions, Moon impact, Rodinia: animate as stops on Our Planet / the time machine (not extra worlds)
- [ ] Atlantic growth figure: research and make card and drawing agree
- [ ] Source or trim common-knowledge facts on cards
- [ ] Cities when zoomed past a level
- Later (Jimmy said later): questions 8 to 11, 24
