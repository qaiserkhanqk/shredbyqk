// Account ownership, follow-up brief PHASE 1 (19 Dec 2026). js/owner.js decides whose data is on this phone.
// Before this, the check looked only at sessions, check-ins, the food log, the mood log, S.bloods and the profile name,
// so a phone holding only (for example) a rehab programme or blood results (which live in S.longevity.bloods, not
// S.bloods) counted as empty and another account could claim it. It also never re-checked the account after an
// await, so the answer to a request sent for one account could be applied after a sign-out or an account change.
// Run: TZ=Asia/Dubai node tests/owner-guard.test.mjs   (and TZ=Asia/Karachi)
import fs from 'fs';
import * as O from '../js/owner.js';
import { Cloud, pushAll } from '../js/sync.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${String(got).slice(0, 200)}`}`); };
const blank = () => ({ profile: { name: '', sex: 'male', heightCm: '', weeklyGoal: 4 }, sessions: [], scans: [], checkins: [], coachPhoto: null, plan: { days: [], time: '', place: '' } });
const owned = extra => ({ ...blank(), ownerUid: 'uid-a', ...extra });
const T = 1797600000000;

// ---- 1. Every sensitive department as the only record on the phone (no profile name, no training history) ----
const ONLY = {
  'training sessions': { sessions: [{ at: T, ex: 'squat', reps: 5, kg: 60 }] },
  'classes': { classes: [{ at: T, class: 'spin', minutes: 45 }] },
  'rehabilitation programme': { rehab: { active: { cond: 'acl', startedAt: T, phase: 0, checkins: [] }, history: [] } },
  'rehabilitation history only': { rehab: { active: null, history: [{ cond: 'ankle', endedAt: T }] } },
  'joint history': { joints: { v: 1, diary: { '2026-12-18': { knee: 3 } }, flares: [], jointLog: {}, meds: [], doses: [], fn: [], oxford: [], reviews: [], bone: null } },
  'joint review request awaiting upload': { joints: { v: 1, diary: {}, flares: [], jointLog: {}, meds: [], doses: [], fn: [], oxford: [], reviews: [{ at: T, status: 'pending' }], bone: null } },
  'body measurements': { food: { log: [], prefs: {}, style: 'home', weights: [{ at: T, kg: 82.4 }] } },
  'body scan': { scans: [{ at: T, kind: 'front' }] },
  'bio scan': { bioScan: { history: [{ at: T, fatPct: 18 }] } },
  'nutrition history': { food: { log: [{ at: T, name: 'dal', kcal: 300 }], prefs: {}, style: 'home' } },
  'saved nutrition plan': { food: { log: [], prefs: {}, style: 'home', plan: { kcal: 2200, meals: [{ name: 'breakfast' }] } } },
  'mood log': { moodLog: [{ at: T, mood: 2 }] },
  'mental wellbeing (worry notes)': { worry: [{ at: T, text: 'work' }] },
  'sleep and recovery (readiness)': { readiness: [{ at: T, sleepH: 6.5, soreness: 2 }] },
  'blood biomarkers (where they really live)': { longevity: { tests: [], bloods: [{ id: 'b1', at: T, values: { ferritin: 30 } }] } },
  'blood biomarkers (older S.bloods)': { bloods: [{ at: T }] },
  'skin records': { beauty: { skin: { routine: { am: ['cleanser'] } }, hair: {} } },
  'scalp and hair records': { beauty: { skin: {}, hair: { scalp: { scans: [{ at: T, score: 3 }], setup: {} } } } },
  'family health': { family: { status: 'known', rows: [{ k: 'diabetes', who: 'father' }], at: T, kept: true } },
  'device imports (Apple Health)': { health: { data: { steps: { '2026-12-18': 9000 } }, asked: {}, granted: true, at: T, status: 'ok' } },
  'menu photo awaiting upload': { food: { log: [], prefs: {}, style: 'home', menuSubs: [{ id: 'm1', status: 'pending', sent: false }] } },
  'coach communications (programme QK assigned)': { coachProgram: { program_id: 'p1', note: 'start Monday' } },
  'coach-edited diet plan': { food: { log: [], prefs: {}, style: 'home', plan: { byCoach: true, note: 'less rice', kcal: 2000 } } },
  'profile without a name (age and goal only)': { profile: { name: '', sex: 'female', heightCm: 165, weeklyGoal: 3, age: 34, goal: 'lose' } },
  'check-ins': { checkins: [{ at: T, weight: 80 }] },
  'personal model learned from this person': { pmodel: { v: 3, rows: { '2026-12-18': { sleep: 6 } } } },
};
for (const [dept, extra] of Object.entries(ONLY)) ok(`only ${dept} on the phone: another account is refused`, O.check(owned(extra), 'uid-b') === 'other', JSON.stringify(extra).slice(0, 80));

// Records kept outside S (localStorage keys and IndexedDB): each one alone keeps the phone owned.
ok('only an encrypted Cycle record (menstrual vault): refused', O.check(owned({}), 'uid-b', { vault: true }) === 'other');
ok('only records kept outside S (photos, drafts…): refused', typeof O.deviceHeld === 'function' && O.check(owned({}), 'uid-b', { held: ['shred_photos'] }) === 'other');

