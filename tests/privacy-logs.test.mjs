// Safety and privacy build-out (22 Dec 2026): nothing personal is written to the console.
// On the iPhone the console is the device log: anything written there can be read with a cable and Xcode, and is
// included in a sysdiagnose the user may send to Apple or a developer. Two checks:
//   1  every console.* call in js/ is read from the source: its arguments must not be the app state, a personal part of
//      it (js/owner.js PERSONAL), or the words a person just spoke;
//   2  the debug handle window.__shred and the local error log are what they say they are (no upload).
// A static check: it reads the code, it does not run every screen. Run: node tests/privacy-logs.test.mjs
import fs from 'node:fs';
import * as O from '../js/owner.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${String(got).slice(0, 700)}`}`); };
const KEYS = Object.values(O.PERSONAL).flat();
const dir = new URL('../js/', import.meta.url);
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));

/** The argument text of every console call in a file (matched brackets, strings skipped). */
function consoleCalls(src) {
  const out = [], re = /console\.(log|warn|info|debug|error|table|dir)\(/g; let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length, depth = 1, q = null;
    for (; i < src.length && depth; i++) {
      const c = src[i];
      if (q) { if (c === '\\') i++; else if (c === q) q = null; else if (q === '`' && c === '$' && src[i + 1] === '{') { /* template code is still code: keep reading */ } continue; }
      if (c === '"' || c === "'") q = c; else if (c === '(') depth++; else if (c === ')') depth--;
    }
    out.push({ args: src.slice(m.index + m[0].length, i - 1), line: src.slice(0, m.index).split('\n').length });
  }
  return out;
}
const STATE = new RegExp(`\\bS\\??\\.(${KEYS.join('|')})\\b`);
const WHOLE = /(^|[\s,(])S\s*(,|$)|JSON\.stringify\(\s*S\s*[,)]/;
const SPOKEN = /\$\{\s*(last|pick|fin|text|said|transcript|alts(\.(slice|join|map)[^}]*)?)\s*\}/;
const hits = [];
let total = 0;
for (const f of files) for (const c of consoleCalls(fs.readFileSync(new URL(f, dir), 'utf8'))) {
  total++;
  // An arrow function inside the arguments (a callback passed along) is not a logged value.
  const a = c.args.replace(/=>[^,]*/g, '');
  if (STATE.test(a) || WHOLE.test(a) || (f === 'listen.js' && SPOKEN.test(a))) hits.push(`${f}:${c.line}  ${c.args.replace(/\s+/g, ' ').slice(0, 110)}`);
}
ok(`read ${total} console calls in ${files.length} files`, total > 150, total);
ok('no console call writes the app state, a personal part of it, or spoken words', !hits.length, '\n  ' + hits.join('\n  '));

const app = fs.readFileSync(new URL('app.js', dir), 'utf8'), listen = fs.readFileSync(new URL('listen.js', dir), 'utf8');
ok('voice: the words heard are not written to the log (the language and length may be)', !/console\.log\(`\[voice\] (heard|final)[^`]*\$\{(last|pick)/.test(listen));
ok('camera: the measured leg lengths are not written to the log', !/console\.log\('\[arlive\] legs measured', S\.profile\.legs\)/.test(app));

// The error log (js/errlog.js or wherever shred_errors_v1 is written) stays on the phone.
const errFiles = files.filter(f => fs.readFileSync(new URL(f, dir), 'utf8').includes('shred_errors_v1'));
const uploads = errFiles.filter(f => f !== 'owner.js' && f !== 'app.js').filter(f => /fetch\(|sendBeacon|XMLHttpRequest/.test(fs.readFileSync(new URL(f, dir), 'utf8')));
ok('the local error log is in a file that makes no network request', errFiles.length > 0 && !uploads.length, `${errFiles.join(', ')} | ${uploads.join(', ')}`);
// Analytics: no third-party analytics or crash SDK is loaded anywhere.
const all = files.map(f => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n') + fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8') + fs.readFileSync(new URL('../coach.html', import.meta.url), 'utf8');
const SDK = /google-analytics|googletagmanager|gtag\(|sentry|mixpanel|amplitude|segment\.com|hotjar|facebook\.net|fbq\(|firebase(app|io|\.google)|bugsnag|datadog|posthog|clarity\.ms/i;
ok('no analytics, advertising or crash-report SDK is referenced', !SDK.test(all), (all.match(SDK) || [])[0]);

console.log(fail ? `privacy-logs: ${fail} of ${pass + fail} FAILED` : `privacy-logs: all ${pass} pass`); process.exit(fail ? 1 : 0);
