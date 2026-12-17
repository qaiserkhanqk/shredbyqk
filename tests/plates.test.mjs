// Results from lab equipment (js/combine/plates.js). Every file below is a MADE-UP SAMPLE shaped like vendors' public
// descriptions of their exports, not a real export: real club files haven't been seen yet (2026-12-06).
import { parseCsv, num, findColumns, importLab, manualLab, LAB_KINDS } from '../js/combine/plates.js';
import { profile, scoreTest, TESTS, QUALITIES, modeOf, WEIGHTS } from '../js/combine/combine.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

// CSV basics
const q = parseCsv('Name,Note,Value\n"Khan, Ali","said ""hi""",3\n\n');
check('csv: quoted comma and escaped quote', q.rows.length === 1 && q.rows[0].Name === 'Khan, Ali' && q.rows[0].Note === 'said "hi"');
check('csv: semicolon file with comma decimals', num(parseCsv('A;B\n1;41,5').rows[0].B) === 41.5);
check('csv: tab file', parseCsv('A\tB\n1\t2').rows[0].B === '2');
check('csv: byte-order mark stripped', parseCsv('﻿Name,X\nA,1').headers[0] === 'Name');

// SAMPLE: force-plate CMJ export, two athletes, two days, three trials.
const CMJ = `Name,Date,Time,Jump Height (Imp-Mom) [cm],Jump Height (Flight Time) [cm],RSI-modified [m/s]
Ali Khan,01/11/2026,09:00,38.2,39.0,0.45
Ali Khan,01/11/2026,09:01,39.1,40.2,0.47
Ali Khan,05/12/2026,09:00,40.4,41.0,0.49
Ali Khan,05/12/2026,09:01,41.2,41.9,0.50
Bilal Ahmed,05/12/2026,09:05,44.0,45.1,0.55`;
check('cmj: prefers the impulse-momentum height column', findColumns('cmj', parseCsv(CMJ).headers).value === 'Jump Height (Imp-Mom) [cm]');
const many = importLab('cmj', CMJ);
check('cmj: two athletes, so it asks which one', !many.ok && many.needName && many.names.join() === 'Ali Khan,Bilal Ahmed');
const ali = importLab('cmj', CMJ, { name: 'Ali Khan', device: 'ForceDecks' });
check('cmj: latest day (5 Dec, day-first date), best trial', ali.ok && ali.res.value === 41.2 && ali.date === '2026-12-05', JSON.stringify(ali));
check('cmj: tagged lab with the device', ali.res.source === 'lab' && ali.res.device === 'ForceDecks' && ali.test === 'cmj');
// SAMPLE: jump height in metres.
const M = importLab('cmj', 'Athlete,Test Date,Jump Height(m)\nSara,2026-12-01,0.312\nSara,2026-12-01,0.305');
check('cmj: metres converted to cm', M.ok && M.res.value === 31.2, JSON.stringify(M));
// SAMPLE: hops never read RSI-modified.
check('hops: RSI-modified is not the hop RSI', findColumns('hops', ['RSI-modified [m/s]']).value === null);
check('hops: plain RSI column read', importLab('hops', 'Name,RSI\nA,1.8\nA,2.1').res.value === 2.1);
// SAMPLE: NordBord, left/right columns.
const NB = importLab('nordbord', 'Name,Date,L Max Force (N),R Max Force (N),L Avg Force (N)\nAli,2026-12-01,301,344,280\nAli,2026-12-01,312,350,290');
check('nordbord: best left and right, weaker leg is the score value', NB.ok && NB.res.L === 312 && NB.res.R === 350 && NB.res.value === 312 && NB.test === 'nordicF', JSON.stringify(NB));
// SAMPLE: one row per leg with a Limb column.
const SL = importLab('slj', 'Name,Limb,Jump Height (Flight Time) [cm]\nA,Left,22\nA,Right,26\nA,Left,23');
check('single-leg jump: limb column read into left and right', SL.ok && SL.res.L === 23 && SL.res.R === 26 && SL.res.value === undefined && SL.test === 'slHop', JSON.stringify(SL));
// SAMPLE: ForceFrame prefers the inner (squeeze) columns.
const FF = findColumns('forceframe', ['L Outer Max Force (N)', 'L Inner Max Force (N)', 'R Outer Max Force (N)', 'R Inner Max Force (N)']);
check('forceframe: squeeze (inner) columns chosen', FF.L === 'L Inner Max Force (N)' && FF.R === 'R Inner Max Force (N)');
check('imtp: relative force column is not the peak force', findColumns('imtp', ['Peak Force / BM [N/kg]', 'Peak Vertical Force [N]']).value === 'Peak Vertical Force [N]');
const bad = importLab('cmj', 'Name,Something\nA,1');
check('unknown file: says which columns it saw and offers typing in', !bad.ok && /Columns found: Name, Something/.test(bad.issues[0]) && /type the numbers in/.test(bad.issues[0]));
check('empty file explained', /no rows/.test(importLab('cmj', 'Name\n').issues[0]));

