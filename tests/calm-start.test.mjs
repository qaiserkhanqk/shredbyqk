// A gentler start in pregnancy and after a birth, and no dead end on Training (tests in the app, 30 Dec 2026).
import { readFileSync } from 'node:fs';
import { pregnancyOut } from '../js/train-guard.js';
import { LIBRARY as LIB } from '../js/library.js';
import { recommend, byId } from '../js/programs.js';
let n = 0, f = 0; const ok = (name, c, x = '') => { n++; if (!c) { f++; console.log('FAIL', name, x); } };
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
ok('no training level on file and pregnant or after a birth: the beginner level', /const startLevel = \(\) => \{ if \(S\.profile\?\.trainingAge\) return S\.profile\.trainingAge;.*st\.pregnant \|\| st\.postpartum \|\| st\.unclear \? 'starting' : null/.test(app));
ok('every plan choice uses it', !/experience: S\.profile\??\.trainingAge/.test(app) && (app.match(/experience: startLevel\(\)/g) || []).length === 4);
for (const days of [3, 4, 5]) { const id = recommend({ goal: 'muscle', equipment: 'gym', days, minutes: null, experience: 'starting', injuries: [] }, { lib: LIB }).best?.id;
  ok(`muscle at beginner level, ${days} days: a beginner plan`, id && id !== 'massMonster' && /beginner|all levels/i.test(byId(id).level || ''), id + ' ' + byId(id)?.level); }
const face = Object.values(LIB).filter(x => /chest.?supported|\bback extension\b/i.test(x.name));
ok('moves lying on the tummy are out in pregnancy', face.length >= 5 && face.every(pregnancyOut), face.filter(x => !pregnancyOut(x)).map(x => x.name).join());
ok('ordinary rows stay', ['cableRow', 'dbRow', 'latPulldown'].every(k => { const x = Object.values(LIB).find(y => y.id === k); return x && !pregnancyOut(x); }));
ok('Training without a programme has a button', /id="heroPick">Choose a programme</.test(app) && !/Pick one further down/.test(app));
console.log(f ? `${f} of ${n} FAILED` : `calm-start: all ${n} pass`); process.exit(f ? 1 : 0);
