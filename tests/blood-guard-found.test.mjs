// Three rare faults found by the independent check of 346 (28 Dec 2026), through the app's own functions.
// Run: TZ=Asia/Dubai node tests/blood-guard-found.test.mjs
import * as I from '../js/bloodimport.js';
import * as B from '../js/bloods.js';
import * as P from '../js/bloodsplan.js';
import { commitBloods, saveBloods, setAsk, asking, urgentLost, askAbout, unnamed, waitingUrgent, askReport, reportHTML } from '../js/blood-guard.js';
import * as OW from '../js/owner.js';
import * as ST from '../js/store.js';
let n = 0, bad = 0; const ok = (m, c, d) => { n++; if (!c) { bad++; console.log(`FAIL ${m}${d !== undefined ? '  ' + JSON.stringify(d).slice(0, 400) : ''}`); } };
const now = new Date(2026, 11, 28, 12).getTime(), HEAD = 'Patient Name: Omar Test Khan', K = v => `Potassium   ${v}   mmol/L   3.5 - 5.1`;
const saved = (v, o = {}) => ({ ...B.readResult({ id: 'k', value: String(v), unit: 'mmol/L', labLow: '3.5', labHigh: '5.1', at: new Date('2026-12-10T12:00').getTime(), now }).entry, resultId: `s${v}`, via: 'typed', confirmed: true, ...o });
const state = (...xs) => ({ profile: { name: 'Omar Test Khan', sex: 'male', age: 40 }, longevity: { bloods: xs, reports: [] } });
const live = S => S.longevity.bloods.filter(B.isLive), nums = S => live(S).map(e => e.value).sort().join(', '), kinds = S => P.safetyAlertsFor(S, now).map(a => `${a.kind} ${a.entry.value}`).join(', '), hold = S => { P.update(S, now); return P.holdActive(S.bloodPlan, now); };
const paste = lines => I.draftFrom([HEAD, ...lines], { source: 'paste', pages: 1, now, sex: 'male' });
const plan = (S, d) => I.planSave(S.longevity.bloods, d, { now, profileName: S.profile.name });
/** She taps "It corrects the saved result" for each question on screen, as js/bloodimport-ui.js does. */
const answer = (S, d) => { let g = 0; for (; g < 8; g++) { const q = plan(S, d).matches.filter(m => m.known && m.different && !m.decided); if (!q.length) break; for (const m of q) { const c = d.collections[m.ci]; c.corrected = c.isCorrection = true; c.seen = [...new Set([...(c.seen || []), ...m.ids])]; } } return g; };

/* 1. Two samples of one paste moved to the same day: the question must take its answer. */
for (const again of [false, true]) { const S = state(), d = paste(['Collected: 10/12/2026 08:30', K('7.4'), 'Collected: 11/12/2026 14:30', K('4.9')]); ok('1. two samples were read', d.collections.length === 2, d.collections.length);
  Object.assign(d.collections[1], { date: '2026-12-10', time: '', dateWhy: '' }); for (const c of d.collections) for (const r of c.rows) r.ok = true;
  if (again) { S.longevity.bloods = plan(S, d).log.map(e => ({ ...e, deletedAt: now })); } // the same report was saved once and removed: its ids are taken
  const g = answer(S, d); ok(`1. the question ends${again ? ', with its ids taken' : ''}`, g >= 1 && g <= 2, g); ok('1. and it can be saved', plan(S, d).ok && commitBloods(S, () => I.applySave(S, d, { now }), { named: d.collections.flatMap(c => c.seen || []), now }).ok, plan(S, d).problems);
  ok('1. the corrected number stands', nums(S) === '4.9', nums(S)); }

