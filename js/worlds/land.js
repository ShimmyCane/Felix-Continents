/* PLACEHOLDER world "land": the world's own agent overwrites this file. It only registers the world and runs a fake 3-step lesson
 * (js/ui/placeholder.js) so the shell can be tested. Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  if (!FC.worlds) return;
  FC.worlds.register({
    id: 'land', title: 'Land & Life', emoji: '🌲', tagline: 'Flatlands, mountains, woods, jungle and desert.', color: '#9ad98d',
    enter: function (ctx) { FC.ui.placeholderWorld(ctx, 'land'); },
    exit: function () {}
  });
})();
