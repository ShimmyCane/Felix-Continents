/* PLACEHOLDER world "weather": the world's own agent overwrites this file. It only registers the world and runs a fake 3-step lesson
 * (js/ui/placeholder.js) so the shell can be tested. Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  if (!FC.worlds) return;
  FC.worlds.register({
    id: 'weather', title: 'Sun, Wind & Rain', emoji: '☀️', tagline: 'Why hot, cold, wet and dry places are where they are.', color: '#6ec3ee',
    enter: function (ctx) { FC.ui.placeholderWorld(ctx, 'weather'); },
    exit: function () {}
  });
})();
