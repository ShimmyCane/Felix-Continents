/* Felix Continents: the lesson runner (classic script, sets FC.ui.runLesson and FC.ui.lesson).
 *   FC.ui.runLesson({ id, steps, onFinish, goFurther? }) -> controller
 *     steps: [{ id, text, speak?, hint?, enter?(), exit?(), done?: () => Promise|boolean, nextLabel?, autoNext?: bool }]
 * Shows each step's text in the guide card with the step dots, a back button and a next button. Back never loses progress.
 * done(): called once when the step starts. If it returns a promise, the step is done when it resolves (anything but false). If it returns true
 *   the step is done at once; if it returns something else (false) it is called again every 250 ms until it returns true.
 *   When a step is done: the 'chime' sound, a small confetti burst, then the lesson moves on after 700 ms (unless autoNext === false, in which
 *   case the Next button just turns mint). The Next button always works, so a child who cannot do the thing is never stuck.
 * The last step ends with FC.ui.passport.stamp(id), a 'win' sound, confetti, the go-further sheet (links from `goFurther` or
 *   FC.data.lessons[id].goFurther) and a "Next world" button. onFinish() runs once after the stamp.
 * The controller and FC.ui.lesson have: index() count() next() back() goTo(i) complete() finish() stop() state().
 * The notes box learns where the child is: item "<world>:<step index>", label "<world title>, <first 40 letters of the text>".
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var L = null, seq = 0, ctl = null;

  function call(fn, what) {
    if (typeof fn !== 'function') return undefined;
    try { return fn(); } catch (e) { if (FC.log) FC.log.error('Lesson step ' + what + ' failed: ' + (e && e.message)); return undefined; }
  }
  function titleOf(id) { var d = FC.worlds && FC.worlds.get(id); return d ? d.title : id; }
  function clearTimers() { if (!L) return; clearTimeout(L.adv); clearInterval(L.poll); L.adv = 0; L.poll = 0; }
  function setContext(item, label) { if (FC.notes) FC.notes.setContext({ item: item, label: label }); }

  function leaveStep() {
    if (!L || L.exited) return;
    L.exited = true;
    var s = L.steps[L.index];
    if (s) call(s.exit, 'exit');
  }

  function navButtons() {
    var n = L.steps.length, i = L.index, s = L.steps[i], done = L.done[i], out = [];
    if (i > 0) out.push({ icon: 'back', ariaLabel: 'Back', kind: 'ghost', slot: 'nav-back', sound: 'page', onClick: back });
    if (s.hint) out.push({ icon: '💡', ariaLabel: 'Hint', kind: 'ghost', slot: 'nav-hint', onClick: function () { if (ui.toast) ui.toast(s.hint); } });
    if (ui.askMore && ui.askMore.questions(L.id).length) out.push({ label: 'Ask more', icon: '💬', kind: 'ghost', slot: 'nav-ask', onClick: askMore });
    out.push({ label: s.nextLabel || (i === n - 1 ? 'Finish' : 'Next'), icon: 'next', iconAfter: true, slot: 'nav-next', sound: 'page',
      kind: (!s.done || done) ? 'primary' : 'ghost', cls: done ? 'is-done' : '', onClick: next });
    return out;
  }
  function stepNav() {
    var n = L.steps.length;
    return { buttons: navButtons(), dots: { count: n, index: L.index, done: L.done.slice(), label: 'Step ' + (L.index + 1) + ' of ' + n } };
  }
  function renderStep() {
    var s = L.steps[L.index];
    ui.guide.setNav(stepNav());
    ui.guide.say({ text: s.text, speak: s.speak, emoji: s.emoji });
  }

  function complete(i, token) {
    if (!L || L.token !== token || L.index !== i || L.done[i]) return;
    var s = L.steps[i];
    L.done[i] = true;
    clearInterval(L.poll); L.poll = 0;
    if (FC.audio) FC.audio.play('chime');
    var g = ui.guide.el();
    if (g && !g.hidden) { var r = g.getBoundingClientRect(); ui.confetti(r.left + r.width / 2, r.top + 24, { count: 28 }); }
    ui.guide.setNav(stepNav());
    if (s.autoNext !== false) L.adv = setTimeout(function () { if (L && L.token === token && L.index === i) next(); }, 700);
  }
  function startDone(i) {
    var s = L.steps[i];
    if (typeof s.done !== 'function' || L.done[i]) return;
    var token = L.token, r = call(s.done, 'done');
    if (r && typeof r.then === 'function') {
      r.then(function (v) { if (v !== false) complete(i, token); },
        function (e) { if (FC.log) FC.log.error('Lesson step could not finish: ' + (e && e.message)); });
    } else if (r === true) complete(i, token);
    else L.poll = setInterval(function () {
      if (!L || L.token !== token || L.index !== i) { return; }
      var v = call(s.done, 'done');
      if (v === true || (v && typeof v.then !== 'function')) complete(i, token);
    }, 250);
  }

  function goStep(i) {
    if (!L) return;
    clearTimers();
    leaveStep();
    i = Math.max(0, Math.min(i, L.steps.length));
    L.index = i; L.exited = false;
    if (FC.speak) FC.speak.stop();
    if (i >= L.steps.length) { L.exited = true; showFinale(); return; }
    var s = L.steps[i];
    setContext(L.id + ':' + i, L.title + ', ' + String(s.text || '').slice(0, 40));
    if (ui.dock) ui.dock.setProgress(L.id, i / L.steps.length);
    renderStep();
    call(s.enter, 'enter');
    startDone(i);
  }
  function next() {
    if (!L) return;
    var n = L.steps.length;
    if (L.index >= n) return;
    if (L.index < n - 1) { goStep(L.index + 1); return; }
    if (L.finished) goStep(n); else finish();
  }
  function back() { if (L && L.index > 0) goStep(L.index - 1); }

  function hasSheet() { return !!(L && ui.goFurther && (L.goFurther.length || ui.goFurther.hasReferences(L.id))); }
  function openSheet() {
    if (hasSheet()) ui.goFurther.show(L.goFurther, { title: 'Go further: ' + L.title, worldId: L.id });
  }
  function askMore() { if (L && ui.askMore) ui.askMore.open(L.id); }
  function nextWorld() {
    if (!L || !FC.app || !FC.worlds) return;
    var ids = FC.worlds.ids(), i = ids.indexOf(L.id);
    if (ids.length) FC.app.go(ids[(i + 1) % ids.length]);
  }
  function restart() { if (L && FC.app) FC.app.go(L.id, { force: true }); }

  function showFinale() {
    var n = L.steps.length, total = ui.passport ? ui.passport.total() : 5, all = ui.passport && ui.passport.count() >= total;
    var text = all ? 'All ' + total + ' stamps! You are a world explorer.' : 'Star stamp! You finished ' + L.title + '.';
    var buttons = [];
    if (hasSheet()) buttons.push({ label: 'Go further', icon: '🔭', kind: 'ghost', onClick: openSheet });
    buttons.push({ label: 'Passport', icon: '⭐', kind: 'ghost', onClick: function () { if (ui.passport) ui.passport.show(); } });
    buttons.push({ label: 'Again', icon: 'again', kind: 'ghost', onClick: restart });
    var done = []; for (var i = 0; i < n; i++) done.push(true);
    setContext(L.id + ':done', L.title + ', finished');
    var navB = [{ icon: 'back', ariaLabel: 'Back', kind: 'ghost', slot: 'nav-back', sound: 'page', onClick: back },
      ui.askMore && ui.askMore.questions(L.id).length ? { label: 'Ask more', icon: '💬', kind: 'ghost', slot: 'nav-ask', sound: 'page', onClick: askMore } : null,
      { label: 'Next world',icon: 'next', iconAfter: true, kind: 'primary', slot: 'nav-next', sound: 'page', onClick: nextWorld }].filter(Boolean);
    ui.guide.setNav({ dots: { count: n, index: n, done: done, label: 'All ' + n + ' steps done' }, buttons: navB });
    ui.guide.say({ emoji: '⭐', text: text, buttons: buttons });
  }
  function finish() {
    if (!L) return;
    clearTimers(); leaveStep();
    var token = L.token, first = !L.finished;
    L.finished = true;
    if (ui.passport) ui.passport.stamp(L.id);
    L.index = L.steps.length;
    if (ui.dock) ui.dock.setProgress(L.id, 1);
    showFinale();
    if (first) {
      if (FC.audio) FC.audio.play('win');
      ui.confetti();
      call(L.opts.onFinish, 'onFinish');
      if (L && L.goFurther.length && !L.sheetShown) {
        L.sheetShown = true;
        setTimeout(function () { if (L && L.token === token && L.index >= L.steps.length) openSheet(); }, 1300);
      }
    }
  }

  function stop() {
    if (!L) return;
    clearTimers(); leaveStep();
    if (ui.guide) ui.guide.setNav(null);
    if (ui.askMore) ui.askMore.close();                 // no sheet is left open from the world we are leaving
    if (ui.goFurther) ui.goFurther.close();
    L = null;
  }

  function runLesson(opts) {
    stop();
    opts = opts || {};
    var steps = (opts.steps || []).filter(Boolean);
    if (!steps.length) { if (FC.log) FC.log.error('runLesson needs at least one step'); return null; }
    var data = FC.data && FC.data.lessons && FC.data.lessons[opts.id];
    L = { id: opts.id, opts: opts, steps: steps, index: -1, exited: true, done: steps.map(function () { return false; }), token: ++seq, adv: 0, poll: 0,
      finished: false, sheetShown: false, title: titleOf(opts.id),
      goFurther: (Array.isArray(opts.goFurther) ? opts.goFurther : (data && Array.isArray(data.goFurther) ? data.goFurther : [])) };
    goStep(0);
    return ctl;
  }

  function stateOf() {
    return L ? { id: L.id, index: L.index, count: L.steps.length, finished: L.finished, done: L.done.slice(), atFinale: L.index >= L.steps.length } : null;
  }
  ctl = {
    index: function () { return L ? L.index : -1; }, count: function () { return L ? L.steps.length : 0; },
    next: next, back: back, goTo: goStep, finish: finish, stop: stop, state: stateOf,
    complete: function () { if (L) complete(L.index, L.token); },
    active: function () { return !!L; },
    quiet: function () { var d = L && FC.data && FC.data.lessons && FC.data.lessons[L.id]; return !!(L && (L.opts.quiet || (d && d.quiet))); },
    restoreText: function () { if (L && L.index >= 0 && L.index < L.steps.length) renderStep(); }
  };
  ui.lesson = ctl;
  ui.runLesson = runLesson;
})();
