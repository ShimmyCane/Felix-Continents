/* Felix Continents: play toys for Shaky Ground and Land & Life (classic script, sets FC.p3).
 *   FC.p3.volcano.create(opts) -> controller   "Volcano pressure": press and hold, a steam gauge rises, let go and gas and ash puff out.
 *     opts: { anchor(out) -> true|false  fills out.x, out.y (CSS px on the screen) where the volcano top is; gentle() -> bool; reduced() -> bool;
 *             play(name, gain)  optional sound hook; onPuff(info) optional }
 *     controller: press(), release(), cancel(), quick(), pressing(), state(), destroy()
 *   FC.p3.bindHold(el, controller, opts) wires pointer, keyboard (Space and Enter) and a plain click (a short automatic hold) to a button.
 * Gentle mode: smaller, fewer puffs. Reduced motion: no rising or flying; one soft puff that fades in steps.
 * Everything made here is a small DOM element in one fixed layer that destroy() removes. No per-frame allocation in the gauge loop.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var DUR = 2400;                      // ms from empty to full steam
  var MAXLIVE = 36;                    // most puff elements alive at once

  var live = [];                       // every controller alive, for tests
  function create(opts) {
    opts = opts || {};
    var layer = document.createElement('div'); layer.className = 'p3-fx'; layer.setAttribute('aria-hidden', 'true'); layer.setAttribute('data-test', 'p3-fx');
    var gauge = document.createElement('div'); gauge.className = 'p3-gauge'; gauge.setAttribute('data-test', 'steam-gauge');
    var fill = document.createElement('div'); fill.className = 'p3-fill'; gauge.appendChild(fill);
    var tag = document.createElement('div'); tag.className = 'p3-gtag'; tag.textContent = '♨️ Steam';
    layer.appendChild(gauge); layer.appendChild(tag); document.body.appendChild(layer);

    var pos = { x: 0, y: 0 }, st = { pressing: false, t0: 0, level: 0, puffs: 0, last: 0, lastGas: 0, lastAsh: 0, rumbled: false, raf: 0, dead: false };
    var timers = [], els = [];

    function gentle() { return !!(opts.gentle && opts.gentle()); }
    function reduced() { return !!(opts.reduced && opts.reduced()); }
    function snd(n, g) { try { if (opts.play) opts.play(n, g); } catch (e) { /* sound is a bonus */ } }
    function later(ms, fn) { var t = setTimeout(function () { var i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); if (!st.dead) fn(); }, ms); timers.push(t); return t; }
    function place(el, x, y) { el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px'; }
    function show(on) { gauge.classList.toggle('is-on', on); tag.classList.toggle('is-on', on); }
    function setLevel(p) {
      st.level = p; fill.style.height = Math.round(p * 100) + '%';
      gauge.classList.toggle('is-full', p >= 1);
      gauge.setAttribute('data-level', String(Math.round(p * 100)));
      tag.textContent = p >= 1 ? '♨️ ' + (opts.full || 'Full! Let go!') : '♨️ ' + (opts.steam || 'Steam');
    }
    function follow() {
      if (opts.anchor && opts.anchor(pos)) {                 // the gauge stays on screen even when the volcano is near the top edge
        var gx = Math.min(pos.x, window.innerWidth - 84), gy = Math.max(pos.y, 142);
        place(gauge, gx, gy); place(tag, gx, gy); return true;
      }
      return false;
    }
    function loop(now) {
      st.raf = 0;
      if (!st.pressing || st.dead) return;
      var p = Math.min(1, (now - st.t0) / DUR);
      if (p !== st.level) setLevel(p);
      if (!follow()) { cancel(); return; }
      if (!st.rumbled && p > 0.5) { st.rumbled = true; snd('rumble', gentle() ? 0.12 : 0.2); }
      var shaky = p > 0.6 && !reduced();
      if (shaky !== gauge.classList.contains('p3-shake')) gauge.classList.toggle('p3-shake', shaky);
      st.raf = requestAnimationFrame(loop);
    }
    function press() {
      if (st.dead || st.pressing) return false;
      if (!(opts.anchor && opts.anchor(pos))) return false;
      st.pressing = true; st.t0 = performance.now(); st.rumbled = false;
      setLevel(0); show(true); follow(); snd('tap', 0.5);
      st.raf = requestAnimationFrame(loop);
      return true;
    }
    function cancel() {
      if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; }
      st.pressing = false; show(false); gauge.classList.remove('p3-shake'); setLevel(0);
    }
    function drop(el) { var i = els.indexOf(el); if (i >= 0) els.splice(i, 1); if (el.parentNode) el.parentNode.removeChild(el); }
    function mkEl(cls, size, x, y, dx, dy, t) {
      var el = document.createElement('div'); el.className = cls;
      el.style.width = el.style.height = Math.round(size) + 'px';
      place(el, x, y); el.style.setProperty('--dx', Math.round(dx) + 'px'); el.style.setProperty('--dy', Math.round(dy) + 'px'); el.style.setProperty('--t', t + 's');
      layer.appendChild(el); els.push(el);
      while (els.length > MAXLIVE) drop(els[0]);
      later(Math.round(t * 1000) + 120, function () { drop(el); });
      return el;
    }
    /* release: puff gas and ash, as big as the steam was. Returns the level that was released (0 if nothing was held). */
    function release() {
      if (!st.pressing) return 0;
      var p = st.level, g = gentle(), rm = reduced();
      if (!follow()) { cancel(); return 0; }
      cancel();
      p = Math.max(0.12, p);
      var k = g ? 0.55 : 1, gas = g ? 1 + Math.round(p * 3) : 2 + Math.round(p * 5), ash = g ? Math.round(p * 4) : 2 + Math.round(p * 9), i;
      st.puffs++; st.last = p; st.lastGas = gas; st.lastAsh = rm ? 0 : ash;
      if (rm) {                                           // reduced motion: one soft puff that fades in place, in steps
        var s = (30 + p * 56) * k, f = mkEl('p3-puff', s, pos.x, pos.y - s * 0.4, 0, 0, 2.2);
        f.style.animation = 'none'; f.style.opacity = '0.85'; f.style.transform = 'translate(-50%,-50%)';
        [0.55, 0.3, 0.12].forEach(function (o, n) { later(260 * (n + 1), function () { f.style.opacity = String(o); }); });
        snd('whoosh', 0.1 + 0.2 * p * k);
      } else {
        for (i = 0; i < gas; i++) {
          var sz = (22 + p * 38 + Math.random() * 14) * k, dx = (Math.random() - 0.4) * (60 + p * 120) * k, dy = -(50 + p * 130 + Math.random() * 50) * k;
          var e = mkEl('p3-puff' + (i % 3 === 1 ? ' is-grey' : ''), sz, pos.x + (Math.random() - 0.5) * 10, pos.y, dx, dy, (1.3 + Math.random() * 0.8) * (g ? 0.8 : 1));
          e.style.animationDelay = Math.round(i * 40) + 'ms';
        }
        for (i = 0; i < ash; i++) {
          var a = Math.random() * Math.PI - Math.PI, sp = (50 + p * 120 + Math.random() * 60) * k;
          mkEl('p3-ash', 5 + Math.random() * 6, pos.x, pos.y, Math.cos(a) * sp * 0.9, Math.sin(a) * sp - 20, 1.1 + Math.random() * 0.6);
        }
        snd('whoosh', (0.12 + 0.3 * p) * k); if (p > 0.6) snd('pop', 0.25 * k);
      }
      if (opts.onPuff) { try { opts.onPuff({ level: p, gentle: g, reduced: rm }); } catch (e2) { /* ignore */ } }
      return p;
    }
    function quick() {                                    // for a plain click: a short automatic hold
      if (!press()) return false;
      later(900, function () { release(); });
      return true;
    }
    function destroy() {
      st.dead = true; cancel();
      timers.forEach(clearTimeout); timers.length = 0; els.length = 0;
      if (layer.parentNode) layer.parentNode.removeChild(layer);
      var i = live.indexOf(ctl); if (i >= 0) live.splice(i, 1);
    }
    var ctl = {
      press: press, release: release, cancel: cancel, quick: quick, destroy: destroy, pressing: function () { return st.pressing; },
      state: function () { return { pressing: st.pressing, level: st.level, puffs: st.puffs, last: st.last, lastGas: st.lastGas, lastAsh: st.lastAsh, liveEls: els.length, gaugeOn: gauge.classList.contains('is-on') }; }
    };
    live.push(ctl);
    return ctl;
  }

  /* pointer, keyboard and click on a button. opts.target() may return false to refuse (nothing to hold). */
  function bindHold(el, ctl, opts) {
    opts = opts || {};
    var held = false, viaClick = false;
    function begin() { if (opts.before && opts.before() === false) return false; held = ctl.press(); el.classList.toggle('is-holding', held); return held; }
    function end() { if (!held) return; held = false; el.classList.remove('is-holding'); ctl.release(); }
    function down(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { el.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      e.preventDefault(); viaClick = true; begin();
    }
    function up() { end(); setTimeout(function () { viaClick = false; }, 450); }
    function key(e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (e.type === 'keydown') { if (!e.repeat) begin(); } else end();
    }
    function click() {
      if (viaClick) { viaClick = false; return; }          // a real press already did the work
      if (opts.before && opts.before() === false) return;
      ctl.quick();
    }
    function blur() { end(); }
    el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', key); el.addEventListener('keyup', key); el.addEventListener('click', click); el.addEventListener('blur', blur);
    return function unbind() {
      end();
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      el.removeEventListener('keydown', key); el.removeEventListener('keyup', key); el.removeEventListener('click', click); el.removeEventListener('blur', blur);
    };
  }

  FC.p3 = FC.p3 || {};
  FC.p3.volcano = { create: create, DUR: DUR };
  FC.p3.bindHold = bindHold;
  FC.p3.live = function () { return live.length; };
})();
