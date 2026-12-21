/* Felix Continents: the "go further" sheet with the grown-up gate (classic script, sets FC.ui.goFurther).
 *   FC.ui.goFurther.show(links, { title, worldId })  a full sheet of big cards: 📖 Read, 🎬 Watch, 🧪 Make, 💬 Ask; worldId adds References at the bottom
 *   FC.ui.goFurther.renderList(container, links) the same cards inside any element (the ⚙️ drawer uses this)
 *   FC.ui.goFurther.referenceList(container, worldId) the References for one world (FC.data.ideas.references), same gate, status shown honestly
 * links: [{ type: 'read'|'watch'|'make'|'ask', title, source, url, level: 'eli5'|'101', minutes, note, checked }]
 * THE GATE: a link opens only after a press and hold of 1.5 seconds on its button (the fill shows the time). A plain tap only says
 * "Ask a grown-up: hold to open". When the fill is full the button says "Let go to open"; the page opens when the finger or key is
 * released, with window.open(url, '_blank', 'noopener,noreferrer'). (iPad Safari blocks window.open from a timer, but allows it from the
 * release of a touch, so the release is the safe moment.) An 'ask' entry has no link: it only shows the question.
 * Only http(s) addresses are ever opened. Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom;
  var HOLD_MS = 1500;
  var TYPES = { read: { emoji: '📖', label: 'Read' }, watch: { emoji: '🎬', label: 'Watch' }, make: { emoji: '🧪', label: 'Make' }, ask: { emoji: '💬', label: 'Ask' } };
  var LEVELS = { eli5: 'Easy start', '101': 'A bit more' };

  function safeUrl(u) { return typeof u === 'string' && /^https?:\/\//i.test(u); }
  function openOutside(url) {
    try { window.open(url, '_blank', 'noopener,noreferrer'); } catch (e) { if (FC.log) FC.log.error('Could not open the link: ' + (e && e.message)); }
  }

  function holdButton(link) {
    var label = dom.h('span', { class: 'hold-label', text: 'Hold to open' });
    var fill = dom.h('span', { class: 'hold-fill', 'aria-hidden': 'true' });
    var btn = dom.h('button', { type: 'button', class: 'hold-btn', 'aria-label': 'Press and hold to open (keyboard: hold Enter or Space for 1.5 seconds): ' + (link.title || 'link') }, [fill, label]);
    var timer = 0, ready = false, active = false;

    function reset() { clearTimeout(timer); timer = 0; ready = false; active = false; btn.classList.remove('is-holding', 'is-ready'); label.textContent = 'Hold to open'; }
    function begin() {
      if (active) return;
      active = true; ready = false;
      btn.classList.add('is-holding');
      label.textContent = 'Keep holding…';
      timer = setTimeout(function () {
        timer = 0; ready = true;
        btn.classList.remove('is-holding'); btn.classList.add('is-ready');
        label.textContent = 'Let go to open ✓';
        if (FC.audio) FC.audio.play('pop');
      }, HOLD_MS);
    }
    function end(cancel) {
      if (!active) return;
      var wasReady = ready;
      reset();
      if (cancel) return;
      if (wasReady) { if (FC.audio) FC.audio.play('chime'); openOutside(link.url); }
      else if (ui.toast) ui.toast('Ask a grown-up: hold to open', { kind: 'warn' });
    }
    btn.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button > 0) return;
      try { btn.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
      begin();
    });
    btn.addEventListener('pointerup', function (e) {
      var r = btn.getBoundingClientRect();
      end(!(e.clientX >= r.left - 2 && e.clientX <= r.right + 2 && e.clientY >= r.top - 2 && e.clientY <= r.bottom + 2));
    });
    btn.addEventListener('pointercancel', function () { end(true); });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    btn.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) begin(); } });
    btn.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); end(false); } });
    btn.addEventListener('blur', function () { end(true); });
    btn.addEventListener('click', function (e) { e.preventDefault(); });        // a click on its own never opens anything
    return btn;
  }

  function card(link) {
    var t = TYPES[link.type] || TYPES.read;
    var isAsk = link.type === 'ask' || !safeUrl(link.url);
    var chips = [];
    if (link.level && LEVELS[link.level]) chips.push(dom.h('span', { class: 'chip', text: LEVELS[link.level] }));
    if (link.minutes) chips.push(dom.h('span', { class: 'chip', text: link.minutes + ' min' }));
    return dom.h('article', { class: 'gf-card', 'data-type': isAsk ? 'ask' : (link.type || 'read') }, [
      dom.h('div', { class: 'gf-kind' }, [dom.h('span', { class: 'gf-emoji', 'aria-hidden': 'true', text: isAsk ? TYPES.ask.emoji : t.emoji }), dom.h('span', { text: isAsk ? TYPES.ask.label : t.label })]),
      dom.h('h3', { class: 'gf-title', text: link.title || '' }),
      link.source && !isAsk ? dom.h('p', { class: 'gf-source', text: link.source }) : null,
      link.note ? dom.h('p', { class: 'gf-note', text: link.note }) : null,
      chips.length ? dom.h('div', { class: 'gf-chips' }, chips) : null,
      isAsk ? null : holdButton(link)
    ]);
  }

  /* References: grown-up pages from the research link lists (js/data/ideas.js). Same press-and-hold gate. Status is shown honestly. */
  function refsOf(worldId) {
    var D = FC.data && FC.data.ideas, list = D && D.references && D.references[worldId];
    return Array.isArray(list) ? list.filter(function (r) { return r && safeUrl(r.url); }) : [];
  }
  function refCard(ref) {
    var opened = ref.status === 'opened';
    return dom.h('article', { class: 'ref-card', 'data-status': opened ? 'opened' : 'not-yet' }, [
      dom.h('h4', { class: 'ref-title', text: ref.title || '' }),
      ref.source ? dom.h('p', { class: 'gf-source', text: ref.source }) : null,
      dom.h('div', { class: 'gf-chips' }, [dom.h('span', { class: 'chip ref-status' + (opened ? ' is-opened' : ''), text: opened ? 'Opened ' + (ref.checked || '') : 'Not yet opened' })]),
      holdButton(ref)
    ]);
  }
  function referenceList(container, worldId) {
    var list = refsOf(worldId);
    var box = dom.h('div', { class: 'ref-list' });
    if (!list.length) box.appendChild(dom.h('p', { class: 'note-line', text: 'No references for this world yet.' }));
    else list.forEach(function (r) { box.appendChild(refCard(r)); });
    container.appendChild(box);
    return container;
  }

  function renderList(container, links) {
    dom.clear(container);
    links = (links || []).filter(Boolean);
    if (!links.length) { container.appendChild(dom.h('p', { class: 'note-line', text: 'No links for this one yet.' })); return container; }
    container.appendChild(dom.h('div', { class: 'gf-grid' }, links.map(card)));
    return container;
  }

  /* o.worldId adds that world's References at the bottom of the sheet */
  function show(links, o) {
    o = o || {};
    links = (links || []).filter(Boolean);
    var refs = o.worldId ? refsOf(o.worldId) : [];
    if (!links.length && !refs.length) { if (ui.toast) ui.toast('No links for this world yet.'); return null; }
    return ui.modal.open({ title: o.title || 'Go further', className: 'gf-sheet', onClose: o.onClose, build: function (body) {
      body.appendChild(dom.h('p', { class: 'modal-lead', text: 'Other people made these. Pick one with a grown-up.' }));
      body.appendChild(dom.h('p', { class: 'gf-hint', text: 'Grown-up gate: press and hold a button for one and a half seconds, then let go. With a keyboard: hold Enter or Space for 1.5 seconds, then let go.' }));
      if (links.length) renderList(body.appendChild(dom.h("div")), links);
      if (refs.length) {
        body.appendChild(dom.h('h3', { class: 'ref-heading', text: 'References' }));
        body.appendChild(dom.h('p', { class: 'gf-hint', text: 'More grown-up reading for this world. "Not yet opened" means nobody has checked the page yet.' }));
        referenceList(body.appendChild(dom.h('div')), o.worldId);
      }
    } });
  }

  /* closes the go-further sheet if it is the open one (a lesson calls this when it stops) */
  function close() {
    var m = ui.modal && ui.modal.current ? ui.modal.current() : null;
    if (m && m.el && m.el.classList.contains('gf-sheet')) ui.modal.close();
  }

  ui.goFurther = { show: show, renderList: renderList, referenceList: referenceList, hasReferences: function (id) { return refsOf(id).length > 0; }, close: close, HOLD_MS: HOLD_MS };
})();
