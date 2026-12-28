// Upload once and it saves (QK, 28 Dec 2026): what saves itself and what waits (js/bloodimport.js saveClear).
// Made-up reports only. No browser. Run: node tests/blood-upload-once.test.mjs
import * as I from '../js/bloodimport.js';
import * as B from '../js/bloods.js';
let bad = 0, n = 0; const ok = (m, c, d) => { n++; if (!c) { bad++; console.log('FAIL', m, JSON.stringify(d ?? '').slice(0, 300)); } };
const now = new Date(2026, 11, 28, 12).getTime();
const state = (name = 'Omar Test Khan') => ({ profile: { name, sex: 'male', age: 40 }, longevity: { bloods: [], reports: [] } });
const HEAD = ['Patient Name: Omar Test Khan', 'Collected: 10/12/2026'];
const ROWS = ['Ferritin   18   ug/L   30 - 400', 'HbA1c   5.9   %   4.0 - 5.6', 'TSH   2.1   mIU/L   0.4 - 4.2'];
const run = (S, lines, extra = {}) => { const d = Object.assign(I.draftFrom(lines, { source: 'scan', pages: 1, now, sex: 'male' }), extra); return { d, r: I.saveClear(S, d, { now, sex: 'male' }) }; };
const live = S => S.longevity.bloods.filter(e => !e.deletedAt && !e.deleted && !e.superseded);
const left = d => d.collections.flatMap(c => c.rows);
{ const S = state(), { d, r } = run(S, [...HEAD, ...ROWS]);
  ok('own name, clear rows: all saved', r.state === 'saved' && live(S).length === 3 && !left(d).length, r);
  ok('marked read by the app, not confirmed', live(S).every(e => e.auto === true && e.confirmed === undefined), live(S));
  run(S, [...HEAD, ...ROWS]); ok('same report again adds nothing', live(S).length === 3, live(S).length);
  const other = run(S, [...HEAD, 'Ferritin   81   ug/L   30 - 400']); ok('a different number for the same sample is never saved over the old one', other.r.state === 'differs' && live(S).find(e => e.id === 'ferritin').value === 18, other.r.state); }
{ const S = state('Sana Other Malik'), { r } = run(S, [...HEAD, ...ROWS]); ok('another name: nothing saved', r.state === 'owner' && !live(S).length, r); }
{ const S = state(), { r } = run(S, [HEAD[1], ...ROWS]); ok('no name read: nothing saved', r.state === 'owner' && !live(S).length, r); }
{ const S = state(), { d, r } = run(S, [HEAD[0], ...ROWS]); ok('no date: nothing saved, rows kept', r.state === 'waiting' && !live(S).length && left(d).length === 3, r); }
{ const S = state(), { d } = run(S, [...HEAD, ...ROWS, 'Potassium   7.4   mmol/L   3.5 - 5.1']); ok('an urgent value waits, the rest saves', live(S).length === 3 && left(d).length === 1, left(d).map(x => x.name));
  ok('the waiting urgent value still raises a check', I.pendingEntries(d, now, { profileName: S.profile.name }).length === 1, I.pendingEntries(d, now, { profileName: S.profile.name }));
  left(d)[0].yes = true; I.saveClear(S, d, { now, sex: 'male' }); const k = live(S).find(e => e.value === 7.4);
  ok('one yes saves it as confirmed, same sample, one report', k?.confirmed === true && !k.auto && new Set(live(S).map(e => e.draw)).size === 1 && S.longevity.reports.length === 1, S.longevity.reports); }
{ const S = state(), { d } = run(S, [...HEAD, ...ROWS, 'ALT   240   U/L   0 - 41'], { ocr: true }); ok('from a photo, far outside the range waits', live(S).length === 3 && left(d).length === 1, left(d).length); }
{ const S = state(), { d } = run(S, [...HEAD, ...ROWS]); ok('undo takes it all back', I.undoImport(S, d.id) === 3 && !live(S).length && !S.longevity.reports.length, live(S)); }
/* The independent check, 28 Dec 2026: each fault it found, once. */
const D10 = new Date('2026-12-10T12:00').getTime();
const saved = (o = {}) => ({ id: 'ferritin', value: 18, unit: 'ug/L', si: 18, at: D10, resultId: 'old1', via: 'typed', confirmed: true, lo: 30, hi: 400, ...o });
const withOld = o => { const S = state(); S.longevity.bloods.push(saved(o)); return S; };
{ const S = withOld({ clinicianReviewed: true, draw: 'd1' }), { d, r } = run(S, [...HEAD, 'Ferritin   18   ug/L   20 - 300', ROWS[2]]);
  const f = live(S).find(e => e.id === 'ferritin'); ok('1. the same number never replaces a confirmed, reviewed result', r.state === 'saved' && f.confirmed === true && f.clinicianReviewed === true && f.lo === 30, f);
  I.undoImport(S, d.id); ok('1. Undo leaves the earlier result as it was', live(S).length === 1 && live(S)[0].resultId === 'old1', live(S)); }
{ const S = withOld({ lo: undefined, hi: undefined }), { d } = run(S, [...HEAD, ROWS[0]]); const f = live(S)[0];
  ok('1. a lab range it lacked is added, still confirmed', live(S).length === 1 && f.lo === 30 && f.confirmed === true && !f.auto, live(S));
  I.undoImport(S, d.id); ok('1. and Undo puts the first one back', live(S).length === 1 && live(S)[0].lo === undefined && live(S)[0].via === 'typed', live(S)); }
