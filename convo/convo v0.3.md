# Felix Continents — convo v0.3

**Date:** 2026-12-11
**Asked by:** Claude · **Answers:** Jimmy, inline after each `A:` (leave `A:` empty to take my proposal)
**Status:** DRAFT, being finished as the build ends (sections 7 and 8 are filled in last).

This round is a rebuild (round 8). You asked for a calmer, more exploratory early-geography class made of **worlds** instead of versions, with a research folder and a curriculum, scaffolded lessons ("seeds") that point to other people's articles, diagrams and videos, and a solid MVP. Nothing below blocks the build: I went with my proposals so the work could go on. Each one is easy to change. Answer when you can.

## 0. What I understood (please correct me)

Your message came through voice dictation, so some words were unclear. This is how I read it:

- "the earlier [ages]" → young children, about 5 to 8 years old (see question 3).
- "worlds, not versions" → five worlds, always visible at the bottom of the screen (question 1).
- "Google Maps and Apple Maps can be overwhelming" → one globe, few words, few buttons, and each world shows only what its lesson needs.
- "continents drift; earthquakes; mountains; more gases; flatlands and woods; how climate works" → worlds 2 to 5. "More gases" I could not make out (question 4).
- "a research folder, and inside it a curriculum" → `research/` (read `research/README.md` first).
- "seeds, then articles, blogs, diagrams, YouTube from others" → each lesson ends with "go further" links behind a grown-up press-and-hold.
- "headless shots, review what you built" → done; every part was checked in screenshots at iPad landscape, iPad portrait and phone sizes.

## 1. Scope and shape

1. **The five worlds.** 🌍 Our Planet, 🧩 Moving Land, 🌋 Shaky Ground, 🌲 Land & Life, ☀️ Sun, Wind & Rain. Each is a short guided lesson (4 to 6 steps) plus free exploring. **Proposal:** keep these names and this order. Anything to rename, add or drop?
   A:
2. **The old V1 to V5 pages.** They are kept in `archive/` and linked from ⚙️ → "Old versions", marked "not part of the lessons". V3 (peoples), V4 (countries over time) and V5 (random worlds) do not fit an early geography class. **Proposal:** keep them archived for now. After Felix has used the five worlds, decide: delete, or make "People and Places" a sixth world later. Which?
   A:
