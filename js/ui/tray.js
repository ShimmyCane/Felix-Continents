/* Felix Continents: the controls tray (classic script, sets FC.ui.tray).
 *   FC.ui.tray.mount(element) -> element   a world puts its controls (slider, mode buttons, game status) here, in a row above the dock
 *   FC.ui.tray.clear()                     removes everything again (the shell does this whenever the world changes)
 * The tray grows upwards with its content, hides itself when empty, and never overlaps the dock. Plain buttons and range sliders
 * that are mounted get the shell look by default (css/app.css, :where rules), and a world can restyle them freely.
 * It also keeps the CSS variable --stack-h (the height of tray plus dock) up to date so toasts stay above both.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom;
  var tray = null, ro = null;

  function el() { return tray || (tray = dom.$('tray')); }
  function measure() {
    var b = dom.$('bottom');
    if (!b) return;
    var r = b.getBoundingClientRect();
    document.documentElement.style.setProperty('--stack-h', Math.max(0, Math.round(window.innerHeight - r.top)) + 'px');
  }
  function mount(node) {
    var t = el();
    if (!t || !node) return node;
    t.appendChild(node);
    t.hidden = false;
    measure();
    return node;
  }
  function clear() {
    var t = el();
    if (!t) return;
    dom.clear(t);
    t.hidden = true;
    measure();
  }
  function init() {
    measure();
    var b = dom.$('bottom');
    if (b && typeof ResizeObserver === 'function' && !ro) { ro = new ResizeObserver(measure); ro.observe(b); }
    window.addEventListener('resize', measure);
  }

  ui.tray = { mount: mount, clear: clear, init: init, measure: measure, el: el, isEmpty: function () { var t = el(); return !t || !t.firstChild; } };
})();