// Typed in from a printout
check('manual: single value', manualLab('cmj', { value: '40.5' }).res.value === 40.5);
check('manual: needs both sides', !manualLab('nordbord', { L: 300 }).ok && manualLab('nordbord', { L: 300, R: 280 }).res.value === 280);
check('every kind fills a real Combine test', LAB_KINDS.every(k => TESTS[k.test]));

// Scoring and the profile
check('nordicF: male bands score', scoreTest('nordicF', 400, 'm') === 100 && scoreTest('nordicF', 300, 'm') === 50);
check('nordicF: no female ranges, so not scored', scoreTest('nordicF', 300, 'f') === null);
check('groin squeeze and IMTP recorded, not scored', scoreTest('groinF', 400, 'm') === null && scoreTest('imtp', 3000, 'm') === null && QUALITIES.maxforce);
const c = { sport: 'football', role: 'cb', sex: 'm', age: 24, results: { cmj: { value: 40, source: 'lab' }, nordicF: { L: 240, R: 300, value: 240, source: 'lab' }, imtp: { value: 2900, source: 'lab' } } };
const p = profile(c);
check('profile: lab-only results join, quick mode kept', p.mode === 'quick' && p.tests.includes('nordicF') && p.tests.includes('imtp') && modeOf(c) === 'quick', `${p.mode} ${p.tests}`);
check('profile: unscored IMTP never becomes the limiter', p.limiter?.test !== 'imtp');
check('profile: a lab force result can be the limiter', p.qualities.find(x => x.test === 'nordicF').score === 0 || p.qualities.find(x => x.test === 'nordicF').score < 25);

// Review fixes: thousands separators, inches, date of birth, "Player Name", lab results for tests outside the sport's list.
check('num: 2,345 is two thousand three hundred', num('2,345') === 2345 && num('41,5') === 41.5);
check('cmj: jump height in inches converted', importLab('cmj', 'Name,Jump Height (Imp-Mom) in Inches\nA,16').res.value === 40.6);
check('date of birth is not the test date', findColumns('cmj', ['Name', 'Date of Birth', 'Test Date', 'Jump Height (Imp-Mom) [cm]']).date === 'Test Date');
check('"Player Name" is the name column', findColumns('cmj', ['Player Name', 'Jump Height (Imp-Mom) [cm]']).name === 'Player Name');
const hk = { sport: 'hockey', role: Object.keys(WEIGHTS).find(k => k.startsWith('hockey:')).split(':')[1], sex: 'm', age: 22, results: { hops: { value: 2.0, source: 'lab' }, imtp: { value: 2800, source: 'lab' } } };
const hp = profile(hk);
check('hockey: a lab hop result shows as an extra, quick mode kept', hp.mode === 'quick' && hp.tests.includes('hops') && modeOf(hk) === 'quick', `${hp.mode} ${hp.tests}`);
check('lab extras are counted apart from the tests done', hp.done === 0 && hp.labDone === 2 && hp.total === 3, JSON.stringify({ d: hp.done, l: hp.labDone, t: hp.total }));

if (fail) { console.log(`\nplates: ${fail} failed`); process.exit(1); } else console.log('\nplates: all pass');
