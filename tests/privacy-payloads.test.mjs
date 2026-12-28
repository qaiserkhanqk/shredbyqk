// Safety and privacy (five-star roadmap batch 2, 22 Dec 2026): what a full sync sends, proven on a synthetic account.
//
// A made-up member (data/scenarios/general-fitness/w26.json) is given a record in EVERY personal key of the app's own
// inventory (js/owner.js PERSONAL). Each record carries a marker word that names its key ("ZQ<key>QZ") and a marker
// number. A complete sync (js/sync.js pushAll) then runs against a fake server that keeps every request. The test
// reads all of it back (paths, query strings and bodies) and fails when a marker from a category that must stay on the
// phone is found anywhere, unless the named choice for that exact category is on.
//
//   1  with every sharing choice at its default: nothing from cycle, hormones, bloods, Longevity, DNA/specialist notes,
//      mood detail, mind tools, family history, skin and hair, body scans, vitals, Apple Health, faith or gut leaves;
//   2  each named choice opens only its own category (bloods switch, family share, low-mood count, rehab share);
//   3  the upload map: every key whose marker did leave is on the list below, so a new upload fails here until it is
//      added on purpose (and to docs/roadmap/privacy.md);
//   4  leaderboard and score rows carry only the fields the board needs;
//   5  nothing is written to the console with a marker in it.
// Synthetic data only; no network. Run: TZ=Asia/Dubai node tests/privacy-payloads.test.mjs
import fs from 'node:fs';
import * as O from '../js/owner.js';
import { Cloud, pushAll } from '../js/sync.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${String(got).slice(0, 500)}`}`); };

const NOW = Date.now(), DAY = 864e5;
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const word = k => `ZQ${k}QZ`;
// A marker number per key: 7 digits that survive rounding to a whole number or one decimal (e.g. 4100017.0).
const KEYS = Object.values(O.PERSONAL).flat();
const num = k => 4100000 + KEYS.indexOf(k) * 10 + 7;

/** One dated entry carrying the key's markers. */
const entry = (k, i = 0) => ({ at: NOW - i * DAY, day: dayKey(NOW - i * DAY), date: dayKey(NOW - i * DAY), note: word(k), text: word(k), name: word(k), value: num(k), kind: word(k), id: word(k) });
/** A record that looks like most of the app's stores: a note, a list of dated entries, a map by day. */
const generic = k => ({ note: word(k), text: word(k), name: word(k), value: num(k), at: NOW - DAY, log: [0, 1, 2, 3].map(i => entry(k, i)), byDay: { [dayKey(NOW)]: { note: word(k), value: num(k) } } });
// Which keys are lists: from the app's own first-start state, and from how the code reads them (S.key || []).
const BOOT = JSON.parse(fs.readFileSync(new URL('./fixtures/owner/owner-fresh-boot.json', import.meta.url), 'utf8'));
const SRC = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')).join('\n');
const FORCE_LIST = ['opportunities']; // lists the two rules below do not recognise
const isList = k => FORCE_LIST.includes(k) || Array.isArray(BOOT[k]) || (!(k in BOOT) && new RegExp(`S\\??\\.${k}\\s*\\|\\|\\s*\\[\\]|S\\.${k}\\.(push|filter|map|some|find)\\(|S\\.${k}\\s*=\\s*\\[`).test(SRC));
/** The app's own empty record for this key with marked entries put inside it (lists stay lists, maps stay maps). */
function marked(k, v = BOOT[k], depth = 0) {
  if (Array.isArray(v) || (v === undefined && depth === 0 && isList(k))) return [0, 1, 2, 3].map(i => entry(k, i));
  if (v && typeof v === 'object' && depth < 3) { const o = { note: word(k), text: word(k) }; for (const [a, b] of Object.entries(v)) o[a] = b && typeof b === 'object' ? marked(k, b, depth + 1) : b; if (!Object.keys(v).length) o[dayKey(NOW)] = entry(k); return o; }
  return depth ? v : generic(k);
}

