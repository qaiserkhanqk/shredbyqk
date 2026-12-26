// Genes (Longevity > Genes), 23 Dec 2026 (audit 04, finding 2; research R2 section 3).
// The honest version of a gene feature:
//   1. A plain guide: what a gene report can and cannot tell you, and what to ask before buying a test.
//   2. The member's own note about a result they ALREADY have from a clinical lab. Their words, for showing a doctor.
// What this module never does: order a test, read a file, read the note, name or explain a variant, give a risk score,
// change training, food or supplements, or feed any result (weight 0, as js/specialist.js WEIGHT_IN_SCORES).
// The note:
//   - adults only; written consent on this screen first; withdrawing consent deletes the note and its key
//   - kept OUTSIDE the main record (S), so it is never in sync, backups, exports, coach views, the AI or error logs
//   - encrypted on the phone (AES-GCM-256, a non-extractable key in IndexedDB 'shred_genes'); with no WebCrypto it
//     refuses to save (no plain-text fallback); delete removes the note AND destroys the key
//   - pasted raw genetic data (rs numbers, VCF lines) is refused, as files are in js/specialist.js
// Still needed before any real gene feature, and NOT done by this code: review of this wording by a clinical geneticist
// or genetic counsellor, and a legal check for the UAE and Pakistan (js/specialist.js SAFEGUARDS stay false).
// Wording for review: docs/clinical-review/genes.md. Tested by tests/genes.test.mjs.
import { isRawGenetic, WEIGHT_IN_SCORES } from './specialist.js';
// The phone's own calendar day, not the UTC day (25 Dec 2026, Pakistan and UAE fit): a note dated today and entered
// between midnight and 04:00 (Dubai) or 05:00 (Karachi) was refused as "in the future". The same rule as the shared
// day helper, written out here because this module is kept apart on purpose (tests/genes-isolation.test.mjs: its one
// import is the specialist list).
const localDay = t => { const d = new Date(t), p2 = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };

export const WEIGHT = WEIGHT_IN_SCORES; // 0: a gene note changes no score, plan or suggestion
export const CONSENT_VERSION = 1;
/** Sources: PubMed records checked 22 Dec 2026 (docs/audit/2026-12-22/R2-medicine-labs-genes-skin.md). */
export const SRC = Object.freeze({
  acmgDtc: 'American College of Medical Genetics 2016, consumer gene tests (PMID 26681314)',
  rawData: 'Tandy-Connor 2018: 40% of variants in consumer raw data were false positives on clinical re-test (PMID 29565420)',
  chips: 'Weedon 2021: most rare-variant "positives" on consumer chips were wrong (PMID 33589468)',
  prs: 'ACMG 2023, polygenic scores (PMID 36920474); Martin 2019, scores work less well outside European groups (PMID 30926966)',
  sport: 'Webborn 2015, sports genetics consensus (PMID 26582191); Vlahovich 2017 (PMID 27899345); Pickering 2020 (PMID 32201388)',
  diet: 'Gardner 2018, DIETFITS trial (PMID 29466592); Celis-Morales 2017, Food4Me trial (PMID 27524815)',
  mthfr: 'ACMG 2013, MTHFR testing (PMID 23288205)',
  privacy: 'Gymrek 2013 (PMID 23329047); Erlich 2018 (PMID 30309907): genetic data can be traced back to a person',
  law: 'UAE Federal Decree-Law No. 49 of 2023 on the Human Genome, Articles 4 and 6 to 10',
});
/** The guide. Every line is general education: nothing about any one person's result. */
export const EXPLAIN = Object.freeze({
  can: [
    { text: 'A clinical test, ordered by a doctor, can find some single-gene changes that matter for your care.', source: SRC.acmgDtc },
    { text: 'Some results help a doctor choose a medicine or a dose. Only your prescriber acts on that.', source: SRC.acmgDtc },
    { text: 'A result can be a reason to check close family. A genetic counsellor explains how.', source: SRC.acmgDtc },
  ],
  cannot: [
    { text: 'It cannot say you will or will not get a disease. Most common conditions depend on many genes and on how you live.', source: SRC.prs },
    { text: 'Risk scores were built mostly on people of European descent. They work less well for South Asian and Arab families.', source: SRC.prs },
    { text: 'It cannot pick your training, your sport or your diet. Trials found gene-matched diets did no better.', source: `${SRC.sport}; ${SRC.diet}` },
    { text: 'A home saliva kit is not a clinical result. In one study, 4 in 10 findings in raw data were wrong on re-test.', source: `${SRC.rawData}; ${SRC.chips}` },
  ],
  before: [
    { text: 'Ask who ordered it. In the UAE a gene test needs your written consent, counselling before and after, and a licensed lab.', source: SRC.law },
    { text: 'Ask what happens to your sample and data. Genetic data cannot be made fully anonymous.', source: SRC.privacy },
    { text: 'Your family history often tells a doctor more than a kit does. It is on the Family history screen.', source: SRC.acmgDtc },
    { text: 'Not for under-18s, unless a doctor orders it for the child\'s care.', source: SRC.sport },
  ],
});
/**
 * Home and pharmacy gene kits (23 Dec 2026, build 2 item 11). Members will ask whether they can buy a kit, test
 * themselves and upload the result. The honest answer, in four short lists. General education only: nothing about
 * any one person's result. The refusal of raw data (looksRaw below, js/specialist.js isRawGenetic) is unchanged.
 */
