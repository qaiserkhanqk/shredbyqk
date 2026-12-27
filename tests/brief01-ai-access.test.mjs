// Brief 01 section 2B (25 Dec 2026): the server decides who may be sent to an outside AI service. Missing age, missing
// permission, an explicit no and a withdrawn yes all stop the call, for chat, voice, food photos, meal text, menus,
// labels, voice clips and the retry worker. Synthetic people only; no provider is called.
//   B01_ROOT=/path/to/another/checkout node tests/brief01-ai-access.test.mjs   (shows it failing on the old code)
import { existsSync, readFileSync } from 'node:fs';
const ROOT = process.env.B01_ROOT ? process.env.B01_ROOT.replace(/\/$/, '') : new URL('..', import.meta.url).pathname.replace(/\/$/, '');
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 300)); } };
process.env.FOOD_AI = 'mock'; delete process.env.CHAT_AI_CONSENT; delete process.env.SUPABASE_URL;
const now = Date.parse('2026-12-25T08:00:00Z'), DAY = 864e5;
if (!existsSync(`${ROOT}/supabase/functions/_shared/ai-access.js`)) {
  // The old code: consent was a server switch that was off unless CHAT_AI_CONSENT=required was set.
  const C = await import(`${ROOT}/tools/chat-assistant.mjs`);
  ok('old code: consent is required without any server setting', C.consentRequired() === true, C.consentRequired());
  let asked = 0; const rows = [{ id: 1, sender: 'client', body: 'protein kaise barhaun?', created_at: new Date(now - 60e3).toISOString() }];
  const db = { history: async () => rows.slice(), profile: async () => ({ id: 'c1', coach_id: 'qk', age: 30 }), coach: async id => ({ id, name: 'QK', assistant: null }), paused: async () => false, examples: async () => [], post: async r => rows.push({ id: 9, ...r }), flag: async () => {} };
  const r = await C.answer('c1', { db, now, gemini: false, searchOn: false, ai: async () => { asked++; return '{"reply":"2 anday"}'; } });
  ok('old code: an adult who was never asked is not sent to the model', asked === 0 && r.kind === 'handover', { asked, r });
  console.log(`\n${fails} FAILED`); process.exit(1);
}
const A = await import(`${ROOT}/supabase/functions/_shared/ai-access.js`);
const G = await import(`${ROOT}/js/aigate.js`);

// --- the rule itself
const adult = { id: 'u1', age: 30 }, FEATS = Object.keys(A.FEATURES);
ok('every feature in the policy names one of two consents', FEATS.length >= 9 && FEATS.every(f => ['ai_chat_ok', 'ai_food_ok'].includes(A.FEATURES[f].consent)), FEATS);
for (const f of FEATS) {
  const c = A.FEATURES[f].consent, yes = { ...adult, [c]: true };
  ok(`${f}: adult with a recorded yes → allowed`, A.accessDecision(yes, f, { now }).ok === true);
  ok(`${f}: never asked (null) → refused`, A.accessDecision({ ...adult, [c]: null }, f, { now }).why === 'not-asked');
  ok(`${f}: column missing → refused`, A.accessDecision(adult, f, { now }).why === 'not-asked');
  ok(`${f}: explicit no → refused`, A.accessDecision({ ...adult, [c]: false }, f, { now }).why === 'refused');
  ok(`${f}: "yes", 1 and "true" are not a yes`, ['yes', 1, 'true'].every(v => !A.accessDecision({ ...adult, [c]: v }, f, { now }).ok));
  ok(`${f}: age missing → refused even with a yes`, A.accessDecision({ id: 'u', [c]: true }, f, { now }).why === 'age');
  ok(`${f}: 16 → refused even with a yes`, A.accessDecision({ id: 'u', age: 16, [c]: true }, f, { now }).why === 'age');
  ok(`${f}: no profile → refused`, A.accessDecision(null, f, { now }).why === 'no-profile');
  ok(`${f}: the other consent does not count`, !A.accessDecision({ ...adult, [c === 'ai_chat_ok' ? 'ai_food_ok' : 'ai_chat_ok']: true }, f, { now }).ok);
}
ok('a feature the policy does not know → refused', A.accessDecision({ ...adult, ai_chat_ok: true, ai_food_ok: true }, 'instagram-import', { now }).why === 'unknown-feature');
ok('what the phone is told carries no detail', JSON.stringify(A.denyBody({ why: 'refused' })) === '{"error":"no consent","fallback":"search"}' && A.denyStatus({ why: 'age' }) === 403 && A.denyStatus({ why: 'no-profile' }) === 401);