/* 2. Undo. */
const uploadCorrects = S => { const d = paste(['Collected: 10/12/2026', K('4.9')]); for (const c of d.collections) for (const r of c.rows) r.yes = true; I.saveClear(S, d, { now, sex: 'male' }); for (const c of d.collections) { c.corrected = c.isCorrection = true; c.seen = live(S).map(e => e.resultId); } I.saveClear(S, d, { now, sex: 'male' }); return d; };
const edit = (S, next) => { const e = live(S).find(x => x.src?.report); S.longevity.bloods = B.correctEntry(S.longevity.bloods, e, { ...e, ...next }, now); };
{ const S = state(saved(4.4)), d = uploadCorrects(S); ok('2a. the upload corrected it', nums(S) === '4.9', nums(S)); edit(S, { value: 7.4, si: 7.4 }); I.undoImport(S, d.id);
  ok('2a. her 7.4 stays, and the 4.4 it replaced does not come back beside it', nums(S) === '7.4', nums(S)); ok('2a. still urgent, hold still on', kinds(S) === 'urgent 7.4' && hold(S), kinds(S)); }
{ const S = state(saved(4.4)), d = uploadCorrects(S); I.undoImport(S, d.id); ok('2. with no edit, Undo brings 4.4 back', nums(S) === '4.4', nums(S)); }
{ const S = state(), d = paste(['Collected: 10/12/2026', K('7.4')]); for (const r of d.collections[0].rows) r.yes = true; I.saveClear(S, d, { now, sex: 'male' }); if (nums(S) !== '7.4') { for (const r of d.collections[0].rows) r.yes = true; I.saveClear(S, d, { now, sex: 'male' }); } ok('2b. saved', nums(S) === '7.4', nums(S));
  edit(S, { at: new Date('2026-12-09T12:00').getTime() }); const r = commitBloods(S, () => I.undoImport(S, d.id), { now }); ok('2b. only the day was changed: Undo names 7.4 first', !r.ok && r.lost[0]?.value === 7.4, r);
  ok('2b. and takes it back once named', commitBloods(S, () => I.undoImport(S, d.id), { named: r.lost?.map(e => e.resultId), now }).ok && !nums(S), nums(S)); }
{ const S = state(), d = paste(['Collected: 10/12/2026 08:30', K('4.9'), 'Collected: 11/12/2026 14:30', K('7.4')]); Object.assign(d.collections[1], { date: '2026-12-10', time: '', dateWhy: '' }); for (const c of d.collections) for (const r of c.rows) r.ok = true; answer(S, d); I.applySave(S, d, { now }); ok('2b. one upload corrected its own 4.9', nums(S) === '7.4', nums(S));
  const r = commitBloods(S, () => I.undoImport(S, d.id), { now }); ok('2b. Undo names it first', !r.ok, r); commitBloods(S, () => I.undoImport(S, d.id), { named: r.lost?.map(e => e.resultId), now }); ok('2b. then nothing of the upload is left', !nums(S), nums(S)); }

/* 3. A second value for the same sample turns "urgent" into "check this value": the 7.4 is named before that is saved. */
{ const S = state(saved(7.4)), d = paste(['Collected: 10/12/2026', K('4.9')]); for (const r of d.collections[0].rows) r.ok = true; ok('3. urgent, hold on', kinds(S) === 'urgent 7.4' && hold(S));
  const save = named => commitBloods(S, () => I.applySave(S, d, { now }), { named, also: [d], now }), r = save([]); ok('3. saving asks first, naming 7.4', !r.ok && r.lost[0]?.value === 7.4 && nums(S) === '7.4', r); ok('3. nothing changed: still urgent', kinds(S) === 'urgent 7.4' && hold(S));
  ok('3. once named, both are kept and she is asked which is right', save(['s7.4']).ok && nums(S) === '4.9, 7.4' && kinds(S) === 'verify 7.4', kinds(S)); }