for (const line of ['Reported: 10 Dec 20', 'Received: 10/12/20', 'Collected: 10/12/20']) { const S = state(), { d, r } = run(S, [HEAD[0], line, ...ROWS]); ok(`2. a short old year is asked about (${line})`, r.state === 'waiting' && !live(S).length && left(d).length === 3, [r.state, d.collections[0]?.dateWhy]); }
for (const [a, b] of [['08:30', ''], ['', '08:30']]) { const S = withOld({ draw: 'd1', drawDate: '2026-12-10', ...(a ? { drawTime: a } : {}) }), { r } = run(S, [HEAD[0], `Collected: 10/12/2026${b ? ' ' + b : ''}`, 'Ferritin   81   ug/L   30 - 400']); ok(`3. another value the same day is asked about (saved ${a || 'no time'}, printed ${b || 'no time'})`, r.state === 'differs' && live(S).length === 1, [r.state, live(S).length]); }
{ const S = withOld({ draw: 'd1', drawTime: '08:30' }), { r } = run(S, [HEAD[0], 'Collected: 10/12/2026 17:45', 'Ferritin   81   ug/L   30 - 400']); ok('3. two different printed times are two samples', r.state === 'saved' && live(S).length === 2, [r.state, live(S).length]); }
{ const S = state('Sana Other Malik'), { d } = run(S, [...HEAD, ...ROWS]); d.memberOk = true; d.ownerSaid = true; d.claimed = d.patient.name; I.saveClear(S, d, { now, sex: 'male' });
  ok('5. "it\'s mine" is remembered once saved', live(S).length === 3 && S.longevity.reportNames.length === 1, S.longevity.reportNames); I.undoImport(S, d.id);
  ok('5. Undo forgets that name, so the next one asks', run(S, [...HEAD, ...ROWS]).r.state === 'owner', S.longevity.reportNames); }
{ const d = I.draftFrom([...HEAD, ROWS[0], 'Potassium   pending'], { now, pages: 5 }); const t = I.unreadOf(d, { truncated: true, pageCount: 8 }); ok('6. what could not be read is said', /Could not read: Potassium\./.test(t) && /Read 5 of 8 pages/.test(t), t); ok('6. nothing to say, nothing said', I.unreadOf(I.draftFrom([...HEAD, ROWS[0]], { now })) === ''); }
{ const d = I.draftFrom([HEAD[0], 'Potassium   7.4   mmol/L   3.5 - 5.1'], { now }); ok('8. an urgent value with no date still raises its check', I.pendingEntries(d, now).length === 1, I.pendingEntries(d, now)); }
for (const [line, waits] of [['TSH   21   mIU/L', true], ['Ferritin   180   ug/L', false], ['ALT   240   U/L   0 - 41', true], ['TSH   2.1   mIU/L', false]]) { const S = state(), { d } = run(S, [...HEAD, line], { ocr: true }); ok(`9. from a photo: ${line} ${waits ? 'waits' : 'saves'}`, (left(d).length === 1) === waits && live(S).length === (waits ? 0 : 1), left(d).map(x => x.name)); }
{ const S = state(), { d } = run(S, [...HEAD, 'ALT   240   U/L   0 - 41']); ok('9. the same from a PDF\'s own text saves', live(S).length === 1 && !left(d).length); }

