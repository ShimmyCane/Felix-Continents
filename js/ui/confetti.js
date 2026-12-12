/* Felix Continents: confetti (classic script, sets FC.ui.confetti).
 *   FC.ui.confetti(x, y)   a burst of pastel paper bits from a point (CSS pixels; the middle top of the screen if left out), about 1.2 seconds
 *   FC.ui.confetti.count() how many bits are alive (for tests)
 * Skipped when reduced motion is wanted. Colours come from FC.theme.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var bits = [], raf = 0, last = 0, cv = null, g = null, W = 0, H = 0;
  var LIFE = 1.2;

  function colors() {
    var t = FC.theme || {};
    return [t.sun || '#ffe9a8', t.mint || '#bfe8d2', t.grape || '#8a7cf0', t.coral || '#ff8a7a', t.sky || '#6ec3ee', '#ff9ec1', '#ffc861', '#9ad98d'];
  }
  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    g.clearRect(0, 0, W, H);
    var ink = (FC.theme && FC.theme.ink) || '#2f2d3d';
    for (var i = bits.length - 1; i >= 0; i--) {
      var b = bits[i];
      b.age += dt;
      if (b.age >= LIFE) { bits.splice(i, 1); continue; }
      b.vy += 900 * dt; b.vx *= (1 - 1.6 * dt); b.vy *= (1 - 0.6 * dt);
      b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
      var k = b.age / LIFE;
      g.save();
      g.globalAlpha = k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4);
      g.translate(b.x, b.y); g.rotate(b.rot);
      g.fillStyle = b.c; g.strokeStyle = ink; g.lineWidth = 1.5;
      if (b.round) { g.beginPath(); g.arc(0, 0, b.s * 0.5, 0, Math.PI * 2); g.fill(); g.stroke(); }
      else { g.fillRect(-b.s * 0.6, -b.s * 0.35, b.s * 1.2, b.s * 0.7); g.strokeRect(-b.s * 0.6, -b.s * 0.35, b.s * 1.2, b.s * 0.7); }
      g.restore();
    }
    if (bits.length) raf = requestAnimationFrame(frame);
    else { raf = 0; g.clearRect(0, 0, W, H); }
  }

  function confetti(x, y, opts) {
    if (FC.settings && FC.settings.reduced()) return;
    cv = cv || ui.dom.$('confettiCanvas');
    if (!cv) return;
    g = g || cv.getContext('2d');
    if (!g) return;
    opts = opts || {};
    size();
    if (x == null || y == null) { x = W / 2; y = Math.max(120, H * 0.28); }
    var n = opts.count || 70, pal = colors();
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.3, sp = 220 + Math.random() * 520;
      bits.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, s: 7 + Math.random() * 7, c: pal[i % pal.length],
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14, age: Math.random() * 0.1, round: Math.random() < 0.3 });
    }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  confetti.count = function () { return bits.length; };
  ui.confetti = confetti;
})();