/** The member: a realistic training/food base, then a marked record in every personal key that is not already there. */
function member() {
  const S = JSON.parse(fs.readFileSync(new URL('../data/scenarios/general-fitness/w26.json', import.meta.url), 'utf8'));
  delete S.__meta;
  for (const k of KEYS) if (S[k] == null || (Array.isArray(S[k]) && !S[k].length)) S[k] = marked(k);
  S.opps = structuredClone(BOOT.opps); delete S.familyUnshare; // plan revisions keep the app's own shape; no withdrawal of a family share is pending
  // Realistic shapes for the categories with their own upload rules, so the real code paths run.
  S.moodLog = [0, 1, 2, 3, 4].map(i => ({ day: dayKey(NOW - i * DAY), at: NOW - i * DAY, mood: 1, energy: 1, note: word('moodLog') }));
  S.longevity = { ...generic('longevity'), bloods: [
    { id: 'ferritin', value: 13.37, unit: 'ng/mL', at: NOW - 20 * DAY, date: dayKey(NOW - 20 * DAY), lab: word('longevity') },
    { id: 'vitd', value: 17.71, unit: 'ng/mL', at: NOW - 20 * DAY, date: dayKey(NOW - 20 * DAY), lab: word('longevity') },
    { id: 'hba1c', value: 6.66, unit: '%', at: NOW - 20 * DAY, date: dayKey(NOW - 20 * DAY), lab: word('longevity') }],
    dna: { note: word('longevity'), file: word('longevity') }, specialist: [{ kind: 'dexa', note: word('longevity'), at: NOW - DAY }] };
  S.bloodPlan = { v: 1, markers: { vitd: { why: word('bloodPlan'), band: 'low', side: 'low', sampleAt: NOW - 20 * DAY, retestAt: NOW + 60 * DAY }, ferritin: { why: word('bloodPlan') + 'FERR', band: 'low', side: 'low', sampleAt: NOW - 20 * DAY } },
    changes: { a: { key: 'a', rule: 'vitd', area: 'food', text: word('bloodPlan'), why: word('bloodPlan'), since: NOW - 19 * DAY }, f: { key: 'f', rule: 'ferritin', area: 'food', text: word('bloodPlan') + 'FERR', why: 'x', since: NOW - 19 * DAY } }, holdUntil: NOW + 5 * DAY };
  S.lg = { fit: { date: dayKey(NOW - DAY), activity: { note: word('lg') }, rhr: num('lg') }, metab: { waist: num('lg'), waistDate: dayKey(NOW - DAY), bp: { sys: 139, dia: 89, date: dayKey(NOW - DAY) }, treat: { bp: true, note: word('lg') } }, hidden: { [word('lg')]: true },
    // 2026-12-25 (five-star roadmap, Longevity gap 2): the dated rows a save now keeps. Added so the same check that
    // guards the inputs also proves these rows never reach a payload. Nothing was removed from this test.
    fitHistory: [{ date: dayKey(NOW - 40 * DAY), ecrf: num('lg'), band: word('lg'), age: 31, waistCm: num('lg'), rhr: num('lg'), version: 'v1' }],
    bpHistory: [{ date: dayKey(NOW - 40 * DAY), dated: true, sys: 139, dia: 89, setting: word('lg') }],
    metHistory: [{ date: dayKey(NOW - 40 * DAY), k: 2, n: 5, flagged: [word('lg')], version: 'v1' }] };
  S.hormones = { strips: [{ date: dayKey(NOW - DAY), kind: 'lh', value: num('hormones'), note: word('hormones') }, { date: dayKey(NOW - DAY), kind: 'bbt', value: 36.61, source: 'typed' }] };
  S.cycleFlag = { irregular: true, note: word('cycleFlag'), at: NOW - DAY };
  S.family = { members: [{ id: 'm1', relation: 'mother', conditions: [{ id: 'diabetes2', name: word('family'), onsetAge: 51 }], note: word('family') }], note: word('family') };
  S.mindShare = undefined; // no support request
  S.remember = { v: 1, consent: true, seq: 2, derived: {}, scheduled: [], records: [
    { id: 'r1', account: 'synth-1', scope: 'remember', status: 'active', type: 'barrier', wording: word('remember'), use: 'kept on the phone', confirmedAt: NOW, at: NOW }] };
  S.profile = { ...S.profile, name: 'Synthetic Member', nickname: 'Synth', age: 29, ageAt: NOW, sex: 'female', goal: 'fitness', area: 'general', pain: ['knee'],
    cycleNote: word('profile') + 'CYCLE', medical: { conditions: [word('profile') + 'COND'], meds: [word('profile') + 'MED'] },
    heightCm: 164, waistCm: 97.31, waistAt: NOW - DAY }; // 23 Dec 2026: the waist copied to the profile for the plan rules (js/whtr.js)
  S.longevity.tests = [...(S.longevity.tests || []), { id: 'waist', value: 97.31, at: NOW - DAY }];
  S.ownerUid = 'synth-1'; S.cloud = { coach: 'QK' };
  return S;
}

