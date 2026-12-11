/* Felix Continents: small DOM helpers and inline SVG icons for the shell (classic script, sets FC.ui and FC.ui.dom).
 * Icons are inline SVG so they look the same on every device (emoji are used only for animals, things and the world buttons).
 * Licence: original code and drawings for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var SVGNS = 'http://www.w3.org/2000/svg';

  /* h('button', { class: 'x', onclick: fn, 'aria-label': 'y' }, 'text' | node | [children]) */
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, k) || attrs[k] == null || attrs[k] === false) continue;
      if (k === 'class') el.className = attrs[k];
      else if (k === 'text') el.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on' && typeof attrs[k] === 'function') el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    if (kids == null || kids === false) return el;
    if (Array.isArray(kids)) { for (var i = 0; i < kids.length; i++) add(el, kids[i]); return el; }
    el.appendChild(typeof kids === 'object' && kids.nodeType ? kids : document.createTextNode(String(kids)));
    return el;
  }
  function clear(el) { while (el && el.firstChild) el.removeChild(el.firstChild); return el; }
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* drawings: 24 x 24, stroked with currentColor */
  var ICONS = {
    plus:   '<path d="M12 4.5v15M4.5 12h15"/>',
    minus:  '<path d="M4.5 12h15"/>',
    close:  '<path d="M6 6l12 12M18 6L6 18"/>',
    check:  '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    back:   '<path d="M15.5 5.5L8 12l7.5 6.5z" fill="currentColor"/>',
    next:   '<path d="M8.5 5.5L16 12l-7.5 6.5z" fill="currentColor"/>',
    again:  '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4.5 4.5v4.5H9" />',
    globe:  '<circle cx="12" cy="12" r="8.5" fill="#6ec3ee"/><path d="M7.5 7.5c2-1.6 4.4-1 4.6.6.1 1.5-2 1.7-2.6 3.1-.5 1.2-2.2 1.4-2.8.3-.7-1.4-.5-3 .8-4z" fill="#bfe8d2" stroke-width="1.6"/><path d="M13.5 13c1.8-.8 4.3-.2 4.3 1.6 0 1.9-2.6 3.3-4 2.4-1-.7-1-3 -.3-4z" fill="#bfe8d2" stroke-width="1.6"/>',
    star:   '<path d="M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z" fill="#ffe9a8" stroke-linejoin="round"/>',
    bulb:   '<path d="M9 18h6M10 21h4M12 3.5a5.5 5.5 0 0 0-3.2 10c.7.6 1.2 1.3 1.2 2.2h4c0-.9.5-1.6 1.2-2.2a5.5 5.5 0 0 0-3.2-10z"/>'
  };
  /* icon('plus', { size: 28, width: 3.2 }) returns an <svg> element */
  function icon(name, o) {
    o = o || {};
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', o.size || 24);
    svg.setAttribute('height', o.size || 24);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'ico ico-' + name);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', o.width || 3);
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.innerHTML = ICONS[name] || '';
    return svg;
  }

  /* html strings from worlds go through this: no scripts, no inline handlers, no javascript: links */
  var BAD_TAGS = 'script,style,iframe,object,embed,link,meta,base,form';
  function setHTML(el, html) {
    var tpl = document.createElement('template');
    tpl.innerHTML = String(html == null ? '' : html);
    var bad = tpl.content.querySelectorAll(BAD_TAGS);
    for (var i = 0; i < bad.length; i++) bad[i].parentNode.removeChild(bad[i]);
    var all = tpl.content.querySelectorAll('*');
    for (var j = 0; j < all.length; j++) {
      var attrs = all[j].attributes;
      for (var k = attrs.length - 1; k >= 0; k--) {
        var n = attrs[k].name.toLowerCase(), v = String(attrs[k].value).replace(/\s+/g, '').toLowerCase();
        if (n.slice(0, 2) === 'on' || ((n === 'href' || n === 'src' || n === 'xlink:href') && v.indexOf('javascript:') === 0)) all[j].removeAttribute(attrs[k].name);
      }
    }
    clear(el);
    el.appendChild(tpl.content);
    return el;
  }

  function reduced() { return FC.settings ? FC.settings.reduced() : false; }
  /* run a CSS animation again from the start (a "pop") unless reduced motion is on */
  function pop(el, cls) {
    if (!el || reduced()) return;
    cls = cls || 'pop';
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  ui.dom = { h: h, add: add, clear: clear, $: $, clamp: clamp, icon: icon, setHTML: setHTML, reduced: reduced, pop: pop, ICONS: ICONS };
  ui.icon = icon;
})();
