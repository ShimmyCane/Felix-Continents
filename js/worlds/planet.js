/* PLACEHOLDER world "planet": the world's own agent overwrites this file. It only registers the world and runs a fake 3-step lesson
 * (js/ui/placeholder.js) so the shell can be tested. Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  if (!FC.worlds) return;
  FC.worlds.register({
    id: 'planet', title: 'Our Planet', emoji: '🌍', tagline: 'Seven continents, five oceans and the poles.', color: '#bfe8d2',
    enter: function (ctx) { FC.ui.placeholderWorld(ctx, 'planet'); },
    exit: function () {}
  });
})();
