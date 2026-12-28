// One condition record for PCOS / PMOS (js/condition-alias.js), master brief 23 Dec 2026, section 08 E, journey 09.
// Run: TZ=Asia/Dubai node tests/condition-alias.test.mjs
import * as A from '../js/condition-alias.js';
import { healthFlagsOf, hasFlag, conditionOf, CONDITION_IDS } from '../js/health-profile.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 300)}`}`); };

// --- Every name resolves to the ONE id.
for (const w of ['PCOS', 'pcos', 'PCOD', 'polycystic ovary syndrome', 'Polycystic Ovarian Syndrome', 'PMOS', 'polyendocrine metabolic ovarian syndrome', 'I was told I have P.C.O.S. in 2019', 'my doctor said PCOD'])
  ok(`"${w}" → pmos`, A.resolve(w)?.id === 'pmos', A.resolve(w));
ok('the original wording is kept exactly', A.resolve('  my doctor said PCOD ')?.wording === 'my doctor said PCOD');

// --- PMS and PMDD are different conditions.
for (const w of ['PMS', 'pms', 'PMDD', 'premenstrual syndrome', 'premenstrual dysphoric disorder', 'bad PMS every month'])
  ok(`PMS is not PCOS: "${w}" resolves to nothing`, A.resolve(w) === null && A.isSeparate(w), A.resolve(w));
ok('PMS is not PCOS: the id "pms" stays "pms"', A.canonicalId('pms') === 'pms' && A.canonicalId('pmdd') === 'pmdd');
ok('unrelated text resolves to nothing', A.resolve('thyroid') === null && A.resolve('') === null && A.resolve(null) === null);

// --- Stored flag ids: aliases fold, everything else is untouched.
ok('alias ids fold to pmos', ['pcos', 'PCOS', 'pcod', 'pmos'].every(i => A.canonicalId(i) === 'pmos'));
ok('every other existing flag id is returned unchanged', CONDITION_IDS.filter(i => i !== 'pmos').every(i => A.canonicalId(i) === i), CONDITION_IDS.filter(i => A.canonicalId(i) !== i));
ok('camel-case ids keep their case', A.canonicalId('jointReplacement') === 'jointReplacement' && A.canonicalId('exerciseCleared') === 'exerciseCleared');

// --- No duplicate scoring: three names in three places are one flag.
const S = { profile: { healthFlags: ['pcos', 'thyroid'], health: { PCOD: true, pmos: 'yes' } }, food: { supp: { flags: ['pmos', 'pcos'] } } };
const flags = [...healthFlagsOf(S)];
ok('no duplicate scoring: healthFlagsOf holds pmos once', flags.filter(f => /p[cm]o[sd]/i.test(f)).length === 1 && flags.includes('pmos'), flags);
ok('no duplicate scoring: nothing else was folded or lost', flags.includes('thyroid') && flags.length === 2, flags);
ok('hasFlag answers for every name', ['pcos', 'PCOD', 'pmos'].every(i => hasFlag(S, i)));
ok('conditionOf finds the one entry by any id', conditionOf('pcod')?.id === 'pmos' && conditionOf('pcos')?.id === 'pmos');
ok('PMS never reads as the PCOS flag', !hasFlag({ profile: { healthFlags: ['pms', 'pmdd'] } }, 'pmos'));
ok('countedIds: unique and canonical', A.countedIds(['pcos', 'PCOD', 'pmos', 'thyroid']).join() === 'pmos,thyroid');

// --- One record, the member's words kept, status never upgraded by the app.
let r = A.declare({}, 'PCOS', { at: 1 });
ok('first report makes one record, self-reported by default', r.added && r.record.status === 'self-reported' && r.record.wording === 'PCOS' && Object.keys(r.records).length === 1);
const r2 = A.declare(r.records, 'polyendocrine metabolic ovarian syndrome', { status: 'clinician-confirmed', at: 2 });
ok('a second name never adds a second condition', !r2.added && Object.keys(r2.records).length === 1, r2.records);
ok('the first wording is preserved and the new one is kept beside it', r2.record.wording === 'PCOS' && r2.record.alsoSaid.join() === 'polyendocrine metabolic ovarian syndrome');
ok('a later report never upgrades the status', r2.record.status === 'self-reported');
ok('the same wording twice is stored once', A.declare(r2.records, 'pcos').record.alsoSaid.length === 1);
ok('declare does not change its input', Object.keys({}).length === 0 && r.records.pmos.alsoSaid.length === 0);
ok('PMS makes no record', A.declare(r.records, 'PMS').id === null && Object.keys(A.declare({}, 'PMDD').records).length === 0);
ok('status is not changed without the member', A.setStatus(r.records, 'pmos', 'clinician-confirmed').pmos.status === 'self-reported' && A.setStatus(r.records, 'pmos', 'clinician-confirmed', { by: 'app' }).pmos.status === 'self-reported');
const conf = A.setStatus(r.records, 'pcos', 'clinician-confirmed', { by: 'member', at: 3 });
ok('the member can set it, by any name', conf.pmos.status === 'clinician-confirmed' && conf.pmos.wording === 'PCOS');
ok('an unknown status is refused', A.setStatus(r.records, 'pmos', 'cured-ish', { by: 'member' }).pmos.status === 'self-reported');
ok('all five statuses exist and are distinct', A.STATUSES.length === 5 && new Set(A.STATUSES).size === 5 && ['suspected', 'self-reported', 'clinician-confirmed', 'entered-in-error', 'unknown'].every(s => A.STATUSES.includes(s) && A.STATUS_LABELS[s]));
const err = A.setStatus(r.records, 'pmos', 'entered-in-error', { by: 'member' });
ok('a record entered in error is not counted', A.countedIds(['pcos', 'thyroid'], err).join() === 'thyroid');
ok('recordOf finds it by id or by words', A.recordOf(r.records, 'PCOD')?.id === 'pmos' && A.recordOf(r.records, 'polycystic ovary syndrome')?.id === 'pmos' && A.recordOf(r.records, 'PMS') === null);
ok('the summary line uses her words and the status, nothing medical', A.recordLine(r.record) === 'PCOS (i have it (my own report))');

// --- Search shows both names, one row.
for (const q of ['pc', 'PCOS', 'pmos', 'poly', 'ovar', 'polyendocrine', 'PCOD'])
  ok(`search "${q}": one row with both names`, A.search(q).length === 1 && /PCOS/.test(A.search(q)[0].label) && /PMOS/.test(A.search(q)[0].label), A.search(q));
ok('search "pms" and "pmdd" find nothing here', !A.search('pms').length && !A.search('PMDD').length && !A.search('premenstrual').length);
ok('the display name is one constant and is one of the two names', Object.keys(A.NAMES).includes(A.DISPLAY_NAME) && A.bothNames().startsWith(A.DISPLAY_NAME));

console.log(fail ? `condition-alias: ${fail} of ${pass + fail} FAILED` : `condition-alias: all ${pass} pass`);
process.exit(fail ? 1 : 0);
