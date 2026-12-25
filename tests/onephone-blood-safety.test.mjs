// One-phone brief (QK, 22 Dec 2026) §3: blood-report safety and privacy regressions. Written BEFORE the fixes; each
// block names the defect it reproduced on a33eb983. Synthetic values only; no real patient records.
//   node tests/onephone-blood-safety.test.mjs      (TZ=Asia/Dubai or Asia/Karachi: both must pass)
import * as B from '../js/bloods.js';
import { readReport, readSections } from '../js/bloodread.js';
import { lgModel } from '../js/lg-model.js';
import * as D from '../js/studio-health-data.js';
import { latestBlood } from '../js/bloods.js';
import { observationsFrom } from '../js/twin/records.js';

let pass = 0, fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else { fail++; console.log('FAIL', n, info === '' ? '' : JSON.stringify(info)); } };
const now = new Date('2026-12-22T10:00:00+04:00').getTime(), DAY = 864e5;
const E = (id, value, unit, at = now - DAY, extra = {}) => ({ ...B.readResult({ id, value: String(value), unit, at }).entry, via: 'typed', ...extra });
const ids = r => r.found.map(f => `${f.id}:${f.q || ''}${f.value}${f.unit}`);

/* ---- 1. HbA1c 5,7 % was silently drafted as 5 % ---- */
{
  const r = readReport(['HbA1c 5,7 %'], now), f = r.found.find(x => x.id === 'hba1c');
  check('decimal comma: never drafted as 5', !r.found.some(x => x.id === 'hba1c' && x.value === 5), ids(r));
  check('decimal comma: read as 5.7', f?.value === 5.7, ids(r));
  check('decimal comma: marked for confirmation', Array.isArray(f?.uncertain) && f.uncertain.includes('decimal-comma'), f?.uncertain);
  const t = readReport(['Platelets 2,10,000 /cumm', 'WBC 7,500 /cumm'], now);
  check('grouped thousands still whole numbers', t.found.find(x => x.id === 'plt')?.value === 210000 && t.found.find(x => x.id === 'wbc')?.value === 7500, ids(t));
  const g = readReport(['Fasting glucose 5,4 mmol/L (3,9 - 5,5)'], now).found[0];
  check('decimal comma in value and range', g?.value === 5.4 && g.labLow === 3.9 && g.labHigh === 5.5, g);
}

/* ---- 2. Two dated HbA1c sections: only the first survived ---- */
{
  const s = readSections(['Patient Name: TEST PATIENT A', 'Collected: 01/03/2026', 'HbA1c 5.7 %', 'Collected: 01/09/2026', 'HbA1c 6.4 %'], now);
  check('two dated sections → two collections', s.collections.length === 2, s.collections.map(c => c.date));
  check('both HbA1c values survive', s.collections.map(c => c.rows.find(r => r.id === 'hba1c')?.value).sort().join() === '5.7,6.4');
  check('each keeps its own date', s.collections.map(c => c.date).sort().join() === '2026-03-01,2026-09-01');
  check('the printed name is offered for confirmation, not trusted', s.patient?.name === 'TEST PATIENT A');
  check('each row keeps its original snippet', s.collections.every(c => c.rows.every(r => typeof r.line === 'string' && /HbA1c/.test(r.line))));
}

/* ---- 2b. Two different draws on one date must never overwrite each other ---- */
{
  const s = readSections(['Collection Date: 01/09/2026 08:10', 'Fasting glucose 5.1 mmol/L', 'Potassium 4.4 mmol/L', 'Collection Date: 01/09/2026 14:30', 'Potassium 5.0 mmol/L'], now);
  check('same day, two times → two collections', s.collections.length === 2, s.collections.map(c => [c.date, c.time]));
  // A header repeated on page 2 of the SAME draw is one collection, not two.
  const p = readSections(['Collection Date: 01/09/2026 08:10', 'Fasting glucose 5.1 mmol/L', 'Page 2', 'Collection Date: 01/09/2026 08:10', 'Potassium 4.4 mmol/L'], now);
  check('repeated page header is one collection', p.collections.length === 1 && p.collections[0].rows.length === 2, p.collections.map(c => c.rows.length));
  const a = E('k', 4.4, 'mmol/L', now - DAY, { draw: 'dA' }), b = E('k', 5.0, 'mmol/L', now - DAY, { draw: 'dB' });
  const m1 = B.mergeResults([a], [b]).log, m2 = B.mergeResults([b], [a]).log;
  check('two draws on one day both kept (either order)', m1.length === 2 && m2.length === 2);
  check('two draws on one day are not a conflict', B.conflictsIn(m1).length === 0);
}

