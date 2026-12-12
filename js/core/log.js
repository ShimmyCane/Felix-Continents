/* Felix Continents: error log (classic script, sets FC.log).
 * Collects every problem so the bottom error panel in the settings drawer can show it when "Show errors" is on.
 * Errors never pop up on their own and never use alert(). Page errors and unhandled promise rejections are caught here too.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var MAX = 200;
  var items = [];
  var listeners = [];

  function two(n) { return (n < 10 ? '0' : '') + n; }
  function clock() { var d = new Date(); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()); }
  function textOf(x) {
    if (x == null) return 'Unknown problem';
    if (typeof x === 'string') return x;
    if (x && x.message) return String(x.message);
    try { return String(x); } catch (e) { return 'Unknown problem'; }
  }
  function emit() {
    for (var i = 0; i < listeners.length; i++) {
      if (listeners[i].type !== 'change') continue;
      try { listeners[i].fn(items.slice()); } catch (e) { /* a broken listener must not break logging */ }
    }
  }

  /* FC.log.error(message, { quiet: true })  quiet = do not copy to the browser console (for expected problems such as being offline). */
  function error(msg, opts) {
    var m = textOf(msg);
    items.push(clock() + '  ' + m);
    if (items.length > MAX) items.shift();
    if (!(opts && opts.quiet)) {
      try { if (window.console && window.console.error) window.console.error('[Felix Continents] ' + m); } catch (e) { /* no console */ }
    }
    emit();
  }

  FC.log = {
    error: error,
    list: function () { return items.slice(); },
    clear: function () { items.length = 0; emit(); },
    count: function () { return items.length; },
    on: function (type, fn) { listeners.push({ type: type, fn: fn }); return function () { FC.log.off(type, fn); }; },
    off: function (type, fn) { listeners = listeners.filter(function (l) { return !(l.type === type && l.fn === fn); }); }
  };

  /* page errors (the browser already prints these, so they are logged quietly) */
  window.addEventListener('error', function (e) {
    var t = e && e.target;
    if (t && t !== window && (t.src || t.href)) {            // a script, stylesheet or image that did not load
      error('Could not load ' + (t.src || t.href).replace(/^.*\/(js|css|vendor)\//, '$1/'), { quiet: true });
      return;
    }
    var where = e && e.filename ? ' (' + String(e.filename).replace(/^.*\//, '') + ':' + (e.lineno || 0) + ')' : '';
    error(textOf(e && (e.message || e.error)) + where, { quiet: true });
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    error('Promise problem: ' + textOf(e && e.reason), { quiet: true });
  });
})();
