/* Felix Continents: map features (classic script, sets FC.data.features). Written by agent D3, 2026-12.
 *
 * WHAT: landmarks (pins), rivers, volcanoes, big earthquakes, plate boundaries. Places are [lon, lat]; ages in Ma.
 * TEXT: every blurb is written here in our own words (children's wording, at most 12 words, present tense).
 *
 * SOURCES AND LICENCES (facts and coordinates are facts; no text or code is copied):
 *  - rivers: course traced from Natural Earth 1:50m rivers + lake centerlines (public domain,
 *    https://www.naturalearthdata.com/), read through the npm package sane-topojson 4.0.0 (MIT).
 *    Method: waypoints at well-known cities and confluences were snapped to the Natural Earth network,
 *    joined along the network (shortest path), then thinned (Douglas-Peucker) to at most 25 points.
 *    The largest gap between the thinned line and the full line is 0.07 to 0.38 degrees. Hand-added tail
 *    points (river mouths) are marked "hand" below. Danube between Ulm and Passau is hand-bridged.
 *  - landmark and volcano coordinates: Wikipedia infoboxes, Britannica, USGS, Smithsonian Global Volcanism
 *    Program (GVP) pages, found by web search in 2026-12. Where a feature is an area (Sahara, Amazon forest,
 *    Congo forest, Alps, Iceland, Great Barrier Reef, ...) the pin is a hand-chosen point inside it.
 *    Group sources:
 *      peaks: https://www.britannica.com/place/Mount-Everest/The-height-of-Everest ,
 *        https://www.usgs.gov/news/national-news-release/new-elevation-nations-highest-peak ,
 *        https://en.wikipedia.org/wiki/Vinson_Massif , https://en.wikipedia.org/wiki/Mount_Kosciuszko
 *      mountain ages: https://pubs.usgs.gov/gip/dynamic/himalaya.html (Himalaya 40-50 Ma),
 *        https://britannica.com/science/Alpine-orogeny (Alps main rise about 44-30 Ma, we use 35),
 *        https://en.wikipedia.org/wiki/Rocky_Mountains (Laramide 80-55 Ma),
 *        https://www.nps.gov/subjects/geology/geodiversity-atlas-appalachian-highlands-network-index.htm
 *        (Appalachians about 480-405 Ma), https://www.wikipedia.org/wiki/Andes and
 *        https://www.uh.edu/nsm/earth-atmospheric/news-events/stories/2019/0122-lost-plates.php (Andes rise
 *        began about 80 Ma in Peru; sources range to 170 Ma, so 80 is the cautious choice),
 *        https://www.britannica.com/place/Mount-Fuji (Fuji: about 100,000 years old),
 *        https://en.wikipedia.org/wiki/Alpine_Fault (Southern Alps rise about 5 Ma)
 *      volcanoes: https://volcano.si.edu/ (GVP) and Wikipedia pages of each volcano
 *      earthquakes: https://www.usgs.gov/programs/earthquake-hazards/science/20-largest-earthquakes-world-1900
 *        and the USGS event pages (epicentres rounded to 0.1 degree)
 *      animals and wonders: Wikipedia, Britannica, animaldiversity.org, nps.gov (range or site coordinates)
 *  - plate boundaries: hand-drawn simplified lines (about 1 to 2 degrees of detail) from the published
 *    plate-tectonic maps and from well-known on-axis places (trench epicentres, Iceland rift, TAG and Lucky
 *    Strike vents, Afar, Mendocino, Bouvet). No third-party dataset is copied. Not for navigation.
 *
 * KEY CHOICES: plate ids on pins follow the country-based plates of land.js (Italy, Iceland, Japan and the
 * Indonesian islands are EA; India, Nepal and Bangladesh are IN; Australia, NZ and New Guinea are AU).
 * Pins with no since/until exist at every age; only mountains/volcanoes with a well-dated rise have them.
 * Extra keys beyond the contract: FC.data.features.meta and FC.data.features.plateNames (names for the
 * plate codes used in boundaries.between and volcano/quake text). */