/** A coach server that answers "fine" to everything and keeps every request. */
function server() {
  const calls = [];
  const fetch = async (url, o = {}) => {
    const u = new URL(url); calls.push({ path: u.pathname, search: decodeURIComponent(u.search), method: o.method || 'GET', body: o.body || '' });
    const rpc = u.pathname.startsWith('/rest/v1/rpc/');
    const body = u.pathname.endsWith('/sync_sets') ? '[]' : u.pathname.endsWith('/my_community_tz') ? '"Asia/Dubai"' : u.pathname.endsWith('/board_consent') ? '"left"' : rpc ? 'null' : '[]';
    return { ok: true, status: 200, text: async () => body };
  };
  return { fetch, calls, all: () => calls.map(c => `${c.method} ${c.path}${c.search} ${c.body}`).join('\n') };
}
const cloudFor = srv => new Cloud({ url: 'https://synthetic.invalid', anonKey: 'anon', fetch: srv.fetch, session: { access_token: 'T', refresh_token: 'R', expires_at: Math.floor(NOW / 1000) + 3600, user: { id: 'synth-1' } } });

// Capture the console for check 5.
const logged = []; const real = { log: console.log, warn: console.warn, error: console.error, info: console.info, debug: console.debug };
const quiet = on => { for (const k of Object.keys(real)) console[k] = on ? (...a) => { logged.push(a.map(x => (typeof x === 'string' ? x : (() => { try { return JSON.stringify(x); } catch { return String(x); } })())).join(' ')); } : real[k]; };

async function run(change = () => {}) {
  const S = member(); change(S);
  const srv = server(); quiet(true);
  let err = null; try { await pushAll(cloudFor(srv), S, {}); } catch (e) { err = e; } quiet(false);
  const sent = srv.all();
  const left = KEYS.filter(k => sent.includes(word(k)) || sent.includes(String(num(k))));
  return { S, srv, sent, left, err };
}