/* Six more, found by an independent check of the save step itself (28 Dec 2026). */
{ // 4. The same limit in another unit is a match, but it is not past the urgent line any more: named first.
  const S = state({ ...B.readResult({ id: 'tg', value: '10', unit: 'mmol/L', at: saved(4).at, now }).entry, q: '>', resultId: 'tg1', via: 'typed', confirmed: true }), next = { ...B.readResult({ id: 'tg', value: '885', unit: 'mg/dL', at: saved(4).at, now }).entry, q: '>', via: 'typed' };
  const r = commitBloods(S, () => { S.longevity.bloods = B.mergeResults(S.longevity.bloods, [next]).log; }, { now }); ok('4. ">10 mmol/L" is named before ">885 mg/dL" takes its place', !r.ok && r.lost[0]?.value === 10 && live(S)[0].unit === 'mmol/L', r); }
{ // 5. A printed 12:00 is the same moment as "no time", so only the time itself shows that the sample changed.
  const S = state(saved(7.4, { draw: 'a', drawDate: '2026-12-10' }), saved(4.4, { at: new Date('2026-12-10T17:45').getTime(), drawDate: '2026-12-10', drawTime: '17:45', draw: 'b', resultId: 'b' })); ok('5. urgent at first', kinds(S) === 'urgent 7.4', kinds(S));
  const r = commitBloods(S, () => { S.longevity.bloods = S.longevity.bloods.map(e => (e.resultId === 's7.4' ? { ...e, drawTime: '12:00' } : e)); }, { now }); ok('5. gaining "12:00" would stop the warning: named first', !r.ok && kinds(S) === 'urgent 7.4', r); }
{ // 6. The question is answered after something else changed: nothing is saved over it.
  const S = state(saved(7.4)); let go; setAsk((lost, yes) => { go = yes; }); let done = 0, kept = 0; saveBloods(S, () => { S.longevity.bloods = []; }, { done: () => done++, cancel: () => kept++, now });
  S.longevity.bloods.push(saved(66, { id: 'ferritin', resultId: 'late' })); go(); ok('6. an answer about older results changes nothing', !done && kept === 1 && live(S).length === 2, { done, kept }); setAsk(null); }
{ // 7. "Go on" runs on rows put back as copies, so an edit must find its row again by id.
  const S = state(saved(7.4), saved(4.4, { at: new Date('2026-12-08T12:00').getTime() })); let runs = 0; setAsk((lost, yes) => yes());
  saveBloods(S, () => { runs++; const xs = S.longevity.bloods, old = B.liveResult(xs, 's4.4'); S.longevity.bloods = B.correctEntry(xs, old, { ...old, at: saved(1).at }, now); }, { now }); setAsk(null);
  ok('7. the edited row moves, no second copy is left', runs >= 2 && nums(S) === '4.4, 7.4', nums(S)); }
{ // 8. A result she kept makes its own row wait; the rest of the report can still be saved.
  const d = paste(['Collected: 10/12/2026', K('4.4'), 'Ferritin   40   ug/L   30 - 400']), c = d.collections[0], r = c.rows.find(x => x.id === 'k'), f = c.rows.find(x => x.id === 'ferritin'); ok('8. a clear row does not wait', !I.waitsFor(r, c, { sex: 'male', now }), I.waitsFor(r, c, { sex: 'male', now }));
  r.kept = true; ok('8. a kept one does, the others do not', !!I.waitsFor(r, c, { sex: 'male', now }) && !I.waitsFor(f, c, { sex: 'male', now })); }
/* From the second independent check (29 Dec 2026). */
{ // 9. A result edited in an older version was stored at midday: its printed time decides which one is newer.
  const S = state(saved(4.5, { draw: 'a', drawDate: '2026-12-10', drawTime: '08:30' }), saved(7.4, { draw: 'b', drawDate: '2026-12-10', drawTime: '10:15', at: new Date('2026-12-10T10:15').getTime() })); ok('9. an 08:30 result is never "newer" than an urgent 10:15', kinds(S) === 'urgent 7.4' && hold(S), kinds(S));
  S.longevity.bloods[0].drawTime = '17:45'; ok('9. a later printed time still makes it history (the clinicians\' ruling)', kinds(S) === 'history 7.4', kinds(S)); }
{ // 10. Undo after a hand edit of one sample still puts another sample's result back.
  const S = state(saved(7.4, { draw: 'a', drawTime: '08:30', at: new Date('2026-12-10T08:30').getTime() }), saved(5, { draw: 'b', drawTime: '17:45', at: new Date('2026-12-10T17:45').getTime() })), d = paste(['Collected: 10/12/2026 08:30', K('4.4'), 'Collected: 10/12/2026 17:45', K('5.2')]);
  for (const c of d.collections) { c.corrected = c.isCorrection = true; c.seen = ['s7.4', 's5']; for (const r of c.rows) r.yes = true; } I.saveClear(S, d, { now, sex: 'male' }); ok('10. both were corrected', nums(S) === '4.4, 5.2', nums(S));
  const e = live(S).find(x => x.value === 5.2); S.longevity.bloods = B.correctEntry(S.longevity.bloods, e, { ...e, value: 7.6, si: 7.6 }, now); I.undoImport(S, d.id); ok('10. her 7.6 stays and the 08:30 result is 7.4 again', nums(S) === '7.4, 7.6', nums(S)); }
{ // 11. Rows added by hand never share an id.
  const d = I.emptyDraft({ now, date: '2026-12-10' }), c = d.collections[0], add = () => I.addRow(d, 0, { id: 'k', value: '4.4', unit: 'mmol/L' }).rid, ids = [add(), add(), add()]; c.rows.splice(0, 1); ids.push(add()); c.rows.splice(0, 2); ids.push(add(), add()); ok('11. six rows, six ids', new Set(ids).size === 6, ids); }
{ // 12. A report that finishes reading while a question is open waits for the answer.
  const S = state(saved(7.4)); let no, over = false; setAsk((lost, y, n) => { no = n; }); saveBloods(S, () => { S.longevity.bloods = []; }, { now }); const w = (async () => { while (asking()) await asking(); over = true; })(); await new Promise(r => setTimeout(r, 5)); const early = over; no(); await w; ok('12. it waits, then goes on', !early && over); setAsk(null); }
