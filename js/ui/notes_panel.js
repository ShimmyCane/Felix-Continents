/* Felix Continents: the "Notes for improvement" box and the Family login inside the settings drawer (classic script, sets FC.ui.notesPanel).
 * Binds the markup in index.html to FC.notes (js/core/notes.js). Notes are saved on this device first. Signing in sends them to the family
 * database too. With no network a sign-in or a check says so in plain words; nothing here throws.
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var ui = (FC.ui = FC.ui || {});
  var dom = ui.dom;
  var famMsg = '', dbMsg = '', bound = false;

  function $(id) { return dom.$(id); }

  function renderNotes() {
    var list = $('noteList');
    if (!list || !FC.notes) return;
    var f = $('noteFilter') ? $('noteFilter').value : 'open';
    dom.clear(list);
    var items = FC.notes.list(f);
    if (!items.length) { list.appendChild(dom.h('li', { text: f === 'all' ? 'No notes yet.' : 'No open notes.' })); return; }
    items.forEach(function (n) {
      list.appendChild(dom.h('li', { text: (n.status === 'done' ? '✅ ' : '📝 ') + (n.where && n.where.label ? n.where.label + ' · ' : '') + new Date(n.at).toLocaleString() + '\n' + n.text }));
    });
  }
  function renderFamily() {
    if (!FC.notes) return;
    var signed = FC.notes.signedIn();
    if ($('famStatus')) $('famStatus').textContent = famMsg || FC.notes.statusText();
    if ($('dbCheck')) $('dbCheck').textContent = dbMsg;
    if ($('famForm')) $('famForm').hidden = signed;
    if ($('famOut')) $('famOut').hidden = !signed;
  }
  function say(id, text) { if ($(id)) $(id).textContent = text; }

  function copyNotes() {
    var text = FC.notes.copyText(), n = FC.notes.count();
    function ok() { say('noteMsg', 'Copied ' + n + (n === 1 ? ' note.' : ' notes.')); }
    function fallback() {
      var box = $('noteCopyBox');
      try {
        box.hidden = false; box.value = text; box.focus(); box.select();
        if (document.execCommand && document.execCommand('copy')) { box.hidden = true; ok(); } else say('noteMsg', 'Select the text below and copy it.');
      } catch (e) { say('noteMsg', 'Select the text below and copy it.'); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { navigator.clipboard.writeText(text).then(ok, fallback); } catch (e) { fallback(); }
    } else fallback();
  }

  function init() {
    if (bound || !FC.notes) return;
    bound = true;
    var tap = function () { if (FC.audio) FC.audio.play('tap'); };
    $('noteSave').addEventListener('click', function () {
      tap();
      var box = $('noteText'), n = FC.notes.add(box.value);
      if (!n) { say('noteMsg', 'Type a note first.'); return; }
      box.value = '';
      say('noteMsg', FC.notes.signedIn() ? 'Saved. It is also going to the family database.' : 'Saved on this device.');
    });
    $('noteFilter').addEventListener('change', renderNotes);
    $('noteCopy').addEventListener('click', function () { tap(); copyNotes(); });

    $('famSignIn').addEventListener('click', function () {
      tap();
      var email = $('famEmail').value.trim(), pass = $('famPass').value;
      dbMsg = '';
      if (!email || !pass) { famMsg = 'Type the email and password.'; renderFamily(); return; }
      famMsg = 'Signing in…'; renderFamily();
      var p;
      try { p = FC.notes.signIn(email, pass); } catch (e) { p = Promise.reject(e); }
      p.then(function () {
        $('famPass').value = '';
        famMsg = 'Signed in. Your notes are now in the family database.';
        renderFamily();
      }, function (e) {
        $('famPass').value = '';
        famMsg = 'Could not sign in: ' + (e && e.message ? e.message : e);
        if (FC.log) FC.log.error('Sign in failed: ' + (e && e.message), { quiet: true });
        renderFamily();
      });
    });
    $('famSignOut').addEventListener('click', function () { tap(); famMsg = ''; dbMsg = ''; FC.notes.signOut(); renderFamily(); });
    $('famCheck').addEventListener('click', function () {
      tap();
      dbMsg = 'Checking…'; renderFamily();
      FC.notes.check().then(function (msg) { dbMsg = msg; renderFamily(); }, function (e) { dbMsg = '⚠️ ' + (e && e.message ? e.message : e); renderFamily(); });
    });
    FC.notes.on('change', function () { renderNotes(); renderFamily(); });
    renderNotes(); renderFamily();
  }

  ui.notesPanel = { init: init, renderNotes: renderNotes, renderFamily: renderFamily };
})();
