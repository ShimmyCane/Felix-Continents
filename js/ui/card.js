/* Felix Continents: the info card, a speech bubble (classic script, sets FC.ui.card).
 *   FC.ui.card.show({ title, emoji, color?, body (html string), actions?: [{ label, onClick }], anchor?: { x, y }, speak?, onClose? })
 *   FC.ui.card.hide()
 * One card at a time. With an anchor (CSS pixels on the screen) the bubble sits above or below that point with a little tail pointing at it;
 * without one it sits top right (below the guide card on a narrow screen). It has a big X and a speaker button, and closes on a tap
 * anywhere else or on Escape. The html body is cleaned first (no scripts, no inline handlers).
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom;
  var el = null, opts = null, openedAt = 0, bound = false;

  function plain(html) {
    var d = document.createElement('div');
    dom.setHTML(d, html);
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function topLimit() {
    var bar = document.querySelector('.topbar');
    return bar ? bar.getBoundingClientRect().bottom : 56;
  }
  function place() {
    var vw = window.innerWidth, vh = window.innerHeight, m = 12, a = opts && opts.anchor;
    el.classList.remove('tail-up', 'tail-down');
    el.style.left = '0px'; el.style.top = '0px';
    var r = el.getBoundingClientRect(), w = r.width, h = r.height, top = topLimit(), left, t;
    if (a && typeof a.x === 'number' && typeof a.y === 'number') {
      left = dom.clamp(a.x - w / 2, m, Math.max(m, vw - w - m));
      var above = a.y - h - 20 >= top;
      var below = a.y + 20 + h <= vh - m;
      var obs = ['guide', 'tray'].map(function (id) { var o = dom.$(id); return o && !o.hidden && o.offsetWidth ? o.getBoundingClientRect() : null; }).filter(Boolean);
      var clear = function (tt) { return obs.every(function (q) { return tt >= q.bottom + 4 || tt + h <= q.top - 4 || left >= q.right + 4 || left + w <= q.left - 4; }); };
      var tAbove = a.y - h - 20, tBelow = a.y + 20;
      var useAbove = above && clear(tAbove), useBelow = below && clear(tBelow);       // never sit on the guide's Next button
      if (useAbove || useBelow) {
        t = useAbove ? tAbove : tBelow;
        el.classList.add(useAbove ? 'tail-down' : 'tail-up');
        el.style.setProperty('--tail-x', dom.clamp(a.x - left, 28, w - 28) + 'px');
        el.style.left = Math.round(left) + 'px'; el.style.top = Math.round(t) + 'px';
        return;
      }
    }
    left = Math.max(m, vw - w - m);
    t = top + 8;
    var g = dom.$('guide');
    if (g && !g.hidden) {                                         // do not sit on the guide card
      var gr = g.getBoundingClientRect();
      if (gr.right > left - 6 && gr.bottom + 8 + h <= vh - m) t = Math.max(t, gr.bottom + 8);
    }
    el.style.removeProperty('--tail-x');
    el.style.left = Math.round(left) + 'px'; el.style.top = Math.round(t) + 'px';
  }

  function onOutside(e) {
    if (!el || el.hidden) return;
    if (el.contains(e.target)) return;
    if (e.timeStamp && openedAt && e.timeStamp < openedAt) return;      // the very tap that opened it
    hide();
  }
  function onKey(e) { if (e.key === 'Escape' && el && !el.hidden && !(ui.modal && ui.modal.isOpen())) hide(); }
  function bind() {
    if (bound) return;
    bound = true;
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', function () { if (el && !el.hidden) place(); });
  }

  function show(o) {
    el = el || dom.$('infoCard');
    if (!el) return;
    if (!el.hidden) hide();
    opts = o || {};
    bind();
    var speakText = opts.speak || ((opts.title ? opts.title + '. ' : '') + plain(opts.body));
    var body = dom.h('div', { class: 'info-body' });
    dom.setHTML(body, opts.body);
    var head = dom.h('div', { class: 'info-head' }, [
      opts.emoji ? dom.h('div', { class: 'info-emoji', 'aria-hidden': 'true', text: opts.emoji, style: opts.color ? 'background:' + opts.color : null }) : null,
      dom.h('h3', { class: 'info-title', text: opts.title || '' }),
      dom.h('button', { type: 'button', class: 'speak-btn', 'aria-label': 'Read this out loud', text: '🔊',
        onclick: function () { if (FC.audio) FC.audio.play('tap'); if (FC.speak) FC.speak.say(speakText); } }),
      dom.h('button', { type: 'button', class: 'mini-btn', 'aria-label': 'Close', onclick: function () { if (FC.audio) FC.audio.play('tap'); hide(); } }, ui.icon('close', { size: 24, width: 3.4 }))
    ]);
    var scroll = dom.h('div', { class: 'info-scroll' }, [head, body]);
    if (opts.actions && opts.actions.length) {
      scroll.appendChild(dom.h('div', { class: 'info-actions' }, opts.actions.map(function (a, i) {
        return dom.h('button', { type: 'button', class: 'guide-btn guide-btn--' + (i === 0 ? 'primary' : 'ghost'), text: a.label, onclick: function () {
          if (FC.audio) FC.audio.play('tap');
          try { if (a.onClick) a.onClick(); } catch (err) { if (FC.log) FC.log.error('A card button failed: ' + (err && err.message)); }
        } });
      })));
    }
    dom.clear(el);
    el.appendChild(scroll);
    el.setAttribute('aria-label', opts.title || 'Details');
    el.hidden = false;
    place();
    openedAt = e0();
    dom.pop(el);
    if (FC.settings && FC.settings.S.read && FC.settings.S.sound && FC.speak) FC.speak.say(speakText);
  }
  function e0() { return window.performance && performance.now ? performance.now() : 0; }
  function hide() {
    if (!el || el.hidden) return;
    el.hidden = true;
    dom.clear(el);
    var o = opts; opts = null;
    if (o && typeof o.onClose === 'function') { try { o.onClose(); } catch (err) { /* ignore */ } }
  }

  ui.card = { show: show, hide: hide, isOpen: function () { return !!el && !el.hidden; }, el: function () { return el || dom.$('infoCard'); } };
})();
