// Account ownership, follow-up brief PHASE 1, last part (19 Dec 2026, branch claude/fu-pin). Async server work that
// ran outside syncNow did not check the account again: a sign-out, an account change or "Delete all my data" while it
// was running could still send data (with the next person's sign-in) or apply the old person's answer to the phone.
// Covered here, each with the real module and a fake server that holds a request until the test lets it go:
//   Performance Lab (screen load, club join, club test via the 3D server, deep capture uploads),
//   3D Lab server analysis (body scan upload), habits and programme from the coach, coach chat sends,
//   coach edits for correctives / bloods plan / today's decision (owner.during), the 3D Lab squad save.
// Skin, scalp, hair and rehab imaging never leave the phone (no upload code): checked in §9.
// Run: NODE_PATH=... TZ=Asia/Dubai node tests/owner-async.test.mjs   (and TZ=Asia/Karachi)
import fs from 'fs';
import * as O from '../js/owner.js';
import { Cloud } from '../js/sync.js';
import * as P from '../js/perflab.js';
import { SERVER3D_CONFIG } from '../js/server3d.js';
import { DEEP_CONFIG } from '../js/deep.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${String(got).slice(0, 240)}`}`); };
const tick = (n = 3) => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : setTimeout(f, 0)); setTimeout(f, 0); });
const until = async (cond, ms = 2000) => { const end = Date.now() + ms; while (!cond() && Date.now() < end) await new Promise(r => setTimeout(r, 5)); return cond(); };

/* ---------- A small fake page: any #id exists; innerHTML is kept as text ---------- */
const els = new Map();
function el(id) {
  if (els.has(id)) return els.get(id);
  const e = { id, innerHTML: '', textContent: '', value: '', checked: false, hidden: false, disabled: false, files: null, dataset: {}, style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, _on: {}, addEventListener(t, f) { (this._on[t] ||= []).push(f); }, removeEventListener() {}, setAttribute() {}, getAttribute: () => null,
    removeAttribute() {}, focus() {}, blur() {}, scrollIntoView() {}, appendChild() {}, remove() {}, closest: () => null, click() { this.onclick?.({ preventDefault() {} }); },
    querySelector: s => doc.querySelector(s), querySelectorAll: () => [] };
  els.set(id, e); return e;
}
const doc = { querySelector: s => (/^#[\w-]+$/.test(s) ? el(s.slice(1)) : null), getElementById: id => el(id), querySelectorAll: () => [], addEventListener() {}, removeEventListener() {},
  body: el('body'), documentElement: el('html'),
  createElement: tag => (tag === 'video' ? { set src(u) { setTimeout(() => this.onloadedmetadata?.(), 0); }, duration: 8, videoWidth: 640, videoHeight: 360 } : el('new-' + Math.random())) };
globalThis.document = doc; globalThis.addEventListener ||= () => {}; globalThis.scrollY ??= 0; globalThis.requestAnimationFrame ||= f => setTimeout(f, 0); globalThis.scrollingElement = { scrollHeight: 0 }; globalThis.innerHeight ??= 800;
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; }, key: i => Object.keys(mem)[i] ?? null, get length() { return Object.keys(mem).length; } };
URL.createObjectURL ||= () => 'blob:x'; URL.revokeObjectURL ||= () => {};
const reset = () => { for (const e of els.values()) { e.innerHTML = ''; e.value = ''; e.checked = false; e.files = null; e.onclick = null; e.hidden = false; } };

