/* Felix Continents: sound effects made in the browser (classic script, sets FC.audio).
 * Web Audio synthesis only, no sound files, so it works from file:// with no network.
 *   FC.audio.play(name, { gain, rate })   names: tap pop chime win snap whoosh rumble crack boing page
 *   FC.audio.unlock()                      called by the first touch, click or key press (browsers keep sound locked until then)
 * Silent when the Sound setting is off, before the first gesture, or when Web Audio is missing. Master volume is about 0.15 and every
 * sound is short and soft. "rumble" and "crack" scale with options.gain and are halved again in Gentle mode.
 * FC.audio.history keeps the last calls (name, played) so tests can see what was asked for.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var Ctor = window.AudioContext || window.webkitAudioContext || null;
  var ctx = null, master = null, noiseBuffer = null, unlocked = false, voices = 0;
  var cur = { gain: 1, rate: 1 };
  var history = [];

  function S() { return (FC.settings && FC.settings.S) || { sound: 1, gentle: 1 }; }

  function ensure() {
    if (!Ctor) return false;
    if (ctx) return true;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.15;
      var soft = ctx.createBiquadFilter();                       // takes the edge off every sound
      soft.type = 'lowpass'; soft.frequency.value = 7000; soft.Q.value = 0.3;
      master.connect(soft); soft.connect(ctx.destination);
    } catch (e) { ctx = null; return false; }
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    try { if (ctx.state === 'suspended') ctx.resume(); } catch (e) { /* not allowed yet */ }
    if (!unlocked) {
      unlocked = true;
      try {                                                      // a silent blip wakes up iPad Safari
        var b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
        s.buffer = b; s.connect(ctx.destination); s.start(0);
      } catch (e) { /* fine */ }
    }
  }

  function getNoise() {
    if (!noiseBuffer) {
      var len = Math.floor(ctx.sampleRate * 1.2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      noiseBuffer = buf;
    }
    return noiseBuffer;
  }

  function finish(node, extra) {
    voices++;
    node.onended = function () {
      voices--;
      try { if (extra) extra.disconnect(); } catch (e) { /* already gone */ }
    };
  }

  /* o: { f, to, type, dur, attack, g, delay } */
  function tone(t, o) {
    var rate = cur.rate, t0 = t + (o.delay || 0) / rate, dur = o.dur / rate, att = o.attack || 0.01;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f * rate, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to * rate), t0 + dur);
    var peak = Math.max(0.0002, (o.g == null ? 0.5 : o.g) * cur.gain);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
    finish(osc, g);
    return { osc: osc, gain: g, t0: t0, dur: dur };
  }

  /* o: { type, f, to, q, dur, attack, g, delay } filtered noise */
  function noise(t, o) {
    var rate = cur.rate, t0 = t + (o.delay || 0) / rate, dur = o.dur / rate, att = o.attack || 0.01;
    var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = getNoise(); src.loop = true;
    f.type = o.type || 'bandpass'; f.Q.value = o.q == null ? 0.8 : o.q;
    f.frequency.setValueAtTime(o.f * rate, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.to * rate), t0 + dur);
    if (o.mid) {                                                  // a sweep up and back down
      f.frequency.cancelScheduledValues(t0);
      f.frequency.setValueAtTime(o.f * rate, t0);
      f.frequency.exponentialRampToValueAtTime(o.mid * rate, t0 + dur * 0.45);
      f.frequency.exponentialRampToValueAtTime(Math.max(20, (o.to || o.f) * rate), t0 + dur);
    }
    var peak = Math.max(0.0002, (o.g == null ? 0.4 : o.g) * cur.gain);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
    finish(src, g);
    return { src: src, gain: g, t0: t0, dur: dur };
  }

  function bell(t, f, delay, g) {                                  // a soft bell: the note plus two quiet overtones
    tone(t, { f: f, dur: 0.7, g: g, attack: 0.006, delay: delay });
    tone(t, { f: f * 2, dur: 0.4, g: g * 0.22, attack: 0.006, delay: delay });
    tone(t, { f: f * 3, dur: 0.2, g: g * 0.08, attack: 0.006, delay: delay });
  }

  var recipes = {
    tap: function (t) { tone(t, { f: 720, to: 560, dur: 0.07, g: 0.45, attack: 0.004 }); },
    pop: function (t) {
      tone(t, { f: 560, to: 190, dur: 0.14, g: 0.8, attack: 0.004 });
      noise(t, { type: 'bandpass', f: 1500, q: 1, dur: 0.04, g: 0.08, attack: 0.002 });
    },
    chime: function (t) { bell(t, 880, 0, 0.55); bell(t, 1108.7, 0.1, 0.55); bell(t, 1318.5, 0.2, 0.55); },
    win: function (t) {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        tone(t, { f: notes[i], dur: i === 3 ? 0.9 : 0.28, g: 0.5, attack: 0.01, delay: i * 0.13 });
        tone(t, { f: notes[i], type: 'triangle', dur: i === 3 ? 0.9 : 0.28, g: 0.12, attack: 0.01, delay: i * 0.13 });
      }
      bell(t, 2093, 0.52, 0.28);
      tone(t, { f: 659.25, dur: 0.8, g: 0.22, attack: 0.02, delay: 0.52 });
      tone(t, { f: 783.99, dur: 0.8, g: 0.22, attack: 0.02, delay: 0.52 });
    },
    snap: function (t) {
      noise(t, { type: 'highpass', f: 1800, q: 0.5, dur: 0.035, g: 0.5, attack: 0.001 });
      tone(t, { f: 1500, to: 700, dur: 0.05, g: 0.4, attack: 0.002 });
    },
    whoosh: function (t) { noise(t, { type: 'bandpass', f: 350, mid: 1600, to: 500, q: 0.9, dur: 0.45, g: 0.5, attack: 0.14 }); },
    rumble: function (t) {
      var n = noise(t, { type: 'lowpass', f: 140, q: 0.8, dur: 0.9, g: 0.8, attack: 0.15 });
      tone(t, { f: 52, to: 34, dur: 0.9, g: 0.8, attack: 0.12 });
      try {                                                        // the wobble of a rumble
        var lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = 8; lg.gain.value = 0.25 * cur.gain;
        lfo.connect(lg); lg.connect(n.gain.gain);
        lfo.start(n.t0); lfo.stop(n.t0 + n.dur + 0.05);
        finish(lfo, lg);
      } catch (e) { /* the plain rumble is still fine */ }
    },
    crack: function (t) {
      noise(t, { type: 'highpass', f: 900, q: 0.6, dur: 0.12, g: 0.7, attack: 0.001 });
      tone(t, { f: 220, to: 70, dur: 0.16, g: 0.6, attack: 0.002 });
      noise(t, { type: 'highpass', f: 700, q: 0.6, dur: 0.07, g: 0.35, attack: 0.001, delay: 0.09 });
    },
    boing: function (t) {
      var v = tone(t, { f: 220, type: 'triangle', dur: 0.42, g: 0.6, attack: 0.01 });
      var f = v.osc.frequency, r = cur.rate;
      f.cancelScheduledValues(v.t0);
      f.setValueAtTime(220 * r, v.t0);
      f.exponentialRampToValueAtTime(620 * r, v.t0 + 0.1);
      f.exponentialRampToValueAtTime(240 * r, v.t0 + 0.4);
      try {
        var lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = 14; lg.gain.value = 14 * r;
        lfo.connect(lg); lg.connect(f);
        lfo.start(v.t0); lfo.stop(v.t0 + v.dur + 0.05);
        finish(lfo, lg);
      } catch (e) { /* no vibrato */ }
    },
    page: function (t) { noise(t, { type: 'bandpass', f: 1800, to: 1200, q: 0.6, dur: 0.16, g: 0.3, attack: 0.03 }); }
  };

  function play(name, opts) {
    opts = opts || {};
    var rec = { name: name, played: false };
    history.push(rec);
    if (history.length > 40) history.shift();
    if (!recipes[name]) return false;
    var s = S();
    if (!s.sound || !Ctor || !unlocked || !ensure()) return false;
    if (voices > 14) return false;                                // never pile up
    try {
      if (ctx.state === 'suspended') ctx.resume();
      var gain = opts.gain == null ? 1 : Math.max(0, +opts.gain || 0);
      if ((name === 'rumble' || name === 'crack') && s.gentle) gain *= 0.5;
      cur = { gain: gain, rate: opts.rate > 0 ? +opts.rate : 1 };
      recipes[name](ctx.currentTime + 0.005);
      rec.played = true;
      rec.gain = gain;
    } catch (e) {
      if (FC.log) FC.log.error('Sound problem (' + name + '): ' + (e && e.message), { quiet: true });
    }
    return rec.played;
  }

  /* the first gesture unlocks sound */
  var gestures = ['pointerdown', 'touchend', 'keydown', 'click'];
  function onGesture() {
    unlock();
    if (unlocked) for (var i = 0; i < gestures.length; i++) window.removeEventListener(gestures[i], onGesture, true);
  }
  for (var i = 0; i < gestures.length; i++) window.addEventListener(gestures[i], onGesture, true);

  FC.audio = {
    play: play,
    unlock: unlock,
    names: Object.keys(recipes),
    supported: !!Ctor,
    history: history,
    state: function () { return { supported: !!Ctor, unlocked: unlocked, contextState: ctx ? ctx.state : 'none', voices: voices, master: master ? master.gain.value : 0 }; }
  };
})();
