/* Ask more, References and page feedback (Playwright, headless Chromium, file://):  FC_SHOTS=/some/folder node tests/ask_more.test.js
 * Touch (real CDP touch events) at 1180x820, 768x1024 and 390x844: "Ask more" opens a sheet of questions, one tap reveals a one-line answer,
 * the read-aloud button works; the finale's go-further sheet ends with the References (honest status, press-and-hold gate); the settings drawer
 * marks a page "Love it" / "Not yet" (stored in FC.store, listed under Notes for improvement). Keyboard path at 1180x820. Switching worlds with a
 * sheet open leaves nothing behind. Zero page and console errors. No network: every request is local.
 * Licence: original test code for this project. */
const { ROOT, launch, openPage, shot, noHScroll, tap, until, reporter } = require('./helpers.js');
const R = reporter('ask more (E1)');
const READY = 'window.__fc && window.__fc.ready';
const SIZES = ['ipadLandscape', 'ipadPortrait', 'phone'];

/* centre of the first visible element matching sel (optionally containing text); scrolls it into view first */
async function centre(page, sel, text) {
  return page.evaluate(([sel, text]) => {
    const e = [...document.querySelectorAll(sel)].find(x => {
      const r = x.getBoundingClientRect(), vis = r.width > 0 && r.height > 0 && !x.closest('[hidden]');
      return vis && (!text || x.textContent.includes(text));
    });
    if (!e) return null;
    e.scrollIntoView({ block: 'center' });
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  }, [sel, text || null]);
}
async function touchOn(page, sel, text) {
  const c = await centre(page, sel, text);
  if (!c) return false;
  await tap(page, c.x, c.y, { settle: 250 });
  return true;
}
const sheetOpen = () => !!document.querySelector('#modalRoot .ask-sheet, #modalRoot .gf-sheet');
const askSheetOpen = () => !!document.querySelector('#modalRoot .ask-sheet');
const noSheets = () => document.querySelectorAll('#modalRoot > *').length === 0 && document.querySelectorAll('[inert]').length === 0;

