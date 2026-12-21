/* Felix Continents: tiny 3-D stick-and-joint physics for the "Build and shake" toy (classic script, sets FC.ShakePhys).
 *   var w = FC.ShakePhys.create(); w.addNode(gx, gy, gz, glued) -> id; w.addStick(a, b, kind) -> id ('pick' | 'spag');
 *   w.begin(strength) freezes the build as the rest shape and starts a shake; w.step() advances 1/120 s; w.done(); w.result().
 * Position-based (verlet) physics: joints are points, sticks keep a length, joints resist bending a little (marshmallow) or a lot (glue),
 * so a square of sticks sways and a triangle does not. Floor joints (y = 0) ride the table. Spaghetti can bend and, if it is pulled too far,
 * its end lets go softly (it goes limp; nothing disappears). Pure maths: no DOM, runs in Node for tests.
 * Units: one grid step = 1. Licence: original code for this project, no third-party code. */
(function () {
  var FC = (typeof window !== 'undefined' ? (window.FC = window.FC || {}) : (global.FC = global.FC || {}));
  var DT = 1 / 120, G = 6, DAMP = 0.9965, ITER = 10, LIMIT = 9;
  var STRENGTH = { little: 0.22, medium: 0.45 };          // table sway (grid steps)
  var FREQ = 1.7, RAMP = 0.5, SHAKE_S = 3.0, SETTLE_S = 1.0;
  var K_ANG = { marsh: 0.012, plain: 0.004, glue: 0.06 };

  function create() {
    var W = { nodes: [], sticks: [], t: 0, amp: 0, shaking: false, dur: 0, tx: 0, ptx: 0, peak: 0, cur: 0, sag: 0, loose: 0, angs: [], bad: 0, kit: 'a' };

    W.addNode = function (x, y, z, glued) {
      var n = { x: x, y: y, z: z, px: x, py: y, pz: z, ox: x, oy: y, oz: z, glued: !!glued, fixed: y === 0, hot: 0 };
      W.nodes.push(n); return W.nodes.length - 1;
    };
    W.addStick = function (a, b, kind) {
      var A = W.nodes[a], B = W.nodes[b];
      var L = Math.sqrt(sq(A.x - B.x) + sq(A.y - B.y) + sq(A.z - B.z));
      W.sticks.push({ a: a, b: b, L: L, kind: kind || 'pick', k: kind === 'spag' ? 0.55 : 1, la: 0, lb: 0, over: 0, snap: 0 });
      return W.sticks.length - 1;
    };
    function sq(v) { return v * v; }

    /* freeze the rest shape and start a shake. strength: 'little' | 'medium' | a number (grid steps). scale (0..1) softens it (Gentle, reduced motion). */
    W.begin = function (strength, scale, secs) {
      var i, j, n, s;
      for (i = 0; i < W.nodes.length; i++) { n = W.nodes[i]; n.x = n.px = n.ox; n.y = n.py = n.oy; n.z = n.pz = n.oz; n.hot = 0; }
      for (i = 0; i < W.sticks.length; i++) { s = W.sticks[i]; s.la = s.lb = 0; s.over = 0; s.snap = 0; s.k = s.kind === 'spag' ? 0.55 : 1; }
      var deg = W.nodes.map(function () { return []; });
      W.sticks.forEach(function (st, si) { deg[st.a].push(si); deg[st.b].push(si); });
      var linked = {};
      W.sticks.forEach(function (st) { linked[st.a + '_' + st.b] = linked[st.b + '_' + st.a] = 1; });
      W.angs = [];
      deg.forEach(function (list, c) {
        var cn = W.nodes[c], k = cn.glued ? K_ANG.glue : (W.kit === 'b' ? K_ANG.plain : K_ANG.marsh);
        for (i = 0; i < list.length; i++) for (j = i + 1; j < list.length; j++) {
          var si = W.sticks[list[i]], sj = W.sticks[list[j]];
          var p = si.a === c ? si.b : si.a, q = sj.a === c ? sj.b : sj.a;
          if (p === q || linked[p + '_' + q]) continue;
          var P = W.nodes[p], Q = W.nodes[q];
          W.angs.push({ a: p, b: q, L: Math.sqrt(sq(P.ox - Q.ox) + sq(P.oy - Q.oy) + sq(P.oz - Q.oz)), k: k });
        }
      });
      W.amp = (typeof strength === 'number' ? strength : (STRENGTH[strength] || STRENGTH.little)) * (scale == null ? 1 : scale);
      W.dur = secs || SHAKE_S; W.t = 0; W.tx = W.ptx = 0; W.peak = 0; W.cur = 0; W.sag = 0; W.loose = 0; W.bad = 0; W.shaking = true;
    };

    function env(t) {
      var d = W.dur;
      if (t >= d) return 0;
      var up = Math.min(1, t / RAMP), dn = Math.min(1, (d - t) / RAMP);
      up = up * up * (3 - 2 * up); dn = dn * dn * (3 - 2 * dn);
      return Math.min(up, dn);
    }
    W.tableX = function (t) { return W.amp * env(t) * Math.sin(2 * Math.PI * FREQ * t); };

    function pull(A, B, L, k) {
      var dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 1e-9) return 0;
      var diff = (d - L) / d, wa = A.fixed ? 0 : 1, wb = B.fixed ? 0 : 1, ws = wa + wb;
      if (!ws) return diff;
      var c = k * diff / ws;
      A.x += dx * c * wa; A.y += dy * c * wa; A.z += dz * c * wa;
      B.x -= dx * c * wb; B.y -= dy * c * wb; B.z -= dz * c * wb;
      return diff;
    }

    W.step = function () {
      var i, n, s, N = W.nodes, S = W.sticks, it;
      W.t += DT;
      var tx = W.shaking ? W.tableX(W.t) : 0, dtx = tx - W.tx; W.ptx = W.tx; W.tx = tx;
      for (i = 0; i < N.length; i++) {
        n = N[i];
        if (n.fixed) { n.x = n.ox + tx; n.y = 0; n.z = n.oz; n.px = n.x; n.py = n.y; n.pz = n.z; continue; }
        var vx = (n.x - n.px) * DAMP, vy = (n.y - n.py) * DAMP, vz = (n.z - n.pz) * DAMP;
        n.px = n.x; n.py = n.y; n.pz = n.z;
        n.x += vx; n.y += vy - G * DT * DT; n.z += vz;
      }
      for (it = 0; it < ITER; it++) {
        for (i = 0; i < S.length; i++) {
          s = S[i];
          var k = s.k * ((s.la || s.lb) ? 0.12 : 1);
          pull(N[s.a], N[s.b], s.L, k);
        }
        for (i = 0; i < W.angs.length; i++) pull(N[W.angs[i].a], N[W.angs[i].b], W.angs[i].L, W.angs[i].k);
        for (i = 0; i < N.length; i++) {
          n = N[i];
          if (n.y <= 0 && !n.fixed) { n.y = 0; n.x += dtx; n.px = n.x - (n.x - n.px) * 0.2; }     // resting on the table: carried along
        }
      }
      for (i = 0; i < S.length; i++) {                         // spaghetti that is bent too far lets go at its weaker end, softly
        s = S[i]; if (s.kind !== 'spag' || s.la || s.lb) continue;
        var A = N[s.a], B = N[s.b], ex = (B.x - A.x) - (B.ox - A.ox), ey = (B.y - A.y) - (B.oy - A.oy), ez = (B.z - A.z) - (B.oz - A.oz);
        var lim = (A.glued && B.glued) ? 1.0 : (A.glued || B.glued ? 0.7 : 0.45);
        if (Math.sqrt(ex * ex + ey * ey + ez * ez) / s.L > lim) { if (++s.over > 8) { if (A.glued && !B.glued) s.lb = 1; else s.la = 1; s.snap = W.t; A.hot = B.hot = W.t; W.loose++; } }
        else if (s.over > 0) s.over -= 0.25;
      }
      var cur = 0, sag = 0;
      for (i = 0; i < N.length; i++) {
        n = N[i];
        if (!(isFinite(n.x) && isFinite(n.y) && isFinite(n.z))) { n.x = n.px = n.ox + tx; n.y = n.py = n.oy; n.z = n.pz = n.oz; W.bad++; }
        n.x = Math.max(-LIMIT, Math.min(LIMIT, n.x)); n.z = Math.max(-LIMIT, Math.min(LIMIT, n.z)); n.y = Math.max(0, Math.min(LIMIT, n.y));
        if (n.oy >= 1) {
          var sw = Math.sqrt(sq(n.x - tx - n.ox) + sq(n.z - n.oz)) / n.oy;
          if (sw > cur) cur = sw;
          var drop = n.oy - n.y; if (drop > sag) sag = drop;
        }
      }
      W.cur = cur; if (cur > W.peak) W.peak = cur; if (sag > W.sag) W.sag = sag;
      if (W.shaking && W.t >= W.dur + SETTLE_S) W.shaking = false;
    };
    W.done = function () { return !W.shaking && W.t > 0; };
    W.height = function () { var h = 0; W.nodes.forEach(function (n) { if (n.oy > h) h = n.oy; }); return h; };
    /* 'stands' unless it swayed a lot, sagged, or something went limp */
    W.result = function () {
      var wob = W.peak > 0.15 || W.sag > 0.4 || W.loose > 0;
      return { stands: !wob, peak: W.peak, sag: W.sag, loose: W.loose, bad: W.bad };
    };
    W.run = function (strength, scale, secs) { W.begin(strength, scale, secs); var n = 0; while (!W.done() && n++ < 20000) W.step(); return W.result(); };
    return W;
  }

  /* the two starter towers: same footprint and height; the triangle one has a brace across every wall */
  function tower(w, braced, kind, glue) {
    var lv = 3, i, ids = [], c = [[0, 0], [1, 0], [1, 1], [0, 1]], x0 = -0.5, z0 = -0.5, kd = kind || 'pick';   // one cell, centred on the table
    for (var y = 0; y <= lv; y++) { ids[y] = c.map(function (p) { return w.addNode(p[0] + x0, y, p[1] + z0, !!glue); }); }
    for (var y2 = 0; y2 <= lv; y2++) {
      for (i = 0; i < 4; i++) {
        if (y2 > 0) w.addStick(ids[y2][i], ids[y2][(i + 1) % 4], kd);
        if (y2 < lv) w.addStick(ids[y2][i], ids[y2 + 1][i], kd);
        if (braced && y2 < lv) w.addStick(ids[y2][i], ids[y2 + 1][(i + 1) % 4], kd);
      }
    }
    for (i = 0; i < 4; i++) w.addStick(ids[0][i], ids[0][(i + 1) % 4], kd);
    return ids;
  }

  FC.ShakePhys = { create: create, tower: tower, DT: DT, STRENGTH: STRENGTH, SHAKE_S: SHAKE_S, SETTLE_S: SETTLE_S, LIMIT: LIMIT };
  if (typeof module !== 'undefined' && module.exports) module.exports = FC.ShakePhys;
})();