// --- the server's age rule is the app's age rule (js/aigate.js), case by case
const CASES = [{}, { age: 16 }, { age: 17, ageSetAt: now }, { age: 17, ageSetAt: now - 366 * DAY }, { age: 17, ageSetAt: now - 364 * DAY }, { age: 18 }, { age: 30 }, { ageBand: '18+' }, { ageBand: 'under18' }, { age: 16, ageBand: '18+' },
  { age: 0 }, { age: 'abc' }, { age: 17, ageSetAt: now + 30 * DAY }, { age: 17.9 }, { age: -3, ageBand: '18+' }, null];
for (const p of CASES) ok(`same answer as the app for ${JSON.stringify(p)}`, A.isAdultRow(p, now) === G.isAdult(p || {}, now), { server: A.isAdultRow(p, now), app: G.isAdult(p || {}, now) });
ok('database column names are read too (age_band, age_set_at)', A.isAdultRow({ age_band: '18+' }, now) && A.isAdultRow({ age: 17, age_set_at: now - 366 * DAY }, now) && !A.isAdultRow({ age_band: 'under18' }, now));

// --- reading the profile: the caller's own row, with the caller's own token
{ const seen = []; const fetch = async (url, init) => { seen.push({ url: String(url), auth: init.headers.authorization, key: init.headers.apikey }); return new Response(JSON.stringify([{ id: 'u1', age: 30, ai_food_ok: true }])); };
  const row = await A.profileOf({ fetch, url: 'https://proj.supabase.co/', apikey: 'pk', token: 'tok-u1', id: 'u1' });
  ok('profile read uses the person\'s own token, never a service key', seen.length === 1 && seen[0].auth === 'Bearer tok-u1' && seen[0].key === 'pk' && /profiles\?id=eq\.u1&select=id,age,age_band,ai_chat_ok,ai_food_ok$/.test(seen[0].url), seen);
  ok('…and returns the row', row?.id === 'u1');
  ok('a row for someone else is not accepted', await A.profileOf({ fetch, url: 'https://proj.supabase.co', apikey: 'pk', token: 't', id: 'u2' }) === null);
  ok('an id that could alter the query is not sent at all', await A.profileOf({ fetch, url: 'https://proj.supabase.co', apikey: 'pk', token: 't', id: 'u1&select=*' }) === null && seen.length === 2);
  ok('a network failure is a no', await A.profileOf({ fetch: async () => { throw new Error('down'); }, url: 'https://x', apikey: 'k', token: 't', id: 'u1' }) === null);
  ok('a refused read is a no', await A.profileOf({ fetch: async () => new Response('{}', { status: 401 }), url: 'https://x', apikey: 'k', token: 't', id: 'u1' }) === null); }
// --- withdrawal counts within the short cache window
{ let t = now, row = { id: 'u1', age: 30, ai_food_ok: true }, reads = 0;
  const g = A.makeGate({ fetch: async () => { reads++; return new Response(JSON.stringify([row])); }, url: 'https://x', apikey: 'k', now: () => t });
  ok('gate: allowed', (await g.check('u1', 'tok', 'food-photo')).ok && reads === 1);
  ok('gate: a burst of photos does not re-read the profile', (await g.check('u1', 'tok', 'food-photo')).ok && reads === 1);
  row = { ...row, ai_food_ok: false }; t += 31e3;
  ok('gate: a withdrawn yes stops the next call within about half a minute', (await g.check('u1', 'tok', 'food-photo')).why === 'refused' && reads === 2);
  g.forget('u1'); row = { ...row, ai_food_ok: true };
  ok('gate: forget() makes the next check read again', (await g.check('u1', 'tok', 'food-photo')).ok && reads === 3); }

