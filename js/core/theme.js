/* Felix Continents: the one place for colours, fonts and sizes (classic script, sets FC.theme).
 * Every module reads its colours from here so the whole app looks like one thing.
 * Pastel colours, bold dark outlines, offset shadows (see jimmy_preferences.md section 1).
 * Contrast: ink on every fill below is at least 4.5:1 except the pale ice and sea tones, which carry no text on their own. */
(function () {
  var FC = (window.FC = window.FC || {});

  var continents = {
    'africa':        { id: 'africa',        name: 'Africa',        color: '#ffc861', animal: '🦁' },
    'antarctica':    { id: 'antarctica',    name: 'Antarctica',    color: '#f4fbff', animal: '🐧' },
    'asia':          { id: 'asia',          name: 'Asia',          color: '#9ad98d', animal: '🐼' },
    'europe':        { id: 'europe',        name: 'Europe',        color: '#c7a9f2', animal: '🦊' },
    'north-america': { id: 'north-america', name: 'North America', color: '#ff9f7f', animal: '🦅' },
    'oceania':       { id: 'oceania',       name: 'Australia & Oceania', short: 'Oceania', color: '#6fd3d9', animal: '🦘' },
    'south-america': { id: 'south-america', name: 'South America', color: '#ff9ec1', animal: '🦙' }
  };

  FC.theme = {
    ink: '#2f2d3d',          // outlines and text
    inkSoft: '#5b5870',      // secondary text (4.5:1 on paper)
    paper: '#fffdf7',        // cards
    cream: '#fff6e6',        // page background
    sun: '#ffe9a8',          // gear button, highlights
    mint: '#bfe8d2',         // "on" buttons, success
    grape: '#8a7cf0',        // accents, sliders
    coral: '#ff8a7a',        // warnings, hot
    sky: '#6ec3ee',          // cold, water
    white: '#ffffff',

    font: 'ui-rounded, "SF Pro Rounded", "Nunito", "Quicksand", system-ui, -apple-system, "Segoe UI", sans-serif',
    line: 3,                 // bold outline width in CSS px for UI; map outlines scale from 2 to 3
    radius: 18,
    shadow: '0 4px 0 #2f2d3d',

    ocean: { rim: '#8fcbe8', mid: '#b5e3f8', light: '#d7f1fc', glow: '#e9f8ff' },
    continents: continents,
    continentOrder: ['north-america', 'south-america', 'europe', 'africa', 'asia', 'oceania', 'antarctica'],

    // plates (drift and earthquake worlds). EA = Eurasia. Colours follow the continent they carry.
    plates: {
      NA: '#ff9f7f', SA: '#ff9ec1', AF: '#ffc861', EA: '#c7a9f2', IN: '#ff8f8f', AU: '#6fd3d9', AN: '#f4fbff'
    },

    // the three ways plates meet. The same colours are used on the globe lines, the buttons and the cross-section.
    move: {
      bump:  { id: 'bump',  name: 'Bump',       tech: 'convergent', color: '#ff7a6b', icon: '➡️⬅️' },
      pull:  { id: 'pull',  name: 'Pull apart', tech: 'divergent',  color: '#4fb3ee', icon: '⬅️➡️' },
      slide: { id: 'slide', name: 'Slide',      tech: 'transform',  color: '#ffbe3d', icon: '⬆️⬇️' }
    },

    // land and life (biomes)
    biomes: {
      ice:        { name: 'Ice',          color: '#f3fbff', emoji: '🧊' },
      tundra:     { name: 'Cold tundra',  color: '#d5e2cf', emoji: '🥶' },
      taiga:      { name: 'Cold woods',   color: '#7fb98a', emoji: '🌲' },
      forest:     { name: 'Woods',        color: '#a6d18f', emoji: '🌳' },
      rainforest: { name: 'Jungle',       color: '#4fae7c', emoji: '🌴' },
      grass:      { name: 'Grassy flatlands', color: '#e3e08f', emoji: '🌾' },
      desert:     { name: 'Desert',       color: '#f6d48e', emoji: '🏜️' },
      mountain:   { name: 'Mountains',    color: '#c9b8e6', emoji: '⛰️' }
    },

    // features drawn on the globe
    feature: { mountain: '#8e7cc3', volcano: '#ff8a65', quake: '#ffbe3d', river: '#4fb3ee', ice: '#eaf6ff' },

    // sizes (CSS px)
    touch: { min: 48, kid: 68 }
  };
})();