// ---- 2. A genuinely empty phone stays usable ----
const fresh = JSON.parse(fs.readFileSync(new URL('./fixtures/owner/owner-fresh-boot.json', import.meta.url)));
ok('a phone after first start only (app defaults, no answers): not personal', !O.hasData(fresh), O.personalKeys?.(fresh));
ok('…so after an earlier sign-in the next account can connect', O.claim({ ...fresh, ownerUid: 'uid-a' }, 'uid-b') === 'ok');
ok('blank store: empty', !O.hasData(blank()));
ok('settings alone (voice, prayer city, Calm sound) never count as history', !O.hasData({ ...blank(), calmPrefs: { mode: 'rain' }, prefs: { prayer: { city: 'Karachi' } }, chatMicLang: 'ur-PK', measure: { v: 4, share: { uid: 'uid-a' } } }));

// ---- 3. Same owner, different owner, local deletion ----
const A = owned({ sessions: [{ at: T, ex: 'bench' }] });
ok('the same owner reconnecting keeps access', O.claim(A, 'uid-a') === 'ok' && A.ownerUid === 'uid-a');
ok('a different owner is refused and the phone stays the first owner\'s', O.claim(A, 'uid-b') === 'other' && A.ownerUid === 'uid-a');
const wiped = { ...blank() }; // "Delete all my data" clears storage and reloads: a blank store, no ownerUid
ok('after a successful local deletion a new owner connects safely', O.claim(wiped, 'uid-b') === 'ok' && wiped.ownerUid === 'uid-b');
ok('the refusal never names or describes the other person', !/uid-|Sara|Omar|@/.test(O.OTHER_TEXT) && /Sign in as that person/.test(O.OTHER_TEXT) && /Delete all my data/.test(O.OTHER_TEXT));

// ---- 4. Records outside S: probed without decrypting, and unreadable storage fails closed ----
const fakeLs = o => ({ get length() { return Object.keys(o).length; }, key: i => Object.keys(o)[i], getItem: k => (k in o ? o[k] : null) });
const idb = (dbs, counts = {}) => ({ names: async () => dbs, count: async n => { if (counts[n] instanceof Error) throw counts[n]; return counts[n] ?? 0; } });
if (typeof O.deviceHeld === 'function') {
  ok('nothing outside S on a fresh phone', (await O.deviceHeld({ ls: fakeLs({ shred_qk_v1: '{}', shred_build_v1: 'x', shred_cycle_uid: 'u' }), idb: idb(['shred_photos', 'shred-studio']), cycle: async () => false })).length === 0);
  ok('a private sign-up draft counts', (await O.deviceHeld({ ls: fakeLs({ shred_signup_draft: '{"name":"x"}' }), idb: idb([]), cycle: async () => false })).includes('shred_signup_draft'));
  ok('progress photos in IndexedDB count', (await O.deviceHeld({ ls: fakeLs({}), idb: idb(['shred_photos'], { shred_photos: 2 }), cycle: async () => false })).includes('shred_photos'));
  ok('rehab imaging files count', (await O.deviceHeld({ ls: fakeLs({}), idb: idb(['shred_rehab_imaging'], { shred_rehab_imaging: 1 }), cycle: async () => false })).includes('shred_rehab_imaging'));
  ok('an unreadable photo store fails closed', (await O.deviceHeld({ ls: fakeLs({}), idb: idb(['shred_skin'], { shred_skin: new Error('blocked') }), cycle: async () => false })).length > 0);
  ok('IndexedDB that cannot list its databases fails closed', (await O.deviceHeld({ ls: fakeLs({}), idb: { names: async () => { throw new Error('no databases()'); }, count: async () => 0 }, cycle: async () => false })).length > 0);
  ok('unreadable encrypted Cycle storage fails closed', (await O.deviceHeld({ ls: fakeLs({}), idb: idb([]), cycle: async () => true })).includes('cycle'));
  ok('Performance Lab tests kept on the phone count', (await O.deviceHeld({ ls: fakeLs({ shred_perflab_v1: JSON.stringify({ athletes: [{ id: 'a' }], tests: [] }) }), idb: idb([]), cycle: async () => false })).includes('shred_perflab_v1'));
  ok('an empty Performance Lab store does not', (await O.deviceHeld({ ls: fakeLs({ shred_perflab_v1: JSON.stringify({ athletes: [], tests: [], clubs: [] }) }), idb: idb([]), cycle: async () => false })).length === 0);
} else ok('deviceHeld exists (records outside S are probed)', false);