/* ---- Categories that must never leave with every choice at its default ---- */
const NEVER = {
  'menstrual cycle': ['cycleFlag'],
  'hormones': ['hormones'],
  'blood results (switched off by the member)': ['bloods', 'bloodPlan'],
  'Longevity results, DNA and specialist notes': ['lg', 'longevity', 'hearing'],
  'mood detail and mind tools': ['moodLog', 'moodCare', 'moodSkip', 'mind', 'mindLog', 'mindReply', 'mindTools', 'mindPending', 'mindAdapt', 'brainCheck', 'worry', 'reflect', 'calm', 'calmRemind', 'help', 'barrier', 'reported',
    'mindPlus', 'mindLib', 'voiceNotes'], // 23 Dec 2026 (voice notes): a key added, nothing relaxed. A voice note's words never leave in a sync; they leave only by the member's own Send. Also 23 Dec 2026 (Mind library): a key added, nothing relaxed. // 23 Dec 2026 (Mind library): a key added, nothing relaxed. Tool uses, answers and programme place never leave the phone.
  // (the line below is the 22 Dec note for mindPlus)
  // 22 Dec 2026 (five-star, Mind): a key added, nothing relaxed. Wind-down ticks and the welcome-back mark must never leave the phone.
  'family history': ['family', 'familyUnshare'],
  'skin, scalp and hair': ['beauty', 'skin', 'skinCheck', 'skinHair'], // 23 Dec 2026: a key added, nothing relaxed. Notes logged without a photo and the visit-summary choices never leave the phone.
  'body scans, vitals and Apple Health': ['scans', 'bioScan', 'vitals', 'healthBody', 'health', 'healthSaved', 'wear' /* 23 Dec 2026: a key added, nothing relaxed. Wearable cloud tokens never leave the phone. */, 'posture', 'pelvicTilt', 'senses'],
  'faith practice': ['faith', 'worship', 'khatam', 'ramadanPins', 'reader'],
  'condition answers for training': ['trainRx'], // 23 Dec 2026 (build 2): a key added, nothing relaxed. Her diabetes team's amounts and the spine-fracture answer never leave the phone.
  'gut and supplements': ['gut', 'gutGuide', 'suppCheck'],
  'the AI chat and questions asked': ['aiChat', 'askLog', 'assistSaid', 'trainAsk'],
  'things the app remembers for the member (not marked for the coach)': ['remember', 'memory'],
  'training habits the app learned (23 Dec 2026: a key added, nothing relaxed)': ['trainLearn'],
};
/** Keys the sync is known to read, each with what leaves (the upload map; docs/roadmap/privacy.md has file and line). */
const UPLOADS = {
  profile: 'name, nickname, goal, sex, area, weekly goal, age, sore areas (care)',
  sessions: 'sets: exercise, reps, kg, form score, faults', classes: 'classes done', plan: 'the weekly plan', program: 'programme id, name, block',
  customPrograms: 'the name of the programme in use', labels: '"was QK right" answers', food: 'food days, places, week summary, diet plan, menus sent for review',
  reports: 'last week report without stress and calm', totals: 'lifetime kg', habits: 'assigned habits and 14 days of ticks', jointFlags: 'joint-pain flags, 14 days',
  readiness: 'sleep averages; the four morning answers for 6 weeks (perf)', loads: 'training load', jumps: 'jump heights', combine: 'Combine scores', weakLinks: 'corrective exercises added',
  dayBrain: 'the day decision and flags (js/brain-today.js forSync)', checkinLog: 'count of rough days', fitage: 'fitness age (care)', rehab: 'only a programme the member shared',
  joints: 'only a physio review request the member sent', contactPrefs: 'check-in contact preference', acts: 'confirmed skips and a chosen pause',
  board: 'board choice', scoreCorrections: 'none (kept on the phone)', mine: 'own dishes inside food days', life: 'pause state', pmodel: 'none', care: 'care summary inputs',
};

/* 1. Defaults, with the bloods switch off. */
const A = await run(S => { S.profile.shareBloods = false; });
ok('the sync ran to the end', !A.err, A.err?.stack);
ok('the sync sent requests', A.srv.calls.length > 20, A.srv.calls.length);
for (const [label, keys] of Object.entries(NEVER)) {
  const hit = keys.filter(k => A.left.includes(k));
  ok(`never sent: ${label}`, !hit.length, hit.join(', '));
}
ok('ferritin never leaves (value 13.37, marker or name)', !/13\.37(?!\d)|FERR|ferritin/i.test(A.sent), (A.sent.match(/.{60}(13\.37(?!\d)|FERR|ferritin).{60}/i) || [])[0]);
ok('no blood value leaves with the switch off', !/17\.71(?!\d)|(?<![\d.])6\.66(?!\d)|vitd|hba1c/i.test(A.sent), (A.sent.match(/.{60}(17\.71(?!\d)|(?<![\d.])6\.66(?!\d)|vitd|hba1c).{60}/i) || [])[0]);
// "Trained without the camera" check-ins: the time only. The whole stored object used to be sent (data: c), so
// anything a later version kept beside the time would have gone to the coach unnoticed (fixed 22 Dec 2026).
const checkRows = A.srv.calls.filter(c => c.path === '/rest/v1/checkins').flatMap(c => JSON.parse(c.body));
ok('check-in rows are sent', checkRows.length > 0);
ok('check-in rows carry the time and nothing else', checkRows.every(r => Object.keys(r).sort().join() === 'at,client_id,data' && Object.keys(r.data).join() === 'at'), JSON.stringify(checkRows[0] || null));
ok('cycle flag is sent as null (clears an older server copy)', A.srv.calls.some(c => c.body === '{"cycle_flag":null}'));
ok('no mood note, face or energy value leaves', !A.sent.includes(word('moodLog')) && !/"mood"\s*:|"energy"\s*:|moodLow/.test(A.sent), (A.sent.match(/.{60}("mood"|"energy"|moodLow).{60}/) || [])[0]);
ok('the profile\'s medical and cycle notes are not sent', !A.sent.includes(word('profile')), (A.sent.match(/.{80}ZQprofileQZ.{40}/) || [])[0]);
// 23 Dec 2026: waist to height (js/whtr.js). The waist reading and its copy on the profile stay on the phone.
ok('the waist reading, and its copy on the profile, are not sent', !/97\.31|waistCm|waistAt|"waist"/.test(A.sent), (A.sent.match(/.{60}(97\.31|waistCm|waistAt|"waist").{40}/) || [])[0]);
ok('nothing with a marker was written to the console', !logged.some(l => /ZQ\w+QZ|41000\d\d|13\.37(?!\d)|17\.71(?!\d)/.test(l)), logged.find(l => /ZQ\w+QZ|41000\d\d|13\.37(?!\d)|17\.71(?!\d)/.test(l)));
ok('console lines during a sync are short notes, never a whole record', logged.every(l => l.length < 300), logged.find(l => l.length >= 300));

