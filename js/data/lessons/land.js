/* Felix Continents: lesson data for world 4, Land & Life (classic script, sets FC.data.lessons.land).
 * Facts come from research/04_land_and_life/ (facts.md, eli5.md, misconceptions.md); links only from its links.md (status noted per link there).
 * Every guide line is at most 14 words. The world (js/worlds/land.js) writes a few more short lines while a step runs (finds and match rounds).
 * Licence: original text for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  FC.data = FC.data || {};
  FC.data.lessons = FC.data.lessons || {};
  FC.data.lessons.land = {
    id: 'land', title: 'Land & Life', emoji: '🌲',
    tagline: 'Flatlands, mountains, woods, jungle, desert and ice.',
    steps: [
      { id: 'colours', guide: 'The land has many looks. Tap a colour.',
        speak: 'The land has many looks. Each colour is a different kind of place. Tap a colour on the land.',
        hint: 'Touch any coloured land on the globe.' },
      { id: 'finds', guide: 'Find three places. Start with the jungle!',
        speak: 'Find three places. Start with the jungle! Tap where you think it is.',
        hint: 'Jungles are the dark green places near the middle of the globe.' },
      { id: 'mountain', guide: 'Tap a tall mountain.',
        speak: 'Mountains are not a colour. They are pins. Tap a tall mountain.',
        hint: 'Look for the pins with a mountain on them.' },
      { id: 'plain', guide: 'Wide, flat, grassy land is called a plain. Find one!',
        speak: 'Wide, flat, grassy land is called a plain. Tap the pale yellow flatlands to find one.',
        hint: 'Plains are the pale yellow places. Try the button with the wheat.' },
      { id: 'match', guide: 'Who lives here? Tap the home of each animal.',
        speak: 'Animals live where their bodies and food fit. Tap the home of each animal.',
        hint: 'Think about hot, cold, wet or dry.' },
      { id: 'bridge', guide: 'Why is a place hot, cold, wet or dry? Let us find out!',
        speak: 'Why is a place hot, cold, wet or dry? Next, we look at sunshine, wind and rain.' }
    ],
    /* P3 play: Plant a seed. Plants: L-23 (oak, maple), L-27 (pine), L-29 (moss), L-30 (tall trees, vines), L-31 (grass, a few trees), L-32 (cactus in the Americas, shrubs),
     * L-12 (ice: all months below 0 C, almost no plants). The world picks the oak and the cactus only on the continents the research names. Lines are at most 14 words. */
    play: {
      seed: {
        guessQ: 'What grows in the place you tapped?', kind: 'Good guess! Watch what grows here.', right: 'Yes! That grows here. Watch!',
        names: { tundra: 'Moss', taiga: 'Pine tree', forest: 'Oak tree', forestOther: 'Tree', rainforest: 'Jungle tree', grass: 'Grass', desert: 'Cactus', desertOther: 'Shrub' },
        label: 'Plant', aria: 'Plant a seed. Then tap the land.', here: 'Here', hereAria: 'Plant a seed in the middle of the globe', clear: 'Clear', clearAria: 'Clear the plants',
        on: 'Tap the land to plant a seed.',
        sea: 'Seeds need land. Try the land!',
        small: 'This place is too small to colour. Try a bigger one!',
        ice: 'It is too cold for seeds here. Try another place!',
        plants: {
          tundra: { emoji: '🌿', line: 'Moss grows here. It is too cold for tall trees.' },
          taiga: { emoji: '🌲', line: 'A pine tree grows here, in the cold woods.' },
          forest: { emoji: '🌳', line: 'An oak tree grows here, in the woods.', other: 'A tree grows here, in the woods.' },
          rainforest: { emoji: '🌴', line: 'A tall tree with vines grows here, in the jungle.' },
          grass: { emoji: '🌾', line: 'Grass grows here, with a few trees.' },
          desert: { emoji: '🌵', line: 'A cactus grows here. It needs very little rain.', otherEmoji: '🌿', other: 'A tough shrub grows here. It needs very little rain.' }
        }
      }
    },
    vocab: [
      { word: 'plain', emoji: '🌾', say: 'Wide, flat land.' },
      { word: 'mountain', emoji: '⛰️', say: 'A very high, steep part of the land.' },
      { word: 'jungle', emoji: '🌴', say: 'A very thick, wet rainforest.' },
      { word: 'desert', emoji: '🏜️', say: 'Land that gets very little rain.' },
      { word: 'tundra', emoji: '🥶', say: 'Cold land where trees do not grow.' }
    ],
    goFurther: [
      { type: 'read', title: 'Biome (kids article)', source: 'Britannica Kids', url: 'https://kids.britannica.com/kids/article/biome/403913', level: 'eli5', minutes: 5, note: 'A kid-level meaning of biome.', checked: 'not yet opened' },
      { type: 'read', title: 'Biomes', source: 'NCEAS Kids (UC Santa Barbara)', url: 'https://kids.nceas.ucsb.edu/biomes/', level: 'eli5', minutes: 10, note: 'Plants and animals, biome by biome.', checked: 'not yet opened' },
      { type: 'read', title: 'Jungle layers', source: 'TIME for Kids', url: 'https://www.timeforkids.com/g2/jungle-layers/', level: 'eli5', minutes: 5, note: 'The four layers of a rainforest.', checked: 'not yet opened' },
      { type: 'watch', title: 'Deserts: not just sand', source: 'PBS', url: 'https://www.pbs.org/video/deserts-not-just-sand-rhglju', level: 'eli5', minutes: 5, note: 'A short video that busts the "all sand" idea.', checked: 'not yet opened' },
      { type: 'make', title: 'Build a rainforest', source: 'NASA Climate Kids', url: 'https://science.nasa.gov/kids/earth/mission-biomes/hobuildrainforest', level: 'eli5', minutes: 30, note: 'A rainforest in a bottle. A grown-up cuts the bottle.', checked: 'not yet opened' },
      { type: 'read', title: 'Jungle vs rainforest: what is the difference?', source: 'Discover Wildlife', url: 'https://www.discoverwildlife.com/trees/jungle-rainforest-difference', level: '101', minutes: 5, note: 'Settles the word question.', checked: 'not yet opened' },
      { type: 'read', title: 'Koppen climate classification', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/K%C3%B6ppen_climate_classification', level: '101', minutes: 15, note: 'Where the map colours come from.', checked: '2026-12-14' }
    ],
    grownups: {
      goal: 'Different lands grow different plants, and animals live where they fit.',
      misconceptions: [
        'Not every desert is hot and sandy: deserts are dry, and some are rocky or cold.',
        'Jungle is an everyday word for a very thick rainforest.',
        'Polar bears live in the north and penguins in the south.',
        'The colours show the usual kind of place. The edges are soft, and farms and towns are not shown.',
        'Mountains are pins, not a colour. High, cold mountain tops can look like cold tundra or ice.'
      ],
      ask: [
        'What would you pack for a trip to each colour?',
        'What does a plant need to stay alive? Which colour has plenty of it?',
        'Why might a camel and a polar bear not swap homes?',
        'Which colour is closest to somewhere you have been? What did you see?'
      ]
    }
  };
})();
