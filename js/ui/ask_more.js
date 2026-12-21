/* Felix Continents: the "Ask more" sheet and the page feedback (classic script, sets FC.ui.askMore).
 *   FC.ui.askMore.open(worldId) -> modal handle or null   a sheet of 2 or 3 questions; tap one to reveal its one-line answer; 🔊 reads it aloud
 *   FC.ui.askMore.questions(worldId) -> [{ q, a, fact }]  the questions from FC.data.ideas.askMore (at most 3)
 *   FC.ui.askMore.close()                                 closes the sheet if it is open (a lesson calls this when it stops)
 *   FC.ui.askMore.feedback(worldId) -> 'love' | 'not' | null
 *   FC.ui.askMore.setFeedback(worldId, 'love' | 'not' | null)   kept in FC.store under 'pageFeedback'; nothing is sent anywhere
 *   FC.ui.askMore.renderFeedback()                        fills the "This page" buttons and the "Pages marked" list in settings (the drawer calls it)
 * No timers, no animation. Every control is a real button (Tab, then Enter or Space); Escape closes the sheet and gives focus back.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom;
  var KEY = 'pageFeedback', seq = 0;
  var LABEL = { love: 'Love it', not: 'Not yet' };

  function $(id) { return dom.$(id); }
  function worldTitle(id) { var d = FC.worlds && FC.worlds.get(id); return d ? d.title : id; }
  function tap() { if (FC.audio) FC.audio.play('tap'); }
  function speak(text) { if (FC.speak) FC.speak.say(text); }

  function questions(id) {
    var I = FC.data && FC.data.ideas, list = I && I.askMore && I.askMore[id];
    return Array.isArray(list) ? list.filter(function (x) { return x && x.q && x.a; }).slice(0, 3) : [];
  }

  function feedback(id) {
    var m = FC.store ? FC.store.get(KEY, {}) : {};
    var v = m && m[id];
    return v === 'love' || v === 'not' ? v : null;
  }
  function setFeedback(id, v) {
    if (!FC.store) return false;
    var m = FC.store.get(KEY, {});
    if (!m || typeof m !== 'object' || Array.isArray(m)) m = {};
    if (v === 'love' || v === 'not') m[id] = v; else delete m[id];
    return FC.store.set(KEY, m);
  }

  /* one question: a button that shows or hides its answer (one tap each) */
  function row(item) {
    var n = ++seq, aid = 'askA' + n;
    var btn = dom.h('button', { type: 'button', class: 'ask-q', 'aria-expanded': 'false', 'aria-controls': aid, onclick: function () {
      tap();
      var show = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(show));
      answer.hidden = !show;
      chev.textContent = show ? '▾' : '▸';
    } });
    var chev = dom.h('span', { class: 'ask-chev', 'aria-hidden': 'true', text: '▸' });
    btn.appendChild(chev);
    btn.appendChild(dom.h('span', { text: item.q }));
    var answer = dom.h('div', { class: 'ask-a', id: aid, hidden: true }, [
      dom.h('p', { class: 'ask-text', text: item.a }),
      dom.h('button', { type: 'button', class: 'fc-btn ask-speak', 'aria-label': 'Read this answer out loud', onclick: function () { tap(); speak(item.a); } }, '🔊 Read it')
    ]);
    return dom.h('li', { class: 'ask-item' }, [btn, answer]);
  }

  function open(id) {
    if (!ui.modal) return null;
    var qs = questions(id);
    if (!qs.length) { if (ui.toast) ui.toast('No questions for this one yet.'); return null; }
    return ui.modal.open({ title: 'Ask more: ' + worldTitle(id), className: 'ask-sheet',
      onClose: function () { if (FC.speak) FC.speak.stop(); },
      build: function (body) {
        body.appendChild(dom.h('p', { class: 'modal-lead', text: 'Pick a question. Tap it to see the answer.' }));
        body.appendChild(dom.h('ul', { class: 'ask-list' }, qs.map(row)));
        body.appendChild(dom.h('p', { class: 'note-line', text: 'Each answer comes from the research notes for this world.' }));
      } });
  }

  function close() {
    var m = ui.modal && ui.modal.current ? ui.modal.current() : null;
    if (m && m.el && m.el.classList.contains('ask-sheet')) ui.modal.close();
  }

  /* settings: "This page" marks for the world on screen, and the list of marked pages */
  function renderFeedback() {
    var box = $('feedbackBox'), list = $('feedbackList');
    var cur = FC.app && FC.app.current;
    if (box) {
      dom.clear(box);
      if (!cur) box.appendChild(dom.h('p', { class: 'note-line', text: 'Start a world to mark its page.' }));
      else {
        var now = feedback(cur), group = dom.h('div', { class: 'fb-row', role: 'group', 'aria-label': 'Mark this page' });
        box.appendChild(dom.h('p', { class: 'fb-title', text: 'This page: ' + worldTitle(cur) }));
        ['love', 'not'].forEach(function (v) {
          group.appendChild(dom.h('button', { type: 'button', class: 'fc-btn fb-btn', 'aria-pressed': String(now === v), onclick: function () {
            tap(); setFeedback(cur, now === v ? null : v); renderFeedback();
          } }, LABEL[v]));
        });
        box.appendChild(group);
      }
    }
    if (list) {
      dom.clear(list);
      var m = FC.store ? FC.store.get(KEY, {}) : {}, any = false;
      ['not', 'love'].forEach(function (v) {
        (FC.worlds ? FC.worlds.ids() : []).forEach(function (wid) {
          if (m && m[wid] === v) { any = true; list.appendChild(dom.h('li', { text: (v === 'not' ? '🔎 Not yet: ' : '💚 Love it: ') + worldTitle(wid) })); }
        });
      });
      if (!any) list.appendChild(dom.h('li', { text: 'No pages marked yet.' }));
    }
  }

  ui.askMore = { open: open, close: close, questions: questions, feedback: feedback, setFeedback: setFeedback, renderFeedback: renderFeedback, KEY: KEY };
})();