/* 3. The upload map: every key that left is listed above on purpose. */
const unknown = A.left.filter(k => !(k in UPLOADS));
ok('every key that leaves the phone is on the upload map', !unknown.length, unknown.join(', '));
const clash = Object.values(NEVER).flat().filter(k => k in UPLOADS);
ok('no key is both "never" and "uploads"', !clash.length, clash.join(', '));
const unclassified = KEYS.filter(k => !(k in UPLOADS) && !Object.values(NEVER).flat().includes(k) && A.left.includes(k));
ok('no unclassified key left the phone', !unclassified.length, unclassified.join(', '));

/* 2. Each named choice opens only its own category. */
// 22 Dec 2026, deliberate change (QK one-phone brief §4, "default sensitive sharing to off"): blood sharing is now off
// until the member switches it on herself. Was: on by default (13 Dec). So the default must send nothing about bloods,
// and the checks below run with the switch explicitly on.
// 22 Dec 2026: the 6.66 pattern now ignores digits inside a longer number; it used to match the '26.663Z' of a timestamp
// about once in 40 runs. A stand-alone 6.66 is still caught.
// 26 Dec 2026: 17.71 and 13.37 get the same guard, for the same reason: a save at 06:22:17.713Z read as the vitamin D value.
// Proved with the clock fixed at that instant. The two lines below show the value itself is still caught, however it is sent.
{ const D = /17\.71(?!\d)/, F = /13\.37(?!\d)/;
  ok('the value checks still catch a real value', ['{"value":17.71,', '"17.71"', '17.71 ng/mL', '17.71'].every(x => D.test(x)) && ['{"value":13.37}', '13.37 ng/mL'].every(x => F.test(x)));
  ok('…and not a clock time', !D.test('2026-12-26T06:22:17.713Z') && !F.test('2026-12-26T06:22:13.379Z')); }
const B0 = await run();
ok('bloods switch never touched: nothing about bloods leaves', !B0.sent.includes(word('bloodPlan')) && !/13\.37(?!\d)|FERR|ferritin|17\.71(?!\d)/i.test(B0.sent) && B0.left.filter(k => !A.left.includes(k)).length === 0, B0.left.filter(k => !A.left.includes(k)).join(', '));
const B = await run(S => { S.profile.shareBloods = true; S.profile.shareBloodsAt = NOW; });
ok('bloods switch on: the blood plan goes, ferritin still does not', B.sent.includes(word('bloodPlan')) && !/13\.37(?!\d)|FERR|ferritin/i.test(B.sent), (B.sent.match(/.{60}(13\.37(?!\d)|FERR|ferritin).{60}/i) || [])[0]);
ok('bloods switch on: raw values, the lab name, DNA and specialist notes still stay', !/17\.71(?!\d)|(?<![\d.])6\.66(?!\d)/.test(B.sent) && !B.sent.includes(word('longevity')));
ok('bloods switch on opens nothing else', B.left.filter(k => !A.left.includes(k)).every(k => k === 'bloodPlan'), B.left.filter(k => !A.left.includes(k)).join(', '));