/* The second check, 28 Dec 2026. */
const DAY = '2026-12-10', prev = (id, value, o = {}) => ({ id, value, unit: { tsh: 'mIU/L', ferritin: 'ug/L', k: 'mmol/L' }[id], si: value, at: D10, resultId: `p-${id}`, via: 'typed', confirmed: true, draw: 'd1', drawDate: DAY, ...o });
const at = list => { const S = state(); S.longevity.bloods.push(...list); return S; }, SAME = [HEAD[0], 'Collected: 10/12/2026'];
const tickAll = d => { for (const c of d.collections) for (const r of c.rows) r.ok = true; };
{ const S = at([prev('tsh', 2.1, { drawTime: '08:30' }), prev('ferritin', 40, { drawTime: '08:30' })]), { d, r } = run(S, [...SAME, 'TSH   2.1   mIU/L   0.4 - 4.0', 'Ferritin   81   ug/L   30 - 400']);
  ok('A. a different value the same day is asked about', r.state === 'differs', r.state); d.collections[0].second = true; tickAll(d); const p = I.applySave(S, d, { now });
  ok('A. "a different sample" is saved as its own sample, no conflict', p.ok && !p.conflicts && live(S).filter(e => e.id === 'ferritin').length === 2 && new Set(live(S).filter(e => e.id === 'ferritin').map(e => e.draw)).size === 2, [p.problems, p.conflicts]); }
for (const pick of ['second', 'isCorrection']) { const S = at([prev('k', 4.4)]), { d, r } = run(S, [...SAME, 'TSH   2.1   mIU/L   0.4 - 4.0', 'Potassium   7.4   mmol/L   3.5 - 5.1']);
  ok('B. the clear result saves, the urgent one waits', r.state === 'saved' && live(S).length === 2 && left(d).length === 1, [r.state, live(S).length]);
  left(d)[0].yes = true; const r2 = I.saveClear(S, d, { now, sex: 'male' }), look = (tickAll(d), I.planSave(S.longevity.bloods, d, { now, profileName: S.profile.name }));
  ok('B. "that\'s right" on a value that contradicts a saved one asks first', r2.state === 'differs' && live(S).length === 2 && look.matches.some(m => m.different === 1 && !m.decided), [r2.state, look.matches]);
  d.collections[0][pick] = true; tickAll(d); const p = I.applySave(S, d, { now }), k = live(S).filter(e => e.id === 'k'), tsh = live(S).find(e => e.id === 'tsh');
  ok(`B. then saved as chosen (${pick})`, p.ok && !p.conflicts && (pick === 'second' ? k.length === 2 && k.find(e => e.value === 7.4).draw === tsh.draw : k.length === 1 && k[0].value === 7.4), [p.problems, p.conflicts, k]); }

/* The third check, 28 Dec 2026: the same number means the same number. */
const FER = 'Ferritin   81   ug/L   30 - 400', TSH = 'TSH   2.1   mIU/L   0.4 - 4.0', nums = S => live(S).map(e => `${e.id} ${e.value}`).sort().join(', ');
{ const S = at([prev('k', 6.47, { lo: 3.5, hi: 5.1 })]), { d, r } = run(S, [...SAME, 'Potassium   6.50   mmol/L   3.5 - 5.1']); left(d)[0].yes = true; const r2 = I.saveClear(S, d, { now, sex: 'male' });
  ok('C. an urgent potassium close to a saved one is never dropped as already saved', r.state === 'waiting' && r2.state === 'differs' && left(d).length === 1, [r.state, r2.state]); }
