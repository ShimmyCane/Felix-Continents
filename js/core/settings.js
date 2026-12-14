/* Felix Continents: version and settings (classic script, sets FC.VERSION and FC.settings).
 *   FC.settings.S                the live settings: { sound, read, spin, labels, borders, cities, gentle, reduceMotion, showErrors }, each 0 or 1
 *   FC.settings.set(key, value)  changes one, saves it, and tells the listeners
 *   FC.settings.on('change', fn) fn(key, value, S) runs after every change (returns a function that stops listening)
 *   FC.settings.reduced()        true when reduced motion is wanted: the switch in the drawer OR the device setting
 * Only the settings that were changed are saved (key "felixContinents.settings", shared with the old V1 to V5 pages, whose own
 * keys are kept). reduceMotion follows the device setting until somebody changes it here.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  FC.VERSION = '0.5.0';

  var KEYS = ['sound', 'read', 'spin', 'labels', 'borders', 'cities', 'gentle', 'reduceMotion', 'showErrors'];
  var DEFAULTS = { sound: 1, read: 0, spin: 1, labels: 1, borders: 0, cities: 1, gentle: 1, reduceMotion: 0, showErrors: 0 };

  var mq = null;
  try { mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null; } catch (e) { mq = null; }
  function mediaReduced() { return !!(mq && mq.matches); }

  var S = {};
  var overrides = {};
  var listeners = [];

  function flag(v) { return (v === '0' || v === 'false' || !v) ? 0 : 1; }
  function rebuild() {
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i];
      if (Object.prototype.hasOwnProperty.call(overrides, k)) S[k] = overrides[k];
      else S[k] = k === 'reduceMotion' ? (mediaReduced() ? 1 : 0) : DEFAULTS[k];
    }
  }
  function load() {
    var raw = FC.store ? FC.store.get('settings', {}) : {};
    overrides = {};
    if (raw && typeof raw === 'object') {
      for (var i = 0; i < KEYS.length; i++) {
        if (Object.prototype.hasOwnProperty.call(raw, KEYS[i])) overrides[KEYS[i]] = flag(raw[KEYS[i]]);
      }
    }
    rebuild();
  }
  function emit(key, value) {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](key, value, S); } catch (e) { if (FC.log) FC.log.error('A settings listener failed: ' + (e && e.message)); }
    }
    try { window.dispatchEvent(new CustomEvent('fc:settings', { detail: { key: key, value: value } })); } catch (e) { /* old browser */ }
  }

  function set(key, value) {
    if (KEYS.indexOf(key) < 0) { if (FC.log) FC.log.error('Unknown setting: ' + key); return undefined; }
    var v = flag(value);
    overrides[key] = v;
    S[key] = v;
    if (FC.store) {
      var raw = FC.store.get('settings', {});                  // keep the keys that the old pages saved
      if (!raw || typeof raw !== 'object') raw = {};
      raw[key] = v;
      FC.store.set('settings', raw);
    }
    emit(key, v);
    return v;
  }

  load();
  if (mq) {                                                    // the device setting changed while the page is open
    var onMedia = function () {
      if (!Object.prototype.hasOwnProperty.call(overrides, 'reduceMotion')) rebuild();   // follow the device until somebody chooses
      emit('reduceMotion', S.reduceMotion);                    // reduced() also depends on the device, so listeners look again
    };
    if (mq.addEventListener) mq.addEventListener('change', onMedia); else if (mq.addListener) mq.addListener(onMedia);
  }

  FC.settings = {
    S: S,
    KEYS: KEYS,
    DEFAULTS: DEFAULTS,
    set: set,
    on: function (type, fn) {
      if (type !== 'change' || typeof fn !== 'function') return function () {};
      listeners.push(fn);
      return function () { FC.settings.off(type, fn); };
    },
    off: function (type, fn) { listeners = listeners.filter(function (f) { return f !== fn; }); },
    reduced: function () { return !!S.reduceMotion || mediaReduced(); }
  };
})();
