// Specialist reports: the whole workflow, with MADE-UP reports, in a test harness only (six-month Twin brief, section 6,
// 27 Dec 2026). No app file imports this, it is not in sw.js and it is not in a web or phone build
// (tests/tw6-specialist.test.mjs checks all three). The app's own gate (js/specialist.js) stays closed.
//   • It accepts nothing unless `synthetic: true`. A real report is refused here too.
//   • A record is read only. Nothing here gives a score, a plan, a risk or advice.
//   • It never names, lists or interprets a genetic variant.
import { webcrypto as C } from 'node:crypto';
import { isRawGenetic } from '../../js/specialist.js';

export const SCHEMA = 'shred-synthetic-report-1', CONSENT_V = 'specialist-consent-1';
export const STATUS = Object.freeze(['typed', 'imported', 'member-confirmed', 'issuer-verified']);
const KEY = /^\d{4}-\d{2}-\d{2}$/, str = (v, n = 120) => (typeof v === 'string' && v.trim() && v.trim().length <= n ? v.trim() : null), realDay = d => KEY.test(d || '') && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const RAW = [/##fileformat=VCF/i, /\brs\d{3,}\b/i, /[ACGTN]{20,}/, /\b[01][/|][01]\b/, /\b(genotype|allele|sequence read)s?\b/i];
/** Raw or variant-level genetic content anywhere in a value: name, text, pasted lines or a nested field. */
export function hasRaw(v, d = 0) {
  if (d > 8) return true; // deeper than any report needs: refused, never waved through
  if (typeof v === 'string') return RAW.some(r => r.test(v)) || isRawGenetic({ name: v.slice(0, 200), head: v });
  if (Array.isArray(v)) return v.length > 200 || v.some(x => hasRaw(x, d + 1));
  return !!v && typeof v === 'object' ? Object.entries(v).some(([k, x]) => /^(raw|variants?|genotypes?|snps?|rsids?|alleles?|sequence|vcf)$/i.test(k) || hasRaw(x, d + 1)) : false;
}

/* ---------- Four adapters. Each knows its own units and methods; none converts anything. ---------- */
const range = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
export const ADAPTERS = Object.freeze({
  epigenetic: r => (r.unit !== 'years' ? 'unit' : !range(r.value, 0, 130) ? 'value' : ''),
  dunedinpace: r => (r.unit !== 'years per year' ? 'unit' : !range(r.value, 0.2, 3) ? 'value' : !/dunedinpace/i.test(r.method) ? 'method' : ''), // a rate, never an age
  telomere: r => { // a T/S ratio and a length are different things, and a methylation estimate is not a measurement
    if (!['measured', 'methylation-estimated'].includes(r.basis)) return 'basis';
    if (!['T/S ratio', 'kb', 'bp'].includes(r.unit)) return 'unit'; if (r.unit === 'T/S ratio' && r.basis !== 'measured') return 'unit';
    return range(r.value, ...(r.unit === 'kb' ? [1, 30] : r.unit === 'bp' ? [1000, 30000] : [0.05, 10])) ? '' : 'value';
  },
  genomic: r => (r.unit || r.value != null ? 'unit' : !str(r.summary, 600) || !str(r.interpretedBy, 80) ? 'interpretation' : ''),
}); // the ranges only catch typing slips [J]; they are not healthy ranges
export const LAB_MUST_SUPPLY = Object.freeze(['reportId', 'lab', 'collected', 'reported', 'method', 'version', 'unit', 'specimen', 'person']);
const FIELDS = new Set(['schema', 'synthetic', 'kind', 'person', 'reportId', 'lab', 'collected', 'reported', 'method', 'version', 'unit', 'specimen', 'value', 'basis', 'summary', 'interpretedBy', 'corrects', 'source']);

/** Check one report. → { ok: true, record } (frozen) or { ok: false, reason }. The original value and unit are kept as given. */
export function read(raw, { person, today } = {}) {
  const no = reason => ({ ok: false, reason });
  if (hasRaw(raw)) return no('raw-genetic'); if (Array.isArray(raw)) return no('mixed'); if (!raw || typeof raw !== 'object') return no('schema');
  if (raw.synthetic !== true) return no('not-synthetic'); if (raw.schema !== SCHEMA) return no('schema'); if (Object.keys(raw).some(k => !FIELDS.has(k))) return no('unknown-field');
  if (Array.isArray(raw.kind)) return no('mixed'); if (!Object.hasOwn(ADAPTERS, raw.kind || '')) return no('kind');
  if (!str(raw.person) || raw.person !== person) return no('person');
  for (const k of ['reportId', 'lab', 'method', 'version', 'specimen']) if (!str(raw[k])) return no(k);
  if (!realDay(raw.collected) || !realDay(raw.reported) || raw.reported < raw.collected) return no('dates'); if (raw.reported > today) return no('future');
  if (raw.kind !== 'genomic' && !str(raw.unit)) return no('unit'); // a missing unit is never filled in
  const bad = ADAPTERS[raw.kind](raw); if (bad) return no(bad);
  const status = STATUS.includes(raw.source) ? raw.source : 'typed'; if (status === 'issuer-verified') return no('issuer'); // no issuer check exists
  return { ok: true, record: Object.freeze({ id: `${raw.lab.trim().toLowerCase()}|${raw.reportId.trim()}|${raw.kind}`, kind: raw.kind, basis: raw.basis || null, lab: raw.lab.trim(), reportId: raw.reportId.trim(), collected: raw.collected, reported: raw.reported, method: raw.method.trim(), version: raw.version.trim(), unit: raw.unit || null, specimen: raw.specimen.trim(), value: raw.value ?? null, summary: raw.summary || null, interpretedBy: raw.interpretedBy || null, corrects: str(raw.corrects), source: status, synthetic: true, readOnly: true }) };
}
/** Compare two records of one member. → { ok: true, from, to, unit } or { ok: false, why }. Two dated figures, no cause. */
export function compare(a, b) {
  if (!a || !b || a.id === b.id) return { ok: false, why: 'same-report' }; if (a.kind !== b.kind) return { ok: false, why: 'kind' }; if (a.kind === 'genomic') return { ok: false, why: 'not-a-number' };
  for (const k of ['basis', 'unit', 'method', 'version', 'lab', 'specimen']) if (a[k] !== b[k]) return { ok: false, why: k };
  if (a.collected === b.collected) return { ok: false, why: 'same-day' };
  const [x, y] = [a, b].sort((p, q) => p.collected.localeCompare(q.collected)); return { ok: true, from: { value: x.value, day: x.collected }, to: { value: y.value, day: y.collected }, unit: x.unit };
}

/* ---------- The gate: five signed safeguards and a current consent, all needed, each with an end date ---------- */
export const NEEDS = Object.freeze(['store', 'consent', 'deletion', 'review', 'legal']);
export function gate({ signed = {}, today, route = 'harness' } = {}) {
  if (route !== 'harness') return { open: false, missing: [...NEEDS], why: 'route' }; // no screen, link, purchase, role or restore can open it
  const missing = NEEDS.filter(k => { const s = signed[k]; return !s || s.synthetic !== true || s.withdrawn || !realDay(s.until) || s.until < today; });
  return { open: !missing.length, missing, why: missing.length ? 'safeguards' : '' };
}

/* ---------- Test storage: encrypted, tied to one account, with deletion that stays deleted ---------- */
const enc = new TextEncoder(), dec = new TextDecoder();
export function makeStore({ signed, today, wait = async () => {} }) {
  const keys = new Map(), rows = new Map(), gone = new Set(), consent = new Map(); let account = null;
  const may = () => gate({ signed, today: today() }).open, agreed = a => { const c = consent.get(a); return !!c && c.v === CONSENT_V && !c.withdrawn && c.until >= today(); };
  const keyOf = async a => { if (!keys.has(a)) keys.set(a, await C.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])); return keys.get(a); };
  const open = async (a, r) => { try { return JSON.parse(dec.decode(await C.subtle.decrypt({ name: 'AES-GCM', iv: r.iv, additionalData: enc.encode(`${a}|${r.id}`) }, await keyOf(a), r.data))); } catch { return null; } };
  const mine = a => [...rows.values()].filter(r => r.account === a);
  const wipe = a => { for (const r of mine(a)) { rows.delete(`${a}|${r.id}`); gone.add(`${a}|${r.id}`); } keys.delete(a); };
  return {
    signIn(a) { account = a; }, signOut() { account = null; },
    agree(until) { if (account) consent.set(account, { v: CONSENT_V, until, epoch: (consent.get(account)?.epoch || 0) + 1 }); },
    /** Always works, even while the gate is closed: the member can always take it back. */
    withdraw() { const c = consent.get(account); if (c) { c.withdrawn = true; c.epoch++; } if (account) wipe(account); return { ok: !!account && !mine(account).length }; },
    async save(raw) {
      const a = account, no = reason => ({ ok: false, reason }); if (!a) return no('signed-out'); if (!may()) return no('gate'); if (!agreed(a)) return no('consent');
      const r = read(raw, { person: a, today: today() }); if (!r.ok) return r; const rec = r.record, k = `${a}|${rec.id}`, epoch = consent.get(a).epoch; if (rows.has(k) && rec.corrects !== rec.id) return no('duplicate');
      const old = rec.corrects ? rows.get(`${a}|${rec.corrects}`) : null; if (rec.corrects && !old) return no('nothing-to-correct');
      const before = old ? await open(a, old) : null, iv = C.getRandomValues(new Uint8Array(12)), full = { ...rec, ...(before ? { history: [...(before.history || []), { value: before.value, unit: before.unit, reported: before.reported }] } : {}) };
      const data = await C.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(`${a}|${rec.id}`) }, await keyOf(a), enc.encode(JSON.stringify(full)));
      await wait(); // the slow part of a real save: everything is asked again after it
      if (account !== a || !may() || !agreed(a) || consent.get(a).epoch !== epoch) return no('stopped');
      if (old) { rows.delete(`${a}|${rec.corrects}`); if (rec.corrects !== rec.id) gone.add(`${a}|${rec.corrects}`); } rows.set(k, { account: a, id: rec.id, iv, data }); gone.delete(k); return { ok: true, id: rec.id };
    },
    async list() { if (!account || !may() || !agreed(account)) return []; return (await Promise.all(mine(account).map(r => open(account, r)))).filter(Boolean); },
    remove(id) { const k = `${account}|${id}`; if (!account) return { ok: false }; const had = rows.delete(k); if (had) gone.add(k); return { ok: true, already: !had }; },
    /** What is really kept: sealed bytes only. backup() exists so the test can try to bring deleted data back. */
    sealed: () => [...rows.values()], backup: () => structuredClone([...rows.values()]),
    restore(copy) { let n = 0; for (const r of copy) { const k = `${r.account}|${r.id}`; if (r.account !== account || gone.has(k) || !agreed(r.account) || !may()) continue; rows.set(k, r); n++; } return n; },
  };
}

/* ---------- Made-up reports ---------- */
const base = { schema: SCHEMA, synthetic: true, person: 'member-a', lab: 'Example Lab (made up)', collected: '2026-05-01', reported: '2026-05-20', specimen: 'blood' };
export const EXAMPLES = Object.freeze({
  epigenetic: { ...base, kind: 'epigenetic', reportId: 'E1', method: 'Example clock A', version: '1.0', unit: 'years', value: 41.2 },
  dunedinpace: { ...base, kind: 'dunedinpace', reportId: 'P1', method: 'DunedinPACE (made up)', version: '1.0', unit: 'years per year', value: 0.97 },
  telomereMeasured: { ...base, kind: 'telomere', basis: 'measured', reportId: 'T1', method: 'Example qPCR', version: '2', unit: 'T/S ratio', value: 1.1 },
  telomereEstimated: { ...base, kind: 'telomere', basis: 'methylation-estimated', reportId: 'T2', method: 'Example estimate', version: '1', unit: 'kb', value: 6.8 },
  genomic: { ...base, kind: 'genomic', reportId: 'G1', method: 'Example panel', version: '3', summary: 'A made-up summary written by a professional.', interpretedBy: 'Genetic counsellor (made up)' },
});
