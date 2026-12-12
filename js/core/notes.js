/* Felix Continents: "Notes for improvement" and the Family login (classic script, sets FC.notes).
 * Ported from archive/js/common.js with the same storage keys ('felixContinents.notes', 'felixContinents.session'),
 * the same fc_notes row shape and the same Supabase URL and PUBLISHABLE key (a publishable key is meant to be public;
 * row-level security in the Family project decides what a signed-in person may do).
 * Notes always stay on this device first. When somebody is signed in they are also sent to the family table.
 * The page works fully offline: a failed sign-in or check says so in plain words and never throws.
 *   FC.notes.setContext({ item, label })   what the note is about (the lesson runner sets it: "<world>:<step>")
 *   FC.notes.add(text) / list('open'|'all') / copyText()
 *   FC.notes.signIn(email, password) / signOut() / check() / sendAll() / user() / statusText()
 *   FC.notes.on('change', fn)
 * Licence: original code for this project, no third-party code in this file. */
(function () {
  var FC = (window.FC = window.FC || {});
  var DB = { url: 'https://twvqvutrcobedvuhnzxq.supabase.co', key: 'sb_publishable_eqUo8HEdEB1hMQM4CpSVqA_9i6b0qCo' };
  var TABLE = '/rest/v1/fc_notes';

  var page = (location.pathname.split('/').pop() || 'index.html');
  var where = { page: page, item: '', label: '' };
  var listeners = [];

  function read(key, fallback) { return FC.store ? FC.store.get(key, fallback) : fallback; }
  function write(key, v) { if (FC.store) { if (v == null) FC.store.remove(key); else FC.store.set(key, v); } }
  var notes = read('notes', []);
  if (!Array.isArray(notes)) notes = [];
  var session = read('session', null);

  function emit() {
    for (var i = 0; i < listeners.length; i++) { try { listeners[i](); } catch (e) { /* ignore a broken listener */ } }
  }
  function logError(msg) { if (FC.log) FC.log.error(msg, { quiet: true }); }
  function friendly(e) {
    var m = e && e.message ? String(e.message) : String(e);
    if (e && e.name === 'AbortError') return 'The family database did not answer in time.';
    if (/failed to fetch|networkerror|load failed|network request failed|offline/i.test(m)) return 'No connection to the family database (you may be offline).';
    return m;
  }

  /* ---- notes ---- */
  function setContext(ctx) { where = { page: page, item: (ctx && ctx.item) || '', label: (ctx && ctx.label) || '' }; }
  function context() { return { page: where.page, item: where.item, label: where.label }; }
  function list(filter) {
    return notes.filter(function (n) { return filter === 'all' || n.status === 'open'; })
      .sort(function (a, b) { return a.at < b.at ? 1 : -1; })
      .map(function (n) { return n; });
  }
  function add(text) {
    text = String(text == null ? '' : text).trim();
    if (!text) return null;
    var n = {
      id: 'n-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      at: new Date().toISOString(), status: 'open', text: text,
      where: { page: where.page, item: where.item, label: where.label }, version: FC.VERSION || ''
    };
    notes.push(n);
    write('notes', notes);
    emit();
    if (session) sendList([n]).catch(function (e) { logError('Could not send the note to the family database: ' + friendly(e)); });
    return n;
  }
  function copyText() { return JSON.stringify(notes, null, 2); }

  /* ---- Family sign-in and the table (publishable key only) ---- */
  function saveSession(s) { session = s; write('session', s); emit(); }
  function withTimeout(ms) {
    var c = typeof AbortController === 'function' ? new AbortController() : null;
    var t = setTimeout(function () { if (c) c.abort(); }, ms);
    return { signal: c ? c.signal : undefined, done: function () { clearTimeout(t); } };
  }
  function newSession(j, email) {
    return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, email: email };
  }
  function signOut() { saveSession(null); }
  function refresh() {
    return fetch(DB.url + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: { apikey: DB.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    }).then(function (res) {
      return res.json().then(function (j) {
        if (!res.ok) { signOut(); throw new Error('Sign in again: the login has expired.'); }
        saveSession(newSession(j, session.email));
      });
    });
  }
  function dbFetch(method, path, body, prefer, retried) {
    var t = withTimeout(8000);
    return fetch(DB.url + path, {
      method: method, signal: t.signal,
      headers: Object.assign({ apikey: DB.key, 'Content-Type': 'application/json',
        Authorization: 'Bearer ' + (session ? session.access_token : DB.key) }, prefer ? { Prefer: prefer } : {}),
      body: body === undefined ? undefined : JSON.stringify(body)
    }).then(function (res) {
      t.done();
      if (res.status === 401 && session && !retried) return refresh().then(function () { return dbFetch(method, path, body, prefer, true); });
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
        if (!res.ok) throw new Error((data && (data.message || data.msg || data.error_description)) || ('HTTP ' + res.status));
        return data;
      });
    }, function (e) { t.done(); throw e; });
  }
  function signIn(email, password) {
    email = String(email || '').trim();
    if (!email || !password) return Promise.reject(new Error('Type the email and password.'));
    var t = withTimeout(10000), p;
    try {
      p = fetch(DB.url + '/auth/v1/token?grant_type=password', {
        method: 'POST', signal: t.signal, headers: { apikey: DB.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: password })
      });
    } catch (e) { t.done(); return Promise.reject(new Error(friendly(e))); }
    return p.then(function (res) {
      t.done();
      return res.json().then(function (j) {
        if (!res.ok) throw new Error(j.error_description || j.msg || j.message || 'Sign in failed');
        saveSession(newSession(j, email));
      });
    }, function (e) { t.done(); throw new Error(friendly(e)); });
  }
  function noteRow(n) {
    var w = n.where || {};
    return { id: n.id, text: n.text, page: w.page || '', item: w.item || '', label: w.label || '',
      version: n.version || '', status: n.status || 'open', noted_at: n.at };
  }
  function sendList(items) {
    if (!session || !items || !items.length) return Promise.resolve();
    var rows = items.map(noteRow), chain = Promise.resolve();
    for (var i = 0; i < rows.length; i += 200) {
      (function (batch) { chain = chain.then(function () { return dbFetch('POST', TABLE, batch, 'resolution=ignore-duplicates'); }); })(rows.slice(i, i + 200));
    }
    return chain;
  }
  function check() {
    if (!session) return Promise.resolve('This device only. Sign in to check the family database.');
    return dbFetch('GET', TABLE + '?select=id&limit=1').then(function () {
      return '✅ The family database answers (fc_notes).';
    }).catch(function (e) {
      logError('Database check failed: ' + friendly(e));
      return '⚠️ The family database gave an error: ' + friendly(e);
    });
  }
  function statusText() {
    return session ? 'Signed in as ' + session.email + '. Notes are also saved to the family database.'
      : 'Not signed in. Notes stay on this device only.';
  }

  FC.notes = {
    DB: { url: DB.url },                                          // the key is not repeated on the public object
    setContext: setContext, context: context,
    add: add, list: list, copyText: copyText, count: function () { return notes.length; },
    signIn: function (email, password) {
      return signIn(email, password).then(function () { return sendList(notes).catch(function (e) { logError('Could not send the notes: ' + friendly(e)); }); });
    },
    signOut: signOut, check: check, sendAll: function () { return sendList(notes); },
    user: function () { return session ? session.email : null; },
    signedIn: function () { return !!session; },
    statusText: statusText,
    friendly: friendly,
    on: function (type, fn) { if (type === 'change' && typeof fn === 'function') listeners.push(fn); return function () { FC.notes.off(type, fn); }; },
    off: function (type, fn) { listeners = listeners.filter(function (f) { return f !== fn; }); }
  };
})();