3. **Who it is for.** I designed for about 5 to 8 years old: a grown-up reads along at 5, the child reads alone by 8. Guide lines are at most 14 words and every line has a 🔊 read-aloud button. **Proposal:** keep. Is that the right age band? (I did not put Felix's age anywhere in the repo.)
   A:
4. **"More gases".** I could not tell what you meant. **Proposal:** I treated it as volcanoes, so steam and ash puffs rise from the volcano in the Shaky Ground toy. Did you mean something else (geysers and hot springs, the air and the atmosphere, greenhouse gases)? Greenhouse gases are out of scope for this age; the air belongs in world 5.
   A:
5. **"Flatlands and woods".** **Proposal:** in Land & Life they are coloured patches from a real climate map: ice, tundra, northern pine forest, forest, jungle (rainforest), grassland (flat, open land) and desert; mountains are pins you can tap. Is that what you pictured?
   A:

## 2. Teaching

6. **The "seed" model.** One idea, one sentence, one thing to do per step; at the end a stamp and a "go further" sheet. We do not try to be the expert: the research folder lists good sources, and the sheet links to them. **Proposal:** keep.
   A:
7. **Outside links.** They sit behind a press-and-hold button (1.5 s) so a small finger cannot leave the app by accident, and open in a new tab. **Proposal:** prefer science agencies, museums, public broadcasters and teacher sites; YouTube only for channels you name. Which sources or channels do you trust, and which should never appear? (Every link in the app comes from `research/*/links.md` and carries a checked date and a status there. Read the status before you trust a link.)
   A:
7b. **Checking the links.** This cloud session can only open Wikipedia and a handful of other hosts; USGS, NASA, NOAA and most museum sites do not resolve here. So the research agents found links by web search but could not open them: in `research/*/links.md` those are marked "search" (seen in search results) and only Wikipedia pages are "fetched". I did not change the network settings (that is your decision). **Proposal:** before Felix uses the go-further sheets, either open each link once yourself, or add the research hosts (usgs.gov, nasa.gov, noaa.gov, nationalgeographic.com, bbc.co.uk, pbs.org and the like) to this environment's allowed hosts in Settings so a later session can open and verify every link. Which?
   A:
8. **The guide.** A 🧭 compass and a speech card at the top left. **Proposal:** keep the compass. A named character (an animal guide, say) would need drawn art; art inspiration only from historical artists and traditions. Do you want one later?
   A:
9. **Sound and reading aloud.** **Proposal:** sound on (soft pops and chimes made in the browser, no sound files), read-aloud off until the 🔊 button is pressed, using the device's own voice, **Gentle mode on** by default (softer shakes, quieter rumbles). All of these are switches in ⚙️. Right defaults?
   A:
10. **Earthquake safety.** Shaky Ground ends with "Drop, Cover, Hold On" in the plainest words, from public safety agencies (named in `research/03_shaky_ground/safety.md`). No casualty numbers, nothing scary, no real event stories. **Proposal:** keep. Anything to add or remove?
    A:
11. **Rewards.** A passport with one ⭐ stamp per finished world, shown top right as "n/5". No scores, no timers, no losing. **Proposal:** keep. Or would you rather have no rewards?
    A:
12. **Language.** English only. **Proposal:** keep; if you want the continents' names in a second language later, it is a small addition.
    A:

## 3. Look and feel

13. **A flat, crisp globe.** The 3-D lit ball is gone. The new globe is drawn as sharp shapes, so it stays crisp when you zoom in, has no strange rings at the poles, and every continent has a bold outline and a friendly colour and animal. A soft shine and a shadow keep it looking like a toy globe. **Proposal:** keep. (Reverse: bring back the shaded 3-D ball; it costs the polar fix.)
    A:
14. **Layout.** Guide card top-left, zoom buttons (＋, −, 🌍) on the right, the five world buttons along the bottom, ⚙️ lower right as in every app. **Proposal:** keep. I could only test in a headless browser, not on a real iPad. Please try it on the iPad and drop anything odd into ⚙️ → Notes for improvement.
    A:
15. **Zooming in (your note about looking at a continent in more detail).** Pinch, double-tap, mouse wheel and the ＋ − buttons all work; tapping a continent flies in. Country borders appear when you are zoomed in, and landmark pins appear by level of zoom. **Proposal:** keep. Do you want cities too (more clutter)?
    A:

## 4. Data, accuracy and licences

16. **Engine change (my decision).** I replaced three.js with a flat vector globe made with d3-geo on a 2-D canvas. Reasons: the old globe wrapped a flat picture around a ball, which caused the black rings and the hole at the poles; zoom was blurry; and tapping could not tell South America from North America. The new one picks exactly what is under the finger, zooms crisply, needs no network, and can be tested without a graphics card. **Proposal:** keep.
    A:
17. **Why South America could not be tapped (your note).** The map joins the Americas at Panama and Africa to Asia at Suez, and the old code treated each joined landmass as one plate. So tapping South America said North America, and Africa moved with Eurasia. Fixed at the root: every country now belongs to its own continent and plate, and Panama and Suez are cut properly. Nothing for you to answer; this is so you know it was not a small bug.
    A: (no answer needed)
18. **This repo has no `LICENSE` file.** `schematic.md` (round 7) says the repo is GPL-3.0 and that `LICENSE` and `THIRD-PARTY.md` exist; neither was ever committed. The old V3 and V4 pages use a GPL-3.0 dataset (`archive/js/history_geo.js`, about 2.6 MB). I did not choose a licence for you. I wrote `THIRD-PARTY.md` listing what is used. **Options:** (a) add a GPL-3.0 `LICENSE` for the repo; (b) delete the GPL dataset with the old V3 and V4 pages and choose a permissive licence for our own code (MIT, say); (c) leave it open. **Proposal:** (b) if you drop V3 and V4 (question 2); otherwise (a). Which?
    A:
19. **Biome data licence.** The land-and-life colours come from a real Köppen–Geiger climate grid (via the npm package `koppen-climate-lookup`, ISC). The upstream dataset's terms are not fully clear to me. **Proposal:** keep it, show the citation in ⚙️ → About, and if the terms turn out to forbid copying, replace it with a simpler hand-made latitude model. See the header of `js/data/biomes.js` for what the check found.
    A:
20. **How exact is the time machine?** Drift uses rigid plates turned by published approximate positions at five moments (about 250, 180, 100 and 66 million years ago, and today), smoothly in between, with "about" on every date. Nothing is bent or stretched, so shapes overlap only where continents really collide (India and Asia). A research-grade reconstruction needs a large dataset I cannot download here. **Proposal:** good enough for a child and labelled "simplified"; revisit if you want more stops. OK?
    A:
21. **Parked.** Rodinia (no licence-checked source), the Moon-forming impact, ice ages and eruptions as stand-alone animations. **Proposal:** parked; each would be one more stop on the time machine or a sixth world. Tell me which you want first.
    A:

## 5. Your saved notes and the family database

22. **Notes in the Family database.** I read the table `fc_notes` (read only): 6 notes, 4 done, 2 open: the one about playing and moving the slider and features with dates (3), and your latest one about zooming into a continent, South America, and the Arctic and Antarctica (6). I have **not** written anything to the database. **Proposal:** once you have looked at the build, mark notes 3 and 6 done (only those two, read back after, and I tell you what I marked). Say "yes" here or mark them yourself.
    A:
23. **Home page tile.** The Index repo's tracker still lists Felix Continents as graduated with LICENSE and records open. I did not touch the Index repo. **Proposal:** you update it, or tell me to.
    A:

## 6. Things I need you to do

- Open the page on the iPad and try each world once. Tell me what is confusing, ugly or too wordy (⚙️ → Notes for improvement).
- Look at `research/README.md`. The curriculum, the facts and the links are the base for everything a child reads; correct anything you disagree with.

## 7. What I decided on your behalf

- Five worlds, not versions: Our Planet, Moving Land, Shaky Ground, Land & Life, Sun Wind & Rain. Old V1 to V5 are in `archive/`.
- New vector globe engine (question 16). No three.js, no network, works from `file://`.
- Gentle mode is on by default; links for grown-ups sit behind a 1.5 second press-and-hold; read-aloud is a button.
- "More gases" in your message was taken to mean volcano gases and steam (Shaky Ground). Tell me if you meant something else.
- Your earthquake is deliberately not named or pinned anywhere in this public repo.
- Nothing was written to the family database. Notes 3 and 6 stay open until you say.
- Lakes are not cut out of the land data; there is no separate Pacific plate; the Köppen colours are kept with licence "unclear" (question 19).
- Small extra steps: the Land, Sun and Moving worlds each end with a short "bridge" step to the next world.

## 8. What was built, what was not

Built and passing their own tests (headless Chromium, real touch at 1180x820, 768x1024, 390x844): globe engine, slice-of-the-Earth toy, app shell, land / biome / landmark / drift data, all five worlds with lessons, research folder.
Known gaps:
- Globe test: 5 of 78 checks fail (four pole-ink metric checks that screenshots do not confirm, and a software frame-time check). Real iPad speed is untested.
- Zoom buttons overlap the globe on a phone, and the tray covers the lower globe at 1180x820; needs a centre offset in the globe code.
- Fast double taps can drop the second tap.
- Moving Land: Madagascar and Red Sea fits are weak; the card says 2,500 km Atlantic growth but the drawing shows about 1,900 km (pick one). Land is coloured by plate so Europe and Asia share a colour.
- Sinai counts as Africa when tapped.
- Research links are mostly unverified ("search" status): official sites cannot be opened from my sandbox (question 7b).
- Some plant and animal facts on Land & Life cards, and the Oceania reef line, are common knowledge, not sourced from `research/`.
- Plate-boundary lines are hand-drawn (about 2 degrees error). Only the Africa to South America rotation is published; others are my fits.
- Not done: content/reading-level review (C1), accessibility and offline QA pass, link check.

More questions from the agents:
24. Should the "Safe" button in Shaky Ground stay visible all the time, or only after the last step?
25. Moving Land card says Atlantic grows about 2,500 km in 100 million years but the drawing is about 1,900 km. Which number should win?
26. Is "grows about as fast as a fingernail" fine for the ridge (about 2.5 cm a year)?
27. Biome and plant/animal cards use some common-knowledge facts. OK, or do you want each sourced?
    A:
