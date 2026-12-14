/* Felix Continents: lesson data for the world "Sun, Wind & Rain" (classic script, sets FC.data.lessons.weather).
 * Every fact comes from research/05_sun_wind_rain/facts.md (W-04, W-06, W-08, W-09, W-13, W-15, W-16, W-23, W-24) or is plainly safe.
 * Every go-further URL is copied from research/05_sun_wind_rain/links.md (status there: Wikipedia fetched, the rest seen in search only).
 * `strings` holds the short lines the world shows on cards and toasts, so the reading-level lint can see them.
 * Licence: original text for this project, no third-party text in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  FC.data = FC.data || {};
  FC.data.lessons = FC.data.lessons || {};
  FC.data.lessons.weather = {
    id: 'weather', title: 'Sun, Wind & Rain', emoji: '☀️',
    tagline: 'Why hot, cold, wet and dry places are where they are.',
    steps: [
      { id: 'rays', guide: 'See the Sun\'s rays? Tap the middle. Then tap the top.',
        speak: 'See the Sun\'s rays? They are straight at the middle of Earth and slanted at the ends. Tap the middle. Then tap the top.',
        hint: 'Tap the warm band in the middle. Then tap near the top or bottom.' },
      { id: 'zones', guide: 'Hot in the middle, cold at the ends. Tap one of each.',
        speak: 'Now the colours of the land fade in. It is hot in the middle and cold at the ends. Tap a hot place. Then tap a cold place.',
        hint: 'Try a jungle or a desert, then some ice.' },
      { id: 'rain', guide: 'Wind carries wet air. Push the mountain up!',
        speak: 'Wind carries wet air from the sea. Push the mountain up and watch where the rain falls.',
        hint: 'Drag the glove up, or press the Push button.' },
      { id: 'desert', guide: 'Where is a desert? Tap a guess.',
        speak: 'The colours are hidden. Where do you think a desert is? Tap a guess.',
        hint: 'Deserts are dry. Try a sandy, sunny place.' },
      { id: 'close', guide: 'Hot, cold, wet, dry: now you know why!',
        speak: 'Hot, cold, wet, dry: now you know why! Weather is today\'s sky. Climate is a place\'s usual weather. Tap the duck to watch the sea move. Keep playing, or visit the next world.' }
    ],
    strings: {
      sliderLabel: 'Slide the Sun',
      pushLabel: 'Push up',
      strongTitle: 'Straight rays', strongBody: 'Straight rays: strong and warm.',
      weakTitle: 'Slanted rays', weakBody: 'Slanted rays spread out: weaker and cool.',
      betweenHint: 'That is in between. Try the warm middle band!',
      seaHint: 'That is sea. Tap some land!',
      hotJungle: 'Straight rays make it warm and wet.',
      hotDesert: 'The Sun is strong here. It is warm and dry.',
      coldIce: 'Slanted rays are weak, so it stays frozen.',
      coldTundra: 'Slanted rays are weak, so it stays cold.',
      zoneTry: 'Try a jungle, a desert, or some ice.',
      toyCard: 'Rain falls on one side. The far side is dry.',
      toyCardTitle: 'Wet side, dry side',
      desertTitle: 'A desert!', desertBody: 'Deserts are dry. Some sit behind mountains.',
      desertAgain: 'Try again!',
      desertShown: 'Here are the deserts!',
      weatherTitle: 'Weather or climate?', weatherBody: 'Weather is today\'s sky. Climate is a place\'s usual weather.',
      nextQuestion: 'Where will you go next?',
      missing: 'This lesson is not ready yet.',
      thatIs: 'That is ',
      rainGuessQ: 'Which side of the mountain is dry?', rainWind: 'Wind side', rainFar: 'Far side',
      rainGuessKind: 'Good guess! Watch the rain and see.', rainGuessRight: 'Yes! The far side is dry. Watch why.',
      duckLabel: 'Duck', duckDropLabel: 'Drop for me', duckFastLabel: 'Faster', duckAgainLabel: 'New duck',
      duckGuessQ: 'Drop a duck in the sea. Where will it go?', duckRound: 'Round in a loop', duckStraight: 'Straight away',
      duckGuessKind: 'Good guess! Watch the trail.', duckGuessRight: 'Yes! Sea water moves in loops.',
      duckTap: 'Tap the sea to drop the duck.', duckLand: 'That is land. Tap the sea!', duckGo: 'Off it floats! Watch the trail.',
      duckLoopTitle: 'Round and round', duckLoopBody: 'Sea water flows in big loops. The duck goes round too.',
      duckStoryTitle: 'A real story', duckStoryBody: 'Years ago, bath toys fell off a ship. They floated far, for years.',
      names: { ice: 'ice', tundra: 'cold tundra', taiga: 'cold woods', forest: 'a woods', rainforest: 'a jungle', grass: 'grassy flatlands', desert: 'a desert' }
    },
    vocab: [
      { word: 'weather', emoji: '🌦️', say: 'What the sky does today.' },
      { word: 'climate', emoji: '🗺️', say: 'A place\'s usual weather over many years.' },
      { word: 'wind', emoji: '💨', say: 'Air that moves.' },
      { word: 'cloud', emoji: '☁️', say: 'Tiny water drops floating in the air.' },
      { word: 'rain shadow', emoji: '🏜️', say: 'The dry side of a mountain.' }
    ],
    goFurther: [
      { type: 'read', title: 'Friendly Floatees', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Friendly_Floatees', level: '101', minutes: 10, note: 'For grown-ups: the real bath toys that drifted across the sea.', checked: '2026-12-14' },
      { type: 'read', title: 'Weather and climate', source: 'NASA Climate Kids', url: 'https://climatekids.nasa.gov/weather-climate', level: 'eli5', minutes: 5, note: 'A kid page on weather versus climate.', checked: 'not yet opened' },
      { type: 'watch', title: 'What is the difference between weather and climate?', source: 'NASA Climate Kids', url: 'https://science.nasa.gov/kids/videos/video-whats-the-difference-between-weather-and-climate/', level: 'eli5', minutes: 3, note: 'A short video.', checked: 'not yet opened' },
      { type: 'make', title: 'DIY: hot equator, cold poles', source: 'Lawrence Hall of Science', url: 'https://lawrencehallofscience.org/wp-content/uploads/2022/06/diy_ss_hot_equator_cold_poles.pdf', level: 'eli5', minutes: 15, note: 'Try a torch on a ball. Never shine it in eyes.', checked: 'not yet opened' },
      { type: 'read', title: 'Weather and climate poster', source: 'NASA Climate Kids', url: 'https://climatekids.nasa.gov/weather-climate/weather-climate_poster.pdf', level: 'eli5', minutes: 5, note: 'Print it and talk it through.', checked: 'not yet opened' },
      { type: 'read', title: 'Rain shadow', source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Rain_shadow', level: '101', minutes: 10, note: 'For grown-ups: how mountains make a dry side.', checked: '2026-12-14' }
    ],
    grownups: {
      goal: 'Sunshine, wind and rain make places hot, cold, wet or dry.',
      misconceptions: [
        'The equator is hot because it is closer to the Sun. The slant of the light is the cause.',
        'Weather and climate are not the same. Weather is today; climate is the usual.',
        'Mountains make one side wet and the far side dry, not the whole region rainy.'
      ],
      ask: ['What did you wear today? Is that weather or climate?', 'Why is the middle of the globe warm and the top cold?', 'If a mountain stops the clouds, what happens on the other side?', 'Where on the globe do you think it rains the most?']
    }
  };
})();
