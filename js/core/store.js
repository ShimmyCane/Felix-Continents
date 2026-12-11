/* Felix Continents: small key-value store (classic script, sets FC.store).
 * Everything is kept in localStorage under "felixContinents." as JSON. If storage is blocked (private mode, file:// quirks)
 * the values stay in memory for this visit, and nothing throws.
 * Same prefix as the old V1 to V5 pages, so the notes and the Family login are shared with them.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var PREFIX = 'felixContinents.';
  var memory = {};

  function storage() { try { return window.localStorage || null; } catch (e) { return null; } }

  function get(key, fallback) {
    var raw = null, ls = storage();
    try { raw = ls ? ls.getItem(PREFIX + key) : null; } catch (e) { raw = null; }
    if (raw == null && Object.prototype.hasOwnProperty.call(memory, key)) raw = memory[key];
    if (raw == null) return fallback;
    try {
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function set(key, value) {
    var raw;
    try { raw = JSON.stringify(value); } catch (e) { return false; }
    if (raw === undefined) return remove(key);
    memory[key] = raw;
    var ls = storage();
    try { if (ls) ls.setItem(PREFIX + key, raw); else return false; } catch (e) { return false; }   // quota or blocked: memory copy remains
    return true;
  }
  function remove(key) {
    delete memory[key];
    var ls = storage();
    try { if (ls) ls.removeItem(PREFIX + key); } catch (e) { /* blocked */ }
    return true;
  }

  FC.store = { get: get, set: set, remove: remove, PREFIX: PREFIX, available: function () { return !!storage(); } };
})();
