/* Content lint (pure Node, no browser). Run: node tests/content_lint.test.js
 * Scans child-visible text in js/data/lessons/*.js and js/data/features.js. Rules: research/00_curriculum/content_review.md */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, reporter } = require('./helpers.js');
const t = reporter('content lint');

const SCARY = /\b(die|dies|died|dead|death|deaths|deadly|kill|kills|killed|disaster|destroy|destroyed|scary|victim|victims|casualt\w*)\b/i;
const YEAR = /\b(1[0-9]{3}|20[0-9]{2})\b/g;
const wc = s => String(s).replace(/[\u{1F000}-\u{1FFFF}☀-➿️]/gu, '').trim().split(/\s+/).filter(Boolean).length;

function load(file) {
  const ctx = { window: {}, console }; ctx.window.window = ctx.window; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx, { filename: file });
  return ctx.window.FC;
}

// collect every string with its key path; skip urls, ids, links and grown-up sections
const SKIP_KEY = /^(id|url|source|type|level|checked|color|lonlat|path|paths|plate|between|continent|kind|edge|key|title|name)$/;
function strings(o, p, out, skipGrown) {
  if (typeof o === 'string') { out.push([p, o]); return out; }
  if (Array.isArray(o)) { o.forEach((v, i) => strings(v, p + '[' + i + ']', out, skipGrown)); return out; }
  if (o && typeof o === 'object') {
    Object.keys(o).forEach(k => {
      if (SKIP_KEY.test(k) && !/^(title)$/.test(k)) return;
      if (skipGrown && (k === 'grownups' || k === 'goFurther')) return;
      strings(o[k], p + '.' + k, out, skipGrown);
    });
  }
  return out;
}

const items = [];   // [where, text, guide?]
const lessonFiles = fs.readdirSync(path.join(ROOT, 'js/data/lessons')).filter(f => /\.js$/.test(f));
t.ok(lessonFiles.length >= 5, 'found lesson files (' + lessonFiles.length + ')');
lessonFiles.forEach(f => {
  const FC = load('js/data/lessons/' + f);
  Object.keys(FC.data.lessons).forEach(k => {
    const L = FC.data.lessons[k];
    (L.steps || []).forEach(s => { t.ok(wc(s.guide) <= 14, f + ' ' + s.id + ': guide at most 14 words (' + wc(s.guide) + ')'); });
    strings(L, f, items, true);
    // goFurther notes and titles are child-adjacent (behind the grown-up gate): check scary words only
    (L.goFurther || []).forEach(g => { t.ok(!SCARY.test(g.note || '') , f + ' goFurther note calm: ' + g.title); });
  });
});
const FF = load('js/data/features.js').data.features;
['landmarks', 'rivers', 'volcanoes', 'boundaries', 'quakes'].forEach(list => {
  (FF[list] || []).forEach(e => {
    ['blurb', 'fact', 'kind', 'edge', 'name'].forEach(k => { if (e[k]) items.push(['features.' + list + ' ' + e.id + '.' + k, e[k]]); });
    if (list === 'quakes') t.ok(e.year === undefined && e.blurb === undefined && !YEAR.test(e.id), e.id + ': plate-edge dot only');
  });
});
// worlds: speech or toast strings written inline in js/worlds/*.js and js/ui/*.js
['js/worlds', 'js/ui'].forEach(d => fs.readdirSync(path.join(ROOT, d)).filter(f => /\.js$/.test(f)).forEach(f => {
  const src = fs.readFileSync(path.join(ROOT, d, f), 'utf8');
  const re = /(?:toast|say)\(\s*\{?\s*(?:text:\s*)?'((?:[^'\\]|\\.)*)'/g; let m;
  while ((m = re.exec(src))) items.push([d + '/' + f + ' inline', m[1]]);
}));

t.ok(items.length > 200, 'scanned many strings (' + items.length + ')');
let years = 0;
items.forEach(([where, text]) => {
  if (/^[a-z]+:\/\//.test(text)) return;
  t.ok(!SCARY.test(text), 'no scary word: ' + where + ' "' + text.slice(0, 40) + '"');
  t.ok(!/�/.test(text) && !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(text), 'emoji not broken: ' + where);
  let m; YEAR.lastIndex = 0;
  while ((m = YEAR.exec(text))) { years++; t.ok(/\babout\s+$/i.test(text.slice(0, m.index)), 'year ' + m[0] + ' follows "about": ' + where + ' "' + text.slice(0, 50) + '"'); }
});
// emoji-only lines: allowed only for short labels, never for a sentence field (guide, hint, body, say, blurb)
items.forEach(([where, text]) => {
  if (/\.(guide|hint|body|say|blurb)$/.test(where)) t.ok(text.replace(/[\u{1F000}-\u{1FFFF}☀-➿️\s]/gu, '').length > 0, 'not emoji-only: ' + where);
});
console.log('years checked: ' + years);
t.done();
