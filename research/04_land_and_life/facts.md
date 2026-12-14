# Land & Life: facts and the Köppen to biome mapping

Status: **fetched** = I opened the page (only Wikipedia could be opened). **search** = seen in search results, not opened. Date checked 2026-12-11.

## A. Facts

| ID | Claim | Number | Source URL | Status | Note |
|---|---|---|---|---|---|
| L-01 | Köppen class letters: A tropical, B dry, C mild, D cold-winter (continental), E polar | 5 groups | https://en.wikipedia.org/wiki/K%C3%B6ppen_climate_classification | fetched | Beck et al. describe five main classes and 30 sub-types (search: https://pmc.ncbi.nlm.nih.gov/articles/PMC6207062). |
| L-02 | Group A: every month averages 18 C or more | 18 C | same Wikipedia URL | fetched | |
| L-03 | Af (rainforest): every month has at least 60 mm of rain | 60 mm | same | fetched | |
| L-04 | Am (monsoon): driest month under 60 mm but at least 100 minus annual rain divided by 25 | formula | same | fetched | |
| L-05 | Aw/As (savanna): driest month under 60 mm and below the Am line | formula | same | fetched | As = dry season in the high-sun months. |
| L-06 | Group B dry: BW (desert) if annual rain is under half the threshold; BS (steppe) if between half and all of it; h = yearly mean above 18 C, k = below | threshold = 20 x mean temp (+280, +140 or +0) | same | fetched | |
| L-07 | Group C: coldest month between 0 (or -3) and 18 C, warmest above 10 C | 0 to 18 C | same | fetched | |
| L-08 | Group D: coldest month below 0 (or -3) C, warmest above 10 C | below 0 C | same | fetched | |
| L-09 | Third letters: a warmest month above 22 C; b all months below 22 C with at least 4 months above 10 C; c only 1 to 3 months above 10 C; d coldest below -38 C | 22, 10, 4, -38 | same | fetched | |
| L-10 | Second letters: f no dry season; s dry summer; w dry winter | n/a | same | fetched | |
| L-11 | ET tundra: warmest month between 0 and 10 C | 0 to 10 C | same | fetched | Page links ET to the tree line. |
| L-12 | EF ice cap: all 12 months below 0 C; Antarctica and inner Greenland | below 0 C | same | fetched | |
| L-13 | Köppen was a botanist; first published 1884, modified 1918 and 1936; Geiger changed it in 1954 and 1961 | 1884 | same | fetched | The page links Af to rainforest, Aw to savanna, BW to desert, BS to steppe, Dfc to boreal forest. |
| L-14 | Beck et al. (2018) give 1 km Köppen maps for 1980 to 2016, freely downloadable; the NOAA record lists the rights as "CC BY" | 1 km | https://pmc.ncbi.nlm.nih.gov/articles/PMC6207062 ; https://figshare.com/articles/dataset/Present_and_future_K_ppen-Geiger_climate_classification_maps_at_1-km_resolution/6396959 ; https://repository.library.noaa.gov/view/noaa/24183 | search | Exact licence version not confirmed. A later check is needed before use. |
| L-15 | The app's builder reads a 0.5 degree Köppen grid for 1986 to 2010 (Kottek et al. 2006, Rubel et al. 2017) from an npm package; the upstream licence is "unclear" | 92,416 land cells | /home/user/Felix-Continents/tools/build_biomes.js (header) | fetched (local file) | Flag for the owner: the licence is undecided. |
| L-16 | Deserts get about 10 inches (25 cm) of rain a year or less | 10 in | https://education.nationalgeographic.org/resource/deserts/ | search | Snippet attributes the 10-inch line to NASA; wording to check. |
| L-17 | Only about 20 percent of desert land is sand; much is rock, gravel or hard soil | about 20 percent | https://education.nationalgeographic.org/resource/deserts/ | search | Sources differ on what the 20 percent is a share of. |
| L-18 | Antarctica is a cold desert: about 98 percent ice and 2 percent bare rock | 98 / 2 | https://interestingengineering.com/culture/10-largest-deserts-world-antarctica-sahara | search | Secondary source. |
| L-19 | "Jungle" is not a precise scientific term; it describes rainforest with dense undergrowth | n/a | https://www.discoverwildlife.com/trees/jungle-rainforest-difference | search | |
| L-20 | Most rainforests have four layers: emergent, canopy, understory, forest floor | 4 | https://www.timeforkids.com/g2/jungle-layers/ | search | |
| L-21 | Tundra: low plants (lichens, mosses, grasses); reindeer | n/a | https://kids.britannica.com/kids/article/biome/403913 | search | Summary of kid sources; counts of biomes vary from 5 to 20, kid sites use 7 or 8. |
| L-22 | Taiga is a conifer forest south of the tundra, the largest land biome | n/a | https://education.nationalgeographic.org/resource/five-major-types-biomes/ | search | "Largest" appears in a kid-site summary; check. |
| L-23 | Temperate forest: four seasons; oak, maple, deer, bears, squirrels, owls | n/a | https://kids.nceas.ucsb.edu/biomes/ | search | |
| L-24 | Grassland: enough rain for grass, too little for forest; savanna is hot all year | n/a | https://kids.nceas.ucsb.edu/biomes/ | search | |
| L-25 | Mount Kilimanjaro is 5,895 m high (a snowy mountain near the equator) | 5,895 m | https://en.wikipedia.org/wiki/Mount_Kilimanjaro | fetched | |
| L-26 | The Grand Canyon took about six million years to carve | 6 million years | https://education.nationalgeographic.org/resource/landform/ | search | Snippet only. |