const C = await run(S => { S.profile.shareBloods = false; S.profile.shareMoodLow = true; delete S.moodCare; });
ok('low-mood sharing on: only a count of days leaves', /"moodLow":\d+/.test(C.sent) && !C.sent.includes(word('moodLog')) && !/"mood"\s*:|"energy"\s*:/.test(C.sent), (C.sent.match(/.{40}moodLow.{40}/) || [])[0]);
ok('low-mood sharing opens nothing else', !C.left.filter(k => !A.left.includes(k)).length, C.left.filter(k => !A.left.includes(k)).join(', '));

ok('family history: nothing leaves without an approved share', !/family_share/.test(A.sent) && !A.sent.includes(word('family')), (A.sent.match(/.{0,40}family_share.{0,80}/) || [])[0]);
ok('rehab: nothing goes to rehab_records without a share decision', !A.srv.calls.some(c => /rehab_records/.test(c.path) && c.method === 'POST'));
ok('physio review: no request is sent unless the member asked', !/review_request/.test(A.sent));
ok('"remember for me" memory stays on the phone', !/"shared":\[/.test(A.sent) && !A.sent.includes(word('remember')));
const E = await run(S => { S.profile.shareBloods = false; S.remember.records.push({ id: 'r2', account: 'synth-1', scope: 'share', status: 'active', type: 'preference', wording: 'SHAREDWORDS', use: 'for my coach', confirmedAt: NOW, at: NOW }); });
ok('"share with my coach" memory: only the shared item goes', E.sent.includes('SHAREDWORDS') && !E.sent.includes(word('remember')));

/* 4. Leaderboard and community rows: only what the board needs. */
const D = await run(S => { S.profile.shareBloods = false; S.profile.board = { ...(S.profile.board || {}) }; });
const scoreRows = D.srv.calls.filter(c => c.path === '/rest/v1/scores').flatMap(c => JSON.parse(c.body));
const SCORE_FIELDS = ['client_id', 'week', 'score', 'parts', 'rules_version', 'evidence_version', 'rev', 'updated_at'];
ok('score rows carry only board fields', scoreRows.every(r => Object.keys(r).every(k => SCORE_FIELDS.includes(k))), JSON.stringify(scoreRows[0] || null));
ok('score parts never include the mind part', scoreRows.every(r => !r.parts || !('mind' in r.parts)));
ok('score parts are numbers only', scoreRows.every(r => Object.values(r.parts || {}).every(v => typeof v === 'number')), JSON.stringify(scoreRows[0]?.parts));
const boardPatch = D.srv.calls.filter(c => c.path === '/rest/v1/profiles' && /board_hidden/.test(c.body)).map(c => JSON.parse(c.body));
ok('the board profile update carries only nickname, hidden, last training day (and the opt-in)', boardPatch.length > 0 && boardPatch.every(b => Object.keys(b).every(k => ['nickname', 'board_hidden', 'last_train', 'board_opt_in'].includes(k))), JSON.stringify(boardPatch[0] || null));
ok('a member who has not joined is sent as hidden', boardPatch.every(b => b.board_hidden === true));
const consent = D.srv.calls.filter(c => c.path.endsWith('/board_consent')).map(c => JSON.parse(c.body));
ok('the board choice carries only the choice, its time, a key and a version', consent.every(b => Object.keys(b).sort().join() === 'p_choice_at,p_key,p_state,p_version'), JSON.stringify(consent[0] || null));

/* 23 Dec 2026 (audit fixes): the sign-up health question and the pre-exercise safety check stay on the phone. Every
   place the answers are written (js/health-intake.js, js/exercise-safety.js, js/person.js, js/limits.js) is filled with
   marker words and real-looking values; none of it, and none of its key names, may be in anything a full sync sends. */
{ const H = await run(S => {
    S.profile.shareBloods = false;
    S.profile.healthFlags = ['diabetes', 'bp', 'heart', 'asthma', 'ZQhealthFlagsQZ']; S.profile.meds = 'ZQmedsQZ metformin 500';
    S.profile.health = { bpMeds: true, ZQhealthTickQZ: true }; S.profile.healthConfirmedNone = false; S.profile.healthAsk = { state: 'answered', at: NOW, n: 1 };
    S.profile.exSafety = { doctorNo: true, doctorNoAt: NOW, exertional: true, feverDay: dayKey(NOW), answeredAt: NOW, clearedAt: NOW - DAY, log: [{ at: NOW, what: 'ZQexSafetyQZ' }] };
    S.profile.sexGiven = false; S.profile.limitation = { area: 'ZQlimitationQZ', at: NOW }; S.profile.painFromLimit = ['knee'];
    S.food.supp = { ...(S.food.supp || {}), flags: ['kidney', 'meds', 'ZQsuppFlagQZ'], confirmedNone: false };
    S.lg = { ...(S.lg || {}), exertionalSymptom: true, acuteIllness: true };
  });
  const hit = (H.sent.match(/.{50}(ZQhealthFlagsQZ|ZQmedsQZ|metformin|ZQhealthTickQZ|ZQexSafetyQZ|ZQsuppFlagQZ|ZQlimitationQZ|healthFlags|exSafety|healthAsk|healthConfirmedNone|confirmedNone|doctorNo|exertional|feverDay|sexGiven|painFromLimit|"meds"|"diabetes"|"asthma"|see a doctor|cleared you|"doctor").{50}/) || [])[0];
  ok('health question: no condition, medicine, "none" answer or safety answer leaves the phone', !hit, hit);
  ok('health question: answering it opens no other category', !H.left.filter(k => !A.left.includes(k)).length, H.left.filter(k => !A.left.includes(k)).join(', '));
  ok('health question: the sync still ran to the end', !H.err, H.err?.stack); }

/* Signed out: nothing at all. */
{ const srv = server(), S = member(); await pushAll(new Cloud({ url: 'https://synthetic.invalid', anonKey: 'anon', fetch: srv.fetch, session: null }), S, {});
  ok('signed out: a sync sends nothing', srv.calls.length === 0, srv.calls.length); }

/* The tables and profile columns the sync writes: pinned, so a new destination is a deliberate change. */
const tables = [...new Set(A.srv.calls.filter(c => c.method !== 'GET').map(c => c.path.replace('/rest/v1/', '')))].sort();
const TABLES = ['checkins', 'food_days', 'form_labels', 'menu_submissions', 'places', 'profiles', 'rehab_records', 'rpc/board_consent', 'rpc/my_community_tz', 'rpc/sync_sets', 'scores', 'sessions'];
ok('the sync writes only to known tables', tables.every(t => TABLES.includes(t)), tables.filter(t => !TABLES.includes(t)).join(', '));
const cols = [...new Set(B.srv.calls.filter(c => c.path === '/rest/v1/profiles' && c.method === 'PATCH').flatMap(c => Object.keys(JSON.parse(c.body))))].sort();
const COLS = ['age', 'area', 'blood_plan', 'board_hidden', 'board_opt_in', 'brain', 'care', 'correctives', 'cycle_flag', 'diet_plan', 'family_share', 'food_week', 'goal', 'habits', 'last_food', 'last_seen', 'last_train', 'lifetime_kg', 'name', 'next_checkin', 'nickname', 'notify', 'pain_flags', 'perf', 'plan', 'program', 'push_detail', 'review_request', 'scores', 'sex', 'sleep', 'week_report', 'weekly_goal'];
ok('the sync writes only known profile columns', cols.every(c => COLS.includes(c)), cols.filter(c => !COLS.includes(c)).join(', '));

console.log(fail ? `privacy-payloads: ${fail} of ${pass + fail} FAILED` : `privacy-payloads: all ${pass} pass`);
if (process.argv.includes('--map')) console.log('left the phone:', A.left.join(' '), '\ntables:', tables.join(' '), '\ncolumns:', cols.join(' '));
process.exit(fail ? 1 : 0);
