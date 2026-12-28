// Family health history (js/family.js): answers, privacy and the doctor list. Run: node tests/family.test.mjs
import * as F from '../js/family.js';
import * as BIO from '../js/biology.js';
import { readFileSync, readdirSync } from 'node:fs';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + JSON.stringify(detail) : ''}`); };
const adult = () => ({ profile: { age: 34 } });

// Adults only.
const teen = { profile: { age: 16 } };
check('under-18: nothing can be saved', F.save(teen, 'none') === null && !teen.family);
check('under-18: a stored history is never read', F.history({ profile: { age: 16 }, family: { status: 'reported', kept: true, rows: [{ k: 'bp', who: 'mother' }] } }).rows.length === 0);
check('no age: treated as not an adult', F.save({ profile: {} }, 'none') === null);

// The answers stay apart.
for (const s of ['none', 'unknown', 'private', 'skipped']) { const S = adult(); F.save(S, s); check(`"${s}" is kept as its own answer`, F.history(S).status === s && F.history(S).rows.length === 0); }
check('nothing answered yet is "unanswered"', F.history(adult()).status === 'unanswered');
check('an unknown status is refused', F.save(adult(), 'maybe') === null);

// Saving conditions needs the keep-on-phone tick.
{ const S = adult(); check('rows without the tick are not saved', F.save(S, 'reported', [{ k: 'bp', who: 'mother' }]) === null && !S.family); }
{ const S = adult(); F.save(S, 'reported', [{ k: 'diabetes', who: 'father', type: 'type2' }, { k: 'diabetes', who: 'father', type: 'type2' }, { k: 'heart', who: 'grandparent', side: 'maternal', ageAt: 'before50' }], { kept: true });
  const h = F.history(S);
  check('two relatives with the same condition stay two rows', h.rows.filter(r => r.k === 'diabetes').length === 2);
  check('grandparent keeps the side; heart keeps the age', h.rows[2].side === 'maternal' && h.rows[2].ageAt === 'before50');
  // 14 Dec 2026 5/5 work (family): stroke became its own entry, so the heart label no longer includes it.
  check('plain line: "Grandparent, mother\'s side: Heart attack… before 50"', F.describe(h.rows[2]) === "Grandparent, mother's side: Heart attack or heart disease, before 50", F.describe(h.rows[2]));
  check('plain line with a type: "Father: Diabetes (Type 2)"', F.describe(h.rows[0]) === 'Father: Diabetes (Type 2)');
  check('forget deletes it all', F.forget(S) && !S.family && F.history(S).status === 'unanswered'); }

// Malformed data is cleaned, not trusted.
{ const h = F.history({ profile: { age: 40 }, family: { status: 'reported', kept: true, rows: [{ k: 'gout', who: 'mother' }, { k: 'bp', who: 'Auntie Sara' }, { k: 'cancer', who: 'sister', type: 'lung??', ageAt: 33 }, null] } });
  check('unknown conditions are dropped', !h.rows.some(r => r.k === 'gout') && h.rows.length === 2);
  check('a name typed as a relative becomes "unknown" (roles only, never names)', h.rows[0].who === 'unknown');
  check('unknown subtype and age become "unknown"', h.rows[1].type === 'unknown' && h.rows[1].ageAt === 'unknown'); }

// The doctor list: topics to raise, never a diagnosis, risk figure or test the app orders.
{ const S = adult(); F.save(S, 'reported', F.CONDITIONS.map(c => ({ k: c.k, who: 'mother' })), { kept: true });
  const plain = F.doctorList(S), withBloods = F.doctorList(S, { bloods: ['hba1c', 'ldl'] });
  check('one item per condition', plain.length === F.CONDITIONS.length, plain.map(x => x.id)); // cancer with no kind given is one line
  check('existing results are mentioned: bring your HbA1c / cholesterol', /take your latest HbA1c/.test(withBloods.find(x => x.id === 'diabetes').text) && /cholesterol result/.test(withBloods.find(x => x.id === 'heart').text));
  check('thalassaemia + HbA1c on file: notes it can affect how HbA1c is read', /HbA1c result is read/.test(withBloods.find(x => x.id === 'thal').text));
  const words = JSON.stringify([plain, withBloods, F.STATUS, F.CONDITIONS]); // 14 Dec 2026: now also covers each line's check, age and source
  check('no "you have / you will / risk of / likely to / diagnos / cure / prevent / genes" wording', !/you have|you will|risk of|likely to|chance of|diagnos|cure|prevent|\bgene|\bDNA|carrier of/i.test(words), words.match(/you have|you will|risk of|likely to|chance of|diagnos|cure|prevent|\bgene|\bDNA|carrier of/i));
  check('no banned words', !/unlock|elevate|revolution|game-changer|holistic/i.test(words));
  check('nothing for "none", "don\'t know" or "prefer not to say"', ['none', 'unknown', 'private'].every(s => { const T = adult(); F.save(T, s); return F.doctorList(T).length === 0; })); }

// The Longevity tile.
check('tile is there before any answer, with no value', (t => t && t.go === 'family' && t.value == null)(BIO.tiles(adult()).find(t => t.id === 'family')));
{ const S = adult(); F.save(S, 'reported', [{ k: 'bp', who: 'mother' }, { k: 'bp', who: 'father' }], { kept: true });
  const t = BIO.tiles(S).find(x => x.id === 'family'); check('tile shows the entry count (not a guessed number of people) and "Private to you"', t.value === '2' && t.unit === 'entries noted' && t.sub === 'Private to you'); }

// Privacy: family history never leaves the phone and never changes the plan.
const readers = readdirSync('js').filter(f => f.endsWith('.js')).filter(f => /S\.family|\bfamily\.js|from '\.\/family/.test(readFileSync(`js/${f}`, 'utf8')));
// 14 Dec 2026 5/5 work (family): the Bloods screen (this phone only) now shows which saved results are worth taking to
// the doctor because of the family note, so bloods-ui.js reads it too. Still no sync, coach, cloud, AI or plan file.
// 18 Dec 2026: finding F1. "Share the condition names with my coach" now delivers what the person approved in a
// preview, so js/sync.js imports family.js's shareForSync/markShareSync (and nothing else). Every other reader is as before.
check('only the family files, the Longevity tile and screen, the Bloods screen, and sync (approved share only) read it', readers.sort().join() === 'biology.js,bloods-ui.js,family-ui.js,family.js,longevity-ui.js,sync.js', readers);
check('sync.js takes only the approved share from family.js', /import \{ shareForSync, markShareSync \} from '\.\/family\.js'/.test(readFileSync('js/sync.js', 'utf8')) && !/S\.family|forCoach/.test(readFileSync('js/sync.js', 'utf8')));
const syncish = readdirSync('js').filter(f => /sync|cloud|coach|brain|ai|chat|muhammad|signals|adapt/i.test(f));
// 18 Dec 2026: F1, sync.js is the one allowed sender (approved share only, checked just above).
check(`no sync, coach, cloud, AI or plan file touches it except sync's approved share (${syncish.length} files checked)`, syncish.filter(f => f !== 'sync.js').every(f => !/family/i.test(readFileSync(`js/${f}`, 'utf8').replace(/\/\/.*$/gm, '')) || !/S\.family|family\.js/.test(readFileSync(`js/${f}`, 'utf8'))), syncish.filter(f => /S\.family|family\.js/.test(readFileSync(`js/${f}`, 'utf8'))));

console.log(`family: ${n - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