export const HOME_KIT = Object.freeze({
  title: 'Home and pharmacy gene kits',
  can: [
    { text: 'A kit can show ancestry and some traits. That is for interest, not for your care.', source: SRC.acmgDtc },
    { text: 'A kit result can be a reason to ask a doctor for a proper clinical test.', source: SRC.rawData },
  ],
  cannot: [
    { text: 'A worrying result may be wrong. In one study, 4 in 10 findings in raw data files were wrong on re-test.', source: SRC.rawData },
    { text: 'For rare gene changes it is worse. Most such findings on consumer chips were wrong.', source: SRC.chips },
    { text: 'A clear result does not mean all is clear. Most kits check only some places in a gene.', source: SRC.acmgDtc },
    { text: 'It cannot choose your medicine, food or training. Change none of them because of a kit.', source: `${SRC.acmgDtc}; ${SRC.diet}` },
  ],
  here: [
    { text: 'This app does not read kit results or raw data files. A file that is often wrong should not guide your plan.', source: SRC.rawData },
    { text: 'Raw data pasted into a note is refused too. You can keep your own words about a clinic result.', source: 'Product rule' },
  ],
  next: [
    { text: 'If a kit result worries you, take it to a doctor. Ask for it to be re-tested in a clinical lab.', source: SRC.rawData },
    { text: 'In the UAE, the law asks for written consent, counselling and a licensed lab for a gene test.', source: SRC.law },
    { text: 'Before you buy a kit, ask the seller which licensed lab does the test.', source: SRC.law },
  ],
});
export const NEVER = 'This app does not order gene tests, read DNA files, explain variants or give risk scores. Nothing here changes your plan.';
export const SEE = 'What a result means for you is for a genetic counsellor or your doctor.';
export const CONSENT = Object.freeze([
  'This is my own note about a gene result I already have.',
  'It stays on this phone, locked. It is not sent, not backed up, not shared with a coach, and the app does not read it.',
  'I can delete it at any time. Deleting cannot be undone.',
]);
export const LIMITS = Object.freeze({ lab: 80, test: 120, text: 800 });
export const isAdult = (profile = {}) => !(profile?.ageBand === 'under18' || (+profile?.age > 0 && +profile.age < 18)) && (profile?.ageBand === '18+' || +profile?.age >= 18);

/** Does typed text look like raw genetic data (rs numbers, genotype tables, VCF lines)? Such text is refused. */
export const looksRaw = text => isRawGenetic({ head: String(text || '') }) || (String(text || '').match(/\brs\d{3,}\b/gi) || []).length >= 3 || /\b[ACGT]{25,}\b/.test(String(text || ''));