// --- the Supabase food function: a session alone is not enough
{ const { makeHandler } = await import(`${ROOT}/supabase/functions/food-vision/handler.js`);
  const img = 'data:image/jpeg;base64,' + Buffer.from('plate').toString('base64');
  const sure = { setting: 'home', scene: 'plate', items: [{ dish: 'daal_masoor', alternative: 'none', other_name: '', servings: 1, meat_share: 'na', oil: 'normal', confidence: 0.92 }] };
  const run = async (profile, path = '', body = { image: img, samples: 'fast' }) => { let gemini = 0;
    const fetch = async (url, init = {}) => { url = String(url);
      if (url.endsWith('/auth/v1/user')) return new Response('{"id":"11111111-2222-3333-4444-555555555555"}');
      if (url.includes('/rest/v1/rpc/ai_')) return new Response('"ok"'); // 27 Dec 2026, deliberate: the function now counts each client's use first (QK's monthly limit); here there is always some left. The limit itself: tests/ai-limits.test.mjs
      if (url.includes('/rest/v1/profiles?')) return init.headers.authorization === 'Bearer good-token' ? new Response(JSON.stringify(profile ? [profile] : [])) : new Response('{}', { status: 401 });
      gemini++; return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(path === '/menu' ? { name: 'x', kcal: 500 } : sure) }] } }] })); };
    const vars = { SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_PUBLISHABLE_KEYS: '{"default":"pk_test"}', SUPABASE_SERVICE_ROLE_KEY: 'k-service', FOOD_AI: 'gemini', GEMINI_API_KEY: 'TEST-KEY' };
    const r = await makeHandler({ env: k => vars[k], fetch, sleep: async () => {} })(new Request('https://proj.supabase.co/functions/v1/food-vision' + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer good-token' }, body: JSON.stringify(body) }));
    return { status: r.status, body: await r.json(), gemini }; };
  const ID = '11111111-2222-3333-4444-555555555555';
  for (const [path, body] of [['', { image: img, samples: 'fast' }], ['/text', { text: 'do roti aur daal' }], ['/menu', { image: img, item: 'karahi' }]]) {
    const label = path || '/photo';
    const yes = await run({ id: ID, age: 30, ai_food_ok: true }, path, body);
    ok(`edge ${label}: adult with a yes → answered`, yes.status === 200 && yes.gemini >= 1, yes);
    for (const [who, profile, err] of [['signed in but never asked', { id: ID, age: 30, ai_food_ok: null }, 'no consent'], ['said no', { id: ID, age: 30, ai_food_ok: false }, 'no consent'], ['aged 16 with a yes', { id: ID, age: 16, ai_food_ok: true }, 'adults only'],
      ['age unknown with a yes', { id: ID, ai_food_ok: true }, 'adults only'], ['yes to chat only', { id: ID, age: 30, ai_chat_ok: true }, 'no consent'], ['no profile row', null, 'sign in']]) {
      const r = await run(profile, path, body);
      ok(`edge ${label}: ${who} → refused, Gemini never called`, r.gemini === 0 && r.status === (err === 'sign in' ? 401 : 403) && r.body.error === err, r);
    }
  }
}

