# 06 Earth systems: curriculum seeds

Status: draft for Jimmy, 2026-12-12. Written by R-C. Extends World 5 (Sun, Wind & Rain) and ties worlds 1 to 4 together. Ages about 5 to 8 (a design target only).

Rules kept from `../README.md`: child lines are 14 words or fewer, present tense, concrete, never scary. One idea per step. Dates and numbers are "about". Facts have IDs (`facts.md`, E-nn). Go-further links are in `links.md`.

## 1. Idea

Jimmy asked for a climate that is more dynamic and well spread out, and that follows the real land: where mountains are, wind, sea currents (El Niño maybe), and how climate shapes land and living places. Also the Sun's distance and seasons, the Moon and tides, and how people and other living things change their homes. The answer is one small model (`model_spec.md`) that the globe can show, plus a ladder of seeds that point at it.

## 2. Scaffold: three rungs

| Rung | Age (design) | Rule |
|---|---|---|
| Spark | 5 | One picture, one tap, no new word except one. |
| Link | 6 to 7 | Two things joined: "because". |
| Chain | 8 | Three things joined, and a "what if". |

Every topic below has a Spark seed. Link and Chain are optional cards that appear only after the Spark is done. Nothing is graded.

## 3. Topics, in teaching order

Columns: seed (child line), try it (one action), world it ties to, app hook (needs `FC.data.climate` from the model unless noted).

### T1 Seasons: the lean (Spark / Link)
| Rung | Seed | Try it | Ties to | Hook |
|---|---|---|---|---|
| Spark | “Earth leans. So summer and winter take turns.” | Tap the month slider; the lit patch shifts. | W5 step 1; W1 poles | `sunlight({lat})` with declination |
| Link | “When the top leans to the Sun, the top has summer.” | Move to July, then January. | W1 equator, poles | month slider drives model |
| Chain | “The bottom has winter then. Opposite ends, opposite seasons.” | Compare a place north and south. | W1 | two pins |

### T2 The Sun is far, and far does not matter (Link)
| Seed | Try it | Ties to | Hook |
|---|---|---|---|
| “The Sun is very far. Leaning, not nearness, makes seasons.” | Drag Earth round a small orbit; seasons stay put. | W5 misconception 1 | orbit toy (new) |
| “Light that is straight on is strong. Slanted light spreads thin.” | Torch beam toy (already W5 step 2). | W5 | existing |

### T3 Warm belts and wind belts (Link)
| Seed | Try it | Ties to | Hook |
|---|---|---|---|
| “Warm air rises at the middle. Wind then blows toward it.” | Show trade-wind arrows. | W5 step 3 | wind arrows layer |
| “Winds blow one way in each belt, all year.” | Tap belts; arrows pulse. | W1 equator | wind layer |
| “Wind that crosses the sea picks up water.” | Drop a cloud, follow it. | W5 step 4 | marcher demo (new) |

### T4 Mountains steer wet and dry (Chain)
| Seed | Try it | Ties to | Hook |
|---|---|---|---|
| “Wind climbs a mountain and drops its rain.” | Tap windward side, then the dry side. | W3 mountains; W5 step 5 | rain map + range pins |
| “The Andes keep the Atacama dry. The Himalaya keeps Tibet dry.” | Fly to each. | W3 plates make ranges | landmarks |
| “Mountains grew from moving plates. Climate follows the mountains.” | Show Shaky Ground range, then rain map. | W2, W3 | cross-world card |

### T5 Sea currents: rivers inside the sea (Link)
| Seed | Try it | Ties to | Hook |
|---|---|---|---|
| “Sea water travels in great loops called currents.” | Watch arrows loop in each ocean. | W1 five oceans | currents layer |
| “A warm current warms the coast it passes.” | Tap the Gulf Stream; see Europe warm. | W1 | model on/off toggle |
| “A cold current makes a cool, dry coast.” | Tap the Peru current; see the Atacama. | W4 desert | toggle |

### T6 El Niño: the Pacific changes its mind (Chain; optional card)
| Seed | Try it | Ties to | Hook |
|---|---|---|---|
| “Usually wind pushes warm water west across the Pacific.” | Watch the warm patch sit near Asia. | W1 Pacific | scenario normal |
| “Some years the wind softens and warm water slides east.” | Press El Niño; the patch moves. | W1 | scenario button |
| “Then rain moves too: wet in Peru, dry in Australia.” | Tap both places. | W4 | enso delta grid |
Tone: calm. No flood or fire pictures, no casualty numbers. Say "can change rain", never "disaster".

### T7 Near the sea or far from it (Link)
| Seed | Try it | Ties to | Hook |
|---|---|---|---|
| “The sea warms slowly and cools slowly. Coasts stay mild.” | Compare a coast and an inland spot (graph of 12 months). | W5 | climate card |
| “Far inland, summers are hot and winters are cold.” | Same two spots. | W4 | climate card |