/** Is this YYYY-MM-DD a day that exists? The parts must come back unchanged: 2026-02-31 would come back as 3 March (audit A12). */
export function realDate(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d); if (!m) return false;
  const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return +m[1] >= 1000 && t.getUTCMonth() === +m[2] - 1 && t.getUTCDate() === +m[3];
}
/** Check and tidy a note. Returns { ok, note } or { ok: false, error }. Nothing is interpreted. */
export function validateNote({ lab = '', date = '', test = '', text = '' } = {}, { adult = false, consent = false, today = new Date() } = {}) {
  if (!adult) return { ok: false, error: 'Gene notes are for adults only.' };
  if (!consent) return { ok: false, error: 'Tick all three boxes first.' };
  const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
  const note = { lab: clean(lab, LIMITS.lab), date: realDate(date) ? date : '', test: clean(test, LIMITS.test), text: clean(text, LIMITS.text) };
  if (!note.lab) return { ok: false, error: 'Add the name of the clinic or lab.' };
  if (!note.text && !note.test) return { ok: false, error: 'Add what was tested, or what you were told.' };
  if (date && !note.date) return { ok: false, error: 'That date does not exist. Check the day and the month, or leave it empty.' };
  if (note.date && note.date > localDay(today)) return { ok: false, error: 'The date is in the future.' };
  if (looksRaw(`${note.test}\n${note.text}`)) return { ok: false, error: 'This looks like raw genetic data. The app does not keep raw data. Write in your own words what the clinic told you.' };
  return { ok: true, note };
}

/* ---------- The encrypted store, apart from the main record ---------- */
export const DB_NAME = 'shred_genes';
const enc = new TextEncoder(), dec = new TextDecoder(), AAD = enc.encode('shred-genes|v1');
const b64 = u8 => (typeof Buffer !== 'undefined' ? Buffer.from(u8).toString('base64') : btoa(String.fromCharCode(...u8)));
const unb64 = s => (typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0)));

/** In-memory backend for tests. The browser backend below has the same three calls. */
export function memoryBackend() { const m = new Map(); return { raw: m, get: async k => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, clear: async () => { m.clear(); } }; }
/** Browser backend: one small IndexedDB database holding the key and the ciphertext. */
export function idbBackend() {
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open('shred_genes', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
  });
  const tx = async (mode, f) => { const db = await open(); return new Promise((res, rej) => { let out; const t = db.transaction('kv', mode); f(t.objectStore('kv'), v => { out = v; }); t.oncomplete = () => { db.close(); res(out); }; t.onerror = t.onabort = () => { db.close(); rej(t.error || new Error('aborted')); }; }); };
  return {
    get: k => tx('readonly', (s, done) => { const q = s.get(k); q.onsuccess = () => done(q.result ?? null); }),
    put: (k, v) => tx('readwrite', s => { s.put(v, k); }),
    clear: () => tx('readwrite', s => { s.clear(); }),
  };
}
/**
 * The gene note store. backend: memoryBackend() or idbBackend(). subtle: WebCrypto (absent → save refuses).
 * read() → { consent: { at, version }, note, savedAt } | null.   save(note) needs consent in the same call.
 * remove() deletes the note and destroys the key; it resolves true only when both are really gone.
 */
export function geneStore({ backend, subtle = globalThis.crypto?.subtle, random = n => globalThis.crypto.getRandomValues(new Uint8Array(n)) } = {}) {
  const key = async create => {
    let k = await backend.get('key');
    if (!k && create) { k = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await backend.put('key', k); } // non-extractable
    return k;
  };
  return {
    available: () => !!subtle && !!backend,
    async read() {
      if (!subtle) return null;
      const rec = await backend.get('note'), k = await key(false); if (!rec || !k) return null;
      const plain = await subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv), additionalData: AAD }, k, unb64(rec.data));
      const body = JSON.parse(dec.decode(plain)); // an entry saved before 26 Dec 2026 may hold a day that does not exist: shown without it
      return body?.note?.date && !realDate(body.note.date) ? { ...body, note: { ...body.note, date: '' } } : body;
    },
    async save(note, { consent = false, now = Date.now() } = {}) {
      if (!subtle) throw Object.assign(new Error('no crypto'), { code: 'CRYPTO_UNAVAILABLE' });
      if (!consent) throw Object.assign(new Error('no consent'), { code: 'NO_CONSENT' });
      const k = await key(true), iv = random(12), body = { consent: { at: now, version: CONSENT_VERSION }, note, savedAt: now };
      const data = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, k, enc.encode(JSON.stringify(body)));
      await backend.put('note', { v: 1, iv: b64(iv), data: b64(new Uint8Array(data)) });
      return body;
    },
    async remove() { await backend.clear(); return (await backend.get('note')) == null && (await backend.get('key')) == null; },
    async has() { return (await backend.get('note')) != null; },
  };
}
