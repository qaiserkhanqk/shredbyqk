// Launch fixes, Team B, 26 Dec 2026: audit E09. Entries made before a sign-in never follow an account by themselves
// unless they were made in that same visit. Synthetic records and captured payloads only; nothing is sent.
// Run: TZ=Asia/Dubai node tests/lf-privacy-guest.test.mjs   (and TZ=Asia/Karachi)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
let now = new Date('2026-12-23T10:00:00').getTime(); Date.now = () => now;
const mem = new Map(); let full = false;
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); mem.set(k, String(v)); }, removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const [O, ST, { pushAll }] = await Promise.all(['owner', 'store', 'sync'].map(f => import(`../js/${f}.js`)));
let n = 0; const ok = (name, c, info = '') => { assert.ok(c, `${name} ${info && JSON.stringify(info)}`); n++; };
const meal = (id, at, kcal) => ({ id, at, meal: 'Breakfast', source: 'search', ref: { t: 'dish', i: 4 }, opts: { servings: 1 }, name: 'Synthetic meal', label: '1 plate', kcal, protein: 18, carbs: 50, fat: 14 });
const guest = at => ({ ...ST.blank(), profile: { ...ST.blank().profile, name: 'Synthetic Guest' }, food: { log: [meal('g1', at, 420)] }, sessions: [{ at, ex: 'bench', reps: 5, kg: 60 }], longevity: { bloods: [{ id: 'k', si: 4.2, unit: 'mmol/L', value: 4.2, at }] } });
/** What would leave the phone for this account: every payload of a real sync, as text. The guard is the app's own. */
async function sent(S, uid) {
  const out = [], put = (k, v) => out.push(JSON.stringify([k, v]));
  const cloud = new Proxy({ uid, signedIn: true, async upsert(t, rows) { put(t, rows); } }, { get: (t, k) => (k in t ? t[k] : k === 'then' ? undefined : async (...a) => { put(k, a); return []; }) });
  S.cloud = { ...(S.cloud || {}), coach: 'synthetic' };
  if (O.check(S, uid) === 'ok') { const w = console.warn; console.warn = () => {}; try { await pushAll(cloud, S); await pushAll(cloud, S); } finally { console.warn = w; } }
  return out.join('\n');
}
/* ---------- the same visit ---------- */
{ O._resetVisit(); const S = ST.blank(); await O.openVisit(S); Object.assign(S, guest(now + 60e3)); now += 600e3;
  ok('same visit: her entries come with her, no question', !O.earlierEntries(S) && O.claim(S, 'uid-new') === 'ok' && S.ownerUid === 'uid-new');
  ok('same visit: her meal is in her own sync', /"kcal":420/.test(await sent(S, 'uid-new'))); }
/* ---------- a later first sign-in ---------- */
const later = async () => { O._resetVisit(); const S = guest(now); now += 864e5; const S2 = JSON.parse(JSON.stringify(S)); await O.openVisit(S2); return S2; };
{ const S = await later();
  ok('later: not taken', O.claim(S, 'uid-b') === 'ask' && !S.ownerUid && O.check(S, 'uid-b') === 'ask');
  ok('later: nothing leaves the phone, first try or retry', (await sent(S, 'uid-b')) === '' && (await sent(S, 'uid-b')) === '');
  await O.openVisit(S); ok('still unanswered after a restart', O.claim(S, 'uid-b') === 'ask' && (await sent(S, 'uid-b')) === '');
  S.food.log.push(meal('x', now, 111)); ok('one new entry does not make the old ones hers', O.claim(S, 'uid-b') === 'ask');
  ok('her yes links them', O.claim(S, 'uid-b', { mine: true }) === 'ok' && /"kcal":420/.test(await sent(S, 'uid-b')));
  ok('and the next account is refused', O.claim(S, 'uid-c') === 'other' && O.claim(S, 'uid-c', { mine: true }) === 'other'); }
/* ---------- "No" ---------- */
{ mem.clear(); localStorage.setItem('shred_drafts_v1', '{"note":"half a synthetic note"}'); localStorage.setItem('qk_voice', 'x');
  const S = await later(); S.cloud = { session: { token: 'synthetic' } };
  ok('set aside', O.setAside(S, { now }) && O.asideCount() === 1);
  ok('the account starts empty and signed in', !O.hasData(S) && S.cloud.session.token === 'synthetic' && O.claim(S, 'uid-b') === 'ok' && S.ownerUid === 'uid-b');
  ok('typed drafts go with them, settings stay', localStorage.getItem('shred_drafts_v1') === null && localStorage.getItem('qk_voice') === 'x');
  S.food = { log: [meal('b1', now, 777)] }; const p = await sent(S, 'uid-b');
  ok('only the new account\'s own entries are sent', /777/.test(p) && !/420|Synthetic Guest|bench/.test(p));
  ok('never in her backup file', !JSON.stringify(O.exportOutside() || {}).includes('420'));
  const R = JSON.parse(JSON.stringify(S)); await O.openVisit(R); ok('the same after a restart', O.claim(R, 'uid-b') === 'ok' && !/420/.test(await sent(R, 'uid-b')) && O.asideCount() === 1);
  const back = O.bringBack(R, { merge: ST.merge3, base: ST.blank() });
  ok('her later yes adds them once, beside her own', back.food.log.map(m => m.kcal).sort().join() === '420,777' && back.ownerUid === 'uid-b' && back.profile.name === 'Synthetic Guest' && back.longevity.bloods.length === 1);
  ok('and they can be deleted', O.deleteAside() && O.asideCount() === 0); }
{ mem.clear(); const S = await later(), was = JSON.stringify(S); full = true; ok('no room: nothing changes and it says so', O.setAside(S) === false && JSON.stringify(S) === was); full = false; }
{ mem.clear(); const S = await later(), was = JSON.stringify(S); ok('photos or a Cycle record cannot be set aside: refused, unchanged', O.setAside(S, { held: ['shred_photos'] }) === false && O.setAside(S, { held: ['cycle'] }) === false && JSON.stringify(S) === was && O.asideCount() === 0); }
/* ---------- records kept outside S, and an empty phone ---------- */
{ O._resetVisit(); const S = ST.blank(); await O.openVisit(S, async () => ({ held: ['shred_photos'] })); ok('photos alone from before are asked about', O.claim(S, 'u', { held: ['shred_photos'] }) === 'ask');
  await O.openVisit(S, async () => { throw new Error('blocked'); }); ok('storage that cannot be read: asked', O.claim(S, 'u', { held: ['indexedDB'] }) === 'ask');
  await O.openVisit(S, async () => ({ held: [] })); ok('an empty phone is never asked about', O.claim(S, 'u') === 'ok'); }
/* ---------- the screen: asked before the code is checked ---------- */
{ const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), h = app.slice(app.indexOf("$('#clVerify').onclick"), app.indexOf("$('#clJoin').onclick"));
  ok('asked first, signed in after', h.indexOf('askEarlier(held)') > 0 && h.indexOf('askEarlier(held)') < h.indexOf('cloud.verify(') && /if \(earlier === 'later'\) return;/.test(h));
  ok('sync runs only for an owned phone', /owner\.check\(S, cloud\.uid, await ownerHeld\(\)\) !== 'ok'/.test(app));
  ok('the words are plain and name nobody', !/unlock|elevate|accurate/i.test(JSON.stringify(O.ASK_TEXT)) && /never sent/.test(O.ASK_TEXT.note)); }
console.log(`lf-privacy-guest: ${n} checks passed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
