/* Felix Continents: lesson data for world 2, Moving Land (classic script, sets FC.data.lessons.moving).
 * Facts come from research/02_moving_land/ (facts.md F1 to F13 and F20, eli5.md); links only from its links.md (all status "search" there, none opened).
 * Every guide line is at most 14 words. The world (js/worlds/moving.js) writes a few more short lines (captions, toasts, cards).
 * Licence: original text for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  FC.data = FC.data || {};
  FC.data.lessons = FC.data.lessons || {};
  FC.data.lessons.moving = {
    id: 'moving', title: 'Moving Land', emoji: '🧩',
    tagline: 'Continents drift. Slide time and fit the pieces.',
    steps: [
      { id: 'fit', guide: 'Look at Africa and South America. Do they fit?',
        speak: 'Look at Africa and South America. Do they fit together? Press Show me, or turn the time dial.',
        hint: 'Press Show me. The coasts slide together.' },
      { id: 'pangaea', guide: 'Turn the time dial back to Pangaea.',
        speak: 'Turn the time dial all the way back. Long ago, the land was one big land called Pangaea.',
        hint: 'Turn the dial left, back to Pangaea.' },
      { id: 'apart', guide: 'Now turn the dial forward. Watch the land break apart.',
        speak: 'Now turn the time dial forward to today. Watch the big land break apart.',
        hint: 'Turn the dial to Today, or press play.' },
      { id: 'speed', guide: 'How fast? As fast as fingernails grow.',
        speak: 'How fast does the land move? About as fast as your fingernails grow. Press the snail to wait a long, long time.',
        hint: 'Press the snail button.' },
      { id: 'india', guide: 'India took a long trip north. Watch!',
        speak: 'India took a long trip north. Watch it sail across the sea and bump into Asia.',
        hint: 'Press the replay button to watch again.' },
      { id: 'fossil', guide: 'Same fossil on both coasts! Drag one across the sea.',
        speak: 'Fossils of Mesosaurus are found in South America and in Africa. Drag one across the sea to the other coast.',
        hint: 'Press Send it across. Then turn the dial back.' },
      { id: 'puzzle', guide: 'Fit the pieces! Drag each land home.',
        speak: 'The lands are all mixed up. Drag each piece to its home on the globe.',
        hint: 'Press Show me where to see a piece home.' },
      { id: 'bridge', guide: 'What pushes the land around? Let us find out!',
        speak: 'What pushes the land around? Next, we visit Shaky Ground to find out.' }
    ],
    vocab: [
      { word: 'drift', emoji: '🐌', say: 'To move slowly, bit by bit.' },
      { word: 'Pangaea', emoji: '🧩', say: 'The one big land, long ago.' },
      { word: 'plate', emoji: '🍪', say: 'A giant piece of the Earth’s rocky skin.' },
      { word: 'fossil', emoji: '🦴', say: 'A very old plant or animal, turned to stone.' }
    ],
    goFurther: [
      { type: 'read', title: 'Pangaea (OLogy card)', source: 'AMNH', url: 'https://www.amnh.org/explore/ology/ology-cards/255-pangaea?view=modal', level: 'eli5', minutes: 3, note: 'A short kids card about the one big land.', checked: 'not yet opened' },
      { type: 'watch', title: 'Animated Life: Pangea', source: 'DCMP', url: 'https://dcmp.org/media/9284-animated-life-pangea', level: 'eli5', minutes: 7, note: 'A short, captioned animation of the puzzle fit.', checked: 'not yet opened' },
      { type: 'watch', title: 'Why are continents so big? (But Why)', source: 'PBS', url: 'https://www.pbs.org/video/why-are-continents-so-big-6ajhz5', level: 'eli5', minutes: 10, note: 'Made for curious kids.', checked: 'not yet opened' },
      { type: 'make', title: 'Pangea puzzle', source: 'Florida Museum', url: 'https://www.floridamuseum.ufl.edu/educators/resource/pangea-puzzle/', level: 'eli5', minutes: 20, note: 'Cut and fit paper continents. A grown-up helps with scissors.', checked: 'not yet opened' },
      { type: 'read', title: 'Plate tectonics (Kids)', source: 'Britannica Kids', url: 'https://kids.britannica.com/students/article/plate-tectonics/276460', level: 'eli5', minutes: 8, note: 'A kid article. A grown-up reads it aloud.', checked: 'not yet opened' },
      { type: 'read', title: 'Pangaea (This Dynamic Earth)', source: 'USGS', url: 'https://pubs.usgs.gov/gip/dynamic/Pangaea.html', level: '101', minutes: 5, note: 'Classic Pangaea maps for the grown-up.', checked: 'not yet opened' },
      { type: 'read', title: 'Australia officially moves 1.8 metres', source: 'Geoscience Australia', url: 'https://www.ga.gov.au/news/news-archive/australia-officially-moves-1.8-metres-northeast', level: '101', minutes: 5, note: 'Proof that the land is still moving.', checked: 'not yet opened' }
    ],
    grownups: {
      goal: 'Continents move very slowly. Long ago they fitted together, and they are still moving.',
      misconceptions: [
        'Continents do not float like boats. They ride on huge slow plates of rock.',
        'Pangaea was not the only big land. Earlier ones existed. This lesson shows only the latest.',
        'Nobody can see the land move. It is only a few centimetres a year.',
        'The dates are about. Sources differ by tens of millions of years.',
        'The pieces are drawn as rigid shapes, so the picture is a simple model, not a photo of the past.'
      ],
      ask: [
        'Which two coasts look like they fit? What do you see?',
        'If land moves as fast as a fingernail grows, how long to cross a room?',
        'Which animal would you most like to meet at each stop?',
        'What do you think the map will look like in a hundred million years?'
      ]
    }
  };
})();