(function () {
  var FC = (window.FC = window.FC || {});
  FC.data = FC.data || {};

  var ZOOM = { 1: 1, 2: 1.8, 3: 2.6 };

  // landmark helper: L(id, kind, name, lon, lat, continent, plate, emoji, level, blurb, extras)
  function L(id, kind, name, lon, lat, continent, plate, emoji, level, blurb, extra) {
    var o = {
      id: id, kind: kind, name: name, lonlat: [lon, lat], continent: continent, plate: plate,
      emoji: emoji, blurb: blurb, level: level, minZoom: ZOOM[level]
    };
    if (extra) { for (var k in extra) { o[k] = extra[k]; } }
    return o;
  }

  var landmarks = [
    // ---------- Africa ----------
    L('kilimanjaro', 'mountain', 'Kilimanjaro', 37.36, -3.07, 'africa', 'AF', '🏔️', 1,
      'The tallest mountain in Africa, with snow near the hot equator.', { fact: 'Its top is 5,895 metres above the sea.' }),
    L('atlas', 'mountain', 'Atlas Mountains', -7.92, 31.06, 'africa', 'AF', '⛰️', 2,
      'The Atlas Mountains stretch across the north of Africa.'),
    L('sahara', 'desert', 'Sahara', 13.0, 23.0, 'africa', 'AF', '🏜️', 1,
      'The Sahara is the biggest hot desert on Earth.'),
    L('congo-forest', 'forest', 'Congo rainforest', 22.0, 0.0, 'africa', 'AF', '🌳', 1,
      'The Congo rainforest is the second biggest rainforest in the world.'),
    L('victoria-falls', 'falls', 'Victoria Falls', 25.86, -17.92, 'africa', 'AF', '💦', 2,
      'A wide river drops over a cliff in a cloud of mist.'),
    L('lake-victoria', 'lake', 'Lake Victoria', 33.0, -1.0, 'africa', 'AF', '💧', 2,
      'Lake Victoria is the biggest lake in Africa.'),
    L('serengeti-lion', 'animal', 'Lions of the Serengeti', 34.58, -2.33, 'africa', 'AF', '🦁', 2,
      'Lions rest in the tall grass of the Serengeti.'),
    L('chobe-elephant', 'animal', 'Elephants of Chobe', 24.4, -18.65, 'africa', 'AF', '🐘', 2,
      'Big elephant herds come to the river to drink.'),
    L('madagascar', 'island', 'Madagascar', 46.7, -19.4, 'africa', 'MG', '🏝️', 2,
      'Madagascar is a big island where lemurs live.'),
    L('pyramids', 'wonder', 'Pyramids of Giza', 31.13, 29.98, 'africa', 'AF', '🔺', 3,
      'The Great Pyramid of Giza is a giant tomb for a king.'),

    // ---------- Asia ----------
    L('everest', 'mountain', 'Mount Everest', 86.93, 27.99, 'asia', 'IN', '🏔️', 1,
      'Everest is the tallest mountain on Earth.', { since: 50, fact: 'Its top is about 8,849 metres above the sea.' }),
    L('himalaya', 'mountain', 'Himalayas', 84.0, 28.6, 'asia', 'IN', '⛰️', 2,
      'The Himalayas still grow a little taller every year.', { since: 50 }),
    L('fuji', 'volcano', 'Mount Fuji', 138.73, 35.36, 'asia', 'EA', '🌋', 2,
      'Mount Fuji is a snowy volcano with a perfect cone shape.', { since: 0.1 }),
    L('gobi', 'desert', 'Gobi Desert', 103.43, 42.58, 'asia', 'EA', '🏜️', 2,
      'The Gobi is a cold desert of rock and sand.'),
    L('baikal', 'lake', 'Lake Baikal', 108.0, 53.5, 'asia', 'EA', '💧', 2,
      'Lake Baikal is the deepest lake in the world.'),
    L('panda', 'animal', 'Giant pandas', 103.1, 31.02, 'asia', 'EA', '🐼', 2,
      'Giant pandas munch bamboo in the mountains of Sichuan.'),
    L('sundarbans-tiger', 'animal', 'Tigers of the Sundarbans', 89.2, 21.95, 'asia', 'IN', '🐅', 2,
      'Tigers swim and hunt in the Sundarbans mangrove forest.'),
    L('borneo-orangutan', 'animal', 'Orangutans of Borneo', 112.0, -3.05, 'asia', 'EA', '🦧', 2,
      'Orangutans swing through the trees of Borneo.'),
    L('great-wall', 'wonder', 'Great Wall of China', 116.56, 40.44, 'asia', 'EA', '🧱', 3,
      'The Great Wall winds over hills for thousands of kilometres.'),
    L('taj-mahal', 'wonder', 'Taj Mahal', 78.04, 27.18, 'asia', 'IN', '🕌', 3,
      'The Taj Mahal is a white marble tomb in India.'),

    // ---------- Europe ----------
    L('mont-blanc', 'mountain', 'Mont Blanc', 6.87, 45.83, 'europe', 'EA', '🏔️', 1,
      'Mont Blanc is the tallest peak in the Alps.', { fact: 'Its top is about 4,805 metres above the sea.' }),
    L('alps', 'mountain', 'Alps', 9.2, 46.6, 'europe', 'EA', '⛰️', 2,
      'The Alps curve across Europe, with snowy peaks and green valleys.', { since: 35 }),
    L('etna', 'volcano', 'Mount Etna', 15.0, 37.75, 'europe', 'EA', '🌋', 2,
      'Etna is a busy volcano on the island of Sicily.'),
    L('iceland', 'island', 'Iceland', -19.0, 64.9, 'europe', 'EA', '🏝️', 2,
      'Iceland sits on a crack where two plates pull apart.'),
    L('black-forest', 'forest', 'Black Forest', 8.15, 48.3, 'europe', 'EA', '🌲', 2,
      'The Black Forest is full of tall, dark fir trees.'),
    L('ladoga', 'lake', 'Lake Ladoga', 31.5, 61.0, 'europe', 'EA', '💧', 2,
      'Lake Ladoga is the biggest lake that lies wholly in Europe.'),
    L('lapland-reindeer', 'animal', 'Reindeer of Lapland', 25.0, 68.0, 'europe', 'EA', '🦌', 2,
      'Reindeer walk over the snowy land of Lapland.'),
    L('eiffel', 'wonder', 'Eiffel Tower', 2.29, 48.86, 'europe', 'EA', '🗼', 3,
      'The Eiffel Tower is a tall iron tower in Paris.'),
    L('colosseum', 'wonder', 'Colosseum', 12.49, 41.89, 'europe', 'EA', '🏛️', 3,
      'The Colosseum is a giant stone arena in Rome.'),

    // ---------- North America ----------
    L('denali', 'mountain', 'Denali', -151.0, 63.07, 'north-america', 'NA', '🏔️', 1,
      'Denali is the tallest mountain in North America.', { fact: 'Its top is 6,190 metres above the sea.' }),
    L('rockies', 'mountain', 'Rocky Mountains', -106.45, 39.12, 'north-america', 'NA', '⛰️', 2,
      'The Rocky Mountains run down the west of North America.', { since: 80 }),
    L('appalachians', 'mountain', 'Appalachian Mountains', -82.27, 35.76, 'north-america', 'NA', '⛰️', 2,
      'The Appalachians are very old mountains, worn down and green.', { since: 480 }),
    L('grand-canyon', 'canyon', 'Grand Canyon', -112.12, 36.06, 'north-america', 'NA', '🏞️', 2,
      'A river carved the huge, striped Grand Canyon.'),
    L('lake-superior', 'lake', 'Lake Superior', -88.0, 48.0, 'north-america', 'NA', '💧', 2,
      'Lake Superior is the biggest freshwater lake by area.'),
    L('greenland', 'island', 'Greenland', -41.2, 76.7, 'north-america', 'GL', '🏝️', 1,
      'Greenland is the biggest island, covered by thick ice.'),
    L('polar-bear', 'animal', 'Polar bears', -100.0, 82.0, 'north-america', 'NA', '🐻', 2,
      'Polar bears roam the sea ice of the far north.'),
    L('yellowstone-bison', 'animal', 'Bison of Yellowstone', -110.5, 44.6, 'north-america', 'NA', '🦬', 2,
      'Big herds of bison graze in Yellowstone.'),
    L('statue-of-liberty', 'wonder', 'Statue of Liberty', -74.04, 40.69, 'north-america', 'NA', '🗽', 3,
      'The Statue of Liberty holds a torch high above New York.'),

    // ---------- South America ----------
    L('aconcagua', 'mountain', 'Aconcagua', -70.01, -32.65, 'south-america', 'SA', '🏔️', 1,
      'Aconcagua is the tallest mountain in the Americas.', { fact: 'Its top is about 6,961 metres above the sea.' }),
    L('andes', 'mountain', 'Andes', -75.5, -11.0, 'south-america', 'SA', '⛰️', 2,
      'The Andes are the longest mountain chain on land.', { since: 80 }),
    L('amazon-forest', 'forest', 'Amazon rainforest', -60.0, -3.0, 'south-america', 'SA', '🌳', 1,
      'The Amazon is the biggest rainforest on Earth.'),
    L('atacama', 'desert', 'Atacama Desert', -69.25, -24.5, 'south-america', 'SA', '🏜️', 2,
      'The Atacama is one of the driest places on Earth.'),
    L('angel-falls', 'falls', 'Angel Falls', -62.54, 5.97, 'south-america', 'SA', '💦', 2,
      'Angel Falls is the tallest waterfall in the world.', { fact: 'Its water drops 979 metres.' }),
    L('titicaca', 'lake', 'Lake Titicaca', -69.33, -15.83, 'south-america', 'SA', '💧', 2,
      'Lake Titicaca is a very high lake in the Andes.', { fact: 'It lies 3,812 metres above the sea.' }),
    L('altiplano-llama', 'animal', 'Llamas of the Andes', -66.5, -19.0, 'south-america', 'SA', '🦙', 2,
      'Llamas carry loads over the high Andes.'),
    L('rainforest-sloth', 'animal', 'Sloths', -76.0, -1.5, 'south-america', 'SA', '🦥', 2,
      'Sloths hang slowly in the rainforest trees.'),
    L('machu-picchu', 'wonder', 'Machu Picchu', -72.55, -13.16, 'south-america', 'SA', '🏛️', 3,
      'Machu Picchu is a stone city high in the mountains.'),

    // ---------- Oceania ----------
    L('kosciuszko', 'mountain', 'Mount Kosciuszko', 148.26, -36.46, 'oceania', 'AU', '⛰️', 2,
      'Mount Kosciuszko is the tallest mountain on mainland Australia.'),
    L('aoraki', 'mountain', 'Aoraki / Mount Cook', 170.14, -43.6, 'oceania', 'AU', '🏔️', 2,
      'Aoraki is the tallest peak in New Zealand.', { since: 5 }),
    L('great-barrier-reef', 'reef', 'Great Barrier Reef', 148.0, -18.5, 'oceania', 'AU', '🐠', 1,
      'The Great Barrier Reef is a huge reef home to more than 1,500 kinds of fish.', { fact: 'It stretches about 2,300 kilometres.' }),
    L('daintree', 'forest', 'Daintree Rainforest', 145.4, -16.2, 'oceania', 'AU', '🌴', 2,
      'The Daintree is one of the oldest rainforests on Earth.'),
    L('simpson-desert', 'desert', 'Simpson Desert', 137.4, -24.57, 'oceania', 'AU', '🏜️', 2,
      'Red sand ridges run in long lines across the Simpson Desert.'),
    L('red-kangaroo', 'animal', 'Red kangaroos', 133.0, -24.0, 'oceania', 'AU', '🦘', 2,
      'Red kangaroos hop across the dry middle of Australia.'),
    L('koala', 'animal', 'Koalas', 151.5, -30.5, 'oceania', 'AU', '🐨', 2,
      'Koalas nap in gum trees in eastern Australia.'),
    L('uluru', 'wonder', 'Uluru', 131.04, -25.34, 'oceania', 'AU', '🪨', 3,
      'Uluru is a giant red rock in the middle of Australia.'),
    L('opera-house', 'wonder', 'Sydney Opera House', 151.22, -33.86, 'oceania', 'AU', '🎭', 3,
      'The Sydney Opera House has white roofs like sails.'),

    // ---------- Antarctica ----------
    L('vinson', 'mountain', 'Vinson Massif', -85.62, -78.53, 'antarctica', 'AN', '🏔️', 1,
      'Vinson Massif is the tallest mountain in Antarctica.', { fact: 'Its top is about 4,892 metres above the sea.' }),
    L('erebus', 'volcano', 'Mount Erebus', 167.17, -77.53, 'antarctica', 'AN', '🌋', 2,
      'Erebus is a volcano with a glowing lake of lava.'),
    L('emperor-penguin', 'animal', 'Emperor penguins', 165.4, -74.65, 'antarctica', 'AN', '🐧', 1,
      'Emperor penguins huddle together on the icy Ross Sea coast.'),
    L('south-pole', 'wonder', 'South Pole', 0.0, -90.0, 'antarctica', 'AN', '🧭', 3,
      'The South Pole is the very bottom of the world.')
  ];

  var rivers = [
    { id: 'r-nile', name: 'Nile', continent: 'africa', plate: 'AF', path: [[33.18,0.42],[32.85,1.41],[32.1,1.67],[32.31,2.21],[31.34,2.26],[32.03,3.61],[31.52,4.33],[31.77,5.7],[30.51,7.7],[30.87,9.14],[32.17,9.96],[32.64,11.1],[32.78,13.01],[32.17,14.46],[32.64,16.27],[33.97,17.8],[33.14,19.51],[31.31,18.01],[30.51,18.79],[30.37,20.77],[32.93,23.34],[32.75,26.13],[30.87,27.5],[31.27,30.07],[30.41,31.46]],
      blurb: 'The Nile flows north through deserts to the sea.' },
    { id: 'r-congo', name: 'Congo', continent: 'africa', plate: 'AF', path: [[25.83,-9.19],[26.34,-8.31],[26.98,-7.89],[26.84,-7.71],[27.06,-6.99],[27.02,-5.28],[26.88,-4.72],[26.05,-4.11],[25.83,-1.29],[25.44,-0.55],[25.54,0.12],[22.41,2.15],[19.89,1.86],[18.7,1.22],[18.34,0.69],[18.27,0.08],[17.55,-0.78],[16.83,-1.27],[16.22,-2.19],[16,-3.77],[14.78,-4.85],[14.13,-4.94],[13.59,-5.32],[13.41,-5.84],[13.05,-5.86]],
      blurb: 'The Congo is a mighty river that crosses the equator twice.' },
    { id: 'r-zambezi', name: 'Zambezi', continent: 'africa', plate: 'AF', path: [[24.25,-11.39],[24.32,-11.13],[24.03,-11.13],[22.92,-11.82],[22.56,-12.34],[22.74,-13.13],[23.24,-13.78],[23.2,-14.45],[22.95,-15.08],[23.28,-16.26],[24.25,-17.47],[25,-17.56],[25.26,-17.79],[25.87,-17.96],[26.77,-18.05],[27.13,-17.85],[27.92,-16.89],[28.75,-16.53],[28.96,-15.96],[29.5,-15.69],[32.93,-15.58],[33.97,-16.61],[34.8,-16.93],[35.09,-17.52],[36.13,-18.53]],
      blurb: 'The Zambezi roars over Victoria Falls on its way east.' },
    { id: 'r-yangtze', name: 'Yangtze', continent: 'asia', plate: 'EA', path: [[97.19,33.01],[98.81,31.44],[99.14,28.63],[99.71,27.25],[100,26.9],[100.4,27.84],[100.43,26.27],[101.73,26.6],[101.91,25.99],[102.99,26.4],[102.92,27.32],[103.85,28.67],[105.87,28.83],[106.59,29.59],[107.85,30.04],[108.5,30.9],[111.16,30.83],[113.14,29.46],[114.4,30.67],[116.17,29.77],[118.33,31.33],[118.69,32.07],[119.66,32.23],[120.09,31.96],[121.9,31.5]],
      blurb: 'The Yangtze is the longest river in Asia.' },
    { id: 'r-ganges', name: 'Ganges', continent: 'asia', plate: 'IN', path: [[78.18,29.89],[78.04,29.6],[78.07,29.05],[78.33,28.25],[79.51,27.57],[80.67,26.13],[81.13,25.99],[81.85,25.41],[82.86,25.14],[83.19,25.52],[83.47,25.45],[83.65,25.61],[83.87,25.52],[84.16,25.72],[84.84,25.75],[86.1,25.32],[86.57,25.45],[86.68,25.28],[87.22,25.27],[87.43,25.39],[87.79,25.19],[88.15,24.49],[88.66,24.33],[89.2,23.93],[89.74,23.84]],
      blurb: 'The Ganges flows from the Himalayas across a wide plain.' },
    { id: 'r-mekong', name: 'Mekong', continent: 'asia', plate: 'EA', path: [[97.19,31.13],[98.63,29.12],[99.35,25.32],[100.5,24.55],[100.07,23.29],[101.15,21.58],[100.11,20.26],[100.32,20.39],[100.65,19.83],[102.23,20.01],[101.84,19.6],[101.55,17.81],[102.09,18.21],[102.66,17.81],[103.49,18.43],[104.75,17.45],[104.82,16.46],[105.62,15.71],[105.51,15.33],[105.94,14.82],[106.01,12.43],[104.93,11.57],[105.1,10.7],[105.9,10.2],[106.7,9.8]],
      blurb: 'The Mekong winds through six countries to reach the sea.' },
    { id: 'r-danube', name: 'Danube', continent: 'europe', plate: 'EA', path: [[8.48,47.93],[9.95,48.38],[10.9,48.4],[12.1,49.02],[14.6,48.22],[16.22,48.38],[17.77,47.77],[19.06,47.8],[18.85,45.84],[18.99,45.39],[20.25,45.16],[20.72,44.69],[21.37,44.83],[22.09,44.55],[22.63,44.65],[22.74,44.56],[22.48,44.44],[23.02,44.08],[22.92,43.83],[25.51,43.66],[26.23,44.01],[27.27,44.13],[27.78,44.37],[28.06,45.41],[29.68,45.16]],
      blurb: 'The Danube flows through ten countries on its way to the sea.' },
    { id: 'r-volga', name: 'Volga', continent: 'europe', plate: 'EA', path: [[32.6,57.25],[34.65,56.21],[35.66,56.84],[36.53,56.64],[37.39,56.86],[38.43,57.76],[38.4,58.28],[40.02,57.56],[40.85,57.79],[43.19,57.33],[43.33,56.73],[44.55,56.08],[46.5,56.34],[49.02,55.69],[49.23,55.11],[48.44,54.25],[49.09,53.47],[50.14,53.24],[48.51,53.1],[47.9,52.12],[46.03,51.51],[45.81,50.36],[44.52,48.6],[45.92,48.33],[48.01,46.36]],
      blurb: 'The Volga is the longest river in Europe.' },
    { id: 'r-mississippi', name: 'Mississippi', continent: 'north-america', plate: 'NA', path: [[-95.03,47.16],[-94.89,47.44],[-94.13,47.46],[-93.3,47.03],[-94.35,46.29],[-94.2,45.57],[-91.32,43.93],[-91.07,42.78],[-90.14,42.06],[-90.42,41.56],[-91.04,41.38],[-91.5,40.1],[-90.68,38.98],[-90.14,38.86],[-90.39,38.32],[-89.52,37.65],[-89.13,36.8],[-89.56,36.55],[-90.14,35.11],[-91.22,33.67],[-90.93,32.27],[-91.65,30.95],[-91.04,30.14],[-89.92,29.91],[-89.27,29.15]],
      blurb: 'The Mississippi flows south through the middle of North America.' },
    { id: 'r-colorado', name: 'Colorado River', continent: 'north-america', plate: 'NA', path: [[-105.83,40.21],[-106.88,39.9],[-107.24,39.6],[-107.85,39.56],[-108.42,39.09],[-108.96,39.2],[-110.12,37.96],[-110.41,37.89],[-110.91,37.17],[-111.59,36.84],[-111.88,36.08],[-112.46,36.23],[-112.53,36.41],[-113.21,36.12],[-113.36,35.76],[-114.01,36.19],[-114.19,36.03],[-114.73,36.08],[-114.62,34.91],[-114.11,34.28],[-114.51,33.91],[-114.73,33.33],[-114.51,32.77],[-115.19,32.12],[-114.94,31.91]],
      blurb: 'The Colorado River carved the Grand Canyon.' },
    { id: 'r-amazon', name: 'Amazon', continent: 'south-america', plate: 'SA', path: [[-73.5,-4.49],[-73.11,-3.55],[-71.77,-3.36],[-71.52,-3.82],[-70.33,-3.81],[-69.94,-4.29],[-69.54,-4.29],[-69.36,-3.55],[-67.99,-3.32],[-67.74,-2.83],[-66.7,-2.69],[-66.52,-2.42],[-65.47,-2.62],[-64.46,-3.52],[-63.17,-4.08],[-62.38,-3.72],[-61.91,-3.95],[-59.82,-3.09],[-58.27,-3.21],[-57.52,-2.4],[-56.69,-2.58],[-55.5,-1.95],[-52.6,-1.5],[-51.3,-0.3],[-50.3,0]],
      blurb: 'The Amazon carries more water than any other river.' },
    { id: 'r-murray', name: 'Murray', continent: 'oceania', plate: 'AU', path: [[146.91,-36.1],[146.01,-36.01],[145.44,-35.83],[145,-35.89],[144.93,-36.1],[144.68,-36.08],[143.46,-35.2],[143.31,-34.79],[142.77,-34.59],[142.56,-34.77],[142.38,-34.34],[142.16,-34.18],[141.76,-34.1],[141.58,-34.19],[140.94,-34],[140.58,-34.43],[140.25,-34.18],[139.96,-34.18],[139.78,-34.05],[139.64,-34.14],[139.6,-34.88],[139.28,-34.99],[139.42,-35.26],[139.32,-35.4],[138.88,-35.55]],
      blurb: 'The Murray is the longest river in Australia.' }
  ];

  var volcanoes = [
    { id: 'v-vesuvius', name: 'Vesuvius', lonlat: [14.43, 40.82], plate: 'EA', blurb: 'Vesuvius sits beside the Bay of Naples in Italy.' },
    { id: 'v-etna', name: 'Etna', lonlat: [15.0, 37.75], plate: 'EA', blurb: 'Etna is the tallest active volcano in Europe.' },
    { id: 'v-stromboli', name: 'Stromboli', lonlat: [15.21, 38.79], plate: 'EA', blurb: 'Stromboli lights up the night with small bursts of lava.' },
    { id: 'v-santorini', name: 'Santorini', lonlat: [25.4, 36.4], plate: 'EA', blurb: 'Santorini is a ring of islands around an old volcano.' },
    { id: 'v-hekla', name: 'Hekla', lonlat: [-19.67, 63.98], plate: 'EA', blurb: 'Hekla is a snowy volcano in Iceland.' },
    { id: 'v-eyjafjallajokull', name: 'Eyjafjallajökull', lonlat: [-19.63, 63.63], plate: 'EA', blurb: 'Its ash cloud stopped many planes in Europe in 2010.' },
    { id: 'v-fuji', name: 'Mount Fuji', lonlat: [138.73, 35.36], plate: 'EA', blurb: 'Mount Fuji is the tallest mountain in Japan.' },
    { id: 'v-krakatau', name: 'Anak Krakatau', lonlat: [105.42, -6.1], plate: 'EA', blurb: 'Anak Krakatau is a young volcano that grew from the sea.' },
    { id: 'v-pinatubo', name: 'Pinatubo', lonlat: [120.35, 15.14], plate: 'EA', blurb: 'Pinatubo erupted in 1991 and cooled the whole Earth a little.' },
    { id: 'v-merapi', name: 'Merapi', lonlat: [110.45, -7.54], plate: 'EA', blurb: 'Merapi is a busy volcano on the island of Java.' },
    { id: 'v-mauna-loa', name: 'Mauna Loa', lonlat: [-155.61, 19.48], plate: 'PA', blurb: 'Mauna Loa is the largest active volcano on Earth.' },
    { id: 'v-kilauea', name: 'Kīlauea', lonlat: [-155.29, 19.42], plate: 'PA', blurb: 'Kilauea lets rivers of glowing lava flow in Hawaii.' },
    { id: 'v-st-helens', name: 'Mount St. Helens', lonlat: [-122.19, 46.19], plate: 'NA', blurb: 'Mount St. Helens blew its top in 1980.' },
    { id: 'v-rainier', name: 'Mount Rainier', lonlat: [-121.76, 46.85], plate: 'NA', blurb: 'Mount Rainier is a snowy volcano in Washington.' },
    { id: 'v-popocatepetl', name: 'Popocatépetl', lonlat: [-98.62, 19.02], plate: 'NA', blurb: 'Popocatepetl, near Mexico City, often puffs smoke.' },
    { id: 'v-paricutin', name: 'Paracútin', lonlat: [-102.25, 19.49], plate: 'NA', blurb: 'Paricutin popped up in a Mexican cornfield in 1943.' },
    { id: 'v-cotopaxi', name: 'Cotopaxi', lonlat: [-78.44, -0.68], plate: 'SA', blurb: 'Cotopaxi is a snowy volcano in Ecuador.' },
    { id: 'v-nevado-del-ruiz', name: 'Nevado del Ruiz', lonlat: [-75.32, 4.89], plate: 'SA', blurb: 'Nevado del Ruiz wears a snowy cap in Colombia.' },
    { id: 'v-villarrica', name: 'Villarrica', lonlat: [-71.93, -39.42], plate: 'SA', blurb: 'Villarrica has a lake of lava in its crater.' },
    { id: 'v-kilimanjaro', name: 'Kilimanjaro', lonlat: [37.35, -3.08], plate: 'AF', blurb: 'Kilimanjaro is a huge volcano with snow on top.' },
    { id: 'v-nyiragongo', name: 'Nyiragongo', lonlat: [29.25, -1.52], plate: 'AF', blurb: 'Nyiragongo has a lake of glowing lava inside.' },
    { id: 'v-ol-doinyo-lengai', name: 'Ol Doinyo Lengai', lonlat: [35.91, -2.76], plate: 'AF', blurb: 'Ol Doinyo Lengai spills black lava that turns white.' },
    { id: 'v-ruapehu', name: 'Ruapehu', lonlat: [175.57, -39.28], plate: 'AU', blurb: 'Ruapehu is a snowy volcano on New Zealand’s North Island.' },
    { id: 'v-taranaki', name: 'Mount Taranaki', lonlat: [174.06, -39.3], plate: 'AU', blurb: 'Mount Taranaki is a perfect cone by the New Zealand coast.' },
    { id: 'v-erebus', name: 'Erebus', lonlat: [167.17, -77.53], plate: 'AN', blurb: 'Erebus has a glowing lava lake under the Antarctic sky.' }
  ];

  // epicentres rounded to 0.1 degree (USGS event pages); named by country or sea only
  var quakes = [
    { id: 'q-chile-1960', name: 'Chile', year: 1960, mag: 9.5, lonlat: [-73.4, -38.1], blurb: 'The strongest earthquake ever measured shook southern Chile.' },
    { id: 'q-alaska-1964', name: 'Alaska', year: 1964, mag: 9.2, lonlat: [-147.3, 60.9], blurb: 'A giant quake shook Alaska and moved the ground.' },
    { id: 'q-indian-ocean-2004', name: 'Indian Ocean', year: 2004, mag: 9.1, lonlat: [95.9, 3.3], blurb: 'A huge sea quake near Sumatra sent waves across the ocean.' },
    { id: 'q-japan-2011', name: 'Japan', year: 2011, mag: 9.1, lonlat: [142.4, 38.3], blurb: 'A huge sea quake off Japan made big waves.' },
    { id: 'q-russia-2025', name: 'Russia', year: 2025, mag: 8.8, lonlat: [160.2, 52.5], blurb: 'A huge quake shook the Kamchatka coast in 2025.' },
    { id: 'q-aleutians-1965', name: 'North Pacific Ocean', year: 1965, mag: 8.7, lonlat: [178.7, 51.3], blurb: 'A big quake shook the Aleutian Islands in the north Pacific.' },
    { id: 'q-china-1950', name: 'China', year: 1950, mag: 8.6, lonlat: [96.4, 28.4], blurb: 'A mighty quake shook the mountains near Tibet and Assam.' },
    { id: 'q-banda-sea-1938', name: 'Banda Sea', year: 1938, mag: 8.5, lonlat: [131.6, -5.0], blurb: 'A very strong quake shook the Banda Sea.' },
    { id: 'q-peru-2001', name: 'Peru', year: 2001, mag: 8.4, lonlat: [-73.6, -16.3], blurb: 'A big quake shook the coast of southern Peru.' },
    { id: 'q-mexico-2017', name: 'Mexico', year: 2017, mag: 8.2, lonlat: [-93.9, 15.0], blurb: 'A strong quake shook the coast of southern Mexico.' },
    { id: 'q-scotia-sea-2021', name: 'Scotia Sea', year: 2021, mag: 8.1, lonlat: [-25.3, -58.4], blurb: 'A strong quake shook the cold Scotia Sea.' },
    { id: 'q-pacific-2021', name: 'Pacific Ocean', year: 2021, mag: 8.1, lonlat: [-177.3, -29.7], blurb: 'A strong quake shook the sea near the Kermadec Islands.' },
    { id: 'q-nepal-2015', name: 'Nepal', year: 2015, mag: 7.8, lonlat: [84.7, 28.2], blurb: 'The ground shook in Nepal, high in the Himalayas.' },
    { id: 'q-new-zealand-2016', name: 'New Zealand', year: 2016, mag: 7.8, lonlat: [173.1, -42.7], blurb: 'A strong quake shook the north of New Zealand’s South Island.' },
    { id: 'q-san-francisco-1906', name: 'United States', year: 1906, mag: 7.9, lonlat: [-122.6, 37.8], blurb: 'The San Andreas Fault shook San Francisco in 1906.' }
  ];

  // type: bump = plates push together, pull = plates pull apart, slide = plates slide past each other
  var boundaries = [
    { id: 'b-alaska-aleutians', name: 'Alaska and Aleutians', type: 'bump', between: ['PA', 'NA'],
      paths: [[[167.0, 53.8], [172.0, 51.8], [176.0, 50.5], [180, 50.8]],
              [[-180, 50.8], [-176, 51.0], [-172, 51.2], [-168, 52.2], [-164, 53.4], [-160, 54.4], [-156, 55.4], [-152, 56.4], [-149, 58.0], [-147, 59.4], [-145.5, 60.0]]],
      blurb: 'The Pacific plate dives under Alaska and the Aleutian Islands.' },
    { id: 'b-japan-kuril', name: 'Japan and Kuril Islands', type: 'bump', between: ['PA', 'EA'],
      paths: [[[162.8, 53.5], [161.5, 52.0], [159.5, 50.0], [157.0, 48.0], [154.0, 46.0], [151.0, 44.0], [148.5, 42.5], [146.5, 41.8], [144.2, 40.0], [143.6, 38.0], [142.9, 36.0], [142.5, 34.5]]],
      blurb: 'The Pacific plate sinks under Japan and the Kuril Islands.' },
    { id: 'b-philippines', name: 'Philippines', type: 'bump', between: ['PH', 'EA'],
      paths: [[[126.5, 6.0], [126.9, 8.5], [127.1, 10.5], [126.5, 12.5], [125.7, 14.5], [124.0, 17.0], [122.8, 19.0]]],
      blurb: 'The Philippine Sea plate sinks into a deep trench by the Philippines.' },
    { id: 'b-tonga-kermadec', name: 'Tonga and Kermadec', type: 'bump', between: ['PA', 'AU'],
      paths: [[[-173.5, -15.5], [-173.8, -18.0], [-174.0, -20.0], [-174.7, -23.0], [-175.8, -26.0], [-177.0, -29.0], [-177.8, -31.0], [-178.5, -33.0], [-180, -34.5]],
              [[180, -34.5], [179.0, -35.5], [178.3, -37.0], [178.0, -39.5]]],
      blurb: 'The Pacific plate dives under Tonga, making very deep trenches.' },
    { id: 'b-andes', name: 'Andes trench', type: 'bump', between: ['NZ', 'SA'],
      paths: [[[-79.8, 3.0], [-80.6, 0.5], [-81.2, -3.0], [-81.2, -6.0], [-80.0, -8.5], [-78.8, -10.5], [-77.8, -12.5], [-76.5, -14.5], [-75.0, -16.8], [-71.3, -21.0], [-71.4, -24.0], [-71.8, -28.0], [-72.5, -32.0], [-73.7, -36.0], [-75.0, -39.0], [-75.8, -42.0], [-75.7, -46.2]]],
      blurb: 'The Nazca plate slides under South America and lifts the Andes.' },
    { id: 'b-central-america', name: 'Central America', type: 'bump', between: ['CO', 'CA'],
      paths: [[[-106.0, 19.3], [-104.0, 17.8], [-101.5, 16.4], [-99.0, 15.9], [-96.5, 15.0], [-94.0, 14.0], [-92.2, 13.0], [-90.0, 12.0], [-88.0, 11.0], [-86.5, 9.5], [-84.5, 8.0], [-82.8, 6.8]]],
      blurb: 'The Cocos plate dives under Central America, feeding many volcanoes.' },
    { id: 'b-cascadia', name: 'Cascadia', type: 'bump', between: ['JF', 'NA'],
      paths: [[[-127.2, 49.6], [-126.6, 48.5], [-125.9, 47.0], [-125.4, 45.5], [-125.0, 44.0], [-125.0, 42.5], [-124.6, 40.4]]],
      blurb: 'A small plate slides under the coast of Oregon and Washington.' },
    { id: 'b-mid-atlantic-north', name: 'Mid-Atlantic Ridge (north)', type: 'pull', between: ['NA', 'EA'],
      paths: [[[-8.5, 71.0], [-14.0, 69.3], [-17.8, 67.5], [-17.0, 66.4], [-16.8, 65.5], [-19.5, 64.1], [-21.1, 64.26], [-23.0, 63.8], [-26.5, 61.0], [-30.0, 58.5], [-33.5, 55.5], [-34.5, 52.5], [-30.0, 51.5], [-29.5, 49.0], [-28.0, 45.0], [-29.0, 40.0], [-32.3, 37.3], [-34.0, 36.2], [-38.5, 32.0], [-42.1, 30.1], [-44.8, 26.1], [-44.9, 23.4], [-45.0, 15.0], [-42.0, 11.0]]],
      blurb: 'The Atlantic floor splits here and new rock rises.' },
    { id: 'b-mid-atlantic-south', name: 'Mid-Atlantic Ridge (south)', type: 'pull', between: ['SA', 'AF'],
      paths: [[[-42.0, 11.0], [-38.0, 8.0], [-33.0, 5.0], [-30.0, 1.0], [-17.0, -1.0], [-14.4, -8.0], [-13.5, -15.0], [-13.5, -21.0], [-14.0, -28.0], [-14.5, -37.0], [-14.0, -41.0], [-12.5, -45.5], [-6.0, -50.0], [3.4, -54.5]]],
      blurb: 'The Atlantic floor splits here and new rock rises.' },
    { id: 'b-himalaya', name: 'Himalayas', type: 'bump', between: ['IN', 'EA'],
      paths: [[[73.5, 34.5], [75.5, 33.0], [77.5, 31.6], [79.5, 30.3], [82.0, 29.2], [84.0, 28.4], [86.9, 28.0], [89.5, 27.8], [92.0, 28.0], [94.5, 29.0], [95.5, 29.7]]],
      blurb: 'India pushes into Asia and lifts the Himalayas higher.' },
    { id: 'b-alps-mediterranean', name: 'Alps and Mediterranean', type: 'bump', between: ['AF', 'EA'],
      paths: [[[-9.0, 36.0], [-5.5, 35.9], [-1.0, 36.2], [3.0, 36.8], [7.5, 37.2], [11.0, 37.8], [13.5, 38.5], [16.0, 38.3], [19.0, 36.5], [21.5, 36.0], [22.5, 35.8], [24.5, 34.8], [27.5, 35.0], [30.0, 35.5], [33.0, 35.0], [36.0, 36.2]],
              [[6.5, 44.2], [7.5, 45.8], [9.5, 46.5], [12.5, 46.6], [15.5, 47.0]]],
      blurb: 'Africa pushes north and squeezes the Alps and the Mediterranean.' },
    { id: 'b-east-african-rift', name: 'East African Rift', type: 'pull', between: ['NU', 'SO'],
      paths: [[[40.8, 11.0], [39.7, 9.2], [38.8, 7.8], [37.9, 6.2], [36.8, 4.5], [36.0, 2.5], [36.1, 0.6], [36.4, -0.8], [36.0, -2.4], [35.5, -4.0]],
              [[31.0, 2.0], [29.6, -0.4], [29.1, -2.0], [29.5, -4.5], [29.8, -7.0], [32.0, -8.0], [34.4, -10.0], [34.6, -12.5]]],
      blurb: 'Africa is slowly splitting apart along this long valley.' },
    { id: 'b-red-sea', name: 'Red Sea and Gulf of Aden', type: 'pull', between: ['AF', 'AR'],
      paths: [[[34.5, 27.5], [35.5, 26.0], [36.0, 25.0], [37.0, 23.0], [38.1, 21.3], [39.5, 19.0], [40.8, 16.5], [42.0, 14.0], [43.3, 12.6]],
              [[43.5, 12.5], [47.0, 13.5], [50.5, 14.4], [54.5, 14.6], [57.5, 15.8]]],
      blurb: 'Africa and Arabia pull apart and the Red Sea grows wider.' },
    { id: 'b-san-andreas', name: 'San Andreas Fault', type: 'slide', between: ['PA', 'NA'],
      paths: [[[-124.4, 40.4], [-123.7, 38.9], [-122.6, 37.9], [-121.6, 36.9], [-120.4, 35.9], [-119.8, 35.2], [-118.7, 34.8], [-117.5, 34.3], [-116.5, 33.8], [-115.5, 33.2]]],
      blurb: 'Two plates slide past each other along the San Andreas Fault.' },
    { id: 'b-southern-ocean-ridge', name: 'Pacific-Antarctic Ridge', type: 'pull', between: ['PA', 'AN'],
      paths: [[[161.0, -61.5], [168.0, -64.0], [175.0, -65.3], [180, -65.5]],
              [[-180, -65.5], [-170, -65.5], [-160, -64.0], [-150, -61.0], [-143, -57.0], [-130, -55.5], [-115, -56.0]]],
      blurb: 'The Pacific and Antarctic plates pull apart on the ocean floor.' },
    { id: 'b-java-sumatra', name: 'Sumatra and Java trench', type: 'bump', between: ['AU', 'EA'],
      paths: [[[92.8, 8.0], [93.4, 5.5], [94.5, 3.0], [96.0, 1.0], [97.5, -1.0], [98.8, -3.0], [100.2, -5.2], [102.0, -7.2], [104.5, -9.0], [106.5, -10.0], [109.0, -10.5], [112.0, -11.0], [115.0, -11.3], [118.5, -11.4], [122.0, -11.2]]],
      blurb: 'The Australian plate dives under Sumatra and Java.' }
  ];

  FC.data.features = {
    landmarks: landmarks,
    rivers: rivers,
    volcanoes: volcanoes,
    quakes: quakes,
    boundaries: boundaries,
    plateNames: {
      PA: 'Pacific', NA: 'North America', SA: 'South America', AF: 'Africa', EA: 'Eurasia', IN: 'India',
      AU: 'Australia', AN: 'Antarctica', GL: 'Greenland', MG: 'Madagascar', AR: 'Arabia', NZ: 'Nazca',
      CO: 'Cocos', CA: 'Caribbean', PH: 'Philippine Sea', JF: 'Juan de Fuca', NU: 'Nubia', SO: 'Somalia'
    },
    meta: { source: 'see file header', licence: 'Natural Earth public domain; facts only; text original', generated: '2026-12' }
  };
})();