for (const [a, b] of [[0.005, 0.012], [0.01, 0.019], [0.012, 0.003]]) for (const o of [{}, { lo: 0.4, hi: 4 }]) { const S = at([prev('tsh', a, o)]), { r } = run(S, [...SAME, `TSH   ${b}   mIU/L   0.4 - 4.0`]); ok(`C. TSH ${a} and ${b} are two results`, r.state === 'differs' && nums(S) === `tsh ${a}`, [r.state, nums(S)]); }
{ const S = at([prev('ferritin', 40, { lo: 30, hi: 400 }), prev('tsh', 2.1, { lo: 0.4, hi: 4 })]), { d, r } = run(S, [...SAME, TSH, FER]); d.collections[0].second = true; tickAll(d); I.applySave(S, d, { now });
  ok('C. a second sample keeps the results that matched the first', r.state === 'differs' && live(S).length === 4 && new Set(live(S).map(e => e.draw)).size === 2, nums(S)); }
for (const [what, o, time] of [['the same printed time', { drawTime: '08:30' }, ' 08:30'], ['a result typed by hand', { draw: undefined, drawDate: undefined }, '']]) { const S = at([prev('ferritin', 40, o)]), { d } = run(S, [HEAD[0], `Collected: 10/12/2026${time}`, FER]);
  tickAll(d); ok(`C. ${what}: correction or second sample is asked`, I.planSave(S.longevity.bloods, d, { now, profileName: S.profile.name }).matches.some(m => m.known && m.different === 1 && m.text));
  d.collections[0].second = true; const p = I.applySave(S, d, { now }); ok(`C. ${what}: a second sample stays apart`, p.ok && !p.conflicts && nums(S) === 'ferritin 40, ferritin 81', [p.conflicts, nums(S)]); }
{ const S = at([prev('ferritin', 18, { clinicianReviewed: true, drawTime: '08:30', phase: 'luteal', cycleDay: 21 })]), { d } = run(S, [...SAME, 'Ferritin   18   ug/L   30 - 400']), f = live(S)[0];
  ok('C. adding a lab range keeps everything else', f.lo === 30 && f.clinicianReviewed && f.drawTime === '08:30' && f.phase === 'luteal' && f.cycleDay === 21, f);
  S.longevity.bloods = B.correctEntry(S.longevity.bloods, f, { ...f, value: 19, si: 19 }, now); I.undoImport(S, d.id); ok('C. Undo after an edit brings the first one back', nums(S) === 'ferritin 18' && live(S)[0].lo === undefined, nums(S)); }
{ const S = state(), { d } = run(S, [...SAME, 'Potassium   7.4      3.5 - 5.1']), x = left(d)[0]; x.unit = 'mmol/L'; x.uncertain = x.uncertain.filter(u => u !== 'no-unit'); x.yes = true; I.saveClear(S, d, { now, sex: 'male' });
  ok('C. fixing the unit of an urgent value still shows it once', !live(S).length && /urgent/.test(I.waitsFor(x, d.collections[0], { sex: 'male', now }))); x.yes = true; I.saveClear(S, d, { now, sex: 'male' }); ok('C. then one tap saves it', nums(S) === 'k 7.4', nums(S)); }
{ const mk = (value, unit) => { const e = B.readResult({ id: 'hba1c', value, unit, at: D10, now }).entry; return e; }; ok('C. HbA1c 5.9 % and 41 mmol/mol are one result', B.sameNumber(mk('5.9', '%'), mk('41', 'mmol/mol'))); }
for (const pick of ['isCorrection', 'second']) { const S = at([prev('ferritin', 40, { lo: 30, hi: 400 }), prev('tsh', 2.1, { lo: 0.4, hi: 4 })]), { d, r } = run(S, [...SAME, TSH, FER]); d.collections[0][pick] = true; const r2 = I.saveClear(S, d, { now, sex: 'male' });
  ok(`D. one answer saves it, nothing to tick (${pick})`, r.state === 'differs' && r.plan.matches[0].diffs.length === 1 && r2.state === 'saved' && nums(S) === (pick === 'second' ? 'ferritin 40, ferritin 81, tsh 2.1, tsh 2.1' : 'ferritin 81, tsh 2.1') && !B.conflictsIn(live(S), now).length, [r2.state, nums(S)]);
  I.undoImport(S, d.id); ok(`D. and Undo puts the first results back (${pick})`, nums(S) === 'ferritin 40, tsh 2.1', nums(S)); }
{ const { uae25 } = await import('./fixtures/lab-reports.mjs'), d = I.draftFrom(uae25({ collected: '12/05/2026 08:15', received: '12/05/2026 10:00', reported: '13/05/2026 16:40' }), { source: 'scan', pages: 25 });
  d.ocr = true; d.memberOk = true; d.ownerSaid = true; const waits = d.collections.flatMap(c => c.rows.map(r => [r.id, r.value, I.waitsFor(r, c, { sex: 'male', now, ocr: true })])).filter(x => x[2]);
  ok('E. a clearly printed 25-page report asks about nothing', d.collections.flatMap(c => c.rows).length > 50 && !waits.length, JSON.stringify(waits)); }
{ const look = (id, v, unit, hi) => I.waitsFor({ id, value: v, rawValue: v, unit, labLow: '', labHigh: hi, uncertain: [] }, { date: '2026-12-10', dateWhy: '', kind: 'collected' }, { sex: 'male', now, ocr: true });
  ok('F. LDL 138 mg/dL is not a lost 13.8; LDL 452 and CRP 42 may be lost points and still ask', look('ldl', '138', 'mg/dL', '100') === '' && /decimal/.test(look('ldl', '452', 'mg/dL', '100')) && /decimal/.test(look('crp', '42', 'mg/L', '10')), [look('ldl', '138', 'mg/dL', '100'), look('ldl', '452', 'mg/dL', '100'), look('crp', '42', 'mg/L', '10')]); }
{ const S = at([]), { d } = run(S, [...SAME, TSH, FER]), before = I.importLive(S, d.id); for (const e of S.longevity.bloods) { e.deletedAt = now; e.erased = true; }
  ok('G. once its results are deleted, an upload has nothing left to undo', before && !I.importLive(S, d.id), [before, I.importLive(S, d.id)]); }
