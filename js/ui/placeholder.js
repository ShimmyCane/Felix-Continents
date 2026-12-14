/* Felix Continents: the stand-in lesson used by the placeholder worlds (classic script, sets FC.ui.placeholderWorld).
 * Each world's own agent replaces js/worlds/<id>.js with the real thing; until then this gives every world a guide line, a tray control, a few globe
 * layers and a fake 3-step lesson with 2 fake links, so the runner, the passport and the go-further sheet can be tried and tested.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});

  var FAKE_LINKS = [
    { type: 'read', title: 'A fake page for grown-ups', source: 'example.org', url: 'https://example.org/', level: 'eli5', minutes: 3, note: 'A stand-in link for testing.', checked: 'not yet opened' },
    { type: 'watch', title: 'A fake video for everyone', source: 'example.com', url: 'https://example.com/', level: '101', minutes: 5, note: 'Another stand-in link.', checked: 'not yet opened' }
  ];

  function layersFor(id) {
    var L = FC.layers, out = [];
    function add(name, o) { try { if (L && typeof L[name] === 'function') out.push(L[name](o)); } catch (e) { if (FC.log) FC.log.error('Layer ' + name + ' failed: ' + (e && e.message)); } }
    add('ocean');
    if (id === 'planet') { add('graticule'); add('land'); add('labels'); }
    else if (id === 'moving' || id === 'shaky') { add('land', { colorBy: 'plate' }); }
    else if (id === 'land') { add('land', { colorBy: 'flat' }); }
    else { add('graticule', { step: 30 }); add('land'); }
    return out;
  }

  /* ui.placeholderWorld(ctx, id): called from enter() of a stub world */
  function placeholderWorld(ctx, id) {
    var g = ctx.globe, h = ui.dom.h, tapped = false, canvas = document.getElementById('globe');
    if (g && g.setLayers) { try { g.setLayers(layersFor(id)); } catch (e) { FC.log.error('Placeholder layers failed: ' + (e && e.message)); } }
    ui.tray.mount(h('button', { type: 'button', class: 'fc-btn', 'data-test': 'placeholder-control', onclick: function () { if (FC.audio) FC.audio.play('boing'); } }, '🎈 Boing'));
    var onUp = function () { tapped = true; };
    ctx.uiPlaceholderOff = function () { if (canvas) canvas.removeEventListener('pointerup', onUp); };
    ctx.cleanup(ctx.uiPlaceholderOff);
    ui.runLesson({
      id: id,
      steps: [
        { id: 'hello', text: 'This world is coming together.' },
        { id: 'tap', text: 'Tap the globe to try it.', hint: 'Touch the globe once.',
          enter: function () { tapped = false; if (canvas) canvas.addEventListener('pointerup', onUp); },
          exit: function () { if (canvas) canvas.removeEventListener('pointerup', onUp); },
          done: function () { return tapped; } },
        { id: 'stamp', text: 'Last step. Press Finish for your star.' }
      ],
      goFurther: FAKE_LINKS,
      onFinish: function () {}
    });
  }
  ui.placeholderWorld = placeholderWorld;
})();
