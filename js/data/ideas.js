/* Felix Continents: the "Ask more" questions and the "References" lists for each world (classic script, sets FC.data.ideas).
 * Only words and addresses live here. Interactions are in js/ui/ask_more.js and js/ui/gofurther.js.
 * askMore: 3 child questions per world. Each one-line answer is taken from the matching facts.md in research (folders 01 to 05); the 'fact' field names that row (P-, F, G, L-, W-).
 * references: grown-up links per world, from the matching links.md in research (folders 01 to 05) (titles and addresses only). status 'opened' only where research/link_status.md
 * records a live check (Wikipedia, 2026-12-14); every other link is 'not yet opened'. The app never fetches these addresses.
 * Licence: the questions and answers are original text for this project; the link titles and addresses are from the research lists, and each link
 * stays on its own publisher's site. Nothing here is a copy of a third-party page. */
(function () {
  var FC = (window.FC = window.FC || {});
  FC.data = FC.data || {};
  FC.data.ideas = {
    meta: { source: 'research folders 01 to 05 (facts.md and links.md); status from research/link_status.md', licence: 'original text for this project; links only, no page copied', checked: '2026-12-14' },
    askMore: {
      "planet": [
        {
          "q": "How much of Earth is ocean?",
          "a": "About 7 out of every 10 parts of Earth is ocean.",
          "fact": "P-01"
        },
        {
          "q": "How many oceans are there?",
          "a": "Scientists name five oceans, but it is really one big sea.",
          "fact": "P-05"
        },
        {
          "q": "How long is the middle line round the Earth?",
          "a": "The equator is about 40,075 km long.",
          "fact": "P-12"
        }
      ],
      "moving": [
        {
          "q": "How fast do continents move?",
          "a": "About as fast as your fingernails grow.",
          "fact": "F1"
        },
        {
          "q": "Were all the continents joined once?",
          "a": "Yes. About 250 million years ago they were one land, Pangaea.",
          "fact": "F7"
        },
        {
          "q": "What happened next?",
          "a": "About 200 million years ago, Pangaea began to break apart.",
          "fact": "F8"
        }
      ],
      "shaky": [
        {
          "q": "How many earthquakes happen?",
          "a": "Around 55 a day, all over the world.",
          "fact": "G1"
        },
        {
          "q": "How many big plates are there?",
          "a": "Seven big plates, and 15 to 20 in all.",
          "fact": "G11"
        },
        {
          "q": "How can plates meet?",
          "a": "They can pull apart, push together, or slide past each other.",
          "fact": "G12"
        }
      ],
      "land": [
        {
          "q": "What makes a rainforest?",
          "a": "Every month gets at least 60 mm of rain.",
          "fact": "L-03"
        },
        {
          "q": "What do the letters on a climate map mean?",
          "a": "A is tropical, B is dry, C is mild, D is cold in winter, E is polar.",
          "fact": "L-01"
        },
        {
          "q": "Who made the climate letters?",
          "a": "A plant scientist named Köppen first shared them in 1884.",
          "fact": "L-13"
        }
      ],
      "weather": [
        {
          "q": "Is weather the same as climate?",
          "a": "No. Climate is the weather averaged over about 30 years.",
          "fact": "W-01"
        },
        {
          "q": "Why is it so rainy near the equator?",
          "a": "Warm air rises there, and the heaviest rain falls.",
          "fact": "W-05"
        },
        {
          "q": "Why is some land behind a mountain dry?",
          "a": "The mountain squeezes out the rain, so the far side stays dry.",
          "fact": "W-08"
        }
      ]
    },
    references: {
      "planet": [
        {
          "title": "Continents and oceans: what can we find out about the world? (unit of six lessons)",
          "source": "Oak National Academy (UK)",
          "url": "https://www.thenational.academy/pupils/programmes/geography-primary-year-1/units/continents-and-oceans-what-can-we-find-out-about-the-world/lessons",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "The world's five oceans (lesson video)",
          "source": "Oak National Academy",
          "url": "https://thenational.academy/pupils/lessons/the-worlds-five-oceans/video",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Mapping the world: locating the continents (lesson video)",
          "source": "Oak National Academy",
          "url": "https://thenational.academy/pupils/lessons/mapping-the-world-locating-the-continents/video",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Seven continents for kids (captioned video)",
          "source": "DCMP (Described and Captioned Media Program)",
          "url": "https://dcmp.org/media/24465-seven-continents-for-kids",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Which pole is colder?",
          "source": "NASA Climate Kids",
          "url": "https://science.nasa.gov/kids/earth/which-pole-is-colder/",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Hemisphere (encyclopedic entry)",
          "source": "National Geographic Education",
          "url": "https://education.nationalgeographic.org/resource/hemisphere/",
          "type": "read",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Continent (article)",
          "source": "Wikipedia",
          "url": "https://en.wikipedia.org/wiki/Continent",
          "type": "read",
          "level": "101",
          "status": "opened",
          "checked": "2026-12-14"
        },
        {
          "title": "How many oceans are there?",
          "source": "NOAA Ocean Service",
          "url": "https://oceanservice.noaa.gov/facts/howmanyoceans.html",
          "type": "read",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "The True Size Of (drag a country to compare)",
          "source": "thetruesize.com",
          "url": "https://thetruesize.com/llms.txt",
          "type": "interactive",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Seterra Geography (map quizzes)",
          "source": "Seterra via the App Store",
          "url": "https://apps.apple.com/app/seterra-geography/id1168940059",
          "type": "interactive",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Sea ice map of the Arctic Ocean",
          "source": "NSIDC",
          "url": "https://nsidc.org/arcticseaicenews/map-of-the-arctic-ocean/",
          "type": "diagram",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Investigating map projections",
          "source": "National Geographic Education",
          "url": "https://education.nationalgeographic.org/resource/investigating-map-projections/",
          "type": "diagram",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Activity: mapping the globe (orange peel)",
          "source": "Univ. of Hawaii, Exploring Our Fluid Earth",
          "url": "https://manoa.hawaii.edu/exploringourfluidearth/physical/world-ocean/locating-points-globe/activity-mapping-globe",
          "type": "make",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Middle of the Map (satsuma flattening)",
          "source": "Woodcraft Folk",
          "url": "https://woodcraft.org.uk/activity/middle-of-the-map/",
          "type": "make",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        }
      ],
      "moving": [
        {
          "title": "Pangaea (OLogy card)",
          "source": "AMNH",
          "url": "https://www.amnh.org/explore/ology/ology-cards/255-pangaea?view=modal",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Plate tectonics (Kids)",
          "source": "Britannica Kids",
          "url": "https://kids.britannica.com/students/article/plate-tectonics/276460",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Continental Drift",
          "source": "National Geographic Education",
          "url": "https://education.nationalgeographic.org/resource/continental-drift/",
          "type": "read",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Wegener's Puzzling Evidence",
          "source": "USGS",
          "url": "https://volcanoes.usgs.gov/about/edu/dynamicplanet/wegener/",
          "type": "read",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Why are continents so big? (But Why)",
          "source": "PBS",
          "url": "https://www.pbs.org/video/why-are-continents-so-big-6ajhz5",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Dinosaur Train: discoveries, continents",
          "source": "PBS",
          "url": "https://www.pbs.org/video/dinosaur-train-dinosaur-discoveries-continents",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Animated Life: Pangea",
          "source": "DCMP",
          "url": "https://dcmp.org/media/9284-animated-life-pangea",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Tectonic plates animation (channel not confirmed)",
          "source": "YouTube",
          "url": "https://www.youtube.com/watch?v=QRTO7-deNUo",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Ancient Earth globe",
          "source": "dinosaurpictures.org",
          "url": "https://dinosaurpictures.org/ancient-earth",
          "type": "interactive",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "MapMaker: Tectonic Plates",
          "source": "National Geographic Education",
          "url": "https://education.nationalgeographic.org/resource/mapmaker-tectonic-plates/",
          "type": "interactive",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Pangaea (This Dynamic Earth)",
          "source": "USGS",
          "url": "https://pubs.usgs.gov/gip/dynamic/Pangaea.html",
          "type": "diagram",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Pangea puzzle",
          "source": "Florida Museum",
          "url": "https://www.floridamuseum.ufl.edu/educators/resource/pangea-puzzle/",
          "type": "make",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Plate Tectonics Puzzle",
          "source": "AMNH",
          "url": "https://amnh.org/explore/curriculum-collections/dinosaurs-activities-and-lesson-plans/plate-tectonics-puzzle",
          "type": "make",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Wandering continents",
          "source": "Earthlearningidea",
          "url": "https://www.earthlearningidea.com/PDF/355_Wandering_continents.pdf",
          "type": "make",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Australia officially moves 1.8 metres",
          "source": "Geoscience Australia",
          "url": "https://www.ga.gov.au/news/news-archive/australia-officially-moves-1.8-metres-northeast",
          "type": "read",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        }
      ],
      "shaky": [
        {
          "title": "What Is an Earthquake?",
          "source": "NASA Space Place",
          "url": "https://spaceplace.nasa.gov/earthquakes/en/",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "What Is a Volcano?",
          "source": "NASA Space Place",
          "url": "https://spaceplace.nasa.gov/volcanoes2/en/",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Earthquakes",
          "source": "National Geographic Kids",
          "url": "https://kids.nationalgeographic.com/science/article/earthquake",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "The Science of Earthquakes",
          "source": "USGS Kids",
          "url": "https://prod-earthquake.cr.usgs.gov/learn/kids/eqscience.php",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Here for Each Other: Earthquakes",
          "source": "Sesame Workshop",
          "url": "https://sesameworkshop.org/resources/here-for-each-other-earthquakes/",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Every Kind of Volcano (channel not confirmed)",
          "source": "YouTube",
          "url": "https://www.youtube.com/watch?v=0jKoOUZ1GBM",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Why Do Volcanoes Erupt? (Explained for Kids)",
          "source": "YouTube",
          "url": "https://www.youtube.com/watch?v=jZJIaI1Ml0g",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Natural Disasters Explained for Kids",
          "source": "YouTube",
          "url": "https://www.youtube.com/watch?v=Jb2C_FeuXy0",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Elastic Rebound (video)",
          "source": "USGS",
          "url": "https://www.usgs.gov/media/videos/elastic-rebound",
          "type": "watch",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Latest Earthquakes map",
          "source": "USGS",
          "url": "https://earthquake.usgs.gov/earthquakes/map/",
          "type": "interactive",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "MapMaker: Tectonic Plates",
          "source": "National Geographic Education",
          "url": "https://education.nationalgeographic.org/resource/mapmaker-tectonic-plates/",
          "type": "interactive",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "The Ring of Fire (This Dynamic Earth)",
          "source": "USGS",
          "url": "https://pubs.usgs.gov/gip/dynamic/fire.html",
          "type": "diagram",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "The mid-ocean ridge, Spilhaus map",
          "source": "WHOI",
          "url": "https://www.whoi.edu/ocean-learning-hub/multimedia/the-mid-ocean-ridge-spilhaus-map/",
          "type": "diagram",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Table-Top Earthquakes",
          "source": "USGS",
          "url": "https://pubs.usgs.gov/of/1998/ofr-98-0767/",
          "type": "make",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Jell-O Earthquake in the Classroom",
          "source": "TeachEngineering",
          "url": "https://www.teachengineering.org/activities/cub_natdis_lesson03_activity1",
          "type": "make",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Make a Volcano",
          "source": "NASA JPL",
          "url": "https://www.jpl.nasa.gov/edu/resources/project/make-a-volcano/",
          "type": "make",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Earthquake activity, grades K to 1",
          "source": "American Red Cross",
          "url": "https://www.redcross.org/content/dam/redcross/get-help/youth/pedro-supplemental-activity-EARTHQUAKE.pdf",
          "type": "make",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        }
      ],
      "land": [
        {
          "title": "Biome (kids article)",
          "source": "Britannica Kids",
          "url": "https://kids.britannica.com/kids/article/biome/403913",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Biomes",
          "source": "NCEAS Kids (UC Santa Barbara)",
          "url": "https://kids.nceas.ucsb.edu/biomes/",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Jungle layers",
          "source": "TIME for Kids",
          "url": "https://www.timeforkids.com/g2/jungle-layers/",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Five major types of biomes",
          "source": "National Geographic Education",
          "url": "https://education.nationalgeographic.org/resource/five-major-types-biomes/",
          "type": "read",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Jungle vs rainforest: what is the difference?",
          "source": "Discover Wildlife",
          "url": "https://www.discoverwildlife.com/trees/jungle-rainforest-difference",
          "type": "read",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Köppen climate classification",
          "source": "Wikipedia",
          "url": "https://en.wikipedia.org/wiki/K%C3%B6ppen_climate_classification",
          "type": "read",
          "level": "101",
          "status": "opened",
          "checked": "2026-12-14"
        },
        {
          "title": "The Earth: what's a biome?",
          "source": "PBS LearningMedia (via WHYY)",
          "url": "https://www.pbs.org/video/the-earth-whats-a-biome-zhdd14",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Deserts: not just sand",
          "source": "PBS",
          "url": "https://www.pbs.org/video/deserts-not-just-sand-rhglju",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Biomes of the world (video links)",
          "source": "Untamed Science",
          "url": "https://untamedscience.com/biology/biomes/",
          "type": "watch",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Mission: Biomes",
          "source": "NASA Climate Kids",
          "url": "https://science.nasa.gov/kids/earth/mission-biomes/",
          "type": "interactive",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Explore biomes",
          "source": "Ask a Biologist (Arizona State Univ.)",
          "url": "https://askabiologist.asu.edu/explore/biomes",
          "type": "interactive",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "World environments facts (PDF)",
          "source": "Royal Geographical Society",
          "url": "https://www.rgs.org/media/q0ppa04e/worldenvironmentsfacts.pdf",
          "type": "diagram",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Build a rainforest",
          "source": "NASA Climate Kids",
          "url": "https://science.nasa.gov/kids/earth/mission-biomes/hobuildrainforest",
          "type": "make",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Build a desert biome",
          "source": "STEAMsational",
          "url": "https://www.steamsational.com/build-a-desert-biome/",
          "type": "make",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Present and future Köppen-Geiger maps at 1 km (paper)",
          "source": "Beck et al., Scientific Data (PMC)",
          "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC6207062",
          "type": "read",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        }
      ],
      "weather": [
        {
          "title": "Weather and climate",
          "source": "NASA Climate Kids",
          "url": "https://climatekids.nasa.gov/weather-climate",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "What causes the seasons? (for \"later\")",
          "source": "NASA Space Place",
          "url": "https://spaceplace.nasa.gov/seasons/en",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Global circulations",
          "source": "NOAA JetStream",
          "url": "https://www.noaa.gov/jetstream/global/global-circulations",
          "type": "read",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Heating imbalances",
          "source": "NASA Earth Observatory",
          "url": "https://earthobservatory.nasa.gov/features/EnergyBalance/page3.php",
          "type": "read",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Rain shadow",
          "source": "Wikipedia",
          "url": "https://en.wikipedia.org/wiki/Rain_shadow",
          "type": "read",
          "level": "101",
          "status": "opened",
          "checked": "2026-12-14"
        },
        {
          "title": "What is the difference between weather and climate? (about 3 min)",
          "source": "NASA Climate Kids",
          "url": "https://science.nasa.gov/kids/videos/video-whats-the-difference-between-weather-and-climate/",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "What's the difference between weather and climate?",
          "source": "NASA+",
          "url": "https://plus.nasa.gov/video/whats-the-difference-between-weather-and-climate",
          "type": "watch",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Rain shadow (episode)",
          "source": "EarthDate",
          "url": "https://www.earthdate.org/episodes/rain-shadow",
          "type": "watch",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Weather and climate poster (PDF)",
          "source": "NASA Climate Kids",
          "url": "https://climatekids.nasa.gov/weather-climate/weather-climate_poster.pdf",
          "type": "diagram",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "The spherical shape of the Earth",
          "source": "NASA JPL Sea Level",
          "url": "https://sealevel.jpl.nasa.gov/ocean-observation/understanding-climate/the-earth/",
          "type": "diagram",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Atmosphere altitude (interactive)",
          "source": "UCAR Center for Science Education",
          "url": "https://scied.ucar.edu/sites/default/files/interactives/atmosphere-altitude/index.html",
          "type": "interactive",
          "level": "101",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "DIY: hot equator, cold poles (PDF)",
          "source": "Lawrence Hall of Science",
          "url": "https://lawrencehallofscience.org/wp-content/uploads/2022/06/diy_ss_hot_equator_cold_poles.pdf",
          "type": "make",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Make your own rain shadow model",
          "source": "WGBH LearningMedia",
          "url": "https://lsintspl3.wgbh.org/en-us/make-your-own-rain-shadow-model",
          "type": "make",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Weather vs climate lesson (closet analogy, PDF)",
          "source": "NASA GPM",
          "url": "https://gpm.nasa.gov/education/sites/default/files/lesson_plan_files/climate-package/Weather%20vs%20Climate.ES.pdf",
          "type": "read",
          "level": "eli5",
          "status": "not yet opened",
          "checked": null
        },
        {
          "title": "Friendly Floatees (the bath toys that drifted across the sea)",
          "source": "Wikipedia",
          "url": "https://en.wikipedia.org/wiki/Friendly_Floatees",
          "type": "read",
          "level": "101",
          "status": "opened",
          "checked": "2026-12-14"
        }
      ]
    }
  };
})();
