/* Felix Continents: the guide card, top left (classic script, sets FC.ui.guide).
 *   FC.ui.guide.say({ text, emoji?, speak?, buttons?: [{ label, icon?, iconAfter?, kind: 'primary'|'ghost', onClick, ariaLabel?, sound? }] })
 *   FC.ui.guide.hide()
 *   FC.ui.guide.compact(on)   fold away the extra buttons while a toy is open (reset by the next say())
 *   FC.ui.guide.setNav({ buttons: [...], dots: { count, index, done: [bool], label } } | null)   the lesson runner's row: back, next, step dots
 *   FC.ui.guide.speakNow()   what the speaker button does
 * The card has a compass avatar, the line of text, a speaker button, optional buttons and step dots. It pops in. The speaker button
 * reads `speak` (or the text) with FC.speak; with the "Read aloud" setting on, every new line is read automatically. A new line stops the old one.
 * `icon` is the name of a drawing in FC.ui.icons (back, next, again, check, plus, minus) or plain text such as an emoji.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom;
  var el, textEl, avatarEl, speakBtn, btnsEl, navEl, navBtnsEl, dotsEl;
  var cur = { text: '', speak: '', emoji: '🧭', buttons: [] };
  var nav = null, speakTimer = 0;

  function refs() {
    if (el) return true;
    el = dom.$('guide');
    if (!el) return false;
    textEl = dom.$('guideText'); avatarEl = dom.$('guideAvatar'); speakBtn = dom.$('guideSpeak');
    btnsEl = dom.$('guideButtons'); navEl = dom.$('guideNav'); navBtnsEl = dom.$('guideNavBtns'); dotsEl = dom.$('guideDots');
    speakBtn.addEventListener('click', function () { if (FC.audio) FC.audio.play('tap'); speakNow(); });
    return true;
  }

  function makeButton(spec, slot) {
    var kind = spec.kind === 'primary' ? 'primary' : 'ghost';
    var b = dom.h('button', { type: 'button', class: 'guide-btn guide-btn--' + kind + (spec.cls ? ' ' + spec.cls : ''), 'data-slot': slot,
      'aria-label': spec.ariaLabel || (spec.label ? null : 'Button') });
    var ic = null;
    if (spec.icon) ic = dom.ICONS[spec.icon] ? ui.icon(spec.icon, { size: 22 }) : dom.h('span', { 'aria-hidden': 'true', text: spec.icon });
    if (ic && !spec.iconAfter) b.appendChild(ic);
    if (spec.label) b.appendChild(dom.h('span', { text: spec.label }));
    if (ic && spec.iconAfter) b.appendChild(ic);
    b.addEventListener('click', function (e) {
      var s = spec.sound === undefined ? 'tap' : spec.sound;
      if (s && FC.audio) FC.audio.play(s);
      if (typeof spec.onClick === 'function') {
        try { spec.onClick(e); } catch (err) { if (FC.log) FC.log.error('A guide button failed: ' + (err && err.message)); }
      }
    });
    return b;
  }

  function render() {
    var active = document.activeElement, keep = null;
    if (active && el.contains(active)) keep = active.getAttribute('data-slot') || (active === speakBtn ? 'speak' : '');
    if (textEl.textContent !== cur.text) textEl.textContent = cur.text;   // only a new line is announced (the live region)
    avatarEl.textContent = cur.emoji;
    dom.clear(btnsEl);
    cur.buttons.forEach(function (s, i) { btnsEl.appendChild(makeButton(s, 'custom-' + i)); });
    btnsEl.hidden = !cur.buttons.length;
    dom.clear(navBtnsEl); dom.clear(dotsEl);
    if (nav) {
      (nav.buttons || []).forEach(function (s, i) { navBtnsEl.appendChild(makeButton(s, s.slot || ('nav-' + i))); });
      var d = nav.dots;
      if (d && d.count > 0) {
        for (var i = 0; i < d.count; i++) {
          dotsEl.appendChild(dom.h('span', { class: 'dot' + (d.done && d.done[i] ? ' is-done' : '') + (i === d.index ? ' is-current' : '') }));
        }
        dotsEl.setAttribute('aria-label', d.label || ('Step ' + (d.index + 1) + ' of ' + d.count));
        dotsEl.hidden = false;
      } else dotsEl.hidden = true;
      navEl.hidden = !((nav.buttons && nav.buttons.length) || (d && d.count > 0));
    } else navEl.hidden = true;
    if (keep != null) {                                           // keep the keyboard place when the card is redrawn
      var again = keep === 'speak' ? speakBtn : el.querySelector('[data-slot="' + keep + '"]') || el.querySelector('.guide-btn--primary');
      if (again) { try { again.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
    }
  }

  function speakNow() {
    if (!FC.speak) return;
    var t = cur.speak || cur.text;
    if (!t) return;
    FC.speak.say(t);
    if (speakBtn) {
      speakBtn.classList.add('is-speaking');
      clearTimeout(speakTimer);
      speakTimer = setTimeout(function () { speakBtn.classList.remove('is-speaking'); }, 1400);
    }
  }
  function autoSpeak() {
    if (!FC.speak) return;
    FC.speak.stop();
    if (speakBtn) speakBtn.classList.remove('is-speaking');
    var S = FC.settings && FC.settings.S;
    if (S && S.read && S.sound) FC.speak.say(cur.speak || cur.text);
  }

  function say(o) {
    if (!refs()) return;
    o = o || {};
    el.classList.remove('is-compact');
    cur = { text: String(o.text == null ? '' : o.text), speak: o.speak ? String(o.speak) : '', emoji: o.emoji || '🧭', buttons: Array.isArray(o.buttons) ? o.buttons : [] };
    render();
    el.hidden = false;
    dom.pop(el);
    autoSpeak();
  }
  /* compact(true): a toy is open, so the card gives its room back (the extra buttons such as Go further / Passport / Again fold away; the next say() undoes it) */
  function compact(on) { if (refs()) el.classList.toggle('is-compact', !!on); }
  function hide() {
    if (!refs()) return;
    el.hidden = true;
    if (FC.speak) FC.speak.stop();
  }
  function setNav(n) {
    nav = n || null;
    if (refs() && !el.hidden) render();
  }

  ui.guide = {
    say: say, hide: hide, compact: compact, setNav: setNav, speakNow: speakNow,
    el: function () { refs(); return el; },
    state: function () { refs(); return { visible: !!el && !el.hidden, text: cur.text, emoji: cur.emoji, buttons: cur.buttons.length, nav: !!nav }; }
  };
})();