/* The fourth check, 28 Dec 2026: a dangerous number must never look fine. */
const { holdActive, update } = await import('../js/bloodsplan.js');
{ const report = (S, time, v) => { const x = run(S, [HEAD[0], `Collected: 10/12/2026${time}`, `Potassium   ${v}   mmol/L   3.5 - 5.1`]); for (const r of left(x.d)) r.yes = true; I.saveClear(S, x.d, { now, sex: 'male' }); return x.d; };
  const both = (S, d) => { d.collections[0].second = true; for (const r of left(d)) r.yes = true; I.saveClear(S, d, { now, sex: 'male' }); update(S, now); return B.safetyAlerts(S.longevity.bloods, 'male', {}, now).map(a => a.kind); };
  for (const [what, a, b, want] of [['only the normal one has a time', ' 17:45', '', 'urgent'], ['only the urgent one has a time', '', ' 08:30', 'urgent'], ['both have a time and the normal one is later', ' 17:45', ' 08:30', 'history']]) {
    const S = state(); report(S, a, 4.4); const kinds = both(S, report(S, b, 7.4));
    ok(`H. two potassium samples in a day, ${what}`, nums(S) === 'k 4.4, k 7.4' && kinds.join() === want && (want === 'history' || holdActive(S.bloodPlan, now)), [kinds, nums(S)]); } }
