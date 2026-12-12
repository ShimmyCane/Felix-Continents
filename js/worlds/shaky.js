/* PLACEHOLDER world "shaky": the world's own agent overwrites this file. It only registers the world and runs a fake 3-step lesson
 * (js/ui/placeholder.js) so the shell can be tested. Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  if (!FC.worlds) return;
  FC.worlds.register({
    id: 'shaky', title: 'Shaky Ground', emoji: '🌋', tagline: 'Plates bump, pull apart and slide.', color: '#ff9f7f',
    enter: function (ctx) { FC.ui.placeholderWorld(ctx, 'shaky'); },
    exit: function () {}
  });
})();
