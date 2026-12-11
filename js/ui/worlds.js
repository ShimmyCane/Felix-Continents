/* Felix Continents: the world registry (classic script, sets FC.worlds).
 *   FC.worlds.register({ id, title, emoji, tagline, color, enter(ctx), exit(), onResize?() })
 *   FC.worlds.get(id) / list() / ids() / order
 * The five worlds always appear in the dock in this order. Each world's own file registers itself; the shell never reaches inside.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var defs = {};
  var ORDER = ['planet', 'moving', 'shaky', 'land', 'weather'];

  function plainTitle(def) {                                      // "🌍 Our Planet" -> "Our Planet"
    var t = String(def.title || def.id || '');
    if (def.emoji && t.indexOf(def.emoji) === 0) t = t.slice(def.emoji.length);
    return t.replace(/^[\s‍️]+/, '');
  }

  function register(def) {
    if (!def || typeof def.id !== 'string') { if (FC.log) FC.log.error('FC.worlds.register needs an object with an id'); return null; }
    def.title = plainTitle(def) || def.id;
    if (typeof def.enter !== 'function') def.enter = function () {};
    if (typeof def.exit !== 'function') def.exit = function () {};
    defs[def.id] = def;
    if (FC.ui && FC.ui.dock && FC.ui.dock.refresh) FC.ui.dock.refresh();      // a world that registers late still shows up
    return def;
  }
  function ids() {
    var out = ORDER.filter(function (id) { return defs[id]; });
    Object.keys(defs).forEach(function (id) { if (out.indexOf(id) < 0) out.push(id); });
    return out;
  }

  FC.worlds = {
    register: register,
    get: function (id) { return defs[id] || null; },
    ids: ids,
    list: function () { return ids().map(function (id) { return defs[id]; }); },
    order: ORDER
  };
})();
