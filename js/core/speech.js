/* Felix Continents: read aloud (classic script, sets FC.speak).
 *   FC.speak.say(text)   speaks with the device's own voice (an English one if there is one), rate 0.9
 *   FC.speak.stop()      stops at once
 *   FC.speak.supported   false where speechSynthesis does not exist; everything then does nothing
 * Emoji are taken out before speaking so the voice does not read their names. Nothing here ever throws.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var synth = null;
  try { synth = window.speechSynthesis || null; } catch (e) { synth = null; }
  var supported = !!(synth && typeof window.SpeechSynthesisUtterance === 'function');
  var voice = null, last = '';

  function pickVoice() {
    if (!supported) return;
    var list = [];
    try { list = synth.getVoices() || []; } catch (e) { list = []; }
    if (!list.length) return;
    function score(v) {
      var lang = String(v.lang || '').replace('_', '-').toLowerCase(), s = 0;
      if (lang.indexOf('en-us') === 0) s += 6; else if (lang.indexOf('en-gb') === 0) s += 5; else if (lang.indexOf('en') === 0) s += 4; else return -1;
      if (v.localService) s += 2;
      if (v.default) s += 1;
      return s;
    }
    var best = null, bestScore = -1;
    for (var i = 0; i < list.length; i++) { var sc = score(list[i]); if (sc > bestScore) { best = list[i]; bestScore = sc; } }
    voice = best;
  }
  if (supported) {
    pickVoice();
    try { if (synth.addEventListener) synth.addEventListener('voiceschanged', pickVoice); else synth.onvoiceschanged = pickVoice; } catch (e) { /* fine */ }
  }

  function clean(text) {
    return String(text == null ? '' : text)
      .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, ' ')
      .replace(/&/g, ' and ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stop() {
    if (!supported) return;
    try { synth.cancel(); } catch (e) { /* nothing to stop */ }
  }
  function say(text) {
    var t = clean(text);
    if (!supported || !t) return false;
    last = t;
    try {
      synth.cancel();
      var u = new window.SpeechSynthesisUtterance(t);
      u.rate = 0.9; u.pitch = 1; u.volume = 1;
      if (!voice) pickVoice();
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-US';
      u.onerror = function () { /* its own error: stay quiet */ };
      synth.speak(u);
      return true;
    } catch (e) {
      return false;
    }
  }

  FC.speak = { say: say, stop: stop, supported: supported, clean: clean, last: function () { return last; }, voice: function () { return voice; } };
})();