/* ---- 3. Conflicting fasting glucose 4.6 and 6.5 in one specimen: last write won, so order changed the answer ---- */
{
  const r1 = readSections(['Collected: 01/09/2026', 'Fasting glucose 4.6 mmol/L', 'Fasting glucose 6.5 mmol/L'], now).collections[0];
  const r2 = readSections(['Collected: 01/09/2026', 'Fasting glucose 6.5 mmol/L', 'Fasting glucose 4.6 mmol/L'], now).collections[0];
  const st = c => JSON.stringify({ conflicts: c.conflicts, rows: c.rows.filter(r => r.id === 'glucose').map(r => r.value).sort() });
  check('report with two values: both rows kept and marked', r1.conflicts.includes('glucose') && r1.rows.filter(r => r.id === 'glucose').length === 2, r1.conflicts);
  check('report: same unresolved state in either order', st(r1) === st(r2), [st(r1), st(r2)]);
  const a = E('glucose', 4.6, 'mmol/L'), b = E('glucose', 6.5, 'mmol/L');
  const ab = B.mergeResults([a], [b]), ba = B.mergeResults([b], [a]);
  const vals = l => l.filter(e => e.id === 'glucose').map(e => e.value).sort().join();
  check('store: neither value overwrites the other', vals(ab.log) === '4.6,6.5' && vals(ba.log) === '4.6,6.5', [vals(ab.log), vals(ba.log)]);
  check('store: reported as a conflict, not an update', ab.conflicts === 1 && ba.conflicts === 1 && !ab.updated && !ba.updated, [ab, ba].map(x => [x.conflicts, x.updated]));
  const key = l => JSON.stringify(B.conflictsIn(l).map(c => ({ id: c.id, values: c.entries.map(e => e.value) })));
  check('store: same unresolved state in either order', key(ab.log) === key(ba.log) && B.conflictsIn(ab.log).length === 1, [key(ab.log), key(ba.log)]);
  check('unresolved values are withheld from calculations', !B.usableLog(ab.log).some(e => e.id === 'glucose') && !B.usableLog(ba.log).some(e => e.id === 'glucose'));
  // Dependent results: Metabolic Health must not use either glucose while it is unresolved.
  const draw = { draw: 'd1', drawConfirmed: true }, at = now - DAY;
  const base = [E('tg', 1.2, 'mmol/L', at, draw), E('hdl', 1.4, 'mmol/L', at, draw)];
  const S = order => ({ profile: { sex: 'male', age: 40 }, lg: { age: 40, metab: { treat: { glucose: false, tg: false, hdl: false } } }, longevity: { bloods: [...base, ...order.map(v => E('glucose', v, 'mmol/L', at, draw))] } });
  const m1 = lgModel(S([4.6, 6.5]), { now, tz: 'Asia/Dubai' }), m2 = lgModel(S([6.5, 4.6]), { now, tz: 'Asia/Dubai' });
  check('metabolic glucose is unknown while unresolved (4.6 first)', m1.met.detail.criteria.glucose.status === 'unknown', m1.met.detail.criteria.glucose);
  check('metabolic glucose is unknown while unresolved (6.5 first)', m2.met.detail.criteria.glucose.status === 'unknown', m2.met.detail.criteria.glucose);
  check('metabolic result identical in either order', JSON.stringify(m1.met.detail) === JSON.stringify(m2.met.detail));
  check('the model lists the unresolved test', m1.unresolved?.some(c => c.id === 'glucose') && m2.unresolved?.some(c => c.id === 'glucose'));
  // Resolving it (keeping 4.6) releases the calculation and keeps the other value as history.
  const res = B.resolveConflict(ab.log, B.conflictsIn(ab.log)[0], 4.6, now);
  check('resolve keeps one live value', B.usableLog(res).filter(e => e.id === 'glucose').map(e => e.value).join() === '4.6' && B.conflictsIn(res).length === 0);
  check('the other value is kept as superseded history', res.some(e => e.id === 'glucose' && e.value === 6.5 && e.superseded));
}