/* The three ways that do not go through the save step (29 Dec 2026). */
const copy = x => JSON.parse(JSON.stringify(x));
{ // 13. Restoring an older backup.
  const S = state(saved(7.4), saved(4.4, { at: new Date('2026-12-01T12:00').getTime() })), older = copy(S); older.longevity.bloods.shift(); ok('13. an older file without 7.4: it is named', urgentLost(S, older, now).map(e => e.value).join() === '7.4');
  ok('13. a file that holds it: nothing to name', !urgentLost(S, copy(S), now).length); ok('13. an empty file, or one from before blood results', urgentLost(S, {}, now).length === 1 && urgentLost(S, { longevity: { bloods: null } }, now).length === 1); ok('13. no urgent result here: nothing to name', !urgentLost(state(saved(4.4)), {}, now).length); }
{ // 14. "They are mine: add them".
  const mem = new Map(), ls = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) }, guest = state(saved(4.4)), S = state(saved(7.4)); OW.setAside(guest, { ls }); S.ownerUid = 'u1';
  const next = OW.bringBack(S, { merge: ST.merge3, base: ST.blank(), ls }); ok('14. both are kept by the join', next && nums(next) === '4.4, 7.4', next && nums(next)); ok('14. 7.4 would stop counting as urgent: named first', urgentLost(S, next, now).map(e => e.value).join() === '7.4');
  let asked = 0, went = 0; setAsk((lost, y) => { asked++; y(); }); askAbout(() => urgentLost(S, next, now), () => went++); askAbout(() => [], () => went++); ok('14. asked once, and not when there is nothing to name', asked === 1 && went === 2); setAsk(null); }
{ // 15. Two windows edit one result before either has the other's save.
  const base = state(saved(7.4)), a = copy(base), b = copy(base), edit2 = (S, v) => { const e = live(S)[0]; S.longevity.bloods = B.correctEntry(S.longevity.bloods, e, { ...e, value: v, si: v }, now); }; edit2(a, 7.8); edit2(b, 4.8);
  const m = ST.merge3(base, b, a); ok('15. both edits are kept', nums(m) === '4.8, 7.8', nums(m)); ok('15. and she is asked which is right', kinds(m) === 'verify 7.8' && B.conflictsIn(m.longevity.bloods).length === 1, kinds(m));
  const c = copy(base); edit2(c, 7.8); ok('15. the same edit in both stays one result', nums(ST.merge3(base, c, a)) === '7.8'); edit2(a, 7.9); edit2(a, 8); ok('15. later edits still get new ids', new Set(a.longevity.bloods.map(e => e.resultId)).size === 4, a.longevity.bloods.map(e => e.resultId)); }