/* ---------- Fake servers ---------- */
// One log for every request any server sees: { url, method, auth, body }. `hold(re)`: matching requests wait for release().
const sent = []; let holdRe = null; const held = [];
const hold = re => { holdRe = re; };
const release = async () => { holdRe = null; while (held.length) { held.shift()(); await tick(); } };
const respond = (url, o, data, status = 200) => ({ ok: status < 300, status, headers: { get: () => null }, text: async () => (data == null ? '' : JSON.stringify(data)), json: async () => data, blob: async () => new Blob([]) });
let routes = () => null;
async function fakeFetch(url, o = {}) {
  url = String(url); const h = o.headers || {}, auth = h.Authorization || h.authorization || '';
  const rec = { url, method: o.method || 'GET', auth, body: typeof o.body === 'string' ? o.body : null, at: sent.length }; sent.push(rec);
  const answer = () => { const r = routes(url, o, auth); return respond(url, o, r?.data ?? [], r?.status ?? 200); };
  if (holdRe && holdRe.test(url)) return new Promise(res => held.push(() => res(answer())));
  return answer();
}
globalThis.fetch = fakeFetch;
const sess = (uid, tok) => ({ access_token: tok, refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: uid } });
const newCloud = () => new Cloud({ url: 'https://sb.test', anonKey: 'k', fetch: fakeFetch, session: sess('uid-a', 'TA'), onSession: s => O.bumpIfChanged(s) });
const switchToB = cloud => { cloud.signOut(); cloud.setSession(sess('uid-b', 'TB')); };
const sentAfter = (i, re = /./) => sent.slice(i).filter(r => re.test(r.url));
// Requests with B's sign-in, other than B's own screen being drawn afresh for B (a read of B's own rows).
const withB = (i, re = /./) => sentAfter(i, re).filter(r => r.auth === 'Bearer TB' && !(r.method === 'GET' && /eq\.uid-b|perf_releases|perf_waiting/.test(r.url) && !/perf_join|perf_tests/.test(r.url)));

/* ---------- 1. Performance Lab: screen, club join, club test, deep capture ---------- */
const adultRow = { id: 'ath-a', club_id: 'club-1', user_id: 'uid-a', name: 'A', birth_date: '1990-01-01', adult_consent_at: new Date(Date.now() - 864e5).toISOString(), adult_consent_version: P.CONSENT_VERSION };
const releaseA = { test_id: 't1', athlete_id: 'ath-a', club_id: 'club-1', at: new Date(Date.now() - 864e5).toISOString(), preset: 'squat', released_at: new Date().toISOString(),
  content: { presetName: 'PRIVATE-A-REPORT', findings: [], keyNumbers: [], retestAt: Date.now() + 30 * 864e5 } };