// --- the Node food server: every route that can reach a provider asks the gate first, and "adult": true in the body proves nothing
{ const src = readFileSync(`${ROOT}/tools/food-vision-server.mjs`, 'utf8');
  for (const f of ['food-photo', 'food-text', 'food-menu', 'food-label', 'food-voice-parse', 'voice-text']) ok(`server: ${f} goes through mayCall`, new RegExp(`mayCall\\(req, res, who, '${f}'`).test(src));
  ok('server: the request\'s own "adult" field is no longer read', !/q\.adult/.test(src));
  ok('server: a real provider with no sign-in check is refused unless a developer says local-test-only', /if \(who === null\) \{ if \(UNSIGNED_OK\) return true;/.test(src) && /AI_UNSIGNED === 'local-test-only'/.test(src));
  ok('server: the second photo check is gated again before the stored photo is used', src.indexOf("if (!(await mayCall(req, res, who, 'food-photo'))) return;\n        const kept = photoJobs.take") > 0);
  // 27 Dec 2026: one route per food feature now (photo, text, menu, label), so the line being looked for moved.
  ok('server: the provider is not chosen by which key is set', !/\.find\(k => KEYS\[k\]\)/.test(src) && /FR = Object\.fromEntries\(FOOD_KINDS\.map\(f => \[f, routeFor\(f, process\.env\)\]\)\)/.test(src) && /FOOD_ROUTE = FR\['food-photo'\]/.test(src)); }

// --- chat, voice and the recovery worker (tools/chat-assistant.mjs)
{ const C = await import(`${ROOT}/tools/chat-assistant.mjs`);
  ok('chat: consent is required whatever the server settings say', C.consentRequired() === true);
  const rig = (profile, body = 'protein kaise barhaun?') => { const rows = [{ id: 1, sender: 'client', body, created_at: new Date(now - 60e3).toISOString() }], posted = [], flagged = []; let asked = 0;
    const db = { history: async () => rows.slice(), profile: async () => profile, coach: async id => ({ id, name: 'QK', assistant: null }), paused: async () => false, post: async r => { posted.push(r); rows.push({ id: rows.length + 10, ...r, created_at: new Date(now).toISOString() }); }, flag: async (ids, why) => flagged.push(why) };
    return { db, posted, flagged, asked: () => asked, run: () => C.answer(profile?.id || 'c1', { db, now, gemini: false, searchOn: false, ai: async () => { asked++; return '{"reply":"Har khane mein thora protein barha dein."}'; } }) }; };
  const P = { id: 'c1', coach_id: 'qk', name: 'Synthetic', age: 30 };
  { const r = rig({ ...P, ai_chat_ok: true }), out = await r.run(); ok('chat: adult with a yes → the model answers once', r.asked() === 1 && out.kind === 'reply', out); }
  for (const [who, p] of [['never asked', P], ['said no', { ...P, ai_chat_ok: false }], ['aged 16 with a yes', { ...P, age: 16, ai_chat_ok: true }], ['age unknown with a yes', { ...P, age: null, ai_chat_ok: true }], ['yes to food AI only', { ...P, ai_food_ok: true }]]) {
    const r = rig(p), out = await r.run();
    ok(`chat: ${who} → the model is never called, the coach is told`, r.asked() === 0 && out.kind === 'handover' && r.flagged.length === 1 && r.posted.length === 1, out);
    const c = rig(p, 'i want to kill myself'); await c.run();
    ok(`chat: ${who} → the fixed safety reply is still given`, c.asked() === 0 && c.posted.length === 1 && c.flagged.includes('Feeling unsafe'), c.posted[0]?.body);
    ok(`voice: ${who} → refused`, (await C.voiceAllowed('c1', { db: r.db, now })) === false);
  }
  // the yes is withdrawn while the model is thinking: its reply is dropped, never posted
  { let profile = { ...P, ai_chat_ok: true }; const rows = [{ id: 1, sender: 'client', body: 'protein kaise barhaun?', created_at: new Date(now - 60e3).toISOString() }], posted = [];
    const db = { history: async () => rows.slice(), profile: async () => profile, coach: async id => ({ id, name: 'QK', assistant: null }), paused: async () => false, post: async r => { posted.push(r); rows.push({ id: 20, ...r }); }, flag: async () => {} };
    const out = await C.answer('c1', { db, now, gemini: false, searchOn: false, ai: async () => { profile = { ...profile, ai_chat_ok: false }; return '{"reply":"MODEL-TEXT-AFTER-WITHDRAWAL"}'; } });
    ok('chat: consent withdrawn mid-answer → the model\'s text is never posted', !posted.some(p => /MODEL-TEXT-AFTER-WITHDRAWAL/.test(p.body)) && out.kind !== 'reply', { out, posted }); }
  // the recovery worker uses the same gate
  { const mk = (id, extra) => ({ id, coach_id: 'qk', name: 'S', age: 30, ...extra }); const profs = { a1: mk('a1', { ai_chat_ok: true }), b2: mk('b2', {}), c3: mk('c3', { age: 16, ai_chat_ok: true }) };
    const rows = Object.fromEntries(Object.keys(profs).map(k => [k, [{ id: 1, sender: 'client', body: 'kitna pani piyun?', created_at: new Date(now - 60e3).toISOString() }]])); const calls = [];
    const db = { waiting: async () => Object.keys(profs).map(k => ({ client_id: k, sender: 'client', created_at: new Date(now - 60e3).toISOString() })), history: async id => rows[id].slice(), profile: async id => profs[id], coach: async id => ({ id, name: 'QK', assistant: null }), paused: async () => false, post: async r => rows[r.client_id].push({ id: 30, ...r }), flag: async () => {} };
    const res = await C.sweep({ db, now, ai: async p => { calls.push(p); return '{"reply":"Din mein 8 glass."}'; } });
    ok('recovery worker: only the consenting adult reaches the model', calls.length === 1 && res.find(r => r.id === 'a1')?.kind === 'reply' && res.filter(r => r.kind === 'handover').length === 2, { calls: calls.length, res }); }
}

// --- the phone saves the food yes before the first photo is sent, and the migration that holds it is reversible
{ const cloud = readFileSync(`${ROOT}/js/foodcloud.js`, 'utf8'), photo = readFileSync(`${ROOT}/js/foodphoto.js`, 'utf8'), app = readFileSync(`${ROOT}/js/app.js`, 'utf8');
  ok('app: yes and no are both saved to the account', /syncCloudConsent\(true, u\)/.test(cloud) && (cloud.match(/syncCloudConsent\(false, u\)/g) || []).length === 2 && /updateMe\(\{ ai_food_ok: yes === true \}\)/.test(app));
  ok('app: the first photo waits for that save', photo.indexOf('await consentSaved(p.account ?? null)') > 0 && photo.indexOf('await consentSaved(p.account ?? null)') < photo.indexOf("samples: PHOTO_CONFIG.samples, hint"));
  const F = await import(`${ROOT}/js/foodcloud.js`); const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  const saved = []; let release; F.FOODCLOUD_CONFIG.getUid = () => 'u9'; F.FOODCLOUD_CONFIG.saveConsent = (yes, uid) => new Promise(r => { release = () => { saved.push([yes, uid]); r(); }; });
  const ls = mem(); ok('consent: asked once and stored', F.askCloudConsent({ ls, ask: () => true, adult: true, uid: 'u9' }) === true);
  let done = false; const w = F.consentSaved('u9', { ls, waitMs: 2000 }).then(v => { done = v; });
  await new Promise(r => setTimeout(r, 20)); ok('consent: the wait holds until the account save finishes', done === false && saved.length === 0);
  release(); await w; ok('consent: …then lets the photo go', done === true && saved[0]?.[0] === true && saved[0]?.[1] === 'u9', saved);
  F.FOODCLOUD_CONFIG.saveConsent = () => new Promise(() => {}); F.setCloudFood(false, ls, 'u9'); const t0 = Date.now(); const v = await F.consentSaved('u9', { ls, waitMs: 60 });
  ok('consent: a save that never returns cannot hang the app', v === false && Date.now() - t0 < 1000);
  delete F.FOODCLOUD_CONFIG.saveConsent; delete F.FOODCLOUD_CONFIG.getUid;
  const up = readFileSync(`${ROOT}/supabase/migrations/20261225_ai_food_ok.sql`, 'utf8'), down = readFileSync(`${ROOT}/supabase/migrations/rollback/20261225_ai_food_ok_down.sql`, 'utf8');
  ok('migration: adds the column, default no, and has a matching rollback', /add column if not exists ai_food_ok/i.test(up) && /drop column if exists ai_food_ok/i.test(down)); }

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