/* From the third independent check (29 Dec 2026). */
{ // 16. The phone changes time zone.
  const home = process.env.TZ, at = (d, t) => new Date(`${d}T${t}`).getTime(), row = (v, d, t) => saved(v, { via: 'report', draw: `d${d}${t}`, drawDate: d, at: at(d, t || '12:00'), ...(t ? { drawTime: t } : {}) });
  for (const away of ['America/New_York', 'Australia/Sydney', 'Asia/Dubai']) { process.env.TZ = 'Asia/Dubai'; const S = state(row(4.4, '2026-12-09', '17:45'), row(7.4, '2026-12-10', '08:30')), U = state(row(7.4, '2026-12-10', ''), row(4.4, '2026-12-10', '17:45')), R = state(row(7.4, '2026-12-09', '17:45'), row(4.4, '2026-12-10', '08:30')), one = state(row(7.4, '2026-12-10', '08:30'));
    process.env.TZ = away; ok(`16. ${away}: the later urgent result stays urgent`, kinds(S) === 'urgent 7.4', kinds(S)); ok(`16. ${away}: with no printed time too`, kinds(U) === 'urgent 7.4', kinds(U)); ok(`16. ${away}: a later normal one still makes it history`, kinds(R) === 'history 7.4', kinds(R));
    const d = paste(['Collected: 10/12/2026 08:30', K('4.4')]); for (const r of d.collections[0].rows) r.ok = true; ok(`16. ${away}: a corrected copy of the same sample is asked about`, plan(one, d).matches[0]?.different === 1, plan(one, d).matches); }
  if (home === undefined) delete process.env.TZ; else process.env.TZ = home; }
{ // 17. Two reports finish reading while a question is open: they take turns.
  const S = state(saved(7.4)), order = []; let no; setAsk((lost, y, n) => { no = n; }); const q = () => saveBloods(S, () => { S.longevity.bloods = []; }, { now }); q();
  const read = async name => { while (asking()) await asking(); order.push(name); if (name === 'A') q(); }, a = read('A'), b = read('B'); no(); await a; await new Promise(r => setTimeout(r, 5)); const early = order.join(''); no(); await b; ok('17. B waits for A\'s question as well', early === 'A' && order.join('') === 'AB', { early, order }); setAsk(null); }
{ // 18. Undo after a hand edit: a typed result another row of the upload replaced comes back.
  const S = state(saved(7.4)), d = paste(['Collected: 10/12/2026 08:30', K('4.4'), 'Collected: 10/12/2026 17:45', K('7.6')]); const [a, b] = d.collections; a.corrected = a.isCorrection = true; a.seen = ['s7.4']; b.second = true; for (const c of [a, b]) for (const r of c.rows) r.yes = r.ok = true; I.applySave(S, d, { now }); S.longevity.reports.find(r => r.import === d.id).corrected = ['s7.4'];
  ok('18. saved', nums(S) === '4.4, 7.6', nums(S)); const e = live(S).find(x => x.value === 7.6); S.longevity.bloods = B.correctEntry(S.longevity.bloods, e, { ...e, value: 7.7, si: 7.7 }, now); I.undoImport(S, d.id); ok('18. her 7.7 stays and 7.4 is back', nums(S) === '7.4, 7.7', nums(S)); }
