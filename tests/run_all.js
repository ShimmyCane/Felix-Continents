#!/usr/bin/env node
/* Runs every tests/*.test.js, ONE AT A TIME (never in parallel: the browser tests share CPU and timing matters).
 *   node tests/run_all.js                 all tests
 *   node tests/run_all.js globe shell     only these (name, or name without .test.js; substring match)
 *   node tests/run_all.js --fast          skip browser tests, run only the Node data tests
 *   node tests/run_all.js --timeout=300   per-test timeout in seconds (default 600)
 *   node tests/run_all.js --verbose       also print each test's own output
 * Exit code is non-zero if any test fails for a reason that is NOT in KNOWN, times out, or prints no result. */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');

/* Known failing checks, per test file. A FAIL line that contains one of the strings is "known" (reported, not counted as new).
 * Remove an entry when its check is fixed. Do NOT add entries to hide new failures. */
const KNOWN = {
  'globe.test.js': [
    'north pole: no ink run wider than 6 px',
    'north pole view: no blob thicker than 8 px',
    'south pole: no ink run wider than 6 px',
    'south pole view: no blob thicker than 8 px',
    '(j) avg frame incl. rasterising',   // frame time with raster flush under software rendering
    'double tap zooms in',
    'a flick keeps turning after release (inertia)'
  ]
};

const args = process.argv.slice(2);
const flag = n => args.find(a => a === '--' + n || a.startsWith('--' + n + '='));
const FAST = !!flag('fast'), VERBOSE = !!flag('verbose');
const TIMEOUT = (flag('timeout') ? +flag('timeout').split('=')[1] : 600) * 1000;
const subset = args.filter(a => !a.startsWith('--'));

const dir = __dirname;
let files = fs.readdirSync(dir).filter(f => /\.test\.js$/.test(f)).sort();
/* browser test = uses the Playwright launcher (directly or through helpers' launch) */
const isBrowser = f => /\blaunch\(|require\('playwright'\)/.test(fs.readFileSync(path.join(dir, f), 'utf8')) || f === 'play_moving.test.js';
if (subset.length) files = files.filter(f => subset.some(s => f === s || f === s + '.test.js' || f.includes(s)));
if (FAST) files = files.filter(f => !isBrowser(f));

function parse(out) {
  let m, passed = null, total = null;
  if ((m = [...out.matchAll(/(\d+)\/(\d+) passed/g)].pop())) { passed = +m[1]; total = +m[2]; }
  else if ((m = out.match(/all (\d+) checks passed/))) { passed = total = +m[1]; }
  else if ((m = out.match(/(\d+) of (\d+) FAILED/))) { total = +m[2]; passed = total - +m[1]; }
  const fails = out.split('\n').filter(l => /^FAIL /.test(l) || /^\s*(FAIL|not ok)\b/.test(l)).map(l => l.replace(/^\s*/, ''));
  return { passed, total, fails };
}

function run(f) {
  return new Promise(resolve => {
    const t0 = Date.now();
    const p = spawn(process.execPath, [path.join(dir, f)], { cwd: path.resolve(dir, '..'), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', timedOut = false;
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    const timer = setTimeout(() => { timedOut = true; p.kill('SIGKILL'); }, TIMEOUT);
    p.on('close', code => { clearTimeout(timer); resolve({ f, code, out, timedOut, secs: (Date.now() - t0) / 1000 }); });
  });
}

(async () => {
  const rows = []; let bad = 0;
  for (const f of files) {
    process.stdout.write('running ' + f + ' ... ');
    const r = await run(f), info = parse(r.out), known = KNOWN[f] || [];
    const isKnown = l => known.some(k => l.includes(k));
    const newFails = info.fails.filter(l => !isKnown(l)), knownFails = info.fails.filter(isKnown);
    let status;
    if (r.timedOut) status = 'TIMEOUT';
    else if (info.total == null) status = r.code === 0 ? 'NO-RESULT' : 'CRASH';
    else if (newFails.length) status = 'FAIL';
    else if (r.code !== 0 && !knownFails.length) status = 'FAIL';
    else status = knownFails.length ? 'KNOWN-FAIL' : 'ok';
    if (['TIMEOUT', 'NO-RESULT', 'CRASH', 'FAIL'].includes(status)) bad++;
    console.log(status);
    if (VERBOSE || ['TIMEOUT', 'NO-RESULT', 'CRASH', 'FAIL'].includes(status)) {
      if (VERBOSE) console.log(r.out);
      else if (newFails.length) newFails.forEach(l => console.log('    NEW  ' + l)); else console.log(r.out.split('\n').slice(-15).join('\n'));
    }
    knownFails.forEach(l => console.log('    known ' + l));
    rows.push({ name: f.replace(/\.test\.js$/, ''), res: info.total == null ? '?' : info.passed + '/' + info.total, secs: r.secs.toFixed(1), status });
  }
  const w = Math.max(4, ...rows.map(r => r.name.length));
  console.log('\n' + 'name'.padEnd(w) + '  passed/total  seconds  status');
  rows.forEach(r => console.log(r.name.padEnd(w) + '  ' + r.res.padStart(12) + '  ' + r.secs.padStart(7) + '  ' + r.status));
  const sum = rows.reduce((a, r) => { const m = r.res.match(/(\d+)\/(\d+)/); if (m) { a[0] += +m[1]; a[1] += +m[2]; } return a; }, [0, 0]);
  console.log('\n' + rows.length + ' files, ' + sum[0] + '/' + sum[1] + ' checks passed, ' + bad + ' file(s) with new failures' + (FAST ? ' (--fast: browser tests skipped)' : ''));
  process.exitCode = bad ? 1 : 0;
})();