async function touchRun(browser, size) {
  const { ctx, page, errors } = await openPage(browser, 'index.html', size, { touch: true, waitFor: READY });
  await page.evaluate(() => FC.app.go('planet', { force: true }));
  await page.waitForTimeout(500);
  const tag = size + ':';

  const ask = await centre(page, '#guideNavBtns button', 'Ask more');
  R.ok(tag + ' lesson step has an Ask more button', !!ask);
  if (ask) R.ok(tag + ' Ask more button is at least 44 px', ask.w >= 44 && ask.h >= 44, Math.round(ask.w) + 'x' + Math.round(ask.h));
  if (ask) await tap(page, ask.x, ask.y, { settle: 300 });
  R.ok(tag + ' a tap opens the Ask more sheet', await until(page, askSheetOpen, null, 3000));
  R.eq(tag + ' planet has three questions', await page.evaluate(() => document.querySelectorAll('.ask-sheet .ask-q').length), 3);
  const small = await page.evaluate(() => [...document.querySelectorAll('.ask-sheet button')]
    .filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.height < 44 || r.width < 44); }).map(b => b.textContent.trim().slice(0, 24)));
  R.eq(tag + ' every visible sheet button is at least 44 px', small, []);

  await touchOn(page, '.ask-sheet .ask-q');
  const shown = await page.evaluate(() => {
    const q = document.querySelector('.ask-sheet .ask-q'), a = document.getElementById(q.getAttribute('aria-controls'));
    return { open: q.getAttribute('aria-expanded'), visible: !a.hidden, text: a.querySelector('.ask-text').textContent };
  });
  R.ok(tag + ' one tap reveals a one-line answer', shown.open === 'true' && shown.visible && shown.text.length > 10 && !/\n/.test(shown.text), shown.text);
  R.ok(tag + ' each answer has a read-aloud button', await page.evaluate(() => !!document.querySelector('.ask-sheet .ask-a:not([hidden]) .ask-speak')));
  await touchOn(page, '.ask-sheet .ask-a:not([hidden]) .ask-speak');
  if (size === 'ipadLandscape') await shot(page, 'ask_more_ipad_landscape');

  await page.keyboard.press('Escape');
  R.ok(tag + ' Escape closes the sheet', await until(page, '!document.querySelector("#modalRoot .ask-sheet")', null, 3000));
  R.ok(tag + ' focus goes back to Ask more', await page.evaluate(() => (document.activeElement.textContent || '').includes('Ask more')));

  /* finale: the go-further sheet ends with the References (it opens by itself after the finish, or from its button) */
  await page.evaluate(() => FC.ui.lesson.finish());
  R.ok(tag + ' finale opens the go-further sheet', await until(page, '!!document.querySelector("#modalRoot .gf-sheet")', null, 4000));
  const refs = await page.evaluate(() => ({
    heading: [...document.querySelectorAll('#modalRoot .ref-heading')].map(h => h.textContent),
    cards: document.querySelectorAll('#modalRoot .ref-card').length,
    unknown: [...document.querySelectorAll('#modalRoot .ref-status')].filter(s => !/^(Not yet opened|Opened 20\d\d-\d\d-\d\d)$/.test(s.textContent)).length,
    opened: [...document.querySelectorAll('#modalRoot .ref-status.is-opened')].length,
    holds: document.querySelectorAll('#modalRoot .ref-card .hold-btn').length
  }));
  R.eq(tag + ' References heading at the bottom of the sheet', refs.heading, ['References']);
  R.ok(tag + ' finale nav also offers Ask more', await page.evaluate(() => [...document.querySelectorAll('#guideNavBtns button')].some(b => b.textContent.includes('Ask more'))));
  R.ok(tag + ' Our Planet lists its 14 references, each with a hold button', refs.cards === 14 && refs.holds === 14, refs.cards + ' cards, ' + refs.holds + ' holds');
  R.ok(tag + ' status is honest: one opened, the rest not yet opened', refs.opened === 1 && refs.unknown === 0, refs.opened + ' opened');
  if (size === 'phone') { await page.evaluate(() => document.querySelector('#modalRoot .gf-sheet .modal-body').scrollTop = 99999); await shot(page, 'references_phone'); }
  await page.keyboard.press('Escape');
  R.ok(tag + ' Escape closes the go-further sheet', await until(page, '!document.querySelector("#modalRoot .gf-sheet")', null, 3000));

  /* settings: mark this page, see it in Notes for improvement */
  await touchOn(page, '#gear');
  R.ok(tag + ' settings drawer opens', await page.evaluate(() => !document.getElementById('drawer').hidden));
  await touchOn(page, '.panel[data-panel="notes"] .panel-head');
  await touchOn(page, '#feedbackBox .fb-btn', 'Love it');
  R.ok(tag + ' Love it is pressed and stored', await page.evaluate(() => FC.store.get('pageFeedback', {}).planet === 'love' && document.querySelector('#feedbackBox .fb-btn').getAttribute('aria-pressed') === 'true'));
  await touchOn(page, '#feedbackBox .fb-btn', 'Not yet');
  const fb = await page.evaluate(() => ({ stored: FC.store.get('pageFeedback', {}).planet, list: [...document.querySelectorAll('#feedbackList li')].map(l => l.textContent) }));
  R.ok(tag + ' Not yet is stored and listed as a note', fb.stored === 'not' && fb.list.some(t => t.includes('Not yet: Our Planet')), JSON.stringify(fb));
  await touchOn(page, '.panel[data-panel="refs"] .panel-head');
  const world = await page.evaluate(() => ({ blocks: document.querySelectorAll('#refsBody .world-block').length, cards: document.querySelectorAll('#refsBody .ref-card').length }));
  R.ok(tag + ' References in settings: five worlds, all their links', world.blocks === 5 && world.cards === 76, JSON.stringify(world));
  if (size === 'phone') await shot(page, 'settings_references_phone');
  await page.keyboard.press('Escape');
  R.ok(tag + ' page errors and console errors: none', errors.length === 0, errors.join(' | '));
  R.ok(tag + ' no sideways scroll', await noHScroll(page));
  await ctx.close();
}

