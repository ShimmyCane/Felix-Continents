# Link status

Checked 2026-12-14 from the build sandbox. Only hosts that open here were tested: Wikipedia (all 10 return HTTP 200) and archive.org (reachable, but no archive.org links are used). Every other host is blocked from this sandbox (proxy 403), so those rows stay honestly **search**: the URL and title were seen in a search result and have not been opened. A grown-up or a later session with those hosts allowed (see `research/hosts_to_allow.md`) should open them before they go in the gate sheet. Nothing here is a claim that a non-Wikipedia link is live.

Totals: 82 unique URLs in research/*/links.md; 4 Wikipedia (live); 78 search (not opened).

**App labels (convo v0.5 q4, 2026-12-14).** Every go-further link in `js/data/lessons/*.js` and `js/ui/placeholder.js` now says `checked: 'not yet opened'`, except the 4 Wikipedia pages, which carry the real date 2026-12-14. The old label "checked: 2026-12-11" overstated what was done. The YouTube volcano video (shaky.js) is *meant* for kids, but its YouTube "Made for kids" status is unconfirmed; its note says so.

## Go-further data (js/data/lessons/*.js) against links.md

| Lesson file | Title in app | URL | In a links.md? | Title match | Status |
|---|---|---|---|---|---|
| land.js | Biome (kids article) | https://kids.britannica.com/kids/article/biome/403913 | 04_land_and_life | same | search |
| land.js | Biomes | https://kids.nceas.ucsb.edu/biomes/ | 04_land_and_life | same | search |
| land.js | Jungle layers | https://www.timeforkids.com/g2/jungle-layers/ | 04_land_and_life | same | search |
| land.js | Deserts: not just sand | https://www.pbs.org/video/deserts-not-just-sand-rhglju | 04_land_and_life | same | search |
| land.js | Build a rainforest | https://science.nasa.gov/kids/earth/mission-biomes/hobuildrainforest | 04_land_and_life | same | search |
| land.js | Jungle vs rainforest: what is the difference? | https://www.discoverwildlife.com/trees/jungle-rainforest-difference | 04_land_and_life | same | search |
| land.js | Koppen climate classification | https://en.wikipedia.org/wiki/K%C3%B6ppen_climate_classification | 04_land_and_life | differs: Köppen climate classification | live (HTTP 200, opened 2026-12-14) |
| moving.js | Pangaea (OLogy card) | https://www.amnh.org/explore/ology/ology-cards/255-pangaea?view=modal | 02_moving_land | same | search |
| moving.js | Animated Life: Pangea | https://dcmp.org/media/9284-animated-life-pangea | 02_moving_land | same | search |
| moving.js | Why are continents so big? (But Why) | https://www.pbs.org/video/why-are-continents-so-big-6ajhz5 | 02_moving_land | same | search |
| moving.js | Pangea puzzle | https://www.floridamuseum.ufl.edu/educators/resource/pangea-puzzle/ | 02_moving_land | same | search |
| moving.js | Plate tectonics (Kids) | https://kids.britannica.com/students/article/plate-tectonics/276460 | 02_moving_land | same | search |
| moving.js | Pangaea (This Dynamic Earth) | https://pubs.usgs.gov/gip/dynamic/Pangaea.html | 02_moving_land | same | search |
| moving.js | Australia officially moves 1.8 metres | https://www.ga.gov.au/news/news-archive/australia-officially-moves-1.8-metres-northeast | 02_moving_land | same | search |
| planet.js | Continents and oceans: what can we find out about the world? | https://www.thenational.academy/pupils/programmes/geography-primary-year-1/units/continents-and-oceans-what-can-we-find-out-about-the-world/lessons | 01_our_planet | differs: Continents and oceans: what can we find out about the world? (unit of six lessons) | search |
| planet.js | Seven continents for kids | https://dcmp.org/media/24465-seven-continents-for-kids | 01_our_planet | differs: Seven continents for kids (captioned video) | search |
| planet.js | The world's five oceans | https://thenational.academy/pupils/lessons/the-worlds-five-oceans/video | 01_our_planet | differs: The world's five oceans (lesson video) | search |
| planet.js | Which pole is colder? | https://science.nasa.gov/kids/earth/which-pole-is-colder/ | 01_our_planet | same | search |
| planet.js | Middle of the Map (satsuma flattening) | https://woodcraft.org.uk/activity/middle-of-the-map/ | 01_our_planet | same | search |
| planet.js | Continent | https://en.wikipedia.org/wiki/Continent | 01_our_planet | differs: Continent (article) | live (HTTP 200, opened 2026-12-14) |
| shaky.js | What Is an Earthquake? | https://spaceplace.nasa.gov/earthquakes/en/ | 03_shaky_ground | same | search |
| shaky.js | What Is a Volcano? | https://spaceplace.nasa.gov/volcanoes2/en/ | 03_shaky_ground | same | search |
| shaky.js | Earthquakes | https://kids.nationalgeographic.com/science/article/earthquake | 03_shaky_ground | same | search |
| shaky.js | Here for Each Other: Earthquakes | https://sesameworkshop.org/resources/here-for-each-other-earthquakes/ | 03_shaky_ground | same | search |
| shaky.js | Why Do Volcanoes Erupt? (Explained for Kids) | https://www.youtube.com/watch?v=jZJIaI1Ml0g | 03_shaky_ground | same | search |
| shaky.js | Make a Volcano | https://www.jpl.nasa.gov/edu/resources/project/make-a-volcano/ | 03_shaky_ground | same | search |
| shaky.js | Earthquake activity, grades K to 1 | https://www.redcross.org/content/dam/redcross/get-help/youth/pedro-supplemental-activity-EARTHQUAKE.pdf | 03_shaky_ground | same | search |
| shaky.js | The Ring of Fire | https://pubs.usgs.gov/gip/dynamic/fire.html | 03_shaky_ground | differs: The Ring of Fire (This Dynamic Earth) | search |
| weather.js | Friendly Floatees | https://en.wikipedia.org/wiki/Friendly_Floatees | 05_sun_wind_rain | differs: Friendly Floatees (the bath toys that drifted across the sea) | live (HTTP 200, opened 2026-12-14) |
| weather.js | Weather and climate | https://climatekids.nasa.gov/weather-climate | 05_sun_wind_rain | same | search |
| weather.js | What is the difference between weather and climate? | https://science.nasa.gov/kids/videos/video-whats-the-difference-between-weather-and-climate/ | 05_sun_wind_rain | differs: What is the difference between weather and climate? (about 3 min) | search |
| weather.js | DIY: hot equator, cold poles | https://lawrencehallofscience.org/wp-content/uploads/2022/06/diy_ss_hot_equator_cold_poles.pdf | 05_sun_wind_rain | differs: DIY: hot equator, cold poles (PDF) | search |
| weather.js | Weather and climate poster | https://climatekids.nasa.gov/weather-climate/weather-climate_poster.pdf | 05_sun_wind_rain | differs: Weather and climate poster (PDF) | search |
| weather.js | Rain shadow | https://en.wikipedia.org/wiki/Rain_shadow | 05_sun_wind_rain, 06_earth_systems | same | live (HTTP 200, opened 2026-12-14) |

## Every URL in research/*/links.md