## B. Köppen class to kid biome mapping (for D4 / `FC.data.biomes`)

Meanings and thresholds: L-01 to L-13 (Wikipedia, fetched). Biome order and ids: `ice, tundra, taiga, forest, rainforest, grass, desert`. Kid names: ice, cold tundra, cold woods, woods, jungle, grassy flatlands, desert.

**This table agrees with `tools/build_biomes.js` (read-only; checked 2026-12-12), class by class, including its three special rules.** I found no difference in the class table.

| Köppen | Plain meaning (Wikipedia) | Kid biome | Reason |
|---|---|---|---|
| EF | Ice cap: every month below 0 C | ice | Ice does not melt; Antarctica, inner Greenland, glacier tops. |
| ET | Tundra: warmest month 0 to 10 C | cold tundra | Too cold for trees. High mountain plateaus also land here, which is honest: high and cold, no trees. |
| Dfc, Dfd, Dwc, Dwd, Dsc, Dsd | Subarctic: only 1 to 3 months above 10 C; "d" is below -38 C | cold woods | Northern conifer woods (taiga); Wikipedia ties Dfc to boreal forest. |
| Cfc, Csc, Cwc | Cool-summer mild: only 1 to 3 months above 10 C | cold woods | Sit at the tree line like the D "c" classes (D4's improvement). Iceland and some islands are treeless: honest limit. |
| Dfa, Dfb, Dwa, Dwb, Dsa, Dsb | Cold winters, warm to hot summers (4+ months above 10 C) | woods | Broadleaf and mixed woods. The US Midwest prairie and some steppe land here: honest limit. |
| Cfa, Cfb, Cwa, Cwb | Mild winters, wet all year or dry winter | woods | They can grow woods. Some highland and grassy parts differ: honest limit. |
| Csa, Csb | Mild, dry summer ("Mediterranean") | woods | Closest of the seven; the real cover is scrub and open woods: honest limit. |
| Af, Am | Rainforest; monsoon (wet most of the year) | jungle | Warm and very wet all year or most of it. |
| Aw, As | Savanna: warm all year with a dry season | grassy flatlands | Grass with scattered trees. |
| BSh, BSk | Semi-arid steppe | grassy flatlands | Some rain: grass, not forest, not desert. |
| BWh, BWk | Desert (hot or cold) | desert | Very little rain; includes cold deserts. |

**Special rules (all in D4's script):**
1. A dry (B) cell poleward of 60 degrees becomes cold tundra (in practice Alaska's North Slope: "cold steppe" in Köppen, tundra to a child).
2. South of 79 S, empty cells (ice shelves) become ice.
3. Lakes and inland seas are filled and the polygons are clipped to land.

**Honest limits (say them on the About card).** This is climate, not land cover: farms, towns and mountains are not shown. Köppen classes describe usual weather, so the edges are blurry, and any one place may differ. Mountains are pins, not a colour.

**Flagged for the owner.** (1) D4's grid is Kottek/Rubel 1986 to 2010 and its licence status is "unclear" (L-15). Beck et al. 2018 (L-14) offers a 1 km grid whose rights are listed as "CC BY" in one catalogue; the exact licence needs checking before a switch. (2) Wikipedia's page does not print the publication years of Peel or Beck, so I cite them only from search.

## C. Sources for the plants, animals and places on the Land & Life cards (added 2026-12-12 by W4)

All rows: **fetched** = I opened the Wikipedia page and read the quoted sentence (the page was read only up to its first 100,000 characters). Wikipedia is the only host that opens from the build environment.

| ID | Claim used on a card | Quote or finding | Source URL | Status |
|---|---|---|---|---|
| L-27 | Cold woods have pine trees | "The forests of the taiga are largely coniferous, dominated by larch, spruce, fir and pine." | https://en.wikipedia.org/wiki/Taiga | fetched |
| L-28 | Bears and wolves live in cold woods | "Brown bears are among the largest and most widespread taiga omnivores." Wolves appear only in a list of predators (timber wolves, Mongolian wolves). | https://en.wikipedia.org/wiki/Taiga | fetched (wolves: list entry only) |
| L-29 | Tundra has moss and lichen; reindeer live there | "low-growing plants such as moss" (heath and lichen follow); "reindeer lichen" is listed; "Notable animals include reindeer (caribou)". | https://en.wikipedia.org/wiki/Tundra | fetched |
| L-30 | Jungle has tall trees and vines; monkeys and parrots live there | Canopy trees "typically 30-45 m in height"; "large woody vines which climb into the trees"; spider monkey, king colobus; grey parrot and scarlet macaw in the canopy. | https://en.wikipedia.org/wiki/Tropical_rainforest | fetched |
| L-31 | Flatlands have grass and a few trees; bison and zebras live on grasslands | "Grasses and scattered trees are common"; temperate grasslands: "large herbivores such as bison, gazelles, zebras, rhinoceroses, and wild horses". | https://en.wikipedia.org/wiki/Grassland | fetched |
| L-32 | Deserts have cactus and shrubs | "Cacti are present in both North and South America"; "Most shrubs have spiny leaves" (cold deserts). Camels: the page only mentions caravans of camels on Sahara trade routes, so the card names the camel from eli5 idea 6 only. Lizards: only a passing mention, so lizards are NOT on the card. | https://en.wikipedia.org/wiki/Desert | fetched |
| L-33 | Polar bears live in the north | "native to the Arctic and nearby areas". | https://en.wikipedia.org/wiki/Polar_bear | fetched |
| L-34 | Penguins live in the south, none in the Arctic | "live almost exclusively in the Southern Hemisphere"; "there are no penguins found in the Arctic". The page does not say "Antarctica only"; the card says penguins and the match game uses the ice colour in the south (Antarctica). | https://en.wikipedia.org/wiki/Penguin | fetched |
| L-35 | Great Barrier Reef is a huge reef near Australia (Oceania card line "A great reef grows nearby") | "located in the Coral Sea, off the coast of Queensland, Australia"; "stretching for over 2,300 kilometres"; "More than 1,500 fish species live on the reef, including the clownfish". "Colourful" is only in a photo caption about corals. | https://en.wikipedia.org/wiki/Great_Barrier_Reef | fetched |
| L-36 | Plant a seed (P3, 2026-12-13): each biome gets the plant its card already names: ice none (L-12: every month below 0 C), tundra moss (L-29), cold woods pine (L-27), woods oak (L-23; shown only in Europe, Asia and North America, otherwise "a tree"), jungle tall trees with vines (L-30), flatlands grass with a few trees (L-31), desert cactus (L-32: "Cacti are present in both North and South America"; shown only there, otherwise "a tough shrub", L-32 shrubs) | no new fact | rows L-12, L-23, L-27, L-29 to L-32 | as in those rows | No plant is added that is not on a card. The land mask and the place type come from FC.data.climate (our own model, CC0). The jungle uses the 🌴 emoji as the app's jungle symbol, not as a claim about palms. |

Still only "search" status (not opened): oak, maple, deer, owls for the Woods card come from L-23 (kids.nceas.ucsb.edu/biomes/). Weather one-liners are paraphrases of L-02 to L-11 and L-23.
Note for the owner: js/data/features.js says the reef is "full of colourful fish"; the sourced wording is "more than 1,500 fish species" (L-35). The planet lesson line "A great reef grows nearby" is supported as written, so I did not change js/data/lessons/planet.js.

| L-37 | Guess first before Plant a seed (G2, 2026-12-14): "What grows in the place you tapped?" with three plants; the answer is the plant seedAt() picks for that place | no new fact | rows L-36, L-23, L-27, L-29 to L-32 | as in those rows | The two wrong plants come from other biomes already on cards. |