// ---- 5. Async work is tied to the session it started in ----
// A fake server: every request waits until released, so a sign-out or account change can happen while it is in flight.
function fakeServer() {
  const sent = [], waiting = [];
  const fetch = (url, o) => new Promise(res => { const auth = o.headers.Authorization || ''; sent.push({ url, method: o.method, auth, body: o.body }); waiting.push(() => res({ ok: true, status: 200, text: async () => (/messages\?/.test(url) ? JSON.stringify([{ id: 7, kind: 'cheer', body: 'Well done' }]) : '[]') })); });
  const release = async () => { while (waiting.length) { waiting.shift()(); await new Promise(r => setTimeout(r, 0)); } };
  return { sent, fetch, release, waiting };
}
const sess = (uid, tok) => ({ access_token: tok, refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: uid } });
if (typeof O.pin === 'function') {
  // Logout during synchronisation.
  { const srv = fakeServer(), cloud = new Cloud({ url: 'https://x.test', anonKey: 'k', fetch: srv.fetch, session: sess('uid-a', 'TA'), onSession: () => O.bump() });
    const p = O.pin(cloud), S = owned({ sessions: [{ at: T, ex: 'squat' }] });
    const run = pushAll(p.cloud, S, {}).then(r => ({ r }), e => ({ e }));
    await new Promise(r => setTimeout(r, 0));
    cloud.signOut();
    await srv.release(); const out = await run;
    ok('logout during sync: the sync stops as stale', out.e && O.isStale(out.e), out.e?.message || JSON.stringify(out.r));
    ok('…no request goes out after the sign-out', srv.sent.length === 1, srv.sent.length);
    ok('…and no new high-water mark is returned to save', !out.r);
  }
  // Account change while callbacks are pending: nothing of A's reaches B's account; A's reply is not applied for B.
  { const srv = fakeServer(), cloud = new Cloud({ url: 'https://x.test', anonKey: 'k', fetch: srv.fetch, session: sess('uid-a', 'TA'), onSession: () => O.bump() });
    const p = O.pin(cloud), S = owned({ sessions: [{ at: T, ex: 'squat' }], profile: { name: 'A', sex: 'male', heightCm: '', weeklyGoal: 4 } });
    const run = pushAll(p.cloud, S, {}).then(r => ({ r }), e => ({ e }));
    await new Promise(r => setTimeout(r, 0));
    cloud.signOut(); cloud.setSession(sess('uid-b', 'TB'));
    await srv.release(); const out = await run;
    ok('account change mid-sync: no request carries the new account\'s token', srv.sent.every(x => x.auth !== 'Bearer TB'), srv.sent.map(x => x.auth).join(','));
    ok('…the sync ends as stale', out.e && O.isStale(out.e));
    // A message fetch that answers after the change is never presented.
    const p2 = O.pin(cloud); cloud.signOut(); cloud.setSession(sess('uid-a', 'TA2'));
    let shown = null; const f = p2.cloud.unread().then(m => { shown = m; }, () => {}); await srv.release(); await f;
    ok('a fetch started for B and answered after a switch back to A is dropped', shown === null && srv.sent.at(-1)?.auth !== 'Bearer TA2');
  }
  // Same account signing out and back in: the old session's reply is still obsolete.
  { const srv = fakeServer(), cloud = new Cloud({ url: 'https://x.test', anonKey: 'k', fetch: srv.fetch, session: sess('uid-a', 'TA'), onSession: () => O.bump() });
    const p = O.pin(cloud); let got = null; const f = p.cloud.unread().then(m => { got = m; }, e => { got = e; });
    await new Promise(r => setTimeout(r, 0)); cloud.signOut(); cloud.setSession(sess('uid-a', 'TA3'));
    await srv.release(); await f;
    ok('sign-out and back in as the same person: the old session\'s answer is discarded', O.isStale(got), JSON.stringify(got));
    ok('…while a fresh pin for the new session works', O.pin(cloud).live());
  }
  // A token refresh keeps the same session (no false "stale").
  { const cloud = new Cloud({ url: 'https://x.test', anonKey: 'k', fetch: async () => ({ ok: true, status: 200, text: async () => '[]' }), session: sess('uid-a', 'TA'), onSession: s => O.bumpIfChanged?.(s) });
    const p = O.pin(cloud); cloud.setSession(sess('uid-a', 'TA-refreshed'));
    ok('a token refresh for the same account does not end the session', p.live());
  }
  ok('no account: nothing is live', !O.pin({ uid: null }).live());
  // Local deletion ends the session too.
  { const cloud = { uid: 'uid-a' }, p = O.pin(cloud); O.bump(); ok('"Delete all my data" (bump) makes running work stale', !p.live()); }
  // Offline records awaiting upload stay with their owner: a refused account sends nothing.
  { const S = owned({ sessions: [{ at: T, ex: 'squat' }], food: { log: [], prefs: {}, style: 'home', menuSubs: [{ id: 'm', status: 'pending', sent: false }] } });
    ok('offline records awaiting upload: another account is refused before any upload', O.check(S, 'uid-b') === 'other');
    ok('…and the owner can still upload them', O.check(S, 'uid-a') === 'ok');
  }
} else ok('pin exists (async work tied to its session)', false);

console.log(fail ? `owner-guard: ${fail} of ${pass + fail} FAILED` : `owner-guard: all ${pass} pass`); process.exit(fail ? 1 : 0);