### T8 Climate paints the land (Chain)
| Seed | Try it | Ties to | Hook |
|---|---|---|---|
| “Heat plus rain decides the plants. The map shows it.” | Turn on biomes; tap a place; see two dials (hot, wet). | W4 steps 3 to 4 | biomes from model |
| “Wet and hot: jungle. Dry and hot: desert. Cold: ice.” | Drag the "wet" dial; the colour flips. | W4 | live recolour (small demo, not whole globe) |
| “Rain, ice and wind shape rock too.” | Show a canyon, a glacier valley, dunes. | W3 | landmarks (`canyon`, dunes new) |

### T9 The Moon pulls the sea (Spark / Link)
| Rung | Seed | Try it | Ties to | Hook |
|---|---|---|---|---|
| Spark | “The Moon tugs the sea. Water rises and falls: tides.” | Slide the Moon; the beach water rises. | W1 oceans | beach cross-section (reuse `FC.CrossSection` look) |
| Link | “Most coasts have two high tides every day.” | Play a day; count highs. | W1 | day clock |
| Chain | “New and full Moon give the biggest tides.” | Spin the Moon through a month. | W1 | month clock |
Note: keep "pull" gentle; avoid the "bulge on both sides" explanation at Spark level (see misconceptions).

### T10 Living things change their home (Spark / Link)
| Seed | Try it | Ties to | Hook |
|---|---|---|---|
| “Beavers build dams. A pond grows, and new animals come.” | Tap the beaver pin; slider adds a dam. | W4 | landmark `animal` + small scene |
| “Corals build reefs. Trees make shade and soil.” | Tap pins. | W4 | landmarks |
| “Animals and plants help build their own homes.” | Match: who builds what. | W4 | match game |

### T11 People change their home too (Link / Chain)
| Seed | Try it | Ties to | Hook |
|---|---|---|---|
| “People build towns and farms. Land changes colour.” | Toggle "people" overlay on a region. | W4 biome limit | optional overlay (needs open data; see `links.md`) |
| “People can hurt a home. People can also mend it.” | Two cards: cut trees, plant trees. | W4 | cards |
| “What small thing could you do for a place?” | Pick one kind action. | all | passport stamp |
Tone: hopeful and agency-giving. No doom numbers. A grown-up card says why (see facts E-30 to E-32).

### T12 It all fits together (Chain; closing)
| Seed | Try it | Ties to | Hook |
|---|---|---|---|
| “Sun, wind, sea, mountains and life work as one team.” | A chain game: tap the next cause (Sun, wind, sea, rain, plants). | all | chain cards |

## 4. Fit with existing worlds

| Existing world | What 06 adds |
|---|---|
| 1 Our Planet | Seasons on poles and equator; Moon and tides on the five oceans; currents. |
| 2 Moving Land | Optional: in the time machine, the climate model could rerun on Pangaea (needs a rotated land mask; parked, see model_spec section 12). |
| 3 Shaky Ground | Mountains made by bumping plates now steer wind and rain. |
| 4 Land & Life | Biome layer comes from our own model instead of Köppen; terrain shaped by climate; living and human changes. |
| 5 Sun, Wind & Rain | T1 to T7 are the natural "sprouts" of this world's six steps. |

Suggested app shape: do not add a sixth world. Add a "Go deeper" tray inside World 5 and World 4 that unlocks T-cards once a world's stamp is earned. Decision for Jimmy.

## 5. Scope and sequence for a future "Earth systems" lesson

If a sixth world is wanted: T1, T3, T4, T5, T7, T8, T9, T12 (eight steps, too long for one sitting; split into two sessions: "Air and Sea" T1 T3 T4 T5 T7, and "Land, Moon and Life" T8 T9 T10 T11 T12). El Niño (T6) stays optional.

## 6. Misconceptions to watch

| Wrong idea | Say instead |
|---|---|
| Summer is when Earth is nearer the Sun. | Earth is nearest in early January, in northern winter. The lean makes seasons. |
| The Moon pulls only the water facing it. | Water rises on both sides; keep this for later. At Spark say "the Moon tugs the sea". |
| Tides are waves. | Tides are the whole sea slowly rising and falling. |
| El Niño is a storm. | It is a warm patch of water that moves, and it changes where rain falls. |
| Mountains make rain. | Mountains make wind climb, and climbing air drops rain on one side. |
| Only people change the Earth. | Beavers, corals and trees do too; people change it a lot. |

## 7. Choices for Jimmy

1. Sixth world or "Go deeper" trays (recommended: trays).
2. Keep El Niño in V1 as an optional card, or park it.
3. Accept a model that is "good enough and ours" (spec section 11 lists known errors), or add measured data later (see `links.md`, section C).
4. Human-impact overlay: skip for V1 unless an open dataset is verified.
