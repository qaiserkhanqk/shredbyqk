// The Content-Security-Policy of index.html (build 2, backend, 23 Dec 2026): what it says, and that the app's own
// configuration fits inside it. The browser side (no violations on any tab, an injected script is refused) is
// tests/csp.cjs. Run: node tests/csp.test.mjs
import fs from 'node:fs';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra)?.slice(0, 500)); } };
const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const html = read('index.html');
const m = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
ok('index.html has a Content-Security-Policy', !!m);
const P = Object.fromEntries((m?.[1] || '').split(';').map(d => d.trim().split(/\s+/)).filter(d => d[0]).map(d => [d[0], d.slice(1)]));
const has = (dir, src) => (P[dir] || []).includes(src);

ok('it comes before any script or stylesheet', html.indexOf(m?.[0]) < html.indexOf('<link ') && html.indexOf(m?.[0]) < html.indexOf('<script'));
ok('default: the app\'s own files only', (P['default-src'] || []).join(' ') === "'self'");
ok('scripts: the app\'s own files and WebAssembly, nothing else', (P['script-src'] || []).slice().sort().join(' ') === "'self' 'wasm-unsafe-eval'", P['script-src']);
ok('scripts: no inline script, no eval, no other site', !has('script-src', "'unsafe-inline'") && !has('script-src', "'unsafe-eval'") && !(P['script-src'] || []).some(s => /^https?:|^\*|^data:|^blob:/.test(s)));
ok('plug-ins are off; the base address and form targets are the app\'s own', (P['object-src'] || []).join() === "'none'" && (P['base-uri'] || []).join() === "'self'" && (P['form-action'] || []).join() === "'self'");
ok('frames: the app, and the two video hosts a coach may link', (P['frame-src'] || []).slice().sort().join(' ') === "'self' https://player.vimeo.com https://www.youtube-nocookie.com", P['frame-src']);
ok('workers: the app\'s own files (and ones it makes itself)', (P['worker-src'] || []).slice().sort().join(' ') === "'self' blob:");
ok('sending is limited to named hosts: no wildcard for all sites', !(P['connect-src'] || []).some(s => s === '*' || s === 'https:' || s === 'http:' || s === 'wss:' || /^http:/.test(s)), P['connect-src']);

// Does a host fit a connect-src entry?
const fits = host => (P['connect-src'] || []).some(s => { const mm = /^(https|wss):\/\/(\*\.)?([a-z0-9.-]+)$/.exec(s); if (!mm) return false; return mm[2] ? host.endsWith('.' + mm[3]) : host === mm[3]; });
const hostsIn = (file, re) => [...read(file).matchAll(re)].map(x => { try { return new URL(x[1]).host; } catch { return null; } }).filter(Boolean);
// Every address the app is configured to call. A new one must be added to the policy, or this fails.
const configured = [
  ...hostsIn('js/cloud-config.js', /['"`](https:\/\/[^'"`\s]+)['"`]/g).filter(h => h !== 'abcdefgh.supabase.co' && !/your-/.test(h)),
  ...hostsIn('js/deep-config.js', /endpoint:\s*['"`](https:\/\/[^'"`]+)/g),
  ...hostsIn('js/foodphoto.js', /endpoint:\s*['"`](https:\/\/[^'"`]+)/g),
  ...hostsIn('js/voicecloud.js', /endpoint:\s*['"`](https:\/\/[^'"`]+)/g),
  ...hostsIn('js/server3d.js', /endpoint:\s*['"`](https:\/\/[^'"`]+)/g),
  ...hostsIn('js/error-report.js', /ENDPOINT = ['"`](https:\/\/[^'"`]+)/g),
  ...hostsIn('js/weather.js', /['"`](https:\/\/[a-z0-9.-]+)/g),
  ...hostsIn('js/barcode.js', /['"`](https:\/\/[a-z0-9.-]+)/g),
  ...hostsIn('js/surahplay.js', /['"`](https:\/\/[a-z0-9.-]+)/g),
];
ok('there are configured hosts to check', configured.length >= 5, configured);
const out = [...new Set(configured)].filter(h => !fits(h));
ok('every server address in the app\'s configuration is allowed by connect-src', out.length === 0, out);
ok('a host that is not listed does not fit (the check can fail)', !fits('evil.example') && !fits('supabase.co.evil.example') && fits('abc.supabase.co'));
// Audio for the Quran player is media, not a fetch.
ok('media and pictures may come from https (coach video links, recitation audio); never from http', has('media-src', 'https:') && has('img-src', 'https:') && !has('media-src', 'http:') && !has('img-src', 'http:'));

// The page itself must fit the policy: no inline script, no inline handlers, scripts from the app only.
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
ok('every script tag loads a file of the app and has no inline code', scripts.length >= 3 && scripts.every(s => /\bsrc="(?!https?:|\/\/)[^"]+"/.test(s[1]) && !s[2].trim()), scripts.map(s => s[1]));
ok('no inline event handlers in index.html', !/\son[a-z]+\s*=\s*["']/i.test(html.replace(/<meta http-equiv[^>]+>/, '')));
// …and so must the HTML the app builds: an inline handler or a javascript: link would simply stop working.
const js = fs.readdirSync(new URL('../js/', import.meta.url), { recursive: true }).filter(f => String(f).endsWith('.js')).map(f => [String(f), read(`js/${f}`)]);
const bad = [];
for (const [f, src] of js) {
  if (/\son(click|change|input|load|error|submit|keydown|keyup|focus|blur|toggle|pointerdown|touchstart)\s*=\s*["'\\]/.test(src)) bad.push(`${f}: inline handler`);
  if (/href\s*=\s*["']javascript:/i.test(src)) bad.push(`${f}: javascript: link`);
  if (/\bnew Function\(|[^.\w]eval\(|set(Timeout|Interval)\(\s*['"`]/.test(src)) bad.push(`${f}: code from text`);
}
ok('no app code relies on what the policy forbids (inline handlers, javascript: links, code from text)', bad.length === 0, bad);

// The gaps the privacy review listed (docs/roadmap/privacy.md section 8, item 5) stay closed.
ok('the assistant\'s name is escaped where it is printed as HTML', !/<span class="chat-who">\$\{botName\(\)\}/.test(read('js/chatui.js')) && !/language\. \$\{botName\(\)\}/.test(read('js/chatui.js')));
ok('no JSON is placed inside a single-quoted attribute', js.every(([, src]) => !/='\$\{JSON\.stringify\(/.test(src)), js.filter(([, src]) => /='\$\{JSON\.stringify\(/.test(src)).map(([f]) => f));
ok('a run photo is shown only from a picture kept on the phone', /filter\(p => \/\^\(data:image\\\/\|blob:\)\/\.test\(String\(p\)\)\)/.test(read('js/hybrid-ui.js')));
ok('a push can only open a page of this app', /u\.origin === self\.location\.origin/.test(read('sw.js')));

// The store app: the line is removed until tried on a phone, and the tool says so.
const tool = read('tools/build-native-web.mjs');
ok('the store-app build removes the policy unless run with --csp, and stops if it cannot find it', /process\.argv\.includes\('--csp'\)/.test(tool) && /no Content-Security-Policy line to remove/.test(tool));
// coach.html already had one; it must not be weaker than before.
const coach = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(read('coach.html'))?.[1] || '';
ok('coach.html keeps its own policy (scripts: own files only)', /script-src 'self';/.test(coach) && /object-src 'none'/.test(coach));

console.log(fail ? `csp: ${fail} FAILED, ${pass} passed` : `csp: all ${pass} pass`);
process.exit(fail ? 1 : 0);
