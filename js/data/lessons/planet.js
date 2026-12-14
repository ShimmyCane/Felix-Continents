/* Felix Continents: lesson text for the world "Our Planet" (classic script, sets FC.data.lessons.planet).
 * Interactions live in js/worlds/planet.js; every word a child reads lives here, so a grown-up can edit it without touching code.
 * Facts come from research/01_our_planet/facts.md (pin facts: its pin list) and plainly safe common knowledge. Links are from research/01_our_planet/links.md
 * (status there: only Wikipedia was opened, the others were seen in search results). Licence: original text for this project. */
(function () {
  var FC = (window.FC = window.FC || {});
  FC.data = FC.data || {};
  FC.data.lessons = FC.data.lessons || {};

  FC.data.lessons.planet = {
    id: 'planet', title: 'Our Planet', emoji: '🌍', tagline: 'Seven continents, five oceans and two poles.',
    steps: [
      { id: 'spin', guide: 'Spin the Earth with your finger.', hint: 'Touch the globe and slide your finger.' },
      { id: 'meet', guide: 'Land comes in big pieces. Tap one to meet it.', hint: 'Tap any colourful land.' },
      { id: 'find', guide: 'Find it! Tap the one I name.', hint: 'Spin the globe until you see it.' },
      { id: 'water', guide: 'Water! Tap two different oceans.', hint: 'The blue parts are oceans.' },
      { id: 'poles', guide: 'Visit the cold poles. Press both buttons.', hint: 'Press the two big buttons below.' },
      { id: 'zoom', guide: 'Zoom in! Pinch, or press the plus.', zoomed: 'Now tap a country.', hint: 'Spread two fingers apart.' }
    ],
    after: { text: 'Tap anything you like!', question: 'Was Earth always like this?' },
    cards: {
      continents: {
        'africa': { fact: 'Lions roam its wide grassy plains.' },
        'antarctica': { fact: 'Thick ice covers it. Penguins live here.' },
        'asia': { fact: 'The biggest continent. Mount Everest is here.' },
        'europe': { fact: 'It has the Alps, and a tall tower in Paris.' },
        'north-america': { fact: 'It has the Grand Canyon and tall Denali.' },
        'oceania': { fact: 'Australia and many islands. A great reef grows nearby.' },
        'south-america': { fact: 'The Andes run along it. Angel Falls is here.' }
      },
      oceans: {
        extra: { arctic: 'The North Pole floats here, on frozen sea.' }
      },
      poles: {
        north: { title: 'North Pole', emoji: '❄️', body: 'There is no land here. The Arctic is frozen sea.' },
        south: { title: 'South Pole', emoji: '🐧', body: 'Antarctica is land. It hides under thick ice.' }
      },
      country: { line: 'is a country in' },
      miss: { continent: 'That is {name}. Try again!', ocean: 'That is the {name}. Try again!', none: 'Try again! Tap a continent.' },
      right: { continent: 'Yes! That is {name}.', last: 'You found them all!' },
      free: 'Tap anything you like!',
      findPrefix: 'Find'
    },
    /* free-play toys after the lesson (js/worlds/planet_play.js). Sticker matches use the continent animals from FC.theme. The tunnel
     * line is plain geometry: straight through the middle of the globe the exit is the opposite point (latitude flipped, longitude turned half way round). */
    toys: {
      stickersBtn: 'Stickers', digBtn: 'Dig a hole', iceBtn: 'Ice ages', eruptBtn: 'Big eruptions',
      /* Ice ages: facts P-ICE-1 to P-ICE-4 in research/01_our_planet/facts.md (Last Glacial Maximum: about 26,000 to 20,000 years ago, sea about 125 m lower, ice on about a quarter of the land). A simple picture: the real ice was not round. */
      ice: { start: 'Long ago, Earth had ice ages. Grow the ice!', dial: 'How much ice', grow: 'Grow the ice', melt: 'Melt it', sea: 'Sea level',
        none: 'Today. Ice sits at the poles.', some: 'The ice grows toward the middle.', big: 'About 20,000 years ago the sea was about 125 metres lower.',
        guessQ: 'When lots of water turns into ice on land, what happens to the sea?', guessDown: 'It goes down', guessUp: 'It goes up',
        guessKind: 'Good guess! Grow the ice and see.', guessRight: 'Yes! Now grow the ice and see.' },
      /* Big eruptions: tap a volcano from FC.data.features.volcanoes; text for each volcano is that file's own blurb. */
      erupt: { start: 'Tap a volcano to see it puff steam and ash.', tap: 'Tap a volcano pin.', puff: '{name} puffs!', next: 'Next volcano', far: 'That volcano is round the back. Spin the globe.', steam: 'Steam', full: 'Let go!' },
      stickers: { start: 'Drag each animal to its continent.', armed: 'Now tap where it goes.', yes: 'Yes! {animal} goes with {name}.', land: 'Drop it on land. Try again!',
        done: 'Every animal is home!', tapped: '{animal} is on {name}.', middle: 'Put it in the middle' },
      dig: { start: 'Press and hold on the globe to dig.', hold: 'Keep pressing to dig a hole.', digging: 'Dig, dig, dig!', land: 'You would come out in {name}!',
        ocean: 'You would come out in the {name}!',
        guessQ: 'Dig straight through Earth. What is on the other side?', guessOcean: 'Ocean', guessLand: 'Land',
        guessKind: 'Good guess! Dig and see where you come out.', guessRight: 'Yes! Now dig and see.', unknown: 'You would come out on the other side!', middle: 'Dig in the middle', fill: 'Fill it in', filled: 'All filled in!' }
    },
    vocab: [
      { word: 'globe', emoji: '🌍', say: 'A round model of Earth.' },
      { word: 'continent', emoji: '🗺️', say: 'A huge piece of land.' },
      { word: 'ocean', emoji: '🌊', say: 'A huge area of salty water.' },
      { word: 'equator', emoji: '⭕', say: 'An imaginary line around Earth\'s middle.' },
      { word: 'pole', emoji: '🧭', say: 'The very top or bottom of Earth.' }
    ],
    goFurther: [
      { type: 'read', title: 'Continents and oceans: what can we find out about the world?', source: 'Oak National Academy', url: 'https://www.thenational.academy/pupils/programmes/geography-primary-year-1/units/continents-and-oceans-what-can-we-find-out-about-the-world/lessons', level: 'eli5', minutes: 20, note: 'Six free lessons for ages about 5 to 7.', checked: 'not yet opened' },
      { type: 'watch', title: 'Seven continents for kids', source: 'DCMP (captioned video)', url: 'https://dcmp.org/media/24465-seven-continents-for-kids', level: 'eli5', minutes: 5, note: 'Captioned, so you can read along.', checked: 'not yet opened' },
      { type: 'watch', title: 'The world\'s five oceans', source: 'Oak National Academy', url: 'https://thenational.academy/pupils/lessons/the-worlds-five-oceans/video', level: 'eli5', minutes: 15, note: 'A lesson video with questions to answer.', checked: 'not yet opened' },
      { type: 'read', title: 'Which pole is colder?', source: 'NASA Climate Kids', url: 'https://science.nasa.gov/kids/earth/which-pole-is-colder/', level: 'eli5', minutes: 5, note: 'Frozen sea at the top, frozen land at the bottom.', checked: 'not yet opened' },
      { type: 'make', title: 'Middle of the Map (satsuma flattening)', source: 'Woodcraft Folk', url: 'https://woodcraft.org.uk/activity/middle-of-the-map/', level: 'eli5', minutes: 15, note: 'Peel a fruit and see why flat maps stretch.', checked: 'not yet opened' },
      { type: 'read', title: 'Continent', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Continent', level: '101', minutes: 10, note: 'For grown-ups: why some places count six continents.', checked: '2026-12-14' }
    ],
    grownups: {
      goal: 'Your child can name the seven continents, find the five oceans and both poles, and zoom in to meet places.',
      misconceptions: [
        'On a flat map Greenland looks as big as Africa. On the globe Africa is about 14 times bigger.',
        'The North Pole is frozen sea, not land. Antarctica is land under thick ice.',
        'Seven is a convention. Many places teach six or five continents.'
      ],
      ask: [
        'Which continent would you most like to visit? What do you think is there?',
        'Why do you think the ice at the top of the globe is not the same as at the bottom?',
        'Some places count six continents. Why might people count differently?'
      ]
    }
  };
})();