routes = (url, o, auth) => {
  if (/perf_athletes/.test(url)) return { data: auth === 'Bearer TA' ? [adultRow] : [] };
  if (/perf_releases/.test(url)) return { data: auth === 'Bearer TA' ? [releaseA] : [] };
  if (/perf_waiting/.test(url)) return { data: 0 };
  if (/s3d\.test.*\?/.test(url) && o.method === 'POST') return { data: { id: 'job1' } };
  if (/s3d\.test\/jobs?\//.test(url) || /s3d\.test.*job1/.test(url)) return { data: { status: 'done', result: { summary: { key: {} }, engine: 'x' } } };
  if (/deep\.test\/uploads$/.test(url)) return { data: { id: 'up1' } };
  if (/deep\.test\/uploads\/up1\?offset/.test(url)) return { data: { received: 64 } };
  if (/deep\.test\/jobs$/.test(url)) return { data: { id: 'dj1' } };
  if (/deep\.test\/jobs\/dj1/.test(url)) return { data: o.method === 'DELETE' ? null : { status: 'done', result: { summary: {}, engine: 'deep' } } };
  if (/coach_habits/.test(url)) return { data: [{ habits: [{ id: 'steps', kind: 'steps', target: 8000 }], note: 'for A', updated_at: new Date().toISOString() }] };
  if (/coach_programs/.test(url)) return { data: [{ program_id: 'gainsEngine', note: 'for A', assigned_at: new Date().toISOString(), accepted_at: null }] };
  if (/profiles\?id=eq/.test(url)) return { data: [{ id: 'x', coach_id: 'coach-a', role: 'client' }] };
  return null;
};
const PL = await import('../js/perflab-ui.js');
const toasts = [];
const plCtx = (cloud, S) => ({ S, persist() {}, toast: t => toasts.push(t), cloud: () => cloud });

// 1a. The screen's answer arrives after the account changed: A's report is never drawn or kept for B.
{ reset(); const cloud = newCloud(), S = { profile: {} }; PL.initPerfLab(plCtx(cloud, S));
  { reset(); const c0 = newCloud(), S0 = { profile: {} }; PL.initPerfLab(plCtx(c0, S0)); await PL.renderPerfLab();
    ok('control: with no account change, A sees the coach\'s report', /PRIVATE-A-REPORT/.test(el('perfRoot').innerHTML)); }
  reset(); PL.initPerfLab(plCtx(cloud, S));
  hold(/perf_releases|perf_waiting/); const r = PL.renderPerfLab(); await until(() => held.length > 0);
  switchToB(cloud); await release(); await r; await until(() => /Join the club|PRIVATE-A/.test(el('perfRoot').innerHTML));
  ok('Performance Lab: an answer for A that arrives after B signed in is not shown', !/PRIVATE-A-REPORT/.test(el('perfRoot').innerHTML), el('perfRoot').innerHTML.slice(0, 200));
  ok('…and nothing of A\'s report is kept on the phone for B', !(S.perflabCovers?.kinds || []).length);
}
// 1b. Joining a club with the screen drawn for A, after the account changed: nothing is sent for B.
{ reset(); const cloud = newCloud(), S = { profile: {} }; PL.initPerfLab(plCtx(cloud, S));
  routes.joinA = true; const old = routes; routes = (u, o, a) => (/perf_athletes/.test(u) ? { data: [] } : old(u, o, a));
  await PL.renderPerfLab(); routes = old;
  el('pfCode').value = 'CLUB1'; switchToB(cloud); const i = sent.length;
  await el('pfJoin').onclick?.(); await tick(5);
  ok('Performance Lab: "Join the club" pressed after an account change sends nothing', sentAfter(i, /perf_join_club/).length === 0, JSON.stringify(sentAfter(i).map(r => r.url)));
}
// 1c. A club test through the 3D server: B signs in while the server works on A's video.
{ reset(); Object.assign(SERVER3D_CONFIG, { feature: true, endpoint: 'https://s3d.test/body3d/jobs', pollMs: 5, timeoutMs: 5000 });
  const cloud = newCloud(), S = { profile: { heightCm: 180, weightKg: 80, age: 35 } }; PL.initPerfLab(plCtx(cloud, S));
  await PL.renderPerfLab();
  el('pfPreset').value = 'squat'; el('pfArm').value = 'R'; el('pfFile').files = [new Blob(['v'], { type: 'video/mp4' })];
  hold(/s3d\.test\/body3d\/jobs\/job1/); const i = sent.length;
  el('pfSend').onclick(); await until(() => held.length > 0);
  switchToB(cloud); const j = sent.length; await release(); await tick(20);
  ok('club test: the server\'s answer after an account change is not saved as a test', sentAfter(i, /perf_tests/).length === 0, JSON.stringify(sentAfter(i, /perf_tests/).map(r => r.auth)));
  ok('…no request carries B\'s sign-in (except drawing B\'s own screen afresh)', withB(i).length === 0, JSON.stringify(withB(i).map(r => r.url)));
  ok('…and the 3D server is not asked again after the change', sentAfter(j + 1, /s3d\.test/).length === 0, sentAfter(j + 1, /s3d\.test/).length);
  Object.assign(SERVER3D_CONFIG, { feature: false, endpoint: '' });
}
// 1d. Deep capture: B signs in while A's video is uploading. No more chunks, no job, nothing saved or remembered.
{ reset(); Object.assign(DEEP_CONFIG, { feature: true, endpoint: 'https://deep.test', pollMs: 5, timeoutMs: 5000 }); localStorage.setItem(DEEP_CONFIG.keyStorage, 'key');
  const cloud = newCloud(), S = { profile: { heightCm: 180, weightKg: 80, age: 35 }, deep: null }; PL.initPerfLab(plCtx(cloud, S));
  await PL.renderPerfLab();
  el('pfPreset').value = 'squat'; el('pfArm').value = 'R';
  el('dpA').files = [new Blob([new Uint8Array(64)], { type: 'video/mp4' })]; el('dpB').files = null; el('dpConsent').checked = true; el('dpKeep').checked = true; el('dpKeepDays').value = '30';
  hold(/deep\.test\/uploads\/up1\?offset/); const i = sent.length;
  el('dpSend').onclick(); await until(() => held.length > 0, 4000);
  ok('deep capture: the upload was under way when the account changed', held.length > 0, held.length);
  switchToB(cloud); const j = sent.length; await release(); await tick(20);
  ok('deep capture: no deep-analysis job is started after the account change', sentAfter(i, /deep\.test\/jobs$/).length === 0, JSON.stringify(sentAfter(i).map(r => r.method + ' ' + r.url)));
  ok('…nothing more goes to the deep server after the change', sentAfter(j + 1, /deep\.test/).length === 0, JSON.stringify(sentAfter(j + 1, /deep\.test/).map(r => r.url)));
  ok('…no club test is saved, and nothing with B\'s sign-in', sentAfter(i, /perf_tests/).length === 0 && withB(i).length === 0);
  ok('…and A\'s kept-video list is not written', !(S.deep?.kept || []).length, JSON.stringify(S.deep));
  Object.assign(DEEP_CONFIG, { feature: false });
}

/* ---------- 2. 3D Lab server analysis (body scan video): result after an account change ---------- */
{ reset(); Object.assign(SERVER3D_CONFIG, { feature: true, endpoint: 'https://s3d.test/body3d/jobs', pollMs: 5, timeoutMs: 5000 });
  const U = await import('../js/server3d-ui.js');
  const cloud = newCloud(), S = { profile: { age: 35, heightCm: 180 }, labServer3d: null, lab: [] };
  const ctx = { S, persist() {}, cloud: () => cloud };
  const { consentOn } = await import('../js/server3d.js'); S.labServer3d = consentOn();
  hold(/s3d\.test\/body3d\/jobs\/job1/); const i = sent.length;
  U.offerServer3D(ctx, { file: new Blob(['v'], { type: 'video/mp4' }), preset: 'squat', heightCm: 180, auto: true });
  await until(() => held.length > 0);
  switchToB(cloud); const j = sent.length; await release(); await tick(20);
  ok('3D Lab: a server result for A is not added to the phone\'s lab history after an account change', S.lab.length === 0, S.lab.length);
  ok('…and the server is not asked again after the change', sentAfter(j + 1, /s3d\.test/).length === 0, sentAfter(j + 1, /s3d\.test/).length);
  ok('…nothing carries B\'s sign-in', withB(i).length === 0);
  Object.assign(SERVER3D_CONFIG, { feature: false, endpoint: '' });
}

/* ---------- 3. Habits and programme set by the coach ---------- */
{ reset(); const Hb = await import('../js/habits-ui.js');
  { const c0 = newCloud(), S0 = { cloud: { coach: 'QK' }, habits: null }; Hb.initHabits({ S: S0, persist() {}, toast() {}, cloud: () => c0 }); await Hb.refresh();
    ok('control: with no account change, the coach\'s habits are applied', S0.habits?.list?.length === 1, JSON.stringify(S0.habits)); }
  const cloud = newCloud(), S = { cloud: { coach: 'QK' }, habits: null }; Hb.initHabits({ S, persist() {}, toast: t => toasts.push(t), cloud: () => cloud });
  hold(/coach_habits/); const r = Hb.refresh(); await tick(); switchToB(cloud); await release(); await r;
  ok('habits: A\'s coach habits answered after B signed in are not applied', !S.habits?.list?.length, JSON.stringify(S.habits));
}
{ reset(); const As = await import('../js/assign-ui.js'); let started = null;
  const cloud = newCloud(), S = { cloud: { coach: 'QK' }, program: null }; As.initAssign({ S, persist() {}, toast() {}, cloud: () => cloud, start: id => { started = id; } });
  hold(/coach_programs/); const r = As.refresh(); await tick(); switchToB(cloud); await release(); await r;
  ok('programme: A\'s assigned programme answered after B signed in is not offered', !/QK set your programme/.test(el('assignCard').innerHTML), el('assignCard').innerHTML.slice(0, 120));
  // The card drawn for A, then B signs in and taps "Start it": nothing starts and nothing is accepted for B.
  const c2 = newCloud(); As.initAssign({ S: { cloud: { coach: 'QK' }, program: null }, persist() {}, toast() {}, cloud: () => c2, start: id => { started = id; } });
  await As.refresh(); const shown = /QK set your programme/.test(el('assignCard').innerHTML);
  switchToB(c2); const i = sent.length;
  for (const f of el('assignCard')._on.click || []) await f({ target: { closest: s => (s === '[data-asgo]' ? {} : null) } }); await tick(5);
  ok('programme card drawn for A', shown);
  ok('…"Start it" after an account change starts nothing and accepts nothing for B', started === null && withB(i, /accept_program/).length === 0, JSON.stringify({ started, b: withB(i).map(r => r.url) }));
}

/* ---------- 4. Coach chat: a message typed by A is never sent with B's sign-in ---------- */
{ reset(); const C = await import('../js/chatui.js');
  const cloud = newCloud(), S = { cloud: { coach: 'QK' }, profile: { age: 35 }, chatUnread: 0 };
  try { C.initChat({ cloud, S, persist() {}, toast: t => toasts.push(t), go() {}, assistCtx: () => ({}), coachCtx: () => ({}) }); } catch (e) { console.log('  (initChat:', e.message, ')'); }
  { const i0 = sent.length; el('chatText').value = 'Hello coach'; await el('chatForm').onsubmit?.({ preventDefault() {} }); await tick(5);
    ok('control: with no account change, the message is sent', sentAfter(i0, /\/chats/).some(r => r.method === 'POST' && r.auth === 'Bearer TA'), JSON.stringify(sentAfter(i0).map(r => r.method + ' ' + r.url))); delete S.cloud.coachId; }
  hold(/profiles\?id=eq/); const i = sent.length;
  el('chatText').value = 'Private note from A about my knee';
  const s = el('chatForm').onsubmit?.({ preventDefault() {} }); await until(() => held.length > 0);
  switchToB(cloud); await release(); await s; await tick(5);
  ok('chat: A\'s message is not sent after B signed in', sentAfter(i, /\/chats/).filter(r => r.method === 'POST').length === 0, JSON.stringify(sentAfter(i, /\/chats/).map(r => r.auth)));
  ok('…and A\'s coach id is not stored for B', !S.cloud.coachId, S.cloud.coachId);
}

/* ---------- 5. owner.during: coach edits for correctives, bloods plan and today's decision ---------- */
if (typeof O.during === 'function') {
  { const cloud = newCloud(); hold(/coach_correctives/); const r = O.during(cloud, c => c.coachCorrectives()); await tick(); switchToB(cloud); await release();
    ok('during(): an answer that arrives after an account change resolves to nothing', (await r) === undefined); }
  { const cloud = newCloud(); const r = await O.during(cloud, c => c.coachHabits()); ok('during(): the same session gets its answer', Array.isArray(r?.habits) || r?.habits !== undefined, JSON.stringify(r)); }
  { const cloud = newCloud(); hold(/coach_brain/); const r = O.during(cloud, c => c.coachBrain()); await tick(); O.bump(); await release();
    ok('during(): "Delete all my data" while waiting drops the answer', (await r) === undefined); }
  { const cloud = newCloud(); switchToB(cloud); const p = O.pin(cloud); cloud.signOut(); const i = sent.length;
    const r = await O.during(cloud, c => c.coachBloodPlan()); ok('during(): nothing is sent when nobody is signed in', r === undefined && sent.length === i); void p; }
} else ok('owner.during exists', false);
const src = f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
for (const [f, m] of [['weaklinks-ui.js', 'coachCorrectives'], ['bloodsplan-ui.js', 'coachBloodPlan'], ['brain-today-ui.js', 'coachBrain']])
  ok(`${f}: the coach's ${m} is fetched through owner.during (answer dropped after an account change)`, new RegExp(`during\\([^)]*\\)?[^;]*${m}`).test(src(f)), (src(f).match(new RegExp(`.{0,80}${m}\\(\\).{0,20}`)) || [''])[0]);
ok('lab-ui.js: the squad save goes through the session the squad was loaded in', /squadPin|OWN\.pin|owner\.pin/.test(src('lab-ui.js')) && !/ctx\.cloud\(\)\.saveLabTest/.test(src('lab-ui.js')));
ok('app.js: push sign-up after joining a coach uses the pinned client', /enablePush\(pj\.cloud\)/.test(src('app.js')));

/* ---------- 6. Stale errors are never retried or swallowed by the upload and polling loops ---------- */
{ const { uploadResumable } = await import('../js/deep-upload.js'); let puts = 0;
  const stale = Object.assign(new Error('stale'), { stale: true });
  const transport = { create: async () => ({ id: 'u' }), status: async () => ({ received: 0 }), put: async () => { puts++; throw stale; }, remove: async () => {} };
  const out = await uploadResumable(new Blob([new Uint8Array(10)]), { transport, sha256: 'x', sleep: async () => {}, waitOnline: async () => {} }).then(() => null, e => e);
  ok('deep upload: a stale error stops the upload at once (no retries)', O.isStale(out) && puts === 1, `${out?.message} after ${puts} tries`); }
{ const { pollJob } = await import('../js/server3d.js'); let n = 0; const stale = Object.assign(new Error('stale'), { stale: true });
  const out = await pollJob('j', { config: { endpoint: 'https://s3d.test/x', timeoutMs: 1e5, pollMs: 0, getToken: () => null }, fetchFn: async () => { n++; throw stale; }, sleep: async () => {} }).then(() => null, e => e);
  ok('3D server polling: a stale error ends it at once', O.isStale(out) && n === 1, `${out?.message} after ${n}`); }
{ const { waitJob } = await import('../js/deep.js'); let n = 0; const stale = Object.assign(new Error('stale'), { stale: true });
  const out = await waitJob('j', { config: { endpoint: 'https://deep.test', timeoutMs: 1e5, pollMs: 0 }, key: 'k', fetchFn: async () => { n++; throw stale; }, sleep: async () => {} }).then(() => null, e => e);
  ok('deep polling: a stale error ends it at once (no clean-up request with the new sign-in)', O.isStale(out) && n === 1, `${out?.message} after ${n}`); }

/* ---------- 7. pin(): anonymous work and guarded fetch ---------- */
{ const c = { uid: null }; const p = O.pin(c, { anon: true }); ok('anon pin: live while nobody signs in', p.live());
  c.uid = 'uid-a'; O.bumpIfChanged({ user: { id: 'uid-a' } }); ok('anon pin: a sign-in makes it stale', !p.live());
  const q = O.pin({ uid: null }); ok('a normal pin is never live without an account (unchanged)', !q.live()); }
{ const cloud = newCloud(), p = O.pin(cloud), f = p.fetch(fakeFetch); const i = sent.length; switchToB(cloud);
  const out = await f('https://deep.test/x').then(() => null, e => e); ok('pin().fetch: nothing is sent after an account change', O.isStale(out) && sent.length === i); }

/* ---------- 9. Skin, scalp, hair and rehab imaging stay on the phone ---------- */
{ const files = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => /^(skin|hair|scalp|rehab-imag|beauty|bodyscan|bioscan)/.test(f) && f.endsWith('.js'));
  const beauty = fs.readdirSync(new URL('../js/beauty/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => 'beauty/' + f);
  const net = [...files, ...beauty].filter(f => /\bfetch\(|XMLHttpRequest|sendBeacon|\.req\(|\.upsert\(|submitJob|uploadResumable/.test(src(f).replaceAll("fetch('data/skin-products.json')", ''))); // 30 Dec 2026: this one read of the app's own product list; it sends nothing
  ok(`skin, scalp, hair, body and imaging records have no upload path of their own (${files.length + beauty.length} files)`, net.length === 0, net.join(', ')); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
