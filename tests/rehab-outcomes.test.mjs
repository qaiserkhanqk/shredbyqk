// Validated outcome measures (comparison doc 2026-12-06, Part 1 gap #5). Requirement IDs OM-* are traced in
// docs/rehab-design-history.md. Run: node tests/rehab-outcomes.test.mjs
import { OUTCOME_MEASURES, measuresFor, validateScore, recordOutcome, outcomeTrend, outcomeSummary, trendWords, LICENCE_NOTE } from '../js/outcomes.js';
import { applyClinician, reportData, reportText, AREAS } from '../js/rehab.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const ids = Object.keys(OUTCOME_MEASURES);

// OM-1 registry: every measure has a range, direction, licence and a source for its MCID
check('OM-1 nine measures: LEFS, KOOS, HOOS, ODI, NDI, QuickDASH, VISA-A, VISA-P, ACL-RSI', ['lefs', 'koos', 'hoos', 'odi', 'ndi', 'quickdash', 'visaA', 'visaP', 'aclRsi'].every(k => ids.includes(k)));
check('OM-1 each has min < max, a direction, a licence status and a cited source', ids.every(k => { const m = OUTCOME_MEASURES[k]; return m.min < m.max && ['higher', 'lower'].includes(m.better) && LICENCE_NOTE[m.licence] && m.src.length > 15; }));
check('OM-1 published MCIDs: LEFS 9, ODI 10, NDI 7.5, QuickDASH 15.9, VISA-A 6.5, VISA-P 13', OUTCOME_MEASURES.lefs.mcid === 9 && OUTCOME_MEASURES.odi.mcid === 10 && OUTCOME_MEASURES.ndi.mcid === 7.5 && OUTCOME_MEASURES.quickdash.mcid === 15.9 && OUTCOME_MEASURES.visaA.mcid === 6.5 && OUTCOME_MEASURES.visaP.mcid === 13);
check('OM-1 ODI and QuickDASH are marked as needing a paid licence', OUTCOME_MEASURES.odi.licence === 'paid' && OUTCOME_MEASURES.quickdash.licence === 'paid');
check('OM-1 every measure maps to real body areas', ids.every(k => OUTCOME_MEASURES[k].areas.every(a => AREAS.includes(a))));
check('OM-1 knee gets LEFS, KOOS, VISA-P and ACL-RSI; neck gets NDI; low back gets ODI', ['lefs', 'koos', 'visaP', 'aclRsi'].every(k => measuresFor('Knee').includes(k)) && measuresFor('Neck').includes('ndi') && measuresFor('Lower back').includes('odi'));
check('OM-1 an area with no measure gets an empty list', measuresFor('General').length === 0 && measuresFor('Nowhere').length === 0);

// OM-2 validation
check('OM-2 out-of-range scores refused', !validateScore('lefs', 81).ok && !validateScore('ndi', -1).ok && !validateScore('odi', 101).ok);
check('OM-2 blank and text refused', !validateScore('lefs', '').ok && !validateScore('lefs', 'abc').ok);
check('OM-2 whole-number measures refuse decimals; KOOS accepts one decimal', !validateScore('lefs', 40.5).ok && validateScore('koos', 62.5).ok);
check('OM-2 edge values accepted', validateScore('lefs', 0).ok && validateScore('lefs', 80).ok);

// OM-3 recording with who and when, into the programme log
const p = { cond: 'kneeOA', phase: 0, notes: [] };
recordOutcome(p, 'lefs', 40, 'self', 1000);
check('OM-3 a patient entry is stored as self with its time', p.outcomes[0].method === 'self' && p.outcomes[0].at === 1000 && p.outcomes[0].value === 40);
check('OM-3 the entry goes into the programme log', /LEFS.*40/.test(p.notes[0].text));
let threw = ''; try { recordOutcome(p, 'lefs', 99, 'self'); } catch (e) { threw = e.message; }
check('OM-3 an invalid score is refused with a reason and not stored', /0 to 80/.test(threw) && p.outcomes.length === 1);
applyClinician(p, { type: 'outcome', id: 'lefs', value: 52 }, { name: 'Dr B', role: 'Physiotherapist' }, 5000);
check('OM-3 clinician mode stores the score under the clinician\'s name', p.outcomes[1].method === 'clinician' && p.outcomes[1].by === 'Dr B' && /Dr B/.test(p.notes.slice(-1)[0].text));

// OM-4 change against the MCID
const t = outcomeTrend(p.outcomes, 'lefs');
check('OM-4 LEFS 40 → 52 is a 12-point gain, past the 9-point MCID', t.change === 12 && t.improved && t.meaningful === true);
check('OM-4 a gain under the MCID is not called meaningful', outcomeTrend([{ id: 'lefs', at: 1, value: 40 }, { id: 'lefs', at: 2, value: 45 }], 'lefs').meaningful === false);
check('OM-4 for lower-is-better measures a fall is improvement', (() => { const x = outcomeTrend([{ id: 'odi', at: 1, value: 40 }, { id: 'odi', at: 2, value: 26 }], 'odi'); return x.improved && x.meaningful; })());
check('OM-4 a worsening is flagged, never meaningful', (() => { const x = outcomeTrend([{ id: 'odi', at: 1, value: 20 }, { id: 'odi', at: 2, value: 40 }], 'odi'); return x.worse && !x.improved && x.meaningful === false; })());
const acl = outcomeTrend([{ id: 'aclRsi', at: 1, value: 40 }, { id: 'aclRsi', at: 2, value: 70 }], 'aclRsi');
check('OM-4 no published MCID → meaningful is null, said in words', acl.meaningful === null && /no published threshold/.test(trendWords(acl)));
check('OM-4 a single score is a baseline', /first score/.test(trendWords(outcomeTrend([{ id: 'lefs', at: 1, value: 40 }], 'lefs'))));
check('OM-4 summary has one line per measure', outcomeSummary([...p.outcomes, { id: 'koos', at: 3, value: 50 }]).length === 2);

// OM-5 the report shows the scores
const full = { cond: 'kneeOA', phase: 0, startedAt: 0, phaseStartedAt: 0, checkins: [], tests: [], psfs: [], notes: [], outcomes: p.outcomes };
const d = reportData(full, { name: 'A' }, 6000);
check('OM-5 report data carries the outcome scores', d.outcomes?.length === 1 && d.outcomes[0].latest === 52);
check('OM-5 report text lists the measure, the change and the MCID', /LEFS/.test(reportText(d)) && /9-point/.test(reportText(d)));

// No reproduction of copyrighted items: the module holds names and totals only.
check('no questionnaire items in the module (no item text)', ids.every(k => !OUTCOME_MEASURES[k].items));
console.log(fails ? `${fails} FAILED` : 'rehab-outcomes: all pass'); if (fails) process.exit(1);
