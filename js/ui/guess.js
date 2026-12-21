/* Felix Continents: "Guess first, then watch" helper (classic script, sets FC.ui.guess).
 *   FC.ui.guess({ question, speak?, options: [{ id, emoji, label }] (2 or 3), answer: id, kindLine?, rightLine?, parent? }) -> Promise<{ choice, correct }>
 * Shows a card with big buttons (at least 88 px). A tap picks; a wrong pick is never marked red or scolded: the right button just
 * glows softly and kindLine is shown. The promise resolves about a second later (at once with reduced motion) and the card goes away.
 * Keys 1 to 3 also pick. FC.ui.guess.cancel() removes the card and resolves { choice: null, correct: false } (call it from a world's exit()).
 * No storage, no timers left behind. CSS: css/guess.css. Licence: original code for this project. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var cur = null;

  function done(res) {
    var c = cur; if (!c) return; cur = null;
    var back = c.opener && c.opener.isConnected && !c.opener.disabled && !c.opener.closest('[hidden]') ? c.opener : null;
    var hadFocus = !document.activeElement || document.activeElement === document.body || c.root.contains(document.activeElement);
    if (c.timer) clearTimeout(c.timer);
    document.removeEventListener('keydown', c.onKey, true);
    if (c.root.parentNode) c.root.parentNode.removeChild(c.root);
    if (back && hadFocus) { try { back.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }   // keyboard users land back on the toy button
    c.resolve(res);
  }
  function guess(o) {
    o = o || {};
    if (cur) done({ choice: null, correct: false });
    var opts = (o.options || []).slice(0, 3);
    return new Promise(function (resolve) {
      if (opts.length < 2) { resolve({ choice: null, correct: false }); return; }
      var root = document.createElement('div'); root.className = 'fc-guess'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Guess first');
      var q = document.createElement('p'); q.className = 'fc-guess-q'; q.textContent = o.question || 'What do you think?';
      var say = document.createElement('button'); say.type = 'button'; say.className = 'fc-guess-say'; say.setAttribute('aria-label', 'Read aloud'); say.textContent = '🔊';
      say.addEventListener('click', function () { if (FC.speak && FC.speak.say) FC.speak.say(o.speak || o.question || ''); });
      var head = document.createElement('div'); head.className = 'fc-guess-head'; head.appendChild(q); head.appendChild(say); root.appendChild(head);
      var row = document.createElement('div'); row.className = 'fc-guess-row'; root.appendChild(row);
      var note = document.createElement('p'); note.className = 'fc-guess-note'; note.setAttribute('aria-live', 'polite'); root.appendChild(note);
      var btns = [], picked = false;
      function pick(opt) {
        if (picked) return; picked = true;
        var ok = opt.id === o.answer;
        btns.forEach(function (b, i) { b.disabled = true; if (opts[i].id === opt.id) b.classList.add('is-picked'); if (opts[i].id === o.answer) b.classList.add('is-answer'); });
        note.textContent = ok ? (o.rightLine || 'You got it! Now watch.') : (o.kindLine || 'Good guess! Here is what happens.');
        if (FC.audio) FC.audio.play(ok ? 'chime' : 'pop');
        var red = FC.settings && FC.settings.reduced && FC.settings.reduced();
        cur.timer = setTimeout(function () { done({ choice: opt.id, correct: ok }); }, red ? 60 : 1400);
      }
      opts.forEach(function (opt, i) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'fc-guess-btn'; b.setAttribute('data-test', 'guess-' + opt.id);
        var e = document.createElement('span'); e.className = 'fc-guess-emoji'; e.setAttribute('aria-hidden', 'true'); e.textContent = opt.emoji || '';
        var l = document.createElement('span'); l.className = 'fc-guess-label'; l.textContent = opt.label || '';
        b.appendChild(e); b.appendChild(l); b.addEventListener('click', function () { pick(opt); });
        row.appendChild(b); btns.push(b);
      });
      function onKey(ev) {
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); done({ choice: null, correct: false }); return; }      // Escape closes the card (and gives the focus back)
        if (ev.key === 'Tab') {                                       // keep Tab inside the card while it is open
          var fs = [].filter.call(root.querySelectorAll('button'), function (b) { return !b.disabled; });
          if (!fs.length) { ev.preventDefault(); return; }
          var i0 = fs.indexOf(document.activeElement), nx = ev.shiftKey ? (i0 <= 0 ? fs.length - 1 : i0 - 1) : (i0 < 0 || i0 === fs.length - 1 ? 0 : i0 + 1);
          ev.preventDefault(); fs[nx].focus({ preventScroll: true }); return;
        }
        var n = parseInt(ev.key, 10); if (n >= 1 && n <= opts.length) { ev.preventDefault(); pick(opts[n - 1]); }
      }
      document.addEventListener('keydown', onKey, true);
      var opener = o.opener || document.activeElement;
      var host = o.parent || (FC.ui.dom && FC.ui.dom.$('app')) || document.body;
      host.appendChild(root);
      if (ui.toast && ui.toast.hide) ui.toast.hide();                 // the toast sits where the card does
      cur = { root: root, resolve: resolve, onKey: onKey, timer: 0, opener: opener && opener !== document.body ? opener : null };
      try { btns[0].focus({ preventScroll: true }); } catch (e2) { /* ignore */ }
    });
  }
  guess.cancel = function () { done({ choice: null, correct: false }); };
  guess.active = function () { return !!cur; };
  ui.guess = guess;
})();