/* From the fourth independent check (29 Dec 2026). */
{ // 19. A report that waits holds an urgent value: another report, a backup or joined entries name it first.
  const S = state(), d = paste(['Collected: 10/12/2026', K('7.4')]); I.keepDraft(S, d); ok('19. the waiting 7.4 is known', waitingUrgent(S).map(e => e.value).join() === '7.4');
  for (const r of d.collections[0].rows) r.ok = true; ok('19. ticked but not saved: still', waitingUrgent(S, d).length === 1);
  ok('19. a backup without that report names it', urgentLost(S, {}, now).map(e => e.value).join() === '7.4'); ok('19. one that holds it does not', !urgentLost(S, copy(S), now).length); ok('19. an ordinary waiting report is not named', !waitingUrgent(S, paste(['Collected: 10/12/2026', K('4.4')])).length); }
{ // 20. What a backup changes, by day, by old files, and by what it brings back.
  const S = state(saved(7.4)), march = copy(S); march.longevity.bloods[0].at = new Date('2026-03-01T12:00').getTime(); march.longevity.bloods[0].resultId = 'other'; ok('20. the same number on another day is another result', urgentLost(S, march, now).length === 1);
  const old = state(saved(7.4), saved(4.4)); for (const e of old.longevity.bloods) delete e.resultId; ok('20. an old file with no ids: 7.4 would only be "check this value"', urgentLost(S, old, now).length === 1);
  const back = copy(S); back.longevity.bloods.push(saved(4.4, { at: new Date('2026-12-15T12:00').getTime() })); ok('20. a file that brings back a later normal one names 7.4', urgentLost(S, back, now).length === 1);
  const odd = copy(S); odd.profile = { ...odd.profile, healthFlags: 5 }; let xs; try { xs = urgentLost(S, odd, now); } catch (e) { xs = e; } ok('20. a damaged file never stops the box', Array.isArray(xs), xs); ok('20. it lists what was not there when the box opened', unnamed([], live(S)).length === 1 && !unnamed(live(S), live(S)).length); }
{ // 21. While the question is open another urgent result arrives: it is asked about too, and reports wait.
  const S = state(saved(7.4)), seen = []; let yes; setAsk((lost, y) => { seen.push(lost.map(e => e.value).join()); yes = y; }); let done = 0; askAbout(() => urgentLost(S, {}, now), () => done++); const held = !!asking(); S.longevity.bloods.push(saved(8)); yes(); ok('21. a report waits, then 8 is asked about', held && !done && seen.join(' / ') === '7.4 / 8', seen); yes(); ok('21. and it ends', done === 1 && !asking()); setAsk(null); }
{ // 22. A typed result keeps the day she gave, wherever the phone is.
  const home = process.env.TZ, day = '2026-12-10', typed = v => saved(v, { via: 'typed', drawDate: day }), up = (v, t) => saved(v, { via: 'report', draw: 'u' + t, drawDate: day, at: new Date(`${day}T${t}`).getTime(), drawTime: t });
  for (const [from, to] of [['Asia/Karachi', 'America/Los_Angeles'], ['America/Los_Angeles', 'Asia/Dubai']]) { process.env.TZ = from; const S = state(typed(7.4)), Q = state(typed(4.4)); process.env.TZ = to;
    const d = paste(['Collected: 10/12/2026 08:30', K('4.4')]); for (const r of d.collections[0].rows) r.ok = true; ok(`22. ${from} to ${to}: a different report for that day is asked about`, plan(S, d).matches[0]?.different === 1, plan(S, d).matches);
    S.longevity.bloods.push(up(4.4, '17:45')); Q.longevity.bloods.push(up(7.4, '08:30')); ok(`22. ${from} to ${to}: never history`, kinds(S) === 'verify 7.4' && kinds(Q) === 'verify 7.4', [kinds(S), kinds(Q)]); }
  process.env.TZ = 'Australia/Sydney'; const S = state(saved(7.4, { via: 'report', draw: 'a', drawDate: '2026-12-11', at: new Date('2026-12-11T12:00').getTime() })); process.env.TZ = 'America/Los_Angeles'; S.longevity.bloods.push(up(4.4, '17:45')); ok('22. an earlier normal one never makes a later urgent one history', kinds(S) === 'urgent 7.4', kinds(S));
  process.env.TZ = 'America/New_York'; const R = state(up(7.4, '20:00')); process.env.TZ = 'Australia/Sydney'; R.longevity.bloods.push(saved(4.4, { via: 'report', draw: 'b', drawDate: '2026-12-11', drawTime: '08:00', at: new Date('2026-12-11T08:00').getTime() })); ok('22. a later normal one still does (the clinicians\' ruling)', kinds(R) === 'history 7.4', kinds(R));
  if (home === undefined) delete process.env.TZ; else process.env.TZ = home; }
{ // 23. A new report while one is unfinished: she is asked every time, and only the report she was asked about goes.
  const S = state(); let d = paste(['Collected: 10/12/2026', K('4.4')]), yes, no; const seen = [], did = []; setAsk((lost, y, n, html) => { seen.push(html(lost).replace(/<[^>]+>/g, ' ')); yes = y; no = n; }); const go = () => askReport(S, () => d, () => did.push('new'), () => did.push('finish'));
  go(); ok('23. an ordinary one is asked about too', /Finish the report you started, or discard it\?/.test(seen[0]) && !/Potassium/.test(seen[0])); no(); ok('23. "Finish it" leaves the new one out', did.join() === 'finish');
  d = paste(['Collected: 10/12/2026', K('7.4')]); go(); ok('23. an urgent value in it is named', /Potassium 7\.4/.test(seen[1]), seen[1]); d = paste(['Collected: 10/12/2026', K('8')]); yes(); ok('23. another report came in meanwhile: asked again', did.length === 1 && /Potassium 8/.test(seen[2]), seen); yes(); ok('23. "Discard it" goes on, and it ends', did.join() === 'finish,new' && !asking()); d = null; go(); ok('23. nothing unfinished: no question', did.length === 3 && seen.length === 3); setAsk(null); }
{ // 24. Results typed before results had a date of their own: stored at noon, or at the moment of typing.
  const home = process.env.TZ, noon = (z, d) => { process.env.TZ = z; return new Date(`${d}T12:00`).getTime(); }, zones = ['Pacific/Honolulu', 'America/Los_Angeles', 'Europe/London', 'Asia/Dubai', 'Asia/Karachi', 'Asia/Kolkata', 'Australia/Sydney', 'Pacific/Auckland'], off = [], hid = [];
  for (const a of zones) for (const b of zones) { const x = saved(7.4, { at: noon(a, '2026-12-10') }), t = noon(b, '2026-12-10'); process.env.TZ = b; if (B.sampleDay(x) !== '2026-12-10') off.push([a, b]);
    for (const n of [saved(4.4, { drawDate: '2026-12-10', drawTime: '17:45', draw: 'r', at: t }), saved(4.4, { drawDate: '2026-12-09', draw: 'r', at: t - 864e5 })]) if (kinds(state(x, n)).startsWith('history')) hid.push([a, b, n.drawDate]);
    if (kinds(state(x, saved(4.4, { drawDate: '2026-12-11', draw: 'r', at: t + 864e5 }))) !== 'history 7.4') off.push(['later', a, b]); }
  ok('24. noon gives her day back in every zone, and a later normal one is still newer', !off.length, off.slice(0, 5)); ok('24. never history behind the same or an earlier day', !hid.length, hid.slice(0, 5));
  const at = Date.UTC(2026, 11, 10, 9, 13, 27, 412), loose = saved(7.4, { at }), rep = d => saved(4.4, { drawDate: d, draw: 'r', at: at + 1000 }); ok('24. typed at an odd moment: a day that may be the same keeps it urgent', kinds(state(loose, rep('2026-12-10'))) !== 'history 7.4', kinds(state(loose, rep('2026-12-10')))); ok('24. a clearly later day makes it history', kinds(state(loose, saved(4.4, { drawDate: '2026-12-12', draw: 'r', at: at + 2 * 864e5 }))) === 'history 7.4');
  if (home === undefined) delete process.env.TZ; else process.env.TZ = home; }
