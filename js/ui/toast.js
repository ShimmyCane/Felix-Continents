/* Felix Continents: toasts (classic script, sets FC.ui.toast).
 *   FC.ui.toast.hide()   clear it now (a guess card hides it so it never sits on the buttons)
 *   FC.ui.toast(text, { ms: 2400, kind: 'info' | 'good' | 'warn' })   one short message at a time, above the dock, never over the gear
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var timer = null, lastText = '';

  function toast(text, opts) {
    opts = opts || {};
    var host = ui.dom.$('toastHost');
    if (!host) return;
    clearTimeout(timer);
    ui.dom.clear(host);
    lastText = String(text == null ? '' : text);
    host.appendChild(ui.dom.h('div', { class: 'toast' + (opts.kind === 'good' ? ' toast--good' : opts.kind === 'warn' ? ' toast--warn' : ''), text: lastText }));
    timer = setTimeout(function () { ui.dom.clear(host); }, opts.ms || 2400);
  }
  toast.hide = function () { clearTimeout(timer); var h = ui.dom.$('toastHost'); if (h) ui.dom.clear(h); };
  toast.last = function () { return lastText; };
  toast.visible = function () { var h = ui.dom.$('toastHost'); return !!(h && h.firstChild); };
  ui.toast = toast;
})();
