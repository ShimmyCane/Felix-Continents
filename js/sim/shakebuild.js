/* Felix Continents: "Build and shake" toy (classic script, sets FC.ShakeBuild). Needs FC.ShakePhys (js/sim/shakephys.js).
 *   var t = FC.ShakeBuild.create(container, { gentle(), reduced(), audio, guess, say(text) }); t.destroy(); t.state();
 * A child builds a small 3-D thing on a table (marshmallows and toothpicks, or spaghetti and a glue gun) and shakes the table.
 * Own canvas, orthographic view, drag on the background (or the Turn button) to turn it. Everything has a tap, drag or keyboard path:
 *   tap a table dot to place a joint; tap a joint to pick it, tap a dot or another joint to join them; drag from a joint to another.
 *   Keyboard on the picture: arrows move the cursor (left/right, up/down = back/front), [ and ] go down and up, Enter or Space acts,
 *   G glue, S shake, T turn, Z or Backspace undo, Escape lets go.
 * Gentle mode: softer shake. Reduced motion: a short gentle sway. Nothing breaks: pieces sag and go limp, then spring back to the plan.
 * Only one requestAnimationFrame loop, only while shaking; everything is removed by destroy(). Licence: original code for this project. */
(function () {
  var FC = (window.FC = window.FC || {});
  var GRID = 6, MAXY = 4, OFF = (GRID - 1) / 2, MAXJ = 30, MAXS = 60, PITCH = 0.5;
  var INK = '#2f2d3d';

  var live = [];
  function create(box, opts) {
    opts = opts || {};
    var P = FC.ShakePhys;
    if (!P || !box) return null;
    var W = P.create();
    var s = { kit: 'a', tool: 'place', sel: -1, yaw: 0.6, power: 'little', cur: { x: 2, y: 0, z: 2 }, kb: false, hist: [], phase: 'build', raf: 0, last: 0, acc: 0,
      result: null, timers: [], dead: false, guessed: false, drag: null, hover: null, shakes: 0, lastStands: null, dirty: true, w: 300, h: 300, dpr: 1, S: 30 };
    var Ddoc = document;
    function el(tag, cls, text, attrs) {
      var e = Ddoc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text;
      if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      return e;
    }
    function gentle() { return !!(opts.gentle && opts.gentle()); }
    function reduced() { return !!(opts.reduced && opts.reduced()); }
    function snd(n, g) { try { if (opts.audio) opts.audio.play(n, { gain: g == null ? 0.5 : g }); } catch (e) { /* sound is a bonus */ } }
    function later(ms, fn) { var t = setTimeout(function () { var i = s.timers.indexOf(t); if (i >= 0) s.timers.splice(i, 1); if (!s.dead) fn(); }, ms); s.timers.push(t); return t; }

    /* ---------- DOM ---------- */
    var root = el('div', 'sb-root'); root.setAttribute('data-test', 'shakebuild');
    var stage = el('div', 'sb-stage');
    var cv = el('canvas', '', '', { tabindex: '0', role: 'application', 'aria-label': 'Build table. Arrow keys move the cursor, bracket keys go down and up, Enter places or joins, S shakes.' });
    var top = el('div', 'sb-top');
    var say = el('p', 'sb-say', '', { 'aria-live': 'polite', 'data-test': 'sb-say' });
    var meter = el('div', 'sb-meter', '', { role: 'meter', 'aria-label': 'Wobble', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0', 'data-test': 'sb-meter' });
    var bar = el('div', 'sb-bar'), fill = el('div', 'sb-fill'); bar.appendChild(fill);
    meter.appendChild(el('span', '', '〰️ Wobble')); meter.appendChild(bar);
    top.appendChild(say); top.appendChild(meter); stage.appendChild(cv); stage.appendChild(top);
    var ctl = el('div', 'sb-ctl'); ctl.setAttribute('role', 'group'); ctl.setAttribute('aria-label', 'Build controls');
    var btns = {};
    function btn(id, emoji, label, fn, cls) {
      var b = el('button', 'fc-btn' + (cls ? ' ' + cls : ''), '', { type: 'button', 'data-test': 'sb-' + id, 'aria-label': label });
      b.appendChild(el('span', 'e', emoji, { 'aria-hidden': 'true' })); b.appendChild(el('span', 't', label));
      b.addEventListener('click', function () { if (s.dead) return; snd('tap', 0.4); fn(); });
      btns[id] = b; return b;
    }
    function grp() { var g = el('div', 'sb-grp'); Array.prototype.slice.call(arguments).forEach(function (b) { g.appendChild(b); }); return g; }
    ctl.appendChild(grp(btn('kit', '🍡', 'Marshmallows', toggleKit, 'sb-keep'), btn('glue', '🔥', 'Glue', toggleGlue)));
    ctl.appendChild(grp(btn('turn', '🔄', 'Turn', function () { turn(Math.PI / 4); }), btn('undo', '↩️', 'Undo', undo), btn('clear', '🧹', 'Clear', clearAll)));
    ctl.appendChild(grp(btn('sq', '⬜', 'Square tower', function () { starter(false); }), btn('tri', '🔺', 'Triangle tower', function () { starter(true); })));
    ctl.appendChild(grp(btn('power', '🌬️', 'Little', togglePower, 'sb-keep'), btn('shake', '🫨', 'Shake!', shake, 'sb-shake sb-keep')));
    root.appendChild(stage); root.appendChild(ctl); box.appendChild(root);
    var ctx2d = cv.getContext('2d');

    /* ---------- small helpers ---------- */
    function say_(t, big) { say.textContent = t; say.classList.toggle('is-big', !!big); say.style.display = t ? '' : 'none'; if (opts.say) { try { opts.say(t); } catch (e) { /* fine */ } } }
    function wx(g) { return g - OFF; }
    function snap() { return JSON.stringify({ n: W.nodes.map(function (n) { return [n.ox, n.oy, n.oz, n.glued ? 1 : 0]; }), s: W.sticks.map(function (k) { return [k.a, k.b, k.kind]; }), sel: s.sel }); }
    function load(j) {
      var o = JSON.parse(j); W.nodes.length = 0; W.sticks.length = 0;
      o.n.forEach(function (n) { W.addNode(n[0], n[1], n[2], n[3]); });
      o.s.forEach(function (k) { W.addStick(k[0], k[1], k[2]); });
      s.sel = o.sel < W.nodes.length ? o.sel : -1;
    }
    function remember() { s.hist.push(snap()); if (s.hist.length > 40) s.hist.shift(); }
    function nodeAt(gx, gy, gz) { for (var i = 0; i < W.nodes.length; i++) { var n = W.nodes[i]; if (n.ox === wx(gx) && n.oy === gy && n.oz === wx(gz)) return i; } return -1; }
    function linked(a, b) { for (var i = 0; i < W.sticks.length; i++) { var k = W.sticks[i]; if ((k.a === a && k.b === b) || (k.a === b && k.b === a)) return true; } return false; }
    function gridOf(n) { return { x: Math.round(n.ox + OFF), y: n.oy, z: Math.round(n.oz + OFF) }; }
    function near(a, b) { return Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1 && Math.abs(a.z - b.z) <= 1; }
    function kindNow() { return s.kit === 'a' ? 'pick' : 'spag'; }
    function newlyHeld() { return s.phase === 'build'; }
    function backToBuild() {                                    // any edit after a shake puts the pieces back on the plan
      if (s.phase === 'build') return;
      s.phase = 'build'; s.result = null; W.shaking = false; W.t = 0; W.tx = 0; resetPose(); meterSet(0);
    }
    function resetPose() { W.nodes.forEach(function (n) { n.x = n.px = n.ox; n.y = n.py = n.oy; n.z = n.pz = n.oz; n.hot = 0; }); W.sticks.forEach(function (k) { k.la = k.lb = 0; k.snap = 0; }); }

    /* ---------- the build actions (each one has a tap, a drag and a key) ---------- */
    function addJoint(gx, gy, gz) {
      if (W.nodes.length >= MAXJ) { say_('That is a lot of joints! Try Shake!'); return -1; }
      var id = W.addNode(wx(gx), gy, wx(gz), false); return id;
    }
    function join(a, b) {
      if (a === b || a < 0 || b < 0 || linked(a, b)) return false;
      if (W.sticks.length >= MAXS) { say_('That is a lot of sticks! Try Shake!'); return false; }
      W.addStick(a, b, kindNow()); snd('pop', 0.35); return true;
    }
    /* act on a place (grid point); returns true if something changed */
    function actAt(g) {
      if (s.phase === 'shake') return false;
      backToBuild();
      var id = nodeAt(g.x, g.y, g.z), changed = false;
      if (s.tool === 'glue') {
        if (id < 0) { say_('Tap a joint to glue it.'); return false; }
        remember(); W.nodes[id].glued = !W.nodes[id].glued; snd(W.nodes[id].glued ? 'boing' : 'tap', 0.4); say_(W.nodes[id].glued ? 'Glued! Joints that are glued hold tight.' : 'Glue off.'); return true;
      }
      if (id >= 0) {
        if (s.sel < 0) { s.sel = id; snd('tap', 0.4); say_(W.sticks.length ? 'Tap another joint to join them.' : 'Tap a dot next to it to add a stick.'); }
        else if (s.sel === id) { s.sel = -1; say_(''); }
        else { remember(); changed = join(s.sel, id); s.sel = id; }
        return changed;
      }
      var sg = s.sel >= 0 ? gridOf(W.nodes[s.sel]) : null;
      if (g.y > 0 && !(sg && near(sg, g))) { say_('Pick a joint first, then tap next to it.'); return false; }
      if (g.y > MAXY) return false;
      remember();
      var nid = addJoint(g.x, g.y, g.z);
      if (nid < 0) { s.hist.pop(); return false; }
      snd('pop', 0.4);
      if (s.sel >= 0 && near(sg, g)) join(s.sel, nid);
      s.sel = nid;
      if (W.sticks.length === 1) say_('Nice! Triangles are strong. Try making one.');
      return true;
    }
    function undo() { if (s.phase === 'shake') return; backToBuild(); if (!s.hist.length) { say_('Nothing to undo.'); return; } load(s.hist.pop()); say_(''); dirty(); }
    function clearAll() { if (s.phase === 'shake') return; backToBuild(); if (!W.nodes.length) return; remember(); load('{"n":[],"s":[],"sel":-1}'); s.sel = -1; say_('Clear table. Tap a dot to start.'); dirty(); }
    function starter(braced) {
      if (s.phase === 'shake') return; backToBuild(); remember(); load('{"n":[],"s":[],"sel":-1}');
      P.tower(W, braced, kindNow(), braced && s.kit === 'b');
      s.sel = -1; say_(braced ? 'Triangle tower. Every wall has a brace.' : 'Square tower. Walls are only squares.'); dirty();
    }
    function toggleKit() {
      if (s.phase === 'shake') return;
      s.kit = s.kit === 'a' ? 'b' : 'a'; W.kit = s.kit; s.tool = 'place';
      setBtn('kit', s.kit === 'a' ? '🍡' : '🍝', s.kit === 'a' ? 'Marshmallows' : 'Spaghetti');
      btns.glue.style.display = s.kit === 'b' ? '' : 'none';
      btns.glue.setAttribute('aria-pressed', 'false');
      if (s.kit === 'a') { backToBuild(); W.nodes.forEach(function (n) { n.glued = false; }); W.sticks.forEach(function (k) { k.kind = 'pick'; }); }
      else { backToBuild(); W.sticks.forEach(function (k) { k.kind = 'spag'; }); }
      say_(s.kit === 'a' ? 'Marshmallows and toothpicks. Stiff sticks.' : 'Spaghetti bends. Glue the joints to hold them.');
      dirty();
    }
    function toggleGlue() { if (s.kit !== 'b') return; s.tool = s.tool === 'glue' ? 'place' : 'glue'; btns.glue.setAttribute('aria-pressed', s.tool === 'glue' ? 'true' : 'false'); say_(s.tool === 'glue' ? 'Glue gun on. Tap a joint.' : 'Glue gun off.'); }
    function togglePower() { s.power = s.power === 'little' ? 'medium' : 'little'; setBtn('power', s.power === 'little' ? '🌬️' : '💨', s.power === 'little' ? 'Little' : 'Medium'); btns.power.setAttribute('aria-label', 'Shake size: ' + s.power); }
    function setBtn(id, e, t) { var b = btns[id]; b.firstChild.textContent = e; b.lastChild.textContent = t; if (id !== 'power') b.setAttribute('aria-label', t); }
    function turn(a) { s.yaw += a; dirty(); }

    /* ---------- the shake ---------- */
    function shake() {
      if (s.phase === 'shake' || s.dead) return;
      if (W.sticks.length < 3) { say_('Build something first, or tap Square tower.'); return; }
      if (!s.guessed && opts.guess) {
        s.guessed = true;
        var g = opts.guess({ question: 'Which shape stands: the square or the triangle?', options: [{ id: 'square', emoji: '⬜', label: 'Square' }, { id: 'triangle', emoji: '🔺', label: 'Triangle' }],
          answer: 'triangle', kindLine: 'Good guess! Triangles stay stiff. Squares can lean.', rightLine: 'Yes! Triangles are strong. Now watch.' });
        if (g && g.then) g.then(function (r) { if (!s.dead && r && r.choice) go(); else if (!s.dead) go(); });
        return;
      }
      go();
    }
    function go() {
      if (s.dead || s.phase === 'shake') return;
      backToBuild(); s.sel = -1;
      var scale = (gentle() ? 0.6 : 1) * (reduced() ? 0.5 : 1);
      W.kit = s.kit; W.begin(s.power, scale, reduced() ? 1.4 : P.SHAKE_S);
      s.phase = 'shake'; s.result = null; s.acc = 0; s.last = 0; s.shakes++;
      say_('Shaking...'); setDisabled(true); snd('rumble', 0.12);
      if (!s.raf) s.raf = requestAnimationFrame(frame);
    }
    function setDisabled(on) { Object.keys(btns).forEach(function (k) { btns[k].disabled = !!on; }); }
    function frame(now) {
      s.raf = 0; if (s.dead) return;
      if (s.phase === 'shake') {
        var dt = s.last ? Math.min(0.05, (now - s.last) / 1000) : 1 / 60; s.last = now; s.acc += dt;
        var n = 0; while (s.acc >= P.DT && n < 12) { W.step(); s.acc -= P.DT; n++; if (W.done()) break; }
        meterSet(W.cur);
        if (W.done()) { finish(); } else s.raf = requestAnimationFrame(frame);
      }
      draw();
    }
    function finish() {
      var r = W.result(); s.result = r; s.phase = 'done'; s.lastStands = r.stands; setDisabled(false);
      say_(r.stands ? 'It stands!' : 'It wobbled a lot. Try triangles!', true);
      snd(r.stands ? 'chime' : 'boing', 0.4);
      if (opts.onResult) { try { opts.onResult(r); } catch (e) { /* the lesson may be gone */ } }
      if (r.stands && FC.ui && FC.ui.confetti && !reduced()) { try { FC.ui.confetti(); } catch (e) { /* bonus */ } }
      later(r.stands ? 900 : 1400, function () { if (s.phase === 'done') { resetPose(); W.t = 0; W.tx = 0; meterSet(0); dirty(); } });   // pieces spring back to the plan, ready to shake again
    }
    function meterSet(v) {
      var p = Math.max(0, Math.min(1, v / 0.35));
      fill.style.width = Math.round(p * 100) + '%'; fill.classList.toggle('is-high', p > 0.45); meter.setAttribute('aria-valuenow', String(Math.round(p * 100)));
    }

    /* ---------- projection and drawing ---------- */
    function proj(x, y, z) {
      var c = Math.cos(s.yaw), sn = Math.sin(s.yaw), rx = x * c - z * sn, rz = x * sn + z * c, cp = Math.cos(PITCH), sp = Math.sin(PITCH);
      return { x: s.w / 2 + rx * s.S, y: s.h * 0.62 - (y * cp + rz * sp) * s.S, d: rz };
    }
    function size() {
      var r = stage.getBoundingClientRect(), w = Math.max(80, Math.round(r.width)), h = Math.max(80, Math.round(r.height)), dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w !== s.w || h !== s.h || dpr !== s.dpr || cv.width !== Math.round(w * dpr)) { s.w = w; s.h = h; s.dpr = dpr; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      s.S = Math.min(w / 10, h / 7.4);
    }
    function dirty() { s.dirty = true; if (!s.raf && !s.dead) s.raf = requestAnimationFrame(function (t) { s.raf = 0; if (s.dead) return; if (s.phase === 'shake') { frame(t); return; } draw(); }); }
    function cands() {                                           // everything a finger can land on, in screen space
      var out = [], i, n, sg = s.sel >= 0 ? gridOf(W.nodes[s.sel]) : null, seen = {};
      for (i = 0; i < W.nodes.length; i++) { n = W.nodes[i]; var g = gridOf(n), q = proj(n.ox, n.oy, n.oz); out.push({ joint: i, g: g, x: q.x, y: q.y }); seen[g.x + '_' + g.y + '_' + g.z] = 1; }
      var gx, gy, gz;
      for (gx = 0; gx < GRID; gx++) for (gz = 0; gz < GRID; gz++) if (!seen[gx + '_0_' + gz]) { var p0 = proj(wx(gx), 0, wx(gz)); out.push({ joint: -1, g: { x: gx, y: 0, z: gz }, x: p0.x, y: p0.y, floor: true }); seen[gx + '_0_' + gz] = 1; }
      if (sg) for (gx = sg.x - 1; gx <= sg.x + 1; gx++) for (gy = sg.y - 1; gy <= sg.y + 1; gy++) for (gz = sg.z - 1; gz <= sg.z + 1; gz++) {
        if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID || gy < 0 || gy > MAXY || seen[gx + '_' + gy + '_' + gz]) continue;
        var p1 = proj(wx(gx), gy, wx(gz)); out.push({ joint: -1, g: { x: gx, y: gy, z: gz }, x: p1.x, y: p1.y, ghost: true }); seen[gx + '_' + gy + '_' + gz] = 1;
      }
      return out;
    }
    function pick(px, py, from) {                                // nearest candidate within a finger's reach (joints win ties)
      var list = from || cands(), best = null, bd = Math.max(26, s.S * 0.62), i;
      for (i = 0; i < list.length; i++) { var c = list[i], d = Math.hypot(c.x - px, c.y - py) - (c.joint >= 0 ? 8 : 0) - (c.ghost ? 3 : 0); if (d < bd) { bd = d; best = c; } }
      return best;
    }
    function line(a, b, w, col) { ctx2d.strokeStyle = col; ctx2d.lineWidth = w; ctx2d.beginPath(); ctx2d.moveTo(a.x, a.y); ctx2d.lineTo(b.x, b.y); ctx2d.stroke(); }
    function draw() {
      s.dirty = false; if (s.dead) return;
      size();
      var c = ctx2d, S = s.S, shaking = s.phase !== 'build', tx = shaking ? W.tx : 0, i, n;
      c.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); c.clearRect(0, 0, s.w, s.h);
      c.lineJoin = c.lineCap = 'round';
      // table: a slab that slides sideways with the shake
      var h0 = 3.4, e = [[-h0, -h0], [h0, -h0], [h0, h0], [-h0, h0]];
      var top2 = e.map(function (p) { return proj(p[0] + tx, 0, p[1]); }), bot = e.map(function (p) { return proj(p[0] + tx, -0.5, p[1]); });
      c.fillStyle = '#c99a6b'; c.strokeStyle = INK; c.lineWidth = 3;
      var sides = [0, 1, 2, 3].map(function (k) { return { k: k, d: (top2[k].d + top2[(k + 1) % 4].d) / 2 }; }).sort(function (a, b) { return b.d - a.d; }).slice(0, 2);
      sides.forEach(function (sd) { var a = sd.k, b = (sd.k + 1) % 4; c.beginPath(); c.moveTo(top2[a].x, top2[a].y); c.lineTo(top2[b].x, top2[b].y); c.lineTo(bot[b].x, bot[b].y); c.lineTo(bot[a].x, bot[a].y); c.closePath(); c.fill(); c.stroke(); });
      c.fillStyle = '#f3d9b1'; c.beginPath(); top2.forEach(function (p, k) { if (k) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); }); c.closePath(); c.fill(); c.stroke();
      // grid lines and dots
      c.strokeStyle = 'rgba(47,45,61,.25)'; c.lineWidth = 1.5;
      for (i = 0; i < GRID; i++) { line(proj(wx(i) + tx, 0, wx(0)), proj(wx(i) + tx, 0, wx(GRID - 1)), 1.5, 'rgba(47,45,61,.25)'); line(proj(wx(0) + tx, 0, wx(i)), proj(wx(GRID - 1) + tx, 0, wx(i)), 1.5, 'rgba(47,45,61,.25)'); }
      var list = cands(), sg = s.sel >= 0 ? gridOf(W.nodes[s.sel]) : null;
      if (s.phase === 'build') {
        list.forEach(function (k) {
          if (k.joint >= 0) return;
          var big = k.ghost;
          c.beginPath(); c.arc(k.x, k.y, big ? 7 : 4, 0, 6.3);
          if (big) { c.fillStyle = 'rgba(255,190,61,.55)'; c.fill(); c.setLineDash([3, 3]); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.setLineDash([]); }
          else { c.fillStyle = 'rgba(47,45,61,.45)'; c.fill(); }
        });
      }
      // sticks and joints, farthest first
      var items = [];
      for (i = 0; i < W.sticks.length; i++) { var k = W.sticks[i], A = W.nodes[k.a], B = W.nodes[k.b]; var pa = proj(A.x - (shaking ? 0 : 0), A.y, A.z), pb = proj(B.x, B.y, B.z); items.push({ t: 's', k: k, pa: pa, pb: pb, d: (pa.d + pb.d) / 2 }); }
      for (i = 0; i < W.nodes.length; i++) { n = W.nodes[i]; var pn = proj(n.x + (shaking ? 0 : tx), n.y, n.z); items.push({ t: 'n', n: n, i: i, p: pn, d: pn.d }); }
      items.sort(function (a, b) { return b.d - a.d || (a.t === 's' ? -1 : 1); });
      var wob = shaking && !reduced();
      items.forEach(function (it) {
        if (it.t === 's') {
          var k2 = it.k, limp = k2.la || k2.lb, a = it.pa, b = it.pb;
          if (k2.kind === 'pick') { line(a, b, 7, INK); line(a, b, 3.5, '#e8c17a'); }
          else {
            var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
            var d3 = Math.hypot(W.nodes[k2.a].x - W.nodes[k2.b].x, W.nodes[k2.a].y - W.nodes[k2.b].y, W.nodes[k2.a].z - W.nodes[k2.b].z), bow = (limp ? 0.16 : 0.05) * len + (k2.L - d3) * S * 0.5;
            if (wob && W.t - k2.snap < 0.6 && k2.snap) bow += Math.sin(W.t * 40) * 6;
            var cx = mx - dy / len * bow, cy = my + dx / len * bow;
            c.strokeStyle = INK; c.lineWidth = 5.5; c.setLineDash(limp ? [6, 5] : []); c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(cx, cy, b.x, b.y); c.stroke();
            c.strokeStyle = limp ? '#fff0b8' : '#ffe08a'; c.lineWidth = 2.5; c.stroke(); c.setLineDash([]);
          }
        } else {
          var nn = it.n, p = it.p, sel = it.i === s.sel, r = Math.max(7, S * 0.2);
          if (s.kit === 'a' && !nn.glued) {
            c.beginPath(); c.arc(p.x, p.y, r, 0, 6.3); c.fillStyle = nn.oy === 0 ? '#ffd1e0' : '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
          } else {
            c.beginPath(); c.arc(p.x, p.y, nn.glued ? r * 0.95 : r * 0.45, 0, 6.3);
            c.fillStyle = nn.glued ? '#ff9f43' : '#ffe08a'; c.fill(); c.strokeStyle = INK; c.lineWidth = nn.glued ? 3 : 2.5; c.stroke();
            if (nn.glued) { c.beginPath(); c.arc(p.x - r * 0.3, p.y - r * 0.3, r * 0.25, 0, 6.3); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); }
          }
          if (sel) { c.beginPath(); c.arc(p.x, p.y, r + 6, 0, 6.3); c.strokeStyle = '#ffbe3d'; c.lineWidth = 4; c.stroke(); }
        }
      });
      if (s.drag && s.drag.moved && s.drag.from >= 0) { var f = proj(W.nodes[s.drag.from].ox, W.nodes[s.drag.from].oy, W.nodes[s.drag.from].oz); line(f, { x: s.drag.x, y: s.drag.y }, 4, '#ffbe3d'); if (s.drag.hit) { c.beginPath(); c.arc(s.drag.hit.x, s.drag.hit.y, 12, 0, 6.3); c.strokeStyle = '#ffbe3d'; c.lineWidth = 4; c.stroke(); } }
      if (s.kb && s.phase === 'build') { var cq = proj(wx(s.cur.x), s.cur.y, wx(s.cur.z)); c.beginPath(); c.arc(cq.x, cq.y, 14, 0, 6.3); c.strokeStyle = '#3b6ff5'; c.lineWidth = 4; c.stroke(); c.beginPath(); c.arc(cq.x, cq.y, 3, 0, 6.3); c.fillStyle = '#3b6ff5'; c.fill(); }
      if (s.phase === 'build' && !W.nodes.length) { c.fillStyle = INK; c.font = '800 ' + Math.round(Math.max(14, S * 0.5)) + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('Tap a dot to start', s.w / 2, s.h * 0.82); }
    }

    /* ---------- pointer: tap, drag between joints, drag the background to turn ---------- */
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function down(e) {
      if (s.dead || s.phase === 'shake') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      var p = pos(e), c = cands(), h = pick(p.x, p.y, c);
      s.drag = { x0: p.x, y0: p.y, x: p.x, y: p.y, from: h && h.joint >= 0 ? h.joint : -1, hitStart: h, moved: false, yaw0: s.yaw, c: c, hit: null };
      s.kb = false;
    }
    function move(e) {
      var d = s.drag; if (!d) return;
      var p = pos(e); d.x = p.x; d.y = p.y;
      if (!d.moved && Math.hypot(p.x - d.x0, p.y - d.y0) > 10) d.moved = true;
      if (!d.moved) return;
      if (d.from >= 0 && s.phase !== 'shake') {                  // from a joint: stretch a stick to a dot or another joint
        var cs = cands(), sg = gridOf(W.nodes[d.from]);
        d.hit = pick(p.x, p.y, cs.filter(function (k) { return k.joint !== d.from && (k.joint >= 0 || near(sg, k.g) || k.floor); }));
      } else { s.yaw = d.yaw0 + (p.x - d.x0) * 0.01; }
      dirty();
    }
    function up(e) {
      var d = s.drag; s.drag = null; if (!d) return;
      var p = e && e.clientX != null ? pos(e) : { x: d.x, y: d.y };
      if (d.moved) {
        if (d.from >= 0 && d.hit) {
          backToBuild(); remember();
          var tgt = d.hit.joint, ok;
          if (tgt < 0) { if (d.hit.g.y > 0 && !near(gridOf(W.nodes[d.from]), d.hit.g)) { s.hist.pop(); dirty(); return; } tgt = addJoint(d.hit.g.x, d.hit.g.y, d.hit.g.z); if (tgt < 0) { s.hist.pop(); dirty(); return; } }
          ok = join(d.from, tgt); if (!ok && d.hit.joint >= 0) s.hist.pop(); s.sel = tgt;
        }
        dirty(); return;
      }
      var h = pick(p.x, p.y, d.c);
      if (h) actAt(h.g); else if (s.sel >= 0) { s.sel = -1; say_(''); }
      dirty();
    }
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', function () { s.drag = null; dirty(); });

    /* ---------- keyboard ---------- */
    function key(e) {
      if (s.dead || e.ctrlKey || e.metaKey || e.altKey) return;
      var k = e.key, c = s.cur, used = true;
      if (k === 'ArrowLeft') c.x = Math.max(0, c.x - 1); else if (k === 'ArrowRight') c.x = Math.min(GRID - 1, c.x + 1);
      else if (k === 'ArrowUp') c.z = Math.max(0, c.z - 1); else if (k === 'ArrowDown') c.z = Math.min(GRID - 1, c.z + 1);
      else if (k === ']' || k === 'PageUp') c.y = Math.min(MAXY, c.y + 1); else if (k === '[' || k === 'PageDown') c.y = Math.max(0, c.y - 1);
      else if (k === 'Enter' || k === ' ') { if (s.phase !== 'shake') actAt({ x: c.x, y: c.y, z: c.z }); }
      else if (k === 'g' || k === 'G') toggleGlue(); else if (k === 's' || k === 'S') shake(); else if (k === 't' || k === 'T') turn(Math.PI / 4);
      else if (k === 'z' || k === 'Z' || k === 'Backspace') undo(); else if (k === 'Escape') { s.sel = -1; say_(''); }
      else used = false;
      if (!used) return;
      e.preventDefault(); s.kb = true; dirty();
    }
    cv.addEventListener('keydown', key);
    cv.addEventListener('focus', function () { s.kb = true; dirty(); }); cv.addEventListener('blur', function () { s.kb = false; dirty(); });
    var ro = null; if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(function () { dirty(); }); ro.observe(stage); }
    window.addEventListener('resize', dirty);

    /* ---------- go ---------- */
    btns.glue.style.display = 'none';
    say_('Tap a dot to start building, or tap Square tower.');
    meterSet(0); size(); draw();

    var api = {
      destroy: function () {
        s.dead = true; if (s.raf) cancelAnimationFrame(s.raf); s.raf = 0; s.timers.forEach(clearTimeout); s.timers.length = 0;
        if (ro) ro.disconnect(); window.removeEventListener('resize', dirty);
        if (opts.guess && opts.guess.cancel) { try { opts.guess.cancel(); } catch (e) { /* gone */ } }
        if (root.parentNode) root.parentNode.removeChild(root);
        var i = live.indexOf(api); if (i >= 0) live.splice(i, 1);
      },
      redraw: dirty, resize: dirty,
      /* tests: place and join through the same code a tap runs, and read back what is on the table */
      state: function () {
        return { kit: s.kit, tool: s.tool, phase: s.phase, joints: W.nodes.length, sticks: W.sticks.length, glued: W.nodes.filter(function (n) { return n.glued; }).length, sel: s.sel,
          peak: W.peak, cur: W.cur, sag: W.sag, loose: W.loose, bad: W.bad, say: say.textContent, stands: s.lastStands, shakes: s.shakes, yaw: s.yaw, power: s.power, raf: !!s.raf, guessed: s.guessed,
          cursor: { x: s.cur.x, y: s.cur.y, z: s.cur.z } };
      },
      screen: function (gx, gy, gz) { var q = proj(wx(gx), gy, wx(gz)), r = cv.getBoundingClientRect(); return { x: r.left + q.x, y: r.top + q.y, S: s.S }; },
      jointScreen: function (i) { var n = W.nodes[i], q = proj(n.ox, n.oy, n.oz), r = cv.getBoundingClientRect(); return { x: r.left + q.x, y: r.top + q.y }; },
      world: W, canvas: cv
    };
    live.push(api);
    return api;
  }
  FC.ShakeBuild = { create: create, live: function () { return live.length; } };
})();
