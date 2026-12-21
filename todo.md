# Felix Continents — to-do

Started 2026-12-11. Refreshed 2026-12-21 (round 10). `[x]` done and checked, `[~]` in progress, `[ ]` not started, `[-]` parked or dropped (with the reason).
Questions for Jimmy are in `convo/` (latest: v0.5, answered). Design: `schematic.md` (Round 8 on top). Contract: `docs/architecture.md`. Curriculum and facts: `research/`.

## What exists (all merged to `main`)

- [x] Five worlds with lessons: Our Planet, Moving Land, Shaky Ground, Land & Life, Sun Wind & Rain (PRs #1 to #5).
- [x] Vector globe engine (Canvas 2D, d3-geo), exact tap picking, zoom, shake-the-ground slice toy, app shell, passport, read-aloud, Gentle mode.
- [x] Data: land and plates, landmarks and plate edges, drift poses, own procedural climate model (CC0), 65 cities, ocean currents.
- [x] Play toys: sticker book, dig a hole, time dial, fossil bridge, volcano pressure, plant a seed, rubber duck current, guess-first in every world, ice ages, big eruptions, cities on zoom.
- [x] Research folders `00` to `07`, link status, hosts list, content review and lint test.
- [x] GPL-3.0 `LICENSE`, `THIRD-PARTY.md`, Index-reaper note, family notes 3 and 6 marked done.

## Round 10 (now)

- [~] Shake table: build a small 3-D structure (toothpicks and marshmallows, or spaghetti and glue) and test it on a shaking table (agent S1).
- [~] Code clean-up, no behaviour change (agents K1 repo and docs, K2 tests, K3 JS code, K4 offline and accessibility QA).
- [x] This to-do list refreshed.

## Still open

- [ ] Globe polish: zoom buttons overlap the globe on phone; tray covers the lower globe at 1180x820; needs a centre offset in `js/globe`.
- [ ] Globe test: four pole-ink metric checks and a software frame-time check fail (screenshots show no problem); double-tap can drop the second tap.
- [ ] Real iPad testing (only Jimmy can do this); notes go to ⚙️ → Notes for improvement.
- [ ] Open the research links (or allow the hosts in `research/hosts_to_allow.md`): most are "not yet opened".
- [ ] Climate model: Ganges plain too dry; central Australia, Germany, Lapland, pampas a little dry; El Niño patches need a source check before children see them.
- [ ] Moving Land: Madagascar and Red Sea fits weak; north-south Atlantic opening unbalanced (1,900 vs 3,400 km).
- [ ] Jimmy's calls: delete the unused `js/data/biomes.js` (Köppen, licence unclear)? Grown-up-gated sticker reset? "Safe" button always visible in Shaky Ground? Keep the straight slider behind the dial?

## Parked (not now)

- [-] Rodinia and earlier stops: no licence-checked reconstruction.
- [-] Moon-forming impact animation.
- [-] A named mascot with drawn art (convo v0.3 question 8: later).
- [-] Shake and tilt (needs iPad permission; touch versions first).
- [-] Human history, countries over time, random worlds: in `archive/`.
- [-] Printables and take-home activities: ideas in `research/*/activities.md`.
- [-] Questions 8 to 11 and 24 of v0.3: Jimmy said later.
