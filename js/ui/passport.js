/* Felix Continents: the passport (classic script, sets FC.ui.passport).
 *   FC.ui.passport.stamp(worldId) -> true if it is a new stamp     FC.ui.passport.has(worldId)
 *   FC.ui.passport.count() / total() / list() / reset() / show() / hide()
 * One star stamp per finished world, saved with FC.store under the key 'passport' as { worldId: 'ISO time' }. The header button shows "n/5".
 * The modal has five slots (emoji, name); a new stamp drops in with a little animation. No scores, no timers, nothing to lose.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom;
  var KEY = 'passport';
  var TILT = [-6, 4, -3, 6, -5];
  var stamps = {};
  var justStamped = null, handle = null;

  function load() { var s = FC.store ? FC.store.get(KEY, {}) : {}; stamps = (s && typeof s === 'object' && !Array.isArray(s)) ? s : {}; }
  function save() { if (FC.store) FC.store.set(KEY, stamps); }
  function ids() { return (FC.worlds && FC.worlds.order) ? FC.worlds.order.slice() : ['planet', 'moving', 'shaky', 'land', 'weather']; }
  function total() { return ids().length; }
  function has(id) { return Object.prototype.hasOwnProperty.call(stamps, id); }
  function count() { return ids().filter(has).length; }

  function renderCounter(popIt) {
    var n = count(), t = total(), c = dom.$('passportCount'), b = dom.$('passportBtn');
    if (c) c.textContent = n + '/' + t;
    if (b) {
      b.setAttribute('aria-label', 'My passport: ' + n + ' of ' + t + ' stamps');
      if (popIt) dom.pop(b);
    }
  }

  function slot(id, i) {
    var def = FC.worlds && FC.worlds.get(id), done = has(id);
    var emoji = (def && def.emoji) || '⭐', name = (def && def.title) || id;
    var s = dom.h('div', { class: 'stamp-slot' + (done ? ' is-stamped' : '') + (justStamped === id ? ' stamp-in' : ''), 'data-world': id,
      style: '--tilt:' + TILT[i % TILT.length] + 'deg;' + (def && def.color ? '--stamp:' + def.color : '') }, [
      dom.h('div', { class: 'stamp-ring' }, dom.h('span', { class: 'stamp-emoji', 'aria-hidden': 'true', text: emoji })),
      dom.h('div', { class: 'stamp-name', text: name }),
      dom.h('div', { class: 'stamp-state', text: done ? 'Stamped ⭐' : 'Not yet' })
    ]);
    return s;
  }
  function renderSheet() {
    if (!handle) return;
    var body = handle.body;
    dom.clear(body);
    body.appendChild(dom.h('p', { class: 'modal-lead', text: count() >= total() ? 'All ' + total() + ' stamps! You are a world explorer.' : 'Finish a world to get its star stamp.' }));
    body.appendChild(dom.h('div', { class: 'stamps' }, ids().map(slot)));
    body.appendChild(dom.h('p', { class: 'gf-hint', text: count() + ' of ' + total() + ' stamps' }));
  }

  function stamp(id) {
    if (!id) return false;
    var fresh = !has(id);
    if (fresh) { stamps[id] = new Date().toISOString(); save(); justStamped = id; }
    renderCounter(fresh);
    if (ui.dock) ui.dock.refresh();
    if (fresh) renderSheet();
    return fresh;
  }
  function reset() { stamps = {}; justStamped = null; if (FC.store) FC.store.remove(KEY); renderCounter(false); if (ui.dock) ui.dock.refresh(); renderSheet(); }

  function show() {
    if (!ui.modal) return null;
    handle = ui.modal.open({ title: 'My passport', className: 'passport-sheet', onClose: function () { handle = null; justStamped = null; },
      build: function (b, h) { handle = h; renderSheet(); } });
    return handle;
  }
  function hide() { if (handle) handle.close(); }

  function init() {
    load();
    renderCounter(false);
    var b = dom.$('passportBtn');
    if (b && !b.__fcBound) { b.__fcBound = true; b.addEventListener('click', function () { if (FC.audio) FC.audio.play('tap'); show(); }); }
    if (ui.dock) ui.dock.refresh();
  }
  load();

  ui.passport = { init: init, stamp: stamp, has: has, count: count, total: total, list: function () { return ids().filter(has); }, reset: reset, show: show, hide: hide, render: function () { renderCounter(false); } };
})();
