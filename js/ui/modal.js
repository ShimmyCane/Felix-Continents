/* Felix Continents: one modal sheet at a time (classic script, sets FC.ui.modal). Used by the passport and the go-further sheet.
 *   FC.ui.modal.open({ title, className, build(bodyEl, handle), onClose() }) -> handle { el, body, close() }
 * Closes on the big X, on Escape and on a tap outside the sheet. Keeps the keyboard focus inside, hides the rest from touch and screen
 * readers while open (inert), and gives focus back to the button that opened it. Modals sit above everything, even the gear.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom;
  var current = null, seq = 0;

  function focusables(root) {
    return Array.prototype.slice.call(root.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'))
      .filter(function (n) { return !n.hidden && n.offsetParent !== null; });
  }
  function setInert(on) {
    var root = dom.$('modalRoot'), app = dom.$('app');
    if (!root || !app) return;
    Array.prototype.forEach.call(app.children, function (c) {
      if (c === root || c.id === 'toastHost' || c.id === 'confettiCanvas') return;
      if (on) c.setAttribute('inert', ''); else c.removeAttribute('inert');
    });
  }

  function close() {
    var m = current;
    if (!m) return;
    current = null;
    document.removeEventListener('keydown', m.onKey, true);
    if (m.backdrop.parentNode) m.backdrop.parentNode.removeChild(m.backdrop);
    setInert(false);
    try { if (m.opts.onClose) m.opts.onClose(); } catch (e) { FC.log && FC.log.error('Closing a sheet failed: ' + (e && e.message)); }
    if (m.opener && document.body.contains(m.opener) && !m.opener.disabled) { try { m.opener.focus(); } catch (e) { /* gone */ } }
  }

  function open(opts) {
    opts = opts || {};
    var root = dom.$('modalRoot');
    if (!root) return null;
    if (current) close();
    var id = 'modalTitle' + (++seq);
    var opener = document.activeElement;
    var closeBtn = dom.h('button', { type: 'button', class: 'mini-btn', 'aria-label': 'Close' }, ui.icon('close', { size: 26, width: 3.4 }));
    var body = dom.h('div', { class: 'modal-body' });
    var sheet = dom.h('div', { class: 'modal-sheet' + (opts.className ? ' ' + opts.className : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id }, [
      dom.h('div', { class: 'modal-head' }, [dom.h('h2', { id: id, text: opts.title || '' }), closeBtn]), body]);
    var backdrop = dom.h('div', { class: 'modal-backdrop' }, sheet);
    var handle = { el: sheet, body: body, close: close, title: opts.title || '' };

    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = focusables(sheet);
      if (!f.length) { e.preventDefault(); return; }
      var first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (!sheet.contains(a)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
    }
    closeBtn.addEventListener('click', function () { if (FC.audio) FC.audio.play('tap'); close(); });
    backdrop.addEventListener('pointerdown', function (e) { if (e.target === backdrop) close(); });

    current = { backdrop: backdrop, opts: opts, onKey: onKey, opener: opener, handle: handle };
    root.appendChild(backdrop);
    setInert(true);
    document.addEventListener('keydown', onKey, true);
    if (typeof opts.build === 'function') {
      try { opts.build(body, handle); } catch (e) { FC.log && FC.log.error('Building a sheet failed: ' + (e && e.message)); }
    }
    dom.pop(sheet);
    try { closeBtn.focus({ preventScroll: true }); } catch (e) { /* fine */ }
    return handle;
  }

  ui.modal = { open: open, close: close, isOpen: function () { return !!current; }, current: function () { return current ? current.handle : null; } };
})();