for (const [name, line] of [['CRP', 'CRP   32   mg/dL   0 - 0.5'], ['Haemoglobin', 'Haemoglobin   6.1   mg/dL   13 - 17'], ['Potassium', 'Potassium   7.4   mg/L   3.5 - 5.1']]) { const S = state(), { d } = run(S, [...HEAD, FER, line]);
  ok(`H. ${name} in a unit the app does not take is named, not dropped`, I.unreadOf(d, {}).includes(name) || JSON.stringify(I.unreadOf(d, {})).includes(name), I.unreadOf(d, {})); }
{ const S = state(), { d } = run(S, [...HEAD, FER, 'Neutrophils   60   %   40 - 75']); ok('H. a percentage beside a count is not called unread', !/Neutrophils \(count\)/.test(JSON.stringify(I.unreadOf(d, {}))), I.unreadOf(d, {})); }
{ const look = (id, v, unit, lo, hi) => /decimal/.test(I.waitsFor({ id, value: v, rawValue: v, unit, labLow: lo, labHigh: hi, uncertain: [] }, { date: '2026-12-10', dateWhy: '', kind: 'collected' }, { sex: 'male', now, ocr: true }));
  for (const [id, v, unit, lo, hi] of [['tsh', '002', 'mIU/L', '0.4', '4.0'], ['tsh', '001', 'mIU/L', '0.4', '4.0'], ['neut', '04', '×10⁹/L', '2.0', '7.5'], ['neut', '08', '×10⁹/L', '2.0', '7.5'], ['ldl', '04', 'mmol/L', '', '3.0'], ['wbc', '21', '×10⁹/L', '4', '11'], ['wbc', '12', '×10⁹/L', '4', '11']]) ok(`H. from a photo, ${id} "${v}" asks about the decimal point`, look(id, v, unit, lo, hi));
  for (const [id, v, unit, lo, hi] of [['tsh', '0.2', 'mIU/L', '0.4', '4.0'], ['neut', '4', '×10⁹/L', '2.0', '7.5'], ['wbc', '12.4', '×10⁹/L', '4', '11'], ['wbc', '12000', '/µL', '4000', '11000'], ['wbc', '7', '×10⁹/L', '4', '11']]) ok(`H. ${id} "${v}" does not`, !look(id, v, unit, lo, hi)); }
/* The fifth check, 28 Dec 2026: "Use this report" replaces only what the question showed. An urgent saved result is never replaced unseen. */
for (const seenK of [false, true]) { const S = at([prev('k', 7.4, { lo: 3.5, hi: 5.1 }), prev('ferritin', 40, { lo: 30, hi: 400 })]), { d, r } = run(S, [...SAME, FER, 'Potassium   4,9   mmol/L   3.5 - 5.1']), c = d.collections[0], m = r.plan.matches[0];
  ok('J. the first question is about ferritin only, and says which results it covers', r.state === 'differs' && m.diffs.length === 1 && m.diffs[0].name === 'Ferritin' && m.ids?.length === 1, m);
  c.isCorrection = true; c.seen = [...m.ids]; I.saveClear(S, d, { now, sex: 'male' }); const row = left(d).find(x => x.id === 'k'); if (row) row.yes = true;
  let r2 = I.saveClear(S, d, { now, sex: 'male' }); ok('J. the urgent potassium is still there, and is asked about', nums(S).includes('k 7.4') && r2.state === 'differs' && r2.plan.matches[0].diffs.some(x => /7\.4/.test(x.was)), [r2.state, nums(S)]);
  if (seenK) { c.seen.push(...r2.plan.matches[0].ids); for (const x of left(d)) x.yes = true; r2 = I.saveClear(S, d, { now, sex: 'male' }); ok('J. once it has been shown, the answer counts', nums(S) === 'ferritin 81, k 4.9', nums(S)); } }
{ const S = state(), { d } = run(S, [...SAME, 'Potassium   4.7   mmol/L   3.5 - 5.1', TSH]), k = live(S).find(e => e.id === 'k');
  S.longevity.bloods = B.correctEntry(S.longevity.bloods, k, { ...k, value: 7.4, si: 7.4 }, now); const n = I.undoImport(S, d.id); update(S, now);
  ok('J. Undo keeps an urgent number corrected by hand, with its alert and hold', nums(S) === 'k 7.4' && n === 1 && holdActive(S.bloodPlan, now) && B.safetyAlerts(S.longevity.bloods, 'male', {}, now)[0]?.kind === 'urgent', [n, nums(S)]); }