async function leftoversRun(browser) {
  const { ctx, page, errors } = await openPage(browser, 'index.html', 'ipadLandscape', { touch: true, waitFor: READY });
  await page.evaluate(() => FC.app.go('planet', { force: true }));
  await page.waitForTimeout(400);
  await page.evaluate(() => FC.ui.askMore.open('planet'));
  R.ok('leftovers: sheet is open before switching', await until(page, askSheetOpen, null, 3000));
  await page.evaluate(() => FC.app.go('moving', { force: true }));
  R.ok('leftovers: switching worlds closes the sheet and frees the page', await page.evaluate(noSheets));
  R.ok('leftovers: no Ask more sheet and no speech after the switch', await page.evaluate(() => !document.querySelector('.ask-sheet') && !(window.speechSynthesis && window.speechSynthesis.speaking)));
  await page.evaluate(() => FC.ui.askMore.open('moving'));
  const t = await page.evaluate(() => ({ title: document.querySelector('#modalRoot h2') && document.querySelector('#modalRoot h2').textContent, q: [...document.querySelectorAll('.ask-sheet .ask-q')].map(b => b.textContent) }));
  R.ok('leftovers: the new world asks its own questions', /Moving Land/.test(t.title) && t.q.some(x => x.includes('How fast do continents move')) && !t.q.some(x => x.includes('ocean')), JSON.stringify(t));
  await page.evaluate(() => FC.app.go('shaky', { force: true }));
  R.ok('leftovers: a second switch leaves nothing either', await page.evaluate(noSheets));
  R.ok('leftovers: zero page errors across the switches', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

async function keyboardRun(browser) {
  const { ctx, page, errors } = await openPage(browser, 'index.html', 'ipadLandscape', { waitFor: READY });
  await page.evaluate(() => FC.app.go('planet', { force: true }));
  await page.waitForTimeout(400);
  await page.evaluate(() => [...document.querySelectorAll('#guideNavBtns button')].find(b => b.textContent.includes('Ask more')).focus());
  await page.keyboard.press('Enter');
  R.ok('keyboard: Enter on Ask more opens the sheet', await until(page, askSheetOpen, null, 3000));
  let reached = false;
  for (let i = 0; i < 6 && !reached; i++) {
    await page.keyboard.press('Tab');
    reached = await page.evaluate(() => document.activeElement.classList.contains('ask-q'));
  }
  R.ok('keyboard: Tab reaches a question', reached);
  await page.keyboard.press('Enter');
  R.ok('keyboard: Enter reveals the answer', await page.evaluate(() => document.activeElement.getAttribute('aria-expanded') === 'true'));
  await page.keyboard.press('Escape');
  R.ok('keyboard: Escape closes and focus returns to Ask more', await until(page, '!document.querySelector("#modalRoot .ask-sheet")', null, 3000) &&
    (await page.evaluate(() => document.activeElement.textContent.includes('Ask more'))));
  await page.evaluate(() => document.getElementById('gear').focus());
  await page.keyboard.press('Enter');
  R.ok('keyboard: the gear opens settings', await page.evaluate(() => !document.getElementById('drawer').hidden));
  await page.evaluate(() => document.querySelector('.panel[data-panel="notes"] .panel-head').focus());
  await page.keyboard.press('Enter');
  await page.evaluate(() => document.querySelector('#feedbackBox .fb-btn').focus());
  await page.keyboard.press('Enter');
  R.ok('keyboard: Enter marks the page Love it', await page.evaluate(() => FC.store.get('pageFeedback', {}).planet === 'love'));
  R.ok('keyboard: zero page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

(async () => {
  const browser = await launch();
  try {
    for (const size of SIZES) await touchRun(browser, size);
    await leftoversRun(browser);
    await keyboardRun(browser);
  } catch (e) {
    R.ok('the test ran to the end', false, e && e.message);
  } finally {
    await browser.close();
  }
  R.done();
})();