| Folder | Title | Source | URL | Status here |
|---|---|---|---|---|
| 01_our_planet | Continents and oceans: what can we find out about the world? (unit of six lessons) | Oak National Academy (UK) | https://www.thenational.academy/pupils/programmes/geography-primary-year-1/units/continents-and-oceans-what-can-we-find-out-about-the-world/lessons | search |
| 01_our_planet | The world's five oceans (lesson video) | Oak National Academy | https://thenational.academy/pupils/lessons/the-worlds-five-oceans/video | search |
| 01_our_planet | Mapping the world: locating the continents (lesson video) | Oak National Academy | https://thenational.academy/pupils/lessons/mapping-the-world-locating-the-continents/video | search |
| 01_our_planet | Seven continents for kids (captioned video) | DCMP (Described and Captioned Media Program) | https://dcmp.org/media/24465-seven-continents-for-kids | search |
| 01_our_planet | Which pole is colder? | NASA Climate Kids | https://science.nasa.gov/kids/earth/which-pole-is-colder/ | search |
| 01_our_planet | Hemisphere (encyclopedic entry) | National Geographic Education | https://education.nationalgeographic.org/resource/hemisphere/ | search |
| 01_our_planet | Continent (article) | Wikipedia | https://en.wikipedia.org/wiki/Continent | live (HTTP 200, opened 2026-12-14) |
| 01_our_planet | How many oceans are there? | NOAA Ocean Service | https://oceanservice.noaa.gov/facts/howmanyoceans.html | search |
| 01_our_planet | The True Size Of (drag a country to compare) | thetruesize.com | https://thetruesize.com/llms.txt | search |
| 01_our_planet | Seterra Geography (map quizzes) | Seterra via the App Store | https://apps.apple.com/app/seterra-geography/id1168940059 | search |
| 01_our_planet | Sea ice map of the Arctic Ocean | NSIDC | https://nsidc.org/arcticseaicenews/map-of-the-arctic-ocean/ | search |
| 01_our_planet | Investigating map projections | National Geographic Education | https://education.nationalgeographic.org/resource/investigating-map-projections/ | search |
| 01_our_planet | Activity: mapping the globe (orange peel) | Univ. of Hawaii, Exploring Our Fluid Earth | https://manoa.hawaii.edu/exploringourfluidearth/physical/world-ocean/locating-points-globe/activity-mapping-globe | search |
| 01_our_planet | Middle of the Map (satsuma flattening) | Woodcraft Folk | https://woodcraft.org.uk/activity/middle-of-the-map/ | search |
| 02_moving_land | Pangaea (OLogy card) | AMNH | https://www.amnh.org/explore/ology/ology-cards/255-pangaea?view=modal | search |
| 02_moving_land | Plate tectonics (Kids) | Britannica Kids | https://kids.britannica.com/students/article/plate-tectonics/276460 | search |
| 02_moving_land | Continental Drift | National Geographic Education | https://education.nationalgeographic.org/resource/continental-drift/ | search |
| 02_moving_land | Wegener's Puzzling Evidence | USGS | https://volcanoes.usgs.gov/about/edu/dynamicplanet/wegener/ | search |
| 02_moving_land | Why are continents so big? (But Why) | PBS | https://www.pbs.org/video/why-are-continents-so-big-6ajhz5 | search |
| 02_moving_land | Dinosaur Train: discoveries, continents | PBS | https://www.pbs.org/video/dinosaur-train-dinosaur-discoveries-continents | search |
| 02_moving_land | Animated Life: Pangea | DCMP | https://dcmp.org/media/9284-animated-life-pangea | search |
| 02_moving_land | Tectonic plates animation (channel not confirmed) | YouTube | https://www.youtube.com/watch?v=QRTO7-deNUo | search |
| 02_moving_land | Ancient Earth globe | dinosaurpictures.org | https://dinosaurpictures.org/ancient-earth | search |
| 02_moving_land | MapMaker: Tectonic Plates | National Geographic Education | https://education.nationalgeographic.org/resource/mapmaker-tectonic-plates/ | search |
| 03_shaky_ground | MapMaker: Tectonic Plates | National Geographic Education | https://education.nationalgeographic.org/resource/mapmaker-tectonic-plates/ | search |
| 02_moving_land | Pangaea (This Dynamic Earth) | USGS | https://pubs.usgs.gov/gip/dynamic/Pangaea.html | search |
| 02_moving_land | Pangea puzzle | Florida Museum | https://www.floridamuseum.ufl.edu/educators/resource/pangea-puzzle/ | search |
| 02_moving_land | Plate Tectonics Puzzle | AMNH | https://amnh.org/explore/curriculum-collections/dinosaurs-activities-and-lesson-plans/plate-tectonics-puzzle | search |
| 02_moving_land | Wandering continents | Earthlearningidea | https://www.earthlearningidea.com/PDF/355_Wandering_continents.pdf | search |
| 02_moving_land | Australia officially moves 1.8 metres | Geoscience Australia | https://www.ga.gov.au/news/news-archive/australia-officially-moves-1.8-metres-northeast | search |
| 03_shaky_ground | What Is an Earthquake? | NASA Space Place | https://spaceplace.nasa.gov/earthquakes/en/ | search |
| 03_shaky_ground | What Is a Volcano? | NASA Space Place | https://spaceplace.nasa.gov/volcanoes2/en/ | search |
| 03_shaky_ground | Earthquakes | National Geographic Kids | https://kids.nationalgeographic.com/science/article/earthquake | search |
| 03_shaky_ground | The Science of Earthquakes | USGS Kids | https://prod-earthquake.cr.usgs.gov/learn/kids/eqscience.php | search |
| 03_shaky_ground | Here for Each Other: Earthquakes | Sesame Workshop | https://sesameworkshop.org/resources/here-for-each-other-earthquakes/ | search |
| 03_shaky_ground | Every Kind of Volcano (channel not confirmed) | YouTube | https://www.youtube.com/watch?v=0jKoOUZ1GBM | search |
| 03_shaky_ground | Why Do Volcanoes Erupt? (Explained for Kids) | YouTube | https://www.youtube.com/watch?v=jZJIaI1Ml0g | search |
| 03_shaky_ground | Natural Disasters Explained for Kids | YouTube | https://www.youtube.com/watch?v=Jb2C_FeuXy0 | search |
| 03_shaky_ground | Elastic Rebound (video) | USGS | https://www.usgs.gov/media/videos/elastic-rebound | search |
| 03_shaky_ground | Latest Earthquakes map | USGS | https://earthquake.usgs.gov/earthquakes/map/ | search |
| 03_shaky_ground | The Ring of Fire (This Dynamic Earth) | USGS | https://pubs.usgs.gov/gip/dynamic/fire.html | search |
| 03_shaky_ground | The mid-ocean ridge, Spilhaus map | WHOI | https://www.whoi.edu/ocean-learning-hub/multimedia/the-mid-ocean-ridge-spilhaus-map/ | search |
| 03_shaky_ground | Table-Top Earthquakes | USGS | https://pubs.usgs.gov/of/1998/ofr-98-0767/ | search |
| 03_shaky_ground | Jell-O Earthquake in the Classroom | TeachEngineering | https://www.teachengineering.org/activities/cub_natdis_lesson03_activity1 | search |
| 03_shaky_ground | Make a Volcano | NASA JPL | https://www.jpl.nasa.gov/edu/resources/project/make-a-volcano/ | search |
| 03_shaky_ground | Earthquake activity, grades K to 1 | American Red Cross | https://www.redcross.org/content/dam/redcross/get-help/youth/pedro-supplemental-activity-EARTHQUAKE.pdf | search |
| 04_land_and_life | Biome (kids article) | Britannica Kids | https://kids.britannica.com/kids/article/biome/403913 | search |
| 04_land_and_life | Biomes | NCEAS Kids (UC Santa Barbara) | https://kids.nceas.ucsb.edu/biomes/ | search |
| 04_land_and_life | Jungle layers | TIME for Kids | https://www.timeforkids.com/g2/jungle-layers/ | search |
| 04_land_and_life | Five major types of biomes | National Geographic Education | https://education.nationalgeographic.org/resource/five-major-types-biomes/ | search |
| 04_land_and_life | Jungle vs rainforest: what is the difference? | Discover Wildlife | https://www.discoverwildlife.com/trees/jungle-rainforest-difference | search |
| 04_land_and_life | Köppen climate classification | Wikipedia | https://en.wikipedia.org/wiki/K%C3%B6ppen_climate_classification | live (HTTP 200, opened 2026-12-14) |
| 04_land_and_life | The Earth: what's a biome? | PBS LearningMedia (via WHYY) | https://www.pbs.org/video/the-earth-whats-a-biome-zhdd14 | search |
| 04_land_and_life | Deserts: not just sand | PBS | https://www.pbs.org/video/deserts-not-just-sand-rhglju | search |
| 04_land_and_life | Biomes of the world (video links) | Untamed Science | https://untamedscience.com/biology/biomes/ | search |
| 04_land_and_life | Mission: Biomes | NASA Climate Kids | https://science.nasa.gov/kids/earth/mission-biomes/ | search |
| 04_land_and_life | Explore biomes | Ask a Biologist (Arizona State Univ.) | https://askabiologist.asu.edu/explore/biomes | search |
| 04_land_and_life | World environments facts (PDF) | Royal Geographical Society | https://www.rgs.org/media/q0ppa04e/worldenvironmentsfacts.pdf | search |
| 04_land_and_life | Build a rainforest | NASA Climate Kids | https://science.nasa.gov/kids/earth/mission-biomes/hobuildrainforest | search |
| 04_land_and_life | Build a desert biome | STEAMsational | https://www.steamsational.com/build-a-desert-biome/ | search |
| 04_land_and_life | Present and future Köppen-Geiger maps at 1 km (paper) | Beck et al., Scientific Data (PMC) | https://pmc.ncbi.nlm.nih.gov/articles/PMC6207062 | search |
| 05_sun_wind_rain | Weather and climate | NASA Climate Kids | https://climatekids.nasa.gov/weather-climate | search |
| 05_sun_wind_rain | What causes the seasons? (for "later") | NASA Space Place | https://spaceplace.nasa.gov/seasons/en | search |
| 06_earth_systems | What Causes the Seasons? | NASA Space Place | https://spaceplace.nasa.gov/seasons/en | search |
| 05_sun_wind_rain | Global circulations | NOAA JetStream | https://www.noaa.gov/jetstream/global/global-circulations | search |
| 05_sun_wind_rain | Heating imbalances | NASA Earth Observatory | https://earthobservatory.nasa.gov/features/EnergyBalance/page3.php | search |
| 05_sun_wind_rain | Rain shadow | Wikipedia | https://en.wikipedia.org/wiki/Rain_shadow | live (HTTP 200, opened 2026-12-14) |
| 06_earth_systems | Rain shadow | Wikipedia | https://en.wikipedia.org/wiki/Rain_shadow | live (HTTP 200, opened 2026-12-14) |
| 05_sun_wind_rain | What is the difference between weather and climate? (about 3 min) | NASA Climate Kids | https://science.nasa.gov/kids/videos/video-whats-the-difference-between-weather-and-climate/ | search |
| 05_sun_wind_rain | What's the difference between weather and climate? | NASA+ | https://plus.nasa.gov/video/whats-the-difference-between-weather-and-climate | search |
| 05_sun_wind_rain | Rain shadow (episode) | EarthDate | https://www.earthdate.org/episodes/rain-shadow | search |
| 05_sun_wind_rain | Weather and climate poster (PDF) | NASA Climate Kids | https://climatekids.nasa.gov/weather-climate/weather-climate_poster.pdf | search |
| 05_sun_wind_rain | The spherical shape of the Earth | NASA JPL Sea Level | https://sealevel.jpl.nasa.gov/ocean-observation/understanding-climate/the-earth/ | search |
| 05_sun_wind_rain | Atmosphere altitude (interactive) | UCAR Center for Science Education | https://scied.ucar.edu/sites/default/files/interactives/atmosphere-altitude/index.html | search |
| 05_sun_wind_rain | DIY: hot equator, cold poles (PDF) | Lawrence Hall of Science | https://lawrencehallofscience.org/wp-content/uploads/2022/06/diy_ss_hot_equator_cold_poles.pdf | search |
| 05_sun_wind_rain | Make your own rain shadow model | WGBH LearningMedia | https://lsintspl3.wgbh.org/en-us/make-your-own-rain-shadow-model | search |
| 05_sun_wind_rain | Weather vs climate lesson (closet analogy, PDF) | NASA GPM | https://gpm.nasa.gov/education/sites/default/files/lesson_plan_files/climate-package/Weather%20vs%20Climate.ES.pdf | search |
| 05_sun_wind_rain | Friendly Floatees (the bath toys that drifted across the sea) | Wikipedia | https://en.wikipedia.org/wiki/Friendly_Floatees | live (HTTP 200, opened 2026-12-14) |
| 06_earth_systems | All About That Tilt (flashlight and clay model) | NASA Earth Observatory Kids | https://earthobservatory.nasa.gov/blogs/eokids/all-about-that-tilt-sun-and-seasons/ | search |
| 06_earth_systems | Why does Earth have seasons? | NOAA NESDIS | https://www.nesdis.noaa.gov/about/k-12-education/understanding-our-planet/why-does-earth-have-seasons | search |
| 06_earth_systems | What is El Nino? | NOAA SciJinks | https://scijinks.gov/el-nino | search |
| 06_earth_systems | What is El Nino? (video) | NOAA SciJinks | https://scijinks.gov/what-is-el-nino-video | search |
| 06_earth_systems | Make your own El Nino (hair-dryer model) | NOAA Ocean Service | https://oceanservice.noaa.gov/education/dyw-el-nino.html | search |
| 06_earth_systems | El Nino article for kids | Frontiers for Young Minds | https://kids.frontiersin.org/articles/10.3389/frym.2023.1113556 | search |
| 06_earth_systems | Tidal Curiosities | NOAA NESDIS | https://www.nesdis.noaa.gov/about/k-12-education/oceans-coasts/tidal-curiosities | search |
