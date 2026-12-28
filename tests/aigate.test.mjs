// Adults only for the AI server (Gemini terms bar under-18s; owner decision, 9 Dec 2026). Run: node tests/aigate.test.mjs
// Under 18 or age unknown: no fetch is made by any food-photo path, and the server's chat job never calls the model.
// 18 and over: allowed. A 17-year-old unlocks on their own a year after entering their age.
import { ageNow, isAdult, aiAllowed, setAgeSource, requireAdult, MINOR_PHOTO_NOTE } from '../js/aigate.js';

let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };

// The food-photo module reads localStorage for its cache; Node has none.
globalThis.localStorage ??= { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
let calls = 0;
globalThis.fetch = async () => { calls++; return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ samples: [{ items: [{ dish: 'naan', servings: 1 }] }], kcal: 500, items: [] }) }; };
const FP = await import('../js/foodphoto.js');
FP.PHOTO_CONFIG.endpoint = 'https://server.test/food-vision';

const DAY = 864e5, now = Date.parse('2026-12-09T12:00:00Z');

/* ---- Age ---- */
check('age unknown → not adult', !isAdult({}, now) && !isAdult(null, now) && ageNow({}, now) === null);
check('16 → not adult', !isAdult({ age: 16 }, now));
check('17 → not adult', !isAdult({ age: 17, ageSetAt: now }, now));
check('18 → adult', isAdult({ age: 18 }, now));
check('30 → adult', isAdult({ age: 30 }, now));
check('"Under 18" band with no number → not adult', !isAdult({ ageBand: 'under18' }, now));
check('"18 or over" band with no number → adult', isAdult({ ageBand: '18+' }, now));
check('a number wins over the band', !isAdult({ age: 16, ageBand: '18+' }, now));
check('17 entered today: still 17 in 364 days', ageNow({ age: 17, ageSetAt: now }, now + 364 * DAY) === 17 && !isAdult({ age: 17, ageSetAt: now }, now + 364 * DAY));
check('17 entered today: 18 a year later → unlocks by itself', isAdult({ age: 17, ageSetAt: now }, now + 366 * DAY));
check('17 with no date stored: never counted forward', !isAdult({ age: 17 }, now + 3 * 365 * DAY));
check('a date in the future is ignored', ageNow({ age: 17, ageSetAt: now + 30 * DAY }, now) === 17);
check('the note is the owner\'s line', MINOR_PHOTO_NOTE === 'Photo food recognition is for adults. Log by search, barcode or voice.');

/* ---- The gate, with no profile source set: unknown → blocked ---- */
setAgeSource(null);
check('no profile source → not allowed', !aiAllowed());
let threw = null; try { requireAdult(); } catch (e) { threw = e.code; }
check('requireAdult throws "under-18"', threw === 'under-18');

/* ---- Food photo paths: no fetch at all when under 18 or unknown ---- */
const file = { name: 'plate.jpg' }; // never read: the gate stops first
const paths = {
  recognise: () => FP.recognise(file, {}),
  readLabel: () => FP.readLabel(file),
  readMenuKcal: () => FP.readMenuKcal(file, 'Zinger'),
  readFullMenu: () => FP.readFullMenu(file),
  askText: () => FP.askText('kadhi chawal'),
};
for (const [who, profile] of [['unknown age', {}], ['16-year-old', { age: 16, ageSetAt: Date.now() }], ['"Under 18" band', { ageBand: 'under18' }]]) {
  setAgeSource(() => profile);
  for (const [name, run] of Object.entries(paths)) {
    calls = 0; let code = null;
    try { await run(); } catch (e) { code = e.code || e.message; }
    check(`${who}: ${name} blocked, no fetch`, code === 'under-18' && calls === 0, { code, calls });
  }
}

/* ---- Adult: allowed (askText goes all the way to the mocked fetch) ---- */
setAgeSource(() => ({ age: 30, ageSetAt: Date.now() }));
check('adult → allowed', aiAllowed());
calls = 0;
const found = await FP.askText('kadhi chawal');
check('adult: askText makes the call', calls === 1 && found.length === 1 && found[0].dish === 'naan', { calls, found });
calls = 0;
const lbl = await FP.readLabel({ name: 'x' }).catch(e => e); // reaches prepareImage, which needs a browser: the gate let it through
check('adult: readLabel is not stopped by the gate', !(lbl instanceof Error && lbl.code === 'under-18'));

/* ---- Server chat job (tools/chat-assistant.mjs): on Gemini, no model call for under-18s or unknown age ---- */
const { answer } = await import('../tools/chat-assistant.mjs');
const T = m => new Date(now - m * 60e3).toISOString();
// Deliberate change, 25 Dec 2026 (Brief 01 2B): the server now always needs a recorded yes to AI replies, so this synthetic adult carries ai_chat_ok.
const base = { id: '00000000-0000-0000-0000-00000000000b', name: 'Ali', goal: 'muscle', ai_chat_ok: true, coach_id: '00000000-0000-0000-0000-0000000000c1' };
const db = profile => {
  const rows = [{ id: 1, sender: 'client', body: 'protein kaise barhaun?', created_at: T(1) }], posted = [], flagged = [];
  return { posted, flagged, history: async () => rows.slice(), profile: async () => profile, coach: async id => ({ id, name: 'QK', assistant: null }), paused: async () => false,
    examples: async () => [], post: async r => { posted.push(r); rows.push({ id: rows.length + 10, ...r, created_at: new Date(now).toISOString() }); }, flag: async (ids, reason) => flagged.push({ ids, reason }) };
};
for (const [who, profile] of [['16-year-old', { ...base, age: 16 }], ['age not set', { ...base }]]) {
  let asked = 0; const d = db(profile);
  const r = await answer(profile.id, { db: d, now, gemini: true, ai: async () => { asked++; return '{"reply":"2 anday"}'; } });
  check(`server, Gemini, ${who}: model never called, handed to QK`, asked === 0 && r.kind === 'handover' && d.flagged.length === 1 && /QK/.test(d.posted[0]?.body || ''), { asked, r, body: d.posted[0]?.body });
}
{
  let asked = 0; const d = db({ ...base, age: 25 });
  const r = await answer(base.id, { db: d, now, gemini: true, ai: async () => { asked++; return '{"reply":"2 anday nashte mein."}'; } });
  check('server, Gemini, adult: model answers', asked === 1 && r.kind === 'reply', { asked, r });
}
{
  let asked = 0; const d = db({ ...base, age: 16 });
  const r = await answer(base.id, { db: d, now, gemini: false, ai: async () => { asked++; return '{"reply":"2 anday nashte mein."}'; } });
  // Deliberate change, 13 Dec 2026 review (mind.md M03): adults only for every AI provider, not only Gemini.
  check('server, not Gemini (e.g. OpenAI), 16-year-old: model never called either', asked === 0 && r.kind === 'handover', { asked, r });
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