/* ---- 4. Isolated confirmed potassium 7.2: urgent everywhere, even with no age panel, hidden tiles or other gaps ---- */
{
  const k = E('k', 7.2, 'mmol/L');
  // 25 Dec 2026 (Digital Twin brief 07.01): the line was "above 6.5", so a result of exactly 6.5 mmol/L raised no alert.
  // It is now "6.5 or more" (UK Kidney Association hyperkalaemia guideline: severe from 6.5). 7.2 is urgent as before.
  check('potassium rule: 7.2 mmol/L is urgent, and the line is 6.5 or more', B.assess(k, 'male').level === 'urgent' && B.marker('k').urgent.atOrAbove === 6.5 && B.assess(E('k', 6.5, 'mmol/L'), 'male').level === 'urgent');
  const S = { profile: { sex: 'male' }, longevity: { bloods: [k] } };
  const m = lgModel(S, { now, tz: 'Asia/Dubai' });
  check('Longevity: urgent comes first with no age panel', m.next.id === 'urgent' && m.next.suppressReassurance === true, m.next);
  check('Longevity: the alert names the result', m.alerts?.[0]?.kind === 'urgent' && m.alerts[0].entry.id === 'k', m.alerts);
  const hid = lgModel({ ...S, lg: { hidden: { bio: true, fit: true, metab: true, recov: true } } }, { now, tz: 'Asia/Dubai' });
  check('hidden tiles never bury the alert', hid.alerts?.[0]?.kind === 'urgent' && hid.next.id === 'urgent', hid.next);
  const withConflict = lgModel({ ...S, longevity: { bloods: [k, E('glucose', 4.6, 'mmol/L'), E('glucose', 6.5, 'mmol/L')] } }, { now, tz: 'Asia/Dubai' });
  check('a conflict elsewhere never buries the alert', withConflict.alerts?.[0]?.kind === 'urgent' && withConflict.next.id === 'urgent');
  const al = B.safetyAlerts([k], 'male');
  check('one shared safety message for every screen', al.length === 1 && al[0].text === B.assess(k, 'male').text && /today/.test(al[0].text));
  const body = D.bloodBody([k], { now, sex: 'male' });
  check('Studio body view carries the same alert', body.alerts?.[0]?.text === al[0].text, body.alerts);
  check('Karachi time zone gives the same alert', lgModel(S, { now, tz: 'Asia/Karachi' }).next.id === 'urgent');
}

