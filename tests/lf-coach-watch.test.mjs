// Audit M11 (26 Dec 2026): there is no watch app in the iPhone project, so no text a person can read, and nothing
// Muhammad says, may promise logging a workout from the watch alone. If a watch app is ever built, change this on purpose.
// Run: node tests/lf-coach-watch.test.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => readFileSync(path.join(ROOT, f), 'utf8');
let fails = 0, n = 0; const ok = (name, pass, got = '') => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : '  — ' + got}`); };
const walk = d => readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
const PROMISE = [
  /\b(log|record|track|start|finish|count|save)\w*\b[^.!?\n]{0,50}\b(from|on|with|using) (your|the|an) (apple )?watch\b/i,
  /\b(watch|wrist)\b[^.!?\n]{0,30}\b(alone|by itself|without (your|the) (i)?phone)\b/i,
  /\bleave (your|the) (i)?phone\b[^.!?\n]{0,40}\bwatch\b/i,
  /\b(our|the|shred('s)?|its own) (apple )?watch app\b/i,
  /\bwatch app (is|lets|works|comes|logs|records)\b/i,
];
// Reading what a watch wrote to Apple Health or Health Connect is real, and so is saying there is no watch app.
const FINE = /apple health|health connect|no apple watch app|isn't an apple watch app|no watch app|phone or watch app is sharing|recorded: 'from your watch or phone'/i;
const hits = t => t.split(/(?<=[.!?])\s|\n/).filter(x => x.length < 1500 && PROMISE.some(r => r.test(x)) && !FINE.test(x));
ok('control: the check catches a promise', ['Log your sets from your watch.', 'Works on your wrist, without your phone.', 'Our watch app logs every rep.'].every(t => hits(t).length === 1));
ok('control: it leaves true lines alone', !hits('Reads what your watch writes to Apple Health.').length && !hits('There\'s no Apple Watch app yet.').length);
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
const files = [...walk('js').filter(f => f.endsWith('.js')), 'index.html', ...['coach.html', 'privacy.html', 'support.html', 'manifest.webmanifest', 'manifest.json', 'ios/App/App/Info.plist', 'docs/PRIVACY-POLICY.md'].filter(f => existsSync(path.join(ROOT, f)))];
const bad = files.flatMap(f => hits(f.endsWith('.js') ? noComments(read(f)) : read(f).replace(/<!--[\s\S]*?-->/g, '')).map(x => `${f}: ${x.trim().slice(0, 160)}`));
ok(`no text promises it (${files.length} files)`, files.length > 100 && !bad.length, bad.join('\n   '));
const K = read('js/muhammad-knowledge.js');
ok('Muhammad says there is no watch app, in English and Roman Urdu', /There\\?'s no Apple Watch app yet/.test(K) && /Abhi Apple Watch app nahi hai/.test(K));
const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
ok('and that is still true of the iPhone project', !/ShredWatch|watchkitapp|watchapp/i.test(pbx));
console.log(`\nlf-coach-watch: ${n - fails} PASS, ${fails} FAIL`); process.exitCode = fails ? 1 : 0;
