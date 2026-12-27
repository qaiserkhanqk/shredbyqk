// Six-month Twin brief, section 6 and cases 10 to 13 (27 Dec 2026). Every report here is made up. The app's gate stays shut.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as H from './harness/specialist.mjs';
import * as SP from '../js/specialist.js';
import { LG_FLAGS } from '../js/lg-flags.js';
import { looksGenetic } from '../js/blood-upload-guard.js';
import { lgModel } from '../js/lg-model.js';
let n = 0; const t = async (name, f) => { try { await f(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const today = '2026-12-27', X = H.EXAMPLES, ok = (r, o = {}) => H.read({ ...r, ...o }, { person: 'member-a', today }), why = (r, o) => ok(r, o).reason;
const signed = () => Object.fromEntries(H.NEEDS.map(k => [k, { synthetic: true, until: '2027-06-01' }]));
const store = (o = {}) => { const s = H.makeStore({ signed: signed(), today: () => today, ...o }); s.signIn('member-a'); s.agree('2027-01-31'); return s; };

await t('10: all four kinds are read, kept as given and read only', () => { for (const [k, r] of Object.entries(X)) { const x = ok(r); assert.equal(x.ok, true, k); assert.equal(x.record.value, r.value ?? null); assert.equal(x.record.unit, r.unit ?? null); assert.ok(Object.isFrozen(x.record)); assert.ok(!['score', 'risk', 'advice', 'plan'].some(z => z in x.record)); } });
await t('10: with any one safeguard missing, expired, withdrawn or not signed, the gate is shut', async () => {
  assert.equal(H.gate({ signed: signed(), today }).open, true);
  for (const k of H.NEEDS) for (const bad of [undefined, { synthetic: true, until: '2026-12-26' }, { synthetic: true, until: '2027-06-01', withdrawn: true }, { until: '2027-06-01' }, { synthetic: true, until: 'soon' }]) { const s = { ...signed(), [k]: bad }; assert.deepEqual(H.gate({ signed: s, today }).missing, [k]); const st = store({ signed: s }); assert.equal((await st.save(X.epigenetic)).reason, 'gate'); assert.equal(st.sealed().length, 0); assert.equal(st.withdraw().ok, true); }
  for (const route of ['production', 'preview', 'owner', 'paid', 'deep-link', 'offline-queue', 'restore', 'direct-api']) assert.equal(H.gate({ signed: signed(), today, route }).open, false);
});
await t('10: the app itself: shut, with all five still missing, and no screen, link, purchase or restore names the harness', () => {
  assert.equal(SP.importState().enabled, false); assert.equal(SP.importState().missing.length, 5); assert.ok(SP.SAFEGUARDS.every(s => s.ok === false) && Object.isFrozen(SP.SAFEGUARDS)); assert.equal(LG_FLAGS.specialist, false); assert.equal(SP.gate({ name: 'report.pdf' }).accept, false); assert.equal(SP.WEIGHT_IN_SCORES, 0);
  const root = new URL('../', import.meta.url), js = readdirSync(new URL('js/', root), { recursive: true }).filter(f => String(f).endsWith('.js')); for (const f of js) assert.ok(!/harness\/specialist|shred-synthetic-report/.test(readFileSync(new URL('js/' + f, root), 'utf8')), String(f));
  for (const f of ['sw.js', 'index.html', 'tools/build-web.mjs', 'tools/build-native-web.mjs']) assert.ok(!/harness\/specialist/.test(readFileSync(new URL(f, root), 'utf8')), f);
});
await t('11: raw DNA is refused by content, whatever the file is called, pasted, nested or mixed with a real field', () => {
  const vcf = '##fileformat=VCFv4.2\n1\t100\trs123456\tA\tG', rows = 'rs123456\t1\t100\tAG\nrs234567\t1\t200\tCC', reads = '@r1\nACGTACGTACGTACGTACGTACGT\n+\nFFFF';
  for (const raw of [vcf, rows, reads]) { for (const r of [{ ...X.genomic, summary: raw }, { ...X.epigenetic, method: raw }, { ...X.genomic, extra: { deep: [raw] } }, raw, [X.epigenetic, raw]]) assert.equal(H.read(r, { person: 'member-a', today }).reason, 'raw-genetic'); assert.equal(SP.isRawGenetic({ name: 'blood-results.txt', head: raw }), true); }
  assert.equal(why(X.genomic, { variants: [] }), 'raw-genetic'); // The app's own blood path refuses the same content under a harmless name.
  const many = Array.from({ length: 8 }, (_, i) => `rs${123456 + i}\t1\t${100 + i}\tAG`); assert.equal(looksGenetic(many, { name: 'blood-results.txt' }).genetic, true); assert.equal(looksGenetic(['ALT 25 U/L', 'HbA1c 5.4 %'], { name: 'blood-results.txt' }).genetic, false);
});
await t('12: a T/S ratio never becomes a length; a missing unit is never filled in; a rate is not an age', () => {
  assert.equal(why(X.telomereMeasured, { unit: undefined }), 'unit'); assert.equal(why(X.telomereMeasured, { unit: 'years' }), 'unit'); assert.equal(why(X.telomereEstimated, { unit: 'T/S ratio', value: 1 }), 'unit'); assert.equal(why(X.telomereMeasured, { basis: undefined }), 'basis'); assert.equal(why(X.dunedinpace, { unit: 'years' }), 'unit'); assert.equal(why(X.dunedinpace, { method: 'Clock B' }), 'method'); assert.equal(why(X.epigenetic, { unit: 'years per year' }), 'unit');
  assert.equal(SP.describe({ kind: 'telomere', method: 'q', value: 1.1 }).unit, 'unit not stated'); assert.equal(SP.describe({ kind: 'telomere', method: 'q', value: 1.1, unit: 'T/S ratio' }).unit, 'T/S ratio');
});
await t('12: wrong person, unknown kind or schema, mixed, future, missing method, real report: each refused with its reason', () => {
  assert.equal(why(X.epigenetic, { person: 'member-b' }), 'person'); assert.equal(why(X.epigenetic, { person: '' }), 'person'); assert.equal(why(X.epigenetic, { kind: 'proteomic' }), 'kind'); assert.equal(why(X.epigenetic, { kind: 'constructor' }), 'kind'); assert.equal(why(X.epigenetic, { schema: 'v9' }), 'schema'); assert.equal(why(X.epigenetic, { kind: ['epigenetic', 'telomere'] }), 'mixed'); assert.equal(H.read([X.epigenetic, X.genomic], { person: 'member-a', today }).reason, 'mixed');
  assert.equal(why(X.epigenetic, { reported: '2027-01-01' }), 'future'); assert.equal(why(X.epigenetic, { collected: '2026-02-30' }), 'dates'); assert.equal(why(X.epigenetic, { collected: '2026-06-01' }), 'dates'); for (const k of ['method', 'version', 'lab', 'specimen', 'reportId']) assert.equal(why(X.epigenetic, { [k]: '' }), k); assert.equal(why(X.epigenetic, { synthetic: false }), 'not-synthetic'); assert.equal(why(X.epigenetic, { note: 'x' }), 'unknown-field'); assert.equal(why(X.epigenetic, { source: 'issuer-verified' }), 'issuer'); assert.equal(why(X.epigenetic, { value: '41' }), 'value'); assert.equal(why(X.genomic, { interpretedBy: '' }), 'interpretation');
});
await t('12: only alike reports are compared; every difference is named', () => {
  const a = ok(X.epigenetic).record, later = o => ok(X.epigenetic, { reportId: 'E2', collected: '2026-11-01', reported: '2026-11-20', value: 40.9, ...o }).record; assert.deepEqual(H.compare(later(), a), { ok: true, from: { value: 41.2, day: '2026-05-01' }, to: { value: 40.9, day: '2026-11-01' }, unit: 'years' });
  for (const [k, v] of Object.entries({ method: 'Example clock B', version: '2.0', lab: 'Other lab', specimen: 'saliva' })) assert.equal(H.compare(a, later({ [k]: v })).why, k); assert.equal(H.compare(a, ok(X.dunedinpace).record).why, 'kind'); assert.equal(H.compare(ok(X.telomereMeasured).record, ok(X.telomereEstimated).record).why, 'basis'); assert.equal(H.compare(a, a).why, 'same-report'); assert.equal(H.compare(a, later({ collected: '2026-05-01' })).why, 'same-day'); assert.equal(H.compare(ok(X.genomic).record, ok(X.genomic, { reportId: 'G2' }).record).why, 'not-a-number');
});
await t('12: a duplicate is refused; a correction keeps the old figure; deleting one leaves the others', async () => {
  const s = store(); for (const r of Object.values(X)) assert.equal((await s.save(r)).ok, true); assert.equal((await s.save(X.epigenetic)).reason, 'duplicate'); assert.equal((await s.list()).length, 5); const id = ok(X.epigenetic).record.id;
  assert.equal((await s.save({ ...X.epigenetic, value: 42, corrects: id })).ok, true); const e = (await s.list()).find(r => r.kind === 'epigenetic'); assert.deepEqual([e.value, e.history[0].value], [42, 41.2]); assert.equal((await s.save({ ...X.epigenetic, reportId: 'E9', corrects: 'nope' })).reason, 'nothing-to-correct');
  s.remove(id); assert.equal((await s.list()).length, 4); assert.equal(s.remove(id).already, true);
});
await t('13: what is kept is sealed and tied to one account', async () => {
  const s = store(); await s.save(X.epigenetic); const [r] = s.sealed(); assert.ok(!Buffer.from(r.data).toString('latin1').includes('Example clock')); s.signIn('member-b'); s.agree('2027-01-31'); assert.deepEqual(await s.list(), []); r.account = 'member-b'; assert.deepEqual(await s.list(), []); // moved to another account: cannot be opened
});
await t('13: withdrawing, signing out or changing account while a save is waiting: nothing is stored', async () => {
  for (const act of [s => s.withdraw(), s => s.signOut(), s => s.signIn('member-b'), s => { s.withdraw(); s.agree('2027-01-31'); }]) { let go; const s = store({ wait: () => new Promise(r => { go = r; }) }), p = s.save(X.epigenetic); while (!go) await new Promise(r => setTimeout(r, 1)); act(s); go(); assert.equal((await p).reason, 'stopped'); assert.equal(s.sealed().length, 0); }
});
await t('13: an old backup brings nothing back after a deletion or a withdrawal; trying again is safe', async () => {
  const s = store(); await s.save(X.epigenetic); await s.save(X.genomic); const copy = s.backup(); s.remove(ok(X.epigenetic).record.id); assert.equal(s.restore(copy), 1); assert.deepEqual((await s.list()).map(r => r.kind), ['genomic']);
  s.withdraw(); assert.equal(s.sealed().length, 0); assert.equal(s.restore(copy), 0); s.agree('2027-01-31'); assert.equal(s.restore(copy), 0); assert.equal(s.withdraw().ok, true); assert.equal(s.withdraw().ok, true); s.agree('2026-12-01'); assert.equal((await s.save(X.epigenetic)).reason, 'consent');
});
await t('13: the four Longevity results are the same with or without specialist data anywhere near them', () => {
  const now = Date.parse('2026-12-27T08:00:00Z'), S = { profile: { sex: 'male', age: 43 }, lg: {}, longevity: { bloods: [] } }, o = { now, tz: 'Asia/Dubai' }, pick = m => JSON.stringify([m.bio, m.fit, m.met, m.rec]), was = pick(lgModel(structuredClone(S), o)); assert.equal(pick(lgModel({ ...structuredClone(S), specialist: Object.values(X), genes: { raw: 'rs123' }, lg: { specialist: X } }, o)), was);
});
console.log(`tw6-specialist: all ${n} pass`);
