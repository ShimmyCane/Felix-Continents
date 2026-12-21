/* Felix Continents: lesson text for World 3, Shaky Ground (classic script, sets FC.data.lessons.shaky).
 * All words a child reads or hears live here so a grown-up can edit them without touching code (the interactions are in js/worlds/shaky.js).
 * Facts come from research/03_shaky_ground/facts.md (G1, G2, G12, G14, G15, G16, G17, G24, G27) and safety.md (kid words only).
 * Step 8 (build) teaches the Build and shake toy: triangles stay stiff, a square with no brace can lean (G30, facts.md, 2026-12-21).
 * Go-further links come from research/03_shaky_ground/links.md (all status "search": a link check is still needed; labels say 'not yet opened' except Wikipedia pages opened 2026-12-14; the YouTube video's Made for kids status is unconfirmed).
 * Real quakes are shown only as a place on a plate edge ("A big shake long ago", "Plates met here"): no year, name or story. No casualty numbers. Licence: original text for this project. */
(function () {
  var FC = (window.FC = window.FC || {});
  FC.data = FC.data || {};
  FC.data.lessons = FC.data.lessons || {};

  FC.data.lessons.shaky = {
    id: 'shaky', title: 'Shaky Ground', emoji: '🌋', tagline: 'Plates bump, pull apart and slide.',
    steps: [
      { id: 'plates', guide: 'Earth’s skin is cracked into big plates. Tap a coloured edge.', hint: 'Touch one of the coloured lines.' },
      { id: 'bump', guide: 'Push the two lands together. What rises?', hint: 'Drag a glove toward the other glove.' },
      { id: 'dive', guide: 'Push the sea plate under the land. Pop!', hint: 'Drag the glove to the right, slowly.' },
      { id: 'pull', guide: 'Now pull the plates apart. What grows?', hint: 'Drag a glove away from the other one.' },
      { id: 'slide', guide: 'Slide the plates side by side. Stuck... stuck... snap!', hint: 'Keep pushing the glove up.' },
      { id: 'spots', guide: 'Quakes and volcanoes sit on the cracks. Tap one!', hint: 'Tap a 🌋 or a pulsing ring.' },
      { id: 'safe', guide: 'If the ground shakes: Drop, Cover, Hold on. Tap them in order.', hint: 'Start with Drop.' },
      { id: 'build', guide: 'Which shape stands? Guess, then build one and shake it.', hint: 'Tap Build and shake, then tap Shake!' }
    ],
    buildButton: 'Build and shake',
    cards: {
      boundary: {
        bump: { title: 'Bump', body: 'Two plates push together. Land crumples up into mountains. Sometimes one plate dives under the other.' },
        pull: { title: 'Pull apart', body: 'Two plates pull apart. Hot rock rises in the gap and makes new sea floor.' },
        slide: { title: 'Slide', body: 'Two plates slide past each other. They get stuck, then slip. A slip makes a quake.' }
      },
      toy: {
        bump: { title: 'A mountain!', emoji: '⛰️', body: 'Mountains rise where plates bump. The Himalayas still grow a little every year.' },
        dive: { title: 'A volcano!', emoji: '🌋', body: 'Where a sea plate dives, hot rock rises and pops out as a volcano. Steam, ash and gas puff out too.' },
        pull: { title: 'New sea floor!', emoji: '🌊', body: 'Hot rock fills the gap and makes new sea floor. The Mid-Atlantic Ridge grows about as fast as a fingernail.' },
        slide: { title: 'An earthquake!', emoji: '〰️', body: 'That is an earthquake. Most are tiny. Quakes happen all the time, and most are too small to feel.' }
      },
      build: { title: 'Look!', emoji: '🔺', body: 'Triangles stay stiff. A square with no brace can lean. The triangle tower has braces in every wall.' },
      quake: 'Quakes happen all the time. Most are too small to feel.',
      volcano: 'Many volcanoes sit near the edges of plates.',
      mountain: 'Mountains grow in different ways.',
      misses: { plates: 'That is not an edge. Try a coloured line.', spots: 'Try a 🌋 or a pulsing ring.' }
    },
    /* P3 play: Volcano pressure. Facts: the toy card above (steam, ash and gas puff out of a volcano). Lines are at most 14 words. */
    /* Guess first (FC.ui.guess) before the pull-apart toy. Fact: research/03_shaky_ground/facts.md G12, G14 and eli5 section 8 (hot rock rises into the gap and makes new sea floor). */
    guess: { pullQ: 'Plates pull apart under the sea. What fills the gap?', rock: 'Hot rock', water: 'Just water', ice: 'Ice',
      kind: 'Good guess! Hot rock rises and makes new sea floor.', right: 'Yes! Hot rock rises. Now watch.' },
    play: {
      volcano: {
        label: 'Hold', aria: 'Hold to build steam, then let go to puff',
        hint: 'Hold the volcano to build steam. Let go to puff!',
        full: 'Full of steam! Let go!',
        puff: 'Puff! Steam, ash and gas come out.',
        find: 'Turn the globe to find a 🌋.'
      }
    },
    safety: {
      moves: [
        { id: 'drop', label: 'Drop', emoji: '🧎', say: 'Get down on your hands and knees.' },
        { id: 'cover', label: 'Cover', emoji: '🪑', say: 'Cover your head and neck. Go under a strong table.' },
        { id: 'hold', label: 'Hold on', emoji: '✊', say: 'Hold on to the table leg until the shaking stops.' }
      ],
      wrong: ['First, Drop!', 'Next, Cover!', 'Last, Hold on!'],
      closing: 'Earthquakes are natural. Grown-ups know how to stay safe.',
      calm: 'The shaking stops. Then we check on each other.',
      question: 'What lives on all these mountains and flatlands?'
    },
    vocab: [
      { word: 'plate', emoji: '🍪', say: 'A big piece of Earth’s rocky skin.' },
      { word: 'earthquake', emoji: '〰️', say: 'When the ground shakes.' },
      { word: 'volcano', emoji: '🌋', say: 'A mountain where hot melted rock comes out.' },
      { word: 'mountain', emoji: '⛰️', say: 'Land pushed up high.' },
      { word: 'ridge', emoji: '🌊', say: 'A long crack in the sea floor.' }
    ],
    goFurther: [
      { type: 'read', title: 'What Is an Earthquake?', source: 'NASA Space Place', url: 'https://spaceplace.nasa.gov/earthquakes/en/', level: 'eli5', minutes: 5, note: 'A kid page with puzzle-piece plates.', checked: 'not yet opened' },
      { type: 'read', title: 'What Is a Volcano?', source: 'NASA Space Place', url: 'https://spaceplace.nasa.gov/volcanoes2/en/', level: 'eli5', minutes: 5, note: 'A short kid page.', checked: 'not yet opened' },
      { type: 'read', title: 'Earthquakes', source: 'National Geographic Kids', url: 'https://kids.nationalgeographic.com/science/article/earthquake', level: 'eli5', minutes: 5, note: 'A kid article with pictures.', checked: 'not yet opened' },
      { type: 'read', title: 'Here for Each Other: Earthquakes', source: 'Sesame Workshop', url: 'https://sesameworkshop.org/resources/here-for-each-other-earthquakes/', level: 'eli5', minutes: 5, note: 'Familiar friends help with feelings.', checked: 'not yet opened' },
      { type: 'watch', title: 'Why Do Volcanoes Erupt? (Explained for Kids)', source: 'YouTube', url: 'https://www.youtube.com/watch?v=jZJIaI1Ml0g', level: 'eli5', minutes: 5, note: 'Meant for kids, but not confirmed. A grown-up previews it first.', checked: 'not yet opened' },
      { type: 'make', title: 'Make a Volcano', source: 'NASA JPL', url: 'https://www.jpl.nasa.gov/edu/resources/project/make-a-volcano/', level: 'eli5', minutes: 60, note: 'A playdough cone and some fizz.', checked: 'not yet opened' },
      { type: 'make', title: 'Earthquake activity, grades K to 1', source: 'American Red Cross', url: 'https://www.redcross.org/content/dam/redcross/get-help/youth/pedro-supplemental-activity-EARTHQUAKE.pdf', level: 'eli5', minutes: 15, note: 'Practise Drop, Cover, Hold on together.', checked: 'not yet opened' },
      { type: 'diagram', title: 'The Ring of Fire', source: 'USGS This Dynamic Earth', url: 'https://pubs.usgs.gov/gip/dynamic/fire.html', level: '101', minutes: 5, note: 'A map of the ring. For grown-ups to share.', checked: 'not yet opened' }
    ],
    grownups: {
      goal: 'I can name three ways plates move (bump, pull apart, slide) and say what each makes. I can show Drop, Cover, Hold on.',
      misconceptions: [
        'Earthquakes are always big. Most are too small to feel.',
        'Every mountain is a volcano. Mountains grow in different ways; the Himalayas are pushed up where plates bump.',
        'A doorway is the safest place. Drop, Cover, Hold on is the advice.',
        'Scientists can name the day of the next quake. They watch, but cannot pick the day.',
        'The plates float on liquid. They ride on slow, soft rock.'
      ],
      ask: [
        'What do you already know about what to do if the ground shakes? Show me.',
        'Is anything about earthquakes interesting, or a little worrying? What would help?',
        'Where could we practise Drop, Cover, Hold on at home?',
        'Why do you think the volcano sits on the edge of a plate?'
      ],
      safetyNote: 'Drop, Cover, Hold on is general guidance, not a safety plan for any place or home. Read local advice from your city, school or national emergency agency. Gentle mode is on by default: shakes and sounds are softer.'
    }
  };
})();
