/* Felix Continents: world 4, Land & Life (classic script; registers the world "land" and sets FC.worldLand for tests).
 * Layers: ocean, flat soft land, the seven biome colours (FC.data.biomes), a highlight copy for one biome, mountain pins (FC.data.features).
 * Tray: seven biome buttons plus a mountains switch. Tap a button to light up that colour and fly to an example place; tap the globe to see
 * the kind of place under the finger (biomeAt). Facts: research/04_land_and_life/ only (see the report for what is general knowledge).
 * The colours come from our own climate model (sun angle, wind, sea, mountains; 7 kinds): usual weather, soft edges. Data and licence (CC0): see js/data/climate.js.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ORDER = ['ice', 'tundra', 'taiga', 'forest', 'rainforest', 'grass', 'desert'];

  /* kid words for each colour, two plants, two animals, one weather line. Only words from research/04_land_and_life, plus plain common knowledge. */
  var INFO = {
    ice:        { label: 'Ice',        plants: ['almost none'],                          animals: ['🐧 penguins', '🐻‍❄️ polar bears'], weather: 'Freezing cold all year.' },
    tundra:     { label: 'Tundra',     plants: ['moss', 'lichen'],                       animals: ['🦌 reindeer'],                   weather: 'Cold, with a short cool summer.' },
    taiga:      { label: 'Cold woods', plants: ['pine trees'],                           animals: ['🐺 wolves', '🐻 bears'],         weather: 'Long snowy winters, short cool summers.' },
    forest:     { label: 'Woods',      plants: ['oak trees', 'maple trees'],             animals: ['🦌 deer', '🦉 owls'],            weather: 'Mild, with four seasons.' },
    rainforest: { label: 'Jungle',     plants: ['tall trees', 'vines'],                  animals: ['🐒 monkeys', '🦜 parrots'],      weather: 'Hot and wet, with rain nearly every day.' },
    grass:      { label: 'Flatlands',  plants: ['grass', 'a few trees'],                 animals: ['🦬 bison', '🦓 zebras'],         weather: 'Warm, with less rain than the woods.', extra: 'Wide, flat, grassy land is called a plain.' },
    desert:     { label: 'Desert',     plants: ['cactus', 'shrubs'],        animals: ['🐪 camels'],       weather: 'Very little rain. Some deserts are cold.' }
  };

  /* places to fly to, checked against biomeAt in tests/land.test.js (each must lie inside its own colour and on land) */
  var ANCHORS = {
    ice:        [[-40, 74], [100, -80]],
    tundra:     [[-110, 70], [85, 72]],
    taiga:      [[100, 60], [-100, 56]],
    forest:     [[10, 49], [-80, 40]],
    rainforest: [[-62, -4], [22, 0]],
    grass:      [[35, -3], [-2, 11]],
    desert:     [[12, 24], [134, -25]]
  };

  /* the match game: only pairings the research supports (eli5 idea 6, facts L-21 to L-24) */
  var ROUNDS = [
    { name: 'monkey', emoji: '🐒', biome: 'rainforest' },
    { name: 'camel', emoji: '🐪', biome: 'desert' },
    { name: 'penguin', emoji: '🐧', biome: 'ice' },
    { name: 'reindeer', emoji: '🦌', biome: 'tundra' }
  ];
  var FINDS = ['rainforest', 'desert', 'ice'];
  var TALL_FACT = { kilimanjaro: true };               // a height is shown only where research/04_land_and_life/facts.md has it (L-25)

  /* ------------------------------------------------------------------------------------------ biomeAt */
  var index = null, indexFor = null;
  function bboxOf(rings) {
    var r = rings[0], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (var i = 0; i < r.length; i++) { var x = r[i][0], y = r[i][1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return [x0, y0, x1, y1];
  }
  function buildIndex(data) {
    var out = [], feats = data.shapes.features;
    for (var i = 0; i < feats.length; i++) {
      var f = feats[i], b = f.properties && f.properties.biome, g = f.geometry, polys = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
      for (var k = 0; k < polys.length; k++) out.push({ biome: b, rank: ORDER.indexOf(b), bbox: bboxOf(polys[k]), geo: { type: 'Polygon', coordinates: polys[k] } });
    }
    return out;
  }
  /* biomeAt([lon, lat]) -> biome id or null. The caller tests for land first (the shapes spill a little over the coast). The biome drawn on top wins. */
  function biomeAt(ll) {
    var d = FC.data && FC.data.biomes, d3 = window.d3;
    if (!ll || !d || !d.shapes || !d3 || !d3.geoContains) return null;
    if (indexFor !== d) { index = buildIndex(d); indexFor = d; }
    var x = ll[0], y = ll[1], best = null, rank = -1;
    for (var i = 0; i < index.length; i++) {
      var p = index[i], bb = p.bbox;
      if (p.rank <= rank || x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3]) continue;
      if (d3.geoContains(p.geo, ll)) { best = p.biome; rank = p.rank; }
    }
    return best;
  }

  var LINES = [];                                           // every line this world writes itself, for the text lint
  function say(t) { LINES.push(t); return t; }
  ORDER.forEach(function (b) { say('Find the ' + INFO[b].label.toLowerCase() + '!'); });
  ROUNDS.forEach(function (r) { say('Where does the ' + r.name + ' live? Tap its home.'); });

  FC.worldLand = { biomeAt: biomeAt, seedAt: function (ll, land) { return seedAt(ll, land); }, ANCHORS: ANCHORS, INFO: INFO, ROUNDS: ROUNDS, FINDS: FINDS, ORDER: ORDER, lines: function () { return LINES.slice(); } };
  if (!FC.worlds) return;

  /* ------------------------------------------------------------------------------------------ the world */
  var CSS =
    '.w-land-tray{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;max-width:100%}' +
    '.w-land-b{flex-direction:column;gap:0;width:76px;min-height:64px;padding:4px 2px;font-size:14px;line-height:1.1;background:var(--c,#fff);border-radius:18px;text-align:center}' +
    '.w-land-b .e{font-size:28px;line-height:1.15}' +
    '.w-land-b.is-on{outline:4px solid #2f2d3d;outline-offset:2px;transform:translateY(-3px)}' +
    '.w-land-b.is-pulse{animation:w-land-wob .9s ease-in-out 2}' +
    '.w-land-status{flex:1 0 100%;text-align:center;font-weight:800;font-size:16px}' +
    '@keyframes w-land-wob{0%,100%{transform:none}50%{transform:scale(1.12)}}' +
    '@media (max-width:520px){.w-land-b{width:72px;min-height:60px;font-size:14px}.w-land-b .e{font-size:26px}}' +
    '.reduce-motion .w-land-b.is-pulse{animation:none}';

  var S = null;                                             // the running state; null when the world is not entered

  function th() { return FC.theme && FC.theme.biomes || {}; }
  function reduced() { return !!(FC.settings && FC.settings.reduced && FC.settings.reduced()); }
  function ms(n) { return reduced() ? 0 : n; }
  function play(n) { if (FC.audio) FC.audio.play(n); }
  function toast(t, k) { if (FC.ui && FC.ui.toast) FC.ui.toast(t, { kind: k || 'info', ms: 2200 }); }
  function nameOf(b) { return INFO[b] ? INFO[b].label.toLowerCase() : b; }

  function setSel(b, fly) {
    var g = S.g, base = g.getLayer('biomes'), hi = g.getLayer('biomes-hi');
    S.sel = b;
    if (base && base.opts) base.opts.alpha = b ? 0.34 : 1;
    if (hi) { hi.opts.only = b ? [b] : []; hi.visible = !!b; }
    ORDER.forEach(function (id) { var el = S.btns[id]; if (el) el.classList.toggle('is-on', id === b); });
    if (b && fly) {
      var list = ANCHORS[b], a = list[S.cycle[b] = ((S.cycle[b] == null ? -1 : S.cycle[b]) + 1) % list.length];
      g.flyTo(a, { zoom: b === 'ice' ? 1.3 : 1.5, ms: ms(900) });
    }
    g.requestRender();
  }
  function canvasXY(info) {
    var c = document.getElementById('globe'), r = c ? c.getBoundingClientRect() : { left: 0, top: 0 };
    return info && typeof info.x === 'number' ? { x: r.left + info.x, y: r.top + info.y } : null;
  }
  function biomeCard(b, info) {
    var I = INFO[b], t = th()[b] || {}, ui = FC.ui;
    if (!ui || !ui.card) return;
    var body = '<p><b>Plants:</b> ' + I.plants.join(', ') + '</p><p><b>Animals:</b> ' + I.animals.join(', ') + '</p><p><b>Weather:</b> ' + I.weather + '</p>' + (I.extra ? '<p>' + I.extra + '</p>' : '');
    var speak = I.label + '. Plants: ' + I.plants.join(', ') + '. Animals: ' + I.animals.join(', ').replace(/[^\x20-\x7e]/g, '').replace(/\s+,/g, ',') + '. Weather: ' + I.weather + (I.extra ? ' ' + I.extra : '');
    ui.card.show({ title: t.name || I.label, emoji: t.emoji, color: t.color, body: body, anchor: S.mode === 'finds' || S.mode === 'match' ? null : canvasXY(info), speak: speak });
    S.cardCount++;
    var mine = S.cardSeq = (S.cardSeq || 0) + 1;                  // an old timer must not close a newer card
    if (S.mode === 'finds') S.after(2600, function () { if (S && S.cardSeq === mine && ui.card.isOpen()) ui.card.hide(); });
  }
  function mountainCard(it, info) {
    var t = th().mountain || {}, lm = it.lm || {}, body = '<p>' + (lm.blurb || 'A very high, steep part of the land.') + '</p>' + (TALL_FACT[it.id] && lm.fact ? '<p>' + lm.fact + '</p>' : '');
    FC.ui.card.show({ title: lm.name || 'Mountain', emoji: '⛰️', color: t.color, body: body, anchor: canvasXY(info) });
    S.mountainTaps++; S.cardSeq = (S.cardSeq || 0) + 1;
  }

  /* ----- the hint pulse: a pulsing pin on the right answer ----- */
  function hintAt(biome, emoji) {
    var h = S.g.getLayer('w-land-hint'); if (!h) return;
    var a = ANCHORS[biome][0];
    h.opts.items = [{ id: 'hint', lonlat: a, emoji: emoji || (th()[biome] && th()[biome].emoji) || '👉', size: 46, pulse: true }];
    h.visible = true; S.g.flyTo(a, { zoom: 1.4, ms: ms(800) }); S.g.requestRender();
    if (S.btns[biome]) { S.btns[biome].classList.add('is-pulse'); }
  }
  function clearHint() {
    if (!S || !S.g) return;
    var h = S.g.getLayer('w-land-hint'); if (h) { h.visible = false; h.opts.items = []; }
    ORDER.forEach(function (b) { if (S.btns[b]) S.btns[b].classList.remove('is-pulse'); });
  }

  /* ----- one answer from the child (a tap on the globe or on a tray button) ----- */
  function answer(b, info, fromTray) {
    var m = S.mode;
    if (m === 'colours') { setSel(b, false); biomeCard(b, info); S.step.resolve('colours'); return; }
    if (m === 'plain') {
      setSel(b, false); biomeCard(b, info);
      if (b === 'grass') { play('pop'); S.step.resolve('plain'); } else toast('That is ' + nameOf(b) + '. Try the flatlands!');
      return;
    }
    if (m === 'finds' && !fromTray || m === 'match') {
      var want = m === 'finds' ? FINDS[S.idx] : ROUNDS[S.idx].biome;
      setSel(b, m === 'match');
      if (b === want) {
        play('pop'); S.miss = 0; clearHint(); S.idx++;
        if (m === 'finds') {
          biomeCard(b, info);
          if (S.idx >= FINDS.length) { S.step.resolve('finds'); return; }
          toast('Yes! Now the ' + nameOf(FINDS[S.idx]) + '.', 'good');
          FC.ui.guide.say({ text: say('Find the ' + nameOf(FINDS[S.idx]) + '!'), emoji: th()[FINDS[S.idx]].emoji });
        } else {
          var r = ROUNDS[S.idx - 1];
          toast('Yes! The ' + r.name + ' lives in the ' + nameOf(b) + '.', 'good'); status();
          if (S.idx >= ROUNDS.length) { S.after(1200, function () { S.step.resolve('match'); }); return; }
          S.after(1700, function () { if (S && S.mode === 'match') nextRound(); });
        }
      } else {
        S.miss++; play('boing');
        toast('That is ' + nameOf(b) + '. Try again!');
        if (S.miss >= 2) hintAt(want, m === 'match' ? undefined : undefined);
      }
      return;
    }
    setSel(b, fromTray); biomeCard(b, fromTray ? null : info);        // free exploring, and tray taps in the finds step
  }
  function nextRound() {
    var r = ROUNDS[S.idx]; S.miss = 0; clearHint();
    FC.ui.guide.say({ text: say('Where does the ' + r.name + ' live? Tap its home.'), emoji: r.emoji });
  }
  function status() {
    if (!S.statusEl) return;
    S.statusEl.hidden = S.mode !== 'match';
    S.statusEl.textContent = '⭐ ' + Math.min(S.idx, ROUNDS.length) + ' of ' + ROUNDS.length;
  }

  /* ----- P3: Plant a seed (a toggle in the tray; tap the land and the right plant grows for that place) ----- */
  var SEEDS_FROM = { oak: ['europe', 'asia', 'north-america'], cactus: ['north-america', 'south-america'] };   // oak and cactus only where the research says (L-23, L-32)
  function seedText() { return (FC.data && FC.data.lessons && FC.data.lessons.land && FC.data.lessons.land.play && FC.data.lessons.land.play.seed) || null; }
  function sayKind(t, kind) {
    toast(t, kind);
    try { if (FC.settings && FC.settings.S && FC.settings.S.read && FC.speak && FC.speak.say) FC.speak.say(t); } catch (e) { /* voice is a bonus */ }
  }
  /* what grows at [lon, lat]: { ok, kind: 'sea'|'small'|'ice'|'plant', biome, emoji, line } using FC.data.climate (a land mask and the kind of place), else the biome shapes */
  function seedAt(ll, onLand) {
    var T = seedText(), C = FC.data && FC.data.climate, c = null;
    if (!T) return { kind: 'none' };
    try { if (C && C.at) c = C.at(ll[0], ll[1]); } catch (e) { c = null; }
    var land = onLand || !!(c && c.land);
    if (!land) return { kind: 'sea', line: T.sea };
    var b = (c && c.biome) || biomeAt(ll);
    if (!b) return { kind: 'small', line: T.small };
    if (b === 'ice') return { kind: 'ice', biome: b, line: T.ice };
    var P = T.plants[b], cont = c && c.cont, here = function (k) { return !cont || SEEDS_FROM[k].indexOf(cont) >= 0; };
    if (!P) return { kind: 'small', line: T.small };
    if (b === 'forest' && !here('oak')) return { kind: 'plant', biome: b, emoji: P.emoji, line: P.other };
    if (b === 'desert' && !here('cactus')) return { kind: 'plant', biome: b, emoji: P.otherEmoji, line: P.other };
    return { kind: 'plant', biome: b, emoji: P.emoji, line: P.line };
  }
  /* guess first: three plants (the true one and two from other places), then the plant grows. Plants and places: research/04_land_and_life/facts.md L-36. */
  function plantOption(biome, r) {
    var T = seedText(), P = T.plants[biome], N = T.names, other = r && r.biome === biome && r.emoji !== P.emoji;
    return { id: biome, emoji: other ? (P.otherEmoji || P.emoji) : P.emoji, label: other ? (N[biome + 'Other'] || N[biome]) : N[biome] };
  }
  function plantGuess(ll, onLand, x, y, r) {
    var T = seedText(), my = ++S.guessTok, ans = plantOption(r.biome, r), opts = [ans];
    ['rainforest', 'grass', 'taiga', 'desert', 'tundra'].forEach(function (b) {
      if (opts.length >= 3 || b === r.biome) return;
      var o = plantOption(b, null); if (opts.some(function (p) { return p.emoji === o.emoji; })) return; opts.push(o);
    });
    opts.sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    S.guessing = true;
    FC.ui.guess({ question: T.guessQ, options: opts, answer: r.biome, kindLine: T.kind, rightLine: T.right }).then(function () {
      if (!S || my !== S.guessTok) return;
      S.guessing = false; S.seedGuessed = true; plantAt(ll, onLand, x, y);
    });
  }
  function plantLayer() { return S && S.g.getLayer('w-land-plants'); }
  function plantAt(ll, onLand, x, y) {
    var r = seedAt(ll, onLand), L = plantLayer(), T = seedText();
    if (r.kind === 'none' || !L) return r;
    if (r.kind === 'plant' && !S.seedGuessed && FC.ui && FC.ui.guess && T.guessQ) { if (!S.guessing) plantGuess(ll, onLand, x, y, r); return r; }
    S.seedLast = r;
    if (r.kind !== 'plant') { play('tap'); sayKind(r.line, 'info'); return r; }
    var items = L.opts.items, it = { id: 'seed-' + (++S.seedN), lonlat: ll.slice(), emoji: r.emoji, size: 38, plant: true, biome: r.biome };
    if (items.length >= 14) items.shift();
    items.push(it); play('pop'); S.plantCount++;
    if (!reduced()) {                                         // a seed, then a sprout, then the plant
      it.emoji = '🌱'; it.size = 16;
      S.after(380, function () { it.size = 24; S.g.requestRender(); });
      S.after(760, function () { it.emoji = r.emoji; it.size = 30; S.g.requestRender(); });
      S.after(1100, function () { it.size = 38; S.g.requestRender(); });
    }
    sayKind(r.line, 'good'); seedUi(); S.g.requestRender();
    return r;
  }
  function seedUi() {
    if (!S) return;
    if (S.seedBtn) { S.seedBtn.classList.toggle('is-on', S.seedOn); S.seedBtn.setAttribute('aria-pressed', S.seedOn ? 'true' : 'false'); }
    if (S.hereBtn) S.hereBtn.hidden = !S.seedOn;
    var L = plantLayer(); if (S.clearBtn) S.clearBtn.hidden = !(L && L.opts.items.length);
  }
  function setSeed(on) {
    if (!on && S.guessing) { S.guessTok++; S.guessing = false; if (FC.ui.guess) FC.ui.guess.cancel(); }
    S.seedOn = on; seedUi();
    var T = seedText(); if (on && T) { if (FC.ui && FC.ui.card) FC.ui.card.hide(); sayKind(T.on, 'info'); }
  }

  function onTap(info) {
    if (!S) return;
    if (S.seedOn && info.lonlat && !(info.pin && info.pin.mountain)) { plantAt(info.lonlat, !!info.continent, info.x, info.y); return; }
    if (info.pin && info.pin.mountain) { play('pop'); mountainCard(info.pin, info); if (S.mode === 'mountain') S.step.resolve('mountain'); return; }
    if (!info.continent || !info.lonlat) { if (info.lonlat) { play('tap'); toast('That is the sea. Look for land!'); } return; }
    var b = biomeAt(info.lonlat);
    if (!b) { toast('This place is too small to colour.'); return; }
    play('tap'); answer(b, info, false);
  }

  /* ----- steps ----- */
  function deferred(name) {
    var d = { name: name, done: false };
    d.promise = new Promise(function (res) { d.resolve = function (n) { if (S && S.step === d && !d.done) { d.done = true; res(true); } }; });
    return d;
  }
  function begin(mode, name) { clearHint(); if (S.seedOn) setSeed(false); S.mode = mode; S.idx = 0; S.miss = 0; S.step = deferred(name); status(); }
  function end() { if (!S) return; S.mode = 'free'; clearHint(); setPulse(false); status(); }
  function setPulse(on) {
    var m = S.g.getLayer('w-land-mtns'); if (!m) return;
    m.opts.items.forEach(function (it) { it.pulse = on && it.level === 1; });
    S.g.requestRender();
  }
  function showMountains(on) {
    S.mtnsOn = on; var m = S.g.getLayer('w-land-mtns'); if (m) m.visible = on;
    if (S.mtnBtn) S.mtnBtn.classList.toggle('is-on', on);
    S.g.requestRender();
  }

  function lessonSteps(L) {
    var by = {}; ((L && L.steps) || []).forEach(function (s) { by[s.id] = s; });
    function t(id, d) { return by[id] ? by[id].guide : d; }
    function sp(id) { return by[id] && by[id].speak; }
    function hn(id) { return by[id] && by[id].hint; }
    return [
      { id: 'colours', text: t('colours', 'The land has many looks. Tap a colour.'), speak: sp('colours'), hint: hn('colours'), emoji: '🌈',
        enter: function () { begin('colours', 'colours'); }, exit: end, done: function () { return S.step.promise; } },
      { id: 'finds', text: t('finds', 'Find three places. Start with the jungle!'), speak: sp('finds'), hint: hn('finds'), emoji: '🔍',
        enter: function () { begin('finds', 'finds'); setSel(null); }, exit: end, done: function () { return S.step.promise; } },
      { id: 'mountain', text: t('mountain', 'Tap a tall mountain.'), speak: sp('mountain'), hint: hn('mountain'), emoji: '⛰️',
        enter: function () { begin('mountain', 'mountain'); showMountains(true); setPulse(true); S.g.flyTo([75, 30], { zoom: 1.3, ms: ms(900) }); },
        exit: end, done: function () { return S.step.promise; } },
      { id: 'plain', text: t('plain', 'Wide, flat, grassy land is called a plain. Find one!'), speak: sp('plain'), hint: hn('plain'), emoji: '🌾',
        enter: function () { begin('plain', 'plain'); setSel(null); S.g.flyTo([20, 5], { zoom: 1.1, ms: ms(900) }); }, exit: end, done: function () { return S.step.promise; } },
      { id: 'match', text: t('match', 'Who lives here? Tap the home of each animal.'), speak: sp('match'), hint: hn('match'), emoji: ROUNDS[0].emoji,
        enter: function () {
          begin('match', 'match'); setSel(null); S.g.flyTo([15, 20], { zoom: 1, ms: ms(900) });
          S.after(2600, function () { if (S && S.mode === 'match' && S.idx === 0) nextRound(); });
        }, exit: end, done: function () { return S.step.promise; } },
      { id: 'bridge', text: t('bridge', 'Why is a place hot, cold, wet or dry? Let us find out!'), speak: sp('bridge'), emoji: '☀️', enter: function () { begin('free', 'bridge'); } }
    ];
  }

  function enter(ctx) {
    var g = ctx.globe, ui = ctx.ui, h = ui.dom.h, L = FC.data && FC.data.lessons && FC.data.lessons.land;
    S = { g: g, ctx: ctx, mode: 'free', sel: null, cycle: {}, btns: {}, idx: 0, miss: 0, step: { resolve: function () {} }, cardCount: 0, mountainTaps: 0, mtnsOn: false, undo: [], seedOn: false, seedN: 0, guessTok: 0, guessing: false, seedGuessed: false, plantCount: 0, seedLast: null,
      after: function (n, fn) { return ctx.after(n, function () { if (S) fn(); }); } };
    var st = document.createElement('style'); st.setAttribute('data-w', 'land'); st.textContent = CSS; document.head.appendChild(st); S.undo.push(function () { if (st.parentNode) st.parentNode.removeChild(st); });

    if (!FC.data || !FC.data.biomes || !FC.layers || !g) {
      FC.log.error('Land & Life: the biome data or the globe is missing.');
      ui.guide.say({ text: 'The land colours are not here yet. Try again later.', emoji: '🌲' });
      return;
    }
    var marks = [];
    try {
      ((FC.data.features && FC.data.features.landmarks) || []).forEach(function (lm) {
        if (lm.kind === 'mountain') marks.push({ id: lm.id, lonlat: lm.lonlat, emoji: lm.emoji || '⛰️', size: 42, level: lm.level, mountain: true, lm: lm, label: lm.name });
      });
    } catch (e) { FC.log.error('Land & Life: mountains failed: ' + e.message); }
    S.marks = marks;
    var layers = [FC.layers.ocean(), FC.layers.land({ colorBy: 'flat', flat: '#fbf3dc' }), FC.layers.biomes({ id: 'biomes', alpha: 1 }), FC.layers.biomes({ id: 'biomes-hi', alpha: 1, only: [] }),
      FC.layers.pins({ id: 'w-land-mtns', items: marks }), FC.layers.pins({ id: 'w-land-plants', items: [], hitRadius: 8 }), FC.layers.pins({ id: 'w-land-hint', items: [] })];
    g.setLayers(layers);
    g.setLayerVisible('biomes-hi', false); g.setLayerVisible('w-land-mtns', false); g.setLayerVisible('w-land-hint', false);
    g.on('tap', onTap); S.undo.push(function () { g.off('tap', onTap); });

    /* tray */
    var tray = h('div', { class: 'w-land-tray', 'data-test': 'land-tray' });
    ORDER.forEach(function (b) {
      var t = th()[b] || {}, btn = h('button', { type: 'button', class: 'fc-btn w-land-b', 'data-biome': b, 'aria-label': INFO[b].label, style: '--c:' + (t.color || '#fff'),
        onclick: function () { if (!S) return; play('tap'); setSel(S.sel === b && S.mode === 'free' ? null : b, S.sel !== b || S.mode !== 'free'); if (S.sel === b || S.mode !== 'free') { if (S.mode === 'free' || S.mode === 'finds' || S.mode === 'mountain') biomeCard(b, null); else answer(b, null, true); } else FC.ui.card.hide(); } },
        [h('span', { class: 'e', text: t.emoji || '' }), h('span', { text: INFO[b].label })]);
      S.btns[b] = btn; tray.appendChild(btn);
    });
    S.mtnBtn = h('button', { type: 'button', class: 'fc-btn w-land-b', 'data-test': 'mountains', 'aria-label': 'Mountains', style: '--c:' + ((th().mountain || {}).color || '#c9b8e6'),
      onclick: function () { play('tap'); showMountains(!S.mtnsOn); } }, [h('span', { class: 'e', text: '⛰️' }), h('span', { text: 'Mountains' })]);
    tray.appendChild(S.mtnBtn);
    var T = seedText();
    if (T) {
      S.seedBtn = h('button', { type: 'button', class: 'fc-btn w-p3-b', 'data-test': 'seed-btn', 'aria-label': T.aria, 'aria-pressed': 'false', style: '--c:#d9f2c8',
        onclick: function () { if (!S) return; play('tap'); setSeed(!S.seedOn); } }, [h('span', { class: 'e', text: '🌱' }), h('span', { text: T.label })]);
      S.hereBtn = h('button', { type: 'button', class: 'fc-btn w-p3-b', 'data-test': 'seed-here', 'aria-label': T.hereAria, hidden: true, style: '--c:#d9f2c8',
        onclick: function () { if (!S) return; var v = S.g.view; plantAt([v.lon, v.lat], null); } }, [h('span', { class: 'e', text: '📍' }), h('span', { text: T.here })]);
      S.clearBtn = h('button', { type: 'button', class: 'fc-btn w-p3-b', 'data-test': 'seed-clear', 'aria-label': T.clearAria, hidden: true,
        onclick: function () { if (!S) return; var L = plantLayer(); if (L) L.opts.items.length = 0; play('page'); seedUi(); S.g.requestRender(); } }, [h('span', { class: 'e', text: '🧹' }), h('span', { text: T.clear })]);
      tray.appendChild(S.seedBtn); tray.appendChild(S.hereBtn); tray.appendChild(S.clearBtn);
    }
    S.statusEl = h('div', { class: 'w-land-status', hidden: true }); tray.appendChild(S.statusEl);
    ui.tray.mount(tray);

    window.__fc = window.__fc || {};
    window.__fc.land = { state: function () { return S ? { mode: S.mode, sel: S.sel, idx: S.idx, miss: S.miss, mountains: S.mtnsOn, cards: S.cardCount, mountainTaps: S.mountainTaps, seedOn: S.seedOn, plants: S.plantCount, seedLast: S.seedLast } : null; }, seedAt: seedAt, plantAt: plantAt, biomeAt: biomeAt, ANCHORS: ANCHORS };
    S.undo.push(function () { if (window.__fc) delete window.__fc.land; });

    ui.runLesson({ id: 'land', steps: lessonSteps(L), goFurther: L && L.goFurther, onFinish: function () {} });
  }

  function exit() {
    if (!S) return;
    var s = S; clearHint(); S = null;
    try { if (FC.ui && FC.ui.guess) FC.ui.guess.cancel(); } catch (eg) { /* ignore */ }
    try { if (FC.ui && FC.ui.card) FC.ui.card.hide(); } catch (e) { /* ignore */ }
    s.undo.forEach(function (fn) { try { fn(); } catch (e) { if (FC.log) FC.log.error('Land & Life exit: ' + e.message); } });
  }

  FC.worlds.register({ id: 'land', title: 'Land & Life', emoji: '🌲', tagline: 'Flatlands, mountains, woods, jungle, desert and ice.', color: '#9ad98d', enter: enter, exit: exit });
})();
