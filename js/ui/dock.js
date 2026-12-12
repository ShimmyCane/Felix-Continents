/* Felix Continents: the world dock, bottom centre (classic script, sets FC.ui.dock).
 *   FC.ui.dock.setProgress(worldId, 0..1)   a thin bar on the button while a lesson runs; at 1 (or a stamp in the passport) a star shows on the corner
 *   FC.ui.dock.setCurrent(worldId) / refresh()
 * Five buttons in the order Our Planet, Moving Land, Shaky Ground, Land & Life, Sun, Wind & Rain. The current world is mint with a thicker border.
 * A tap calls FC.app.go(id). On a phone only the icons show (the names stay in aria-label).
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom;
  var progress = {}, currentId = null, bound = false;

  function buttons() { return Array.prototype.slice.call(document.querySelectorAll('#dock .dock-btn')); }

  function refresh() {
    buttons().forEach(function (b) {
      var id = b.getAttribute('data-world'), def = FC.worlds && FC.worlds.get(id);
      if (def) {
        b.querySelector('.dock-emoji').textContent = def.emoji || b.querySelector('.dock-emoji').textContent;
        b.querySelector('.dock-label').textContent = def.shortTitle || def.title;
        b.setAttribute('aria-label', def.title);
      }
      var stamped = !!(ui.passport && ui.passport.has && ui.passport.has(id)), p = progress[id] || 0;
      var done = stamped || p >= 1;
      b.querySelector('.dock-star').hidden = !done;
      var partial = !done && p > 0 && p < 1;
      b.classList.toggle('has-progress', partial);
      b.querySelector('.dock-bar i').style.width = (partial ? Math.round(p * 100) : 0) + '%';
      b.classList.toggle('is-current', id === currentId);
      if (id === currentId) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      b.classList.toggle('is-done', done);
    });
  }
  function setCurrent(id) { currentId = id; refresh(); }
  function setProgress(id, p) { progress[id] = dom.clamp(+p || 0, 0, 1); refresh(); }

  function init() {
    if (!bound) {
      bound = true;
      var nav = dom.$('dock');
      if (nav) nav.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.dock-btn') : null;
        if (!b) return;
        var id = b.getAttribute('data-world');
        if (!FC.worlds || !FC.worlds.get(id)) { if (ui.toast) ui.toast('That world is not ready yet.', { kind: 'warn' }); return; }
        if (FC.app && FC.app.go) { if (FC.app.go(id) === false && FC.audio) FC.audio.play('tap'); }
      });
    }
    refresh();
  }

  ui.dock = { init: init, refresh: refresh, setCurrent: setCurrent, setProgress: setProgress, current: function () { return currentId; } };
})();