/* An answer given on an older version (no record of what it showed) and not yet saved is asked again when the draft reopens. */
for (const old of [true, false]) { const S = at([prev('k', 7.4, { lo: 3.5, hi: 5.1 })]), d = run(S, [...SAME, 'Potassium   4.9   mmol/L   3.5 - 5.1']).d, c = d.collections[0]; c.isCorrection = true; if (!old) c.seen = [live(S)[0].resultId]; tickAll(d); I.keepDraft(S, d);
  const d2 = I.savedDraft(S), plan = I.planSave(S.longevity.bloods, d2, { now, profileName: S.profile?.name });
  ok(old ? 'K. an old answer is dropped: 7.4 is not replaced, and is named' : 'K. an answer that recorded what it showed is kept', old ? d2.collections[0].isCorrection === false && plan.log.some(e => B.isLive(e) && e.value === 7.4) && plan.matches[0].diffs.some(x => /7\.4/.test(x.was)) : d2.collections[0].isCorrection === true && !plan.log.some(e => B.isLive(e) && e.value === 7.4), [d2.collections[0], plan.problems]); }
/* 29 Dec 2026: an edit used to move a result to midday, so an 08:30 one looked newer than an urgent 10:15 and its warning stopped. */
for (const [first, second, want] of [['08:30', '10:15', 'urgent'], ['10:15', '08:30', 'history']]) { const T = t => new Date(`2026-12-10T${t}`).getTime(), S = at([prev('k', 4.4, { at: T(first), drawTime: first, draw: 'd1', lo: 3.5, hi: 5.1 }), prev('k', 7.4, { at: T(second), drawTime: second, draw: 'd2', lo: 3.5, hi: 5.1 })]), e = live(S).find(x => x.value === 4.4);
  S.longevity.bloods = B.correctEntry(S.longevity.bloods, e, { ...e, value: 4.5, si: 4.5, at: T('12:00') }, now); update(S, now);
  ok(`L. an edited ${first} result against an urgent ${second} one: ${want}`, B.safetyAlerts(S.longevity.bloods, 'male', {}, now)[0]?.kind === want && holdActive(S.bloodPlan, now) === (want === 'urgent'), B.safetyAlerts(S.longevity.bloods, 'male', {}, now)); }
/* 29 Dec 2026: a long flight changes the phone's time zone, never which result is newer (4.4 on 9 Dec at 17:45, then an urgent 7.4 on 10 Dec at 08:30). */
{ const home = process.env.TZ; process.env.TZ = 'Asia/Dubai'; const T = s => new Date(s).getTime(), log = [prev('k', 4.4, { at: T('2026-12-09T17:45'), drawTime: '17:45', drawDate: '2026-12-09', draw: 'd1', lo: 3.5, hi: 5.1 }), prev('k', 7.4, { at: T('2026-12-10T08:30'), drawTime: '08:30', drawDate: '2026-12-10', draw: 'd2', lo: 3.5, hi: 5.1 })], got = [];
  for (const z of ['Asia/Dubai', 'America/New_York', 'Australia/Sydney', 'Europe/London']) { process.env.TZ = z; got.push(B.safetyAlerts(log, 'male', {}, now)[0]?.kind); }
  if (home === undefined) delete process.env.TZ; else process.env.TZ = home; ok('M. the urgent result stays urgent in every time zone', got.every(k => k === 'urgent'), got); }
console.log(bad ? `${bad} of ${n} FAILED` : `${n} upload-once checks passed.`); process.exit(bad ? 1 : 0);