/* From the recheck (29 Dec 2026). */
{ // 25. Damaged health answers never stop the warning.
  for (const f of [5, {}, 'x', { diabetes: true }]) { const S = state(saved(7.4)); S.profile.healthFlags = f; let k; try { k = kinds(S); } catch (e) { k = String(e); } ok(`25. healthFlags ${JSON.stringify(f)}: 7.4 is still urgent`, k === 'urgent 7.4', k); }
  ok('25. yes answers in a damaged list still count', B.resultContext({ profile: { healthFlags: { diabetes: true } } }).diabetes && !B.resultContext({ profile: { healthFlags: { diabetes: false } } }).diabetes); }
{ // 26. Two waiting reports joined into one: every row has its own number.
  const S = state(), a = paste(['Collected: 10/12/2026', K('7.4')]), b = paste(['Collected: 01/11/2026', K('4.4')]); a.collections.push(...b.collections); I.keepDraft(S, a); const d = I.savedDraft(S), ids = d.collections.flatMap(c => c.rows.map(r => r.rid)); ok('26. no number twice', new Set(ids).size === 2, ids); ok('26. and they stay the same when read again', I.savedDraft(S).collections.flatMap(c => c.rows.map(r => r.rid)).join() === ids.join()); }
{ // 27. The backup holds the same waiting report with another number.
  const S = state(); I.keepDraft(S, paste(['Collected: 10/12/2026', K('4.4')])); const file = copy(S); S.longevity.importDraft.collections[0].rows[0].value = '7.4'; ok('27. the waiting 7.4 is named', urgentLost(S, file, now).map(e => e.value).join() === '7.4', urgentLost(S, file, now)); }
console.log(bad ? `${bad} of ${n} FAILED` : `${n} blood-guard-found checks passed.`); process.exit(bad ? 1 : 0);
