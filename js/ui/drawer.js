/* Felix Continents: the ⚙️ drawer and the error panel (classic script, sets FC.ui.drawer).
 *   FC.ui.drawer.open() / close() / toggle() / isOpen() / openPanel(name)
 * Order (from the family settings-gear recipe): short description, the On/Off switches, For grown-ups (what each world teaches, the go-further
 * links behind the same press-and-hold gate, Start again), Old versions, Family login, Notes for improvement, Version, About, and last Show errors.
 * Every panel folds with a ▸/▾ header that stays visible. The switches only call FC.settings; the globe hears about them from the shell (js/app.js).
 * The error panel sits at the bottom (left 16 px, right 100 px, clear of the gear) and shows only when "Show errors" is on.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom;
  var opened = false, bound = false, ro = null;

  function $(id) { return dom.$(id); }
  function root() { return document.documentElement; }

  /* ---- the switches ---- */
  function renderSettings() {
    var S = FC.settings.S;
    Array.prototype.forEach.call(document.querySelectorAll('.seg[data-key]'), function (seg) {
      var v = String(S[seg.getAttribute('data-key')]);
      Array.prototype.forEach.call(seg.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === v)); });
    });
    if ($('showErrors')) $('showErrors').checked = !!S.showErrors;
    renderErrors();
  }

  /* ---- errors at the bottom ---- */
  function renderErrors() {
    var box = $('errorsPanel');
    if (!box) return;
    var show = !!FC.settings.S.showErrors;
    box.hidden = !show;
    var lines = FC.log ? FC.log.list() : [];
    box.textContent = lines.length ? lines.join('\n') : 'No problems so far.';
    if (show) box.scrollTop = box.scrollHeight;
    measureErrors();
  }
  function measureErrors() {
    var box = $('errorsPanel');
    var h = box && !box.hidden ? box.getBoundingClientRect().height : 0;
    root().style.setProperty('--errors-top', h ? Math.round(h + 16 + 10) + 'px' : '0px');   // the drawer ends above the panel
  }

  /* ---- panels ---- */
  function setPanel(head, open) {
    var body = $(head.getAttribute('aria-controls'));
    head.setAttribute('aria-expanded', String(open));
    head.querySelector('.chev').textContent = open ? '▾' : '▸';
    if (body) body.hidden = !open;
    if (open) {
      var name = head.parentNode.parentNode.getAttribute('data-panel');
      if (name === 'grownups') buildGrownups();
      else if (name === 'refs') buildRefs();
      else if (name === 'about') buildAbout();
      else if (name === 'notes') { if (ui.notesPanel) ui.notesPanel.renderNotes(); if (ui.askMore) ui.askMore.renderFeedback(); }
      else if (name === 'family' && ui.notesPanel) ui.notesPanel.renderFamily();
    }
  }
  function openPanel(name, open) {
    var head = document.querySelector('.panel[data-panel="' + name + '"] .panel-head');
    if (head) setPanel(head, open !== false);
  }

  function listOf(items) { return dom.h('ul', null, items.map(function (t) { return dom.h('li', { text: t }); })); }
  function buildGrownups() {
    var box = $('grownupsBody');
    if (!box) return;
    dom.clear(box);
    var worlds = FC.worlds ? FC.worlds.list() : [];
    worlds.forEach(function (def) {
      var data = FC.data && FC.data.lessons && FC.data.lessons[def.id], g = data && data.grownups;
      var blk = dom.h('div', { class: 'world-block' }, [dom.h('h4', { text: (def.emoji || '') + ' ' + def.title }), dom.h('p', { text: (data && data.tagline) || def.tagline || '' })]);
      if (g && g.goal) blk.appendChild(dom.h('p', null, [dom.h('strong', { text: 'Goal: ' }), g.goal]));
      if (g && g.misconceptions && g.misconceptions.length) { blk.appendChild(dom.h('p', null, dom.h('strong', { text: 'Common mix-ups' }))); blk.appendChild(listOf(g.misconceptions)); }
      if (g && g.ask && g.ask.length) { blk.appendChild(dom.h('p', null, dom.h('strong', { text: 'Ask your child' }))); blk.appendChild(listOf(g.ask)); }
      if (!g) blk.appendChild(dom.h('p', { class: 'note-line', text: 'Notes for grown-ups are coming.' }));
      var links = data && data.goFurther;
      if (links && links.length && ui.goFurther) {
        blk.appendChild(dom.h('p', null, dom.h('strong', { text: 'Go further' })));
        blk.appendChild(ui.goFurther.renderList(dom.h('div'), links));
      }
      box.appendChild(blk);
    });
    if (!worlds.length) box.appendChild(dom.h('p', { class: 'note-line', text: 'No worlds are loaded.' }));
  }

  /* References: one block per world, the same press-and-hold gate and honest status as the go-further sheet */
  function buildRefs() {
    var box = $('refsBody');
    if (!box || !ui.goFurther) return;
    dom.clear(box);
    var worlds = FC.worlds ? FC.worlds.list() : [];
    worlds.forEach(function (def) {
      box.appendChild(dom.h('div', { class: 'world-block' }, [dom.h('h4', { text: (def.emoji || '') + ' ' + def.title }), ui.goFurther.referenceList(dom.h('div'), def.id)]));
    });
    if (!worlds.length) box.appendChild(dom.h('p', { class: 'note-line', text: 'No worlds are loaded.' }));
  }

  var SOURCES = [['land', 'Land and countries'], ['biomes', 'Climate patches'], ['drift', 'Moving land'], ['features', 'Landmarks']];
  function buildAbout() {
    var box = $('aboutBody');
    if (!box) return;
    dom.clear(box);
    var items = [];
    SOURCES.forEach(function (s) {
      var d = FC.data && FC.data[s[0]], m = d && d.meta;
      if (!m || typeof m !== 'object') return;
      var line = s[1] + ': ' + (m.source || 'source not stated') + '. Licence: ' + (m.licence || m.license || 'not stated') + '.';
      if (m.licenceStatus) line += ' (' + m.licenceStatus + ')';
      if (m.cite) line += ' ' + m.cite;
      items.push(line);
    });
    box.appendChild(dom.h('p', null, dom.h('strong', { text: 'Data' })));
    if (items.length) box.appendChild(dom.h('ul', { class: 'sources' }, items.map(function (t) { return dom.h('li', { text: t }); })));
    else box.appendChild(dom.h('p', { class: 'note-line', text: 'The data sources are listed here once the data files load.' }));
    var libs = ['d3-geo 3.1.2 and d3-array 3.2.5 (ISC licence), for the map drawing.'];
    if (window.topojson) libs.push('topojson-client (ISC licence), to unpack the land shapes.');
    box.appendChild(dom.h('p', null, dom.h('strong', { text: 'Libraries' })));
    box.appendChild(dom.h('ul', { class: 'sources' }, libs.map(function (t) { return dom.h('li', { text: t }); })));
  }

  /* ---- start again ---- */
  function startAgain() {
    if (ui.passport) ui.passport.reset();
    if (FC.store) FC.store.remove('lastWorld');
    if (FC.worlds && ui.dock) FC.worlds.ids().forEach(function (id) { ui.dock.setProgress(id, 0); });
    $('startAgainConfirm').hidden = true;
    if (ui.toast) ui.toast('Fresh start. All stamps cleared.', { kind: 'good' });
    if (FC.app && FC.app.current) FC.app.go(FC.app.current, { force: true });
  }

  /* ---- the drawer itself ---- */
  function open() {
    var d = $('drawer'), g = $('gear');
    if (!d) return;
    d.hidden = false; opened = true;
    if (g) g.setAttribute('aria-expanded', 'true');
    if (FC.audio) FC.audio.play('pop');
    var c = $('drawerClose'); if (c) { try { c.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
  }
  function close() {
    var d = $('drawer'), g = $('gear');
    if (!d || d.hidden) return;
    var hadFocus = d.contains(document.activeElement);
    d.hidden = true; opened = false;
    if (g) { g.setAttribute('aria-expanded', 'false'); if (hadFocus) g.focus({ preventScroll: true }); }
  }
  function toggle() { if (opened) close(); else open(); }

  function init() {
    if (bound) return;
    bound = true;
    $('gear').addEventListener('click', toggle);
    $('drawerClose').addEventListener('click', function () { if (FC.audio) FC.audio.play('tap'); close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Tab' && opened && !(ui.modal && ui.modal.isOpen())) {      // Tab stays inside the open drawer
        var d = $('drawer'), fs = [].filter.call(d.querySelectorAll('button,a[href],input,select,textarea,[tabindex="0"]'), function (x) { return !x.disabled && x.offsetParent !== null; });
        if (fs.length) {
          var i0 = fs.indexOf(document.activeElement), last = fs.length - 1;
          if (e.shiftKey && i0 <= 0) { e.preventDefault(); fs[last].focus(); }
          else if (!e.shiftKey && (i0 === last || i0 < 0)) { e.preventDefault(); fs[0].focus(); }
        }
        return;
      }
      if (e.key === 'Escape' && opened && !(ui.modal && ui.modal.isOpen()) && !(ui.card && ui.card.isOpen())) close();
    });
    Array.prototype.forEach.call(document.querySelectorAll('.seg[data-key] button'), function (b) {
      b.addEventListener('click', function () {
        FC.settings.set(b.parentNode.getAttribute('data-key'), +b.getAttribute('data-v'));
        if (FC.audio) FC.audio.play('tap');
      });
    });
    $('showErrors').addEventListener('change', function (e) { FC.settings.set('showErrors', e.target.checked ? 1 : 0); });
    Array.prototype.forEach.call(document.querySelectorAll('.panel-head'), function (head) {
      head.addEventListener('click', function () { if (FC.audio) FC.audio.play('tap'); setPanel(head, head.getAttribute('aria-expanded') !== 'true'); });
    });
    $('startAgain').addEventListener('click', function () { $('startAgainConfirm').hidden = false; $('startAgainNo').focus({ preventScroll: true }); });
    $('startAgainNo').addEventListener('click', function () { $('startAgainConfirm').hidden = true; });
    $('startAgainYes').addEventListener('click', startAgain);
    if ($('versionText')) $('versionText').textContent = FC.VERSION || '';
    FC.settings.on('change', renderSettings);
    if (FC.log) FC.log.on('change', renderErrors);
    var box = $('errorsPanel');
    if (box && typeof ResizeObserver === 'function') { ro = new ResizeObserver(measureErrors); ro.observe(box); }
    window.addEventListener('resize', measureErrors);
    renderSettings();
  }

  ui.drawer = { init: init, open: open, close: close, toggle: toggle, isOpen: function () { return opened; }, openPanel: openPanel, renderSettings: renderSettings };
})();