/* ---- 5. Qualifiers, and what counts as a real result ---- */
{
  const s = readSections(['Collected: 01/09/2026', 'HbA1c <5.9 %'], now).collections[0].rows[0];
  check('<5.9 % keeps its qualifier', s.q === '<' && s.value === 5.9 && s.entry.q === '<', s);
  const real = E('ldl', 3.0, 'mmol/L', now - 40 * DAY);
  const log = [real, E('ldl', 9.9, 'mmol/L', now - 30 * DAY, { demo: true }), E('ldl', 8.8, 'mmol/L', now - 20 * DAY, { deleted: true }),
    E('ldl', 7.7, 'mmol/L', now - 10 * DAY, { superseded: now - 9 * DAY }), E('ldl', 6.6, 'mmol/L', now - 5 * DAY, { confirmed: false, via: 'report' })];
  const u = B.usableLog(log);
  check('demo, removed, superseded and unconfirmed are not real results', u.length === 1 && u[0].value === 3.0, u.map(e => e.value));
  check('trend uses real results only', B.trend(log, 'ldl').map(e => e.value).join() === '3');
  check('latest uses real results only', B.latestAll(log, 'male').map(r => r.entry.value).join() === '3');
  check('latestBlood (hair, skin, coaching) uses real results only', latestBlood(log, 'ldl', 'male')?.value === real.si);
  check('change since last report ignores them', B.changesSinceLast(log, 'male') === null);
  const a1c = [E('hba1c', 5.6, '%', now - 40 * DAY), E('hba1c', 9.9, '%', now - 5 * DAY, { confirmed: false })];
  const obs = observationsFrom({ longevity: { bloods: a1c } }, { subject: 'local', day: '2026-12-22', now }).filter(o => o.key === 'a1c' || o.metric === 'a1c');
  check('body review (twin) ignores unconfirmed results', JSON.stringify(obs).includes('5.6') && !JSON.stringify(obs).includes('9.9'), obs);
  // A potentially serious UNCONFIRMED reading is flagged for checking, never shown as confirmed.
  const ku = E('k', 7.2, 'mmol/L', now - DAY, { confirmed: false, via: 'report' });
  const al = B.safetyAlerts([ku], 'male');
  check('serious unconfirmed reading asks for verification', al.length === 1 && al[0].kind === 'verify' && /check/i.test(al[0].text) && !/far outside/.test(al[0].text), al);
  check('…and is not a confirmed urgent result', !B.usableLog([ku]).length && lgModel({ profile: { sex: 'male' }, longevity: { bloods: [ku] } }, { now, tz: 'Asia/Dubai' }).alerts[0].kind === 'verify');
  const kc = [E('k', 4.4, 'mmol/L'), E('k', 7.2, 'mmol/L')];
  check('serious value inside a conflict asks for verification', B.safetyAlerts(kc, 'male')[0]?.kind === 'verify');
}

/* ---- 6. Share view hides every value, including watch and clinic VO2 (seeded 45.2 and 49.9) ---- */
{
  const S = { profile: { sex: 'male' }, health: { data: { vo2: [{ v: 45.2, at: now - DAY }] } },
    longevity: { tests: [{ id: 'vo2max', value: 49.9, at: now - 2 * DAY }], bloods: [E('ldl', 3.37, 'mmol/L', now - 3 * DAY, { lo: 1.11, hi: 3.33 }), E('hba1c', 5.83, '%', now - 3 * DAY, { q: '<' })] } };
  check('share view builder exists', typeof D.shareView === 'function');
  const sv = typeof D.shareView === 'function' ? D.shareView(S, { now }) : null, txt = JSON.stringify(sv);
  for (const v of ['45.2', '49.9', '3.37', '5.83', '1.11', '3.33', 'mmol', 'mL/kg']) check(`share view contains no "${v}"`, !!sv && !txt.includes(v), v);
  check('share view still says which records exist', !!sv && /LDL/.test(txt) && /Watch estimate/.test(txt) && /Clinic test/.test(txt), txt);
  check('share view chart has no points', !!sv && sv.chart === null);
  const html = typeof D.shareHTML === 'function' ? D.shareHTML(S, { now }) : '';
  for (const v of ['45.2', '49.9', '3.37', '5.83']) check(`shared HTML, aria text and export contain no "${v}"`, !!html && !html.includes(v), v);
  check('shared HTML has no aria-label carrying a number with a unit', !!html && !/aria-label="[^"]*\d[^"]*(mmol|mL|%)/.test(html));
  // Sharing a detailed report is a separate, explicit action with a recipient preview; never the default.
  const d = typeof D.detailedShare === 'function' ? D.detailedShare(S, { now }) : null;
  check('detailed sharing is off until explicitly asked', !!d && d.ok === false && d.why === 'needs-explicit-action', d);
  const d2 = typeof D.detailedShare === 'function' ? D.detailedShare(S, { now, explicit: true, recipient: 'Dr Test (synthetic)' }) : null;
  check('explicit action returns a recipient preview first', !!d2 && d2.ok === true && d2.preview?.recipient === 'Dr Test (synthetic)' && d2.sent === false, d2);
}

console.log(`onephone-blood-safety: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
