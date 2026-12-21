# Felix Continents: research folder

This folder is the research behind the five **worlds** of the app: a short guided lesson on one globe, for ages about 5 to 8 (a design target only), read-aloud friendly. Each lesson plants only the **seed** of an idea (one sentence, one thing to do) and points to other people's expertise for going further.

Public repo: first names only, no photos, no school or location details, no family events.

## The five worlds

| # | World | One idea | Folder | Written by |
|---|---|---|---|---|
| 1 | Our Planet | Seven continents, five oceans, the poles. Tap, zoom in, find them. | [01_our_planet/](01_our_planet/) | R-B |
| 2 | Moving Land | Continents drift. Fit the pieces. Time machine back to Pangaea. | [02_moving_land/](02_moving_land/) | R-A |
| 3 | Shaky Ground | Plates bump, pull apart and slide. Earthquakes, mountains, volcanoes. | [03_shaky_ground/](03_shaky_ground/) | R-A |
| 4 | Land & Life | Flatlands, mountains, woods, jungle, desert, ice. | [04_land_and_life/](04_land_and_life/) | R-B |
| 5 | Sun, Wind & Rain | Why hot, cold, wet and dry places are where they are. | [05_sun_wind_rain/](05_sun_wind_rain/) | R-B |

World ids in the code (`docs/architecture.md`): `planet`, `moving`, `shaky`, `land`, `weather`.

## Where to start

| File | What it is |
|---|---|
| [00_curriculum/curriculum.md](00_curriculum/curriculum.md) | THE curriculum: scope and sequence for all five worlds, the Find it! game spec, passport stamps, Quiz me, and choices for Jimmy. |
| [00_curriculum/pedagogy.md](00_curriculum/pedagogy.md) | Evidence-informed principles for ages 5 to 8, with sources. |
| [00_curriculum/standards.md](00_curriculum/standards.md) | How the worlds line up with NGSS, the C3 Framework (geography) and the National Geography Standards. |
| [ideas.md](ideas.md) | Parked ideas, each with a one-line cost and benefit, and risks noticed in the plan. |
| [07_play_ideas.md](07_play_ideas.md) | A menu of gestures, toys and choices for learning through play (many are built now; see `todo.md`). |
| [link_status.md](link_status.md) | Which go-further links were opened and when (82 unique URLs; only the Wikipedia ones are live-checked) and what the app labels say. |
| [hosts_to_allow.md](hosts_to_allow.md) | Exact hostnames to allow in the environment so a later session can open and verify the links. |
| [features_sources.md](features_sources.md) | Where the landmark, river and volcano facts in `js/data/features.js` come from, and the "qualified, not fully sourced" decision (convo v0.5). |
| [00_curriculum/content_review.md](00_curriculum/content_review.md) | Review of child-facing content (used with `tests/content_lint.test.js`). |

## What is in each world folder

| File | What it is |
|---|---|
| `eli5.md` | Every sub-idea at three levels. **Seed**: one sentence of at most 14 words plus one "try it" action. **Sprout**: three short steps. **Tree**: a 101 paragraph for the grown-up. Plus kid analogies. |
| `facts.md` | Table of claims: the claim, the number, the source URL, the status, a note. Some folders add data tables (see below). |
| `links.md` | Go-further links (read, watch, interactive, diagram, make, ask) with level, minutes, why it fits, status and date checked. Plus "ask a grown-up" starters. |
| `activities.md` | Six hands-on ideas with everyday materials, a safety line, and the matching app idea. |
| `misconceptions.md` | Common wrong ideas and what to say instead. |

Data tables that other agents build from:

| Table | Where | Used for |
|---|---|---|
| Pin list (28 landmarks and animals, lat/lon, one-line blurbs) | [01_our_planet/facts.md](01_our_planet/facts.md) | `FC.data.features` landmarks |
| Köppen-Geiger class to kid biome mapping | [04_land_and_life/facts.md](04_land_and_life/facts.md) | the biome kinds; the data itself now comes from our own model (`06_earth_systems/model_spec.md`), the old Köppen build is unused |

## Link-verification legend

Every URL in these files carries one of three statuses. Status date 2026-12-11; labels in the app now say 'not yet opened' except Wikipedia pages opened 2026-12-14 (see link_status.md).

| Status | Meaning |
|---|---|
| **fetched** | I opened the page and confirmed what it says. |
| **search** | The URL appeared in a web search result, with a title or snippet that confirms what the page is. I did **not** open the page. |
| **unverified** | Anything else. I try never to leave one in; if one is here it is flagged. |

**Important limit on this research.** The research session could open only Wikipedia pages (the network allows `en.wikipedia.org` and a few unrelated hosts). Official sites such as usgs.gov, nasa.gov, noaa.gov, nsidc.org and nationalgeographic.com would not load, so almost every link to them is **search**, not **fetched**. A later link check (open each link, confirm it still says what the note says, confirm it is safe for children) is needed before the go-further sheet ships. Numbers copied from a search snippet are marked **search**; where Wikipedia agreed, the note says so.

No quotes longer than 15 words. Sentences meant for children are at most 14 words, present tense, concrete and never scary.

## Folder map

```
research/
  README.md                  this file
  ideas.md                   parked ideas and risks
  00_curriculum/             curriculum.md, pedagogy.md, standards.md
  01_our_planet/             eli5, facts (+ pin list), links, activities, misconceptions
  02_moving_land/            eli5, facts, links, activities, misconceptions, ideas (R-A)
  03_shaky_ground/           the same plus datasets, safety (R-A)
  04_land_and_life/          eli5, facts (+ Köppen mapping), links, activities, misconceptions
  05_sun_wind_rain/          eli5, facts, links, activities, misconceptions
  06_earth_systems/          curriculum, facts (E-nn), links, model_spec (the climate model spec)
  07_play_ideas.md           play and gesture ideas
  link_status.md  hosts_to_allow.md  features_sources.md
  00_curriculum/content_review.md
```
Folders 02 and 03 also hold `ideas.md`; 03 also holds `datasets.md` and `safety.md`.

Folder `06_earth_systems/` (written by R-C, 2026-12-12) extends world 5 and ties worlds 1 to 4 together: `curriculum.md` (seeds), `facts.md` (facts E-nn), `links.md`, and `model_spec.md`, the spec that `tools/build_climate.js` follows.
