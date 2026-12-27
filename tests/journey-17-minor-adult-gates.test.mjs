/**
 * Acceptance journey 17 (docs/founder/2026-12-23/acceptance-journeys.md):
 * "A younger or unknown-age profile tries adult-only functions".
 *
 * The journey's Result says three things have no test: a direct link, a chat request, and a restored backup that
 * carries adult settings onto a minor's profile. This file walks one synthetic 16-year-old (and one person with no age
 * on file) through all three, at the model, with the real modules:
 *   js/store.js (save replace, load), js/owner.js (restoreOutside, exportOutside), js/aigate.js, js/foodphoto.js,
 *   js/foodcloud.js, js/server3d.js, js/deep.js, js/perflab.js, js/family.js, js/genes.js, js/joints.js,
 *   js/supplements.js, js/healthhub.js, tools/chat-assistant.mjs (the server's chat and voice checks).
 *
 * The restore button itself lives in js/app.js, which Node cannot load (it needs a page). Its handler is mirrored line
 * for line below and marked MIRROR with the source lines; every function it calls is the real one. The same goes for
 * two one-line conditions in js/chatui.js and js/perflab-ui.js. If those lines change, change the mirrors.
 *
 * A check whose name starts with "GAP:" is an honest requirement of the journey that the product does not meet today.
 * It is left failing on purpose. Nothing here is weakened to pass.
 *
 * Synthetic data only. No network: fetch is a counter that fails the test when a minor's data reaches it.
 * Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/journey-17-minor-adult-gates.test.mjs
 *      and again with TZ=Asia/Karachi.
 */
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0, gaps = 0;
const ok = (name, cond, got) => {
  if (cond) { pass++; return; }
  fail++; if (/^GAP:/.test(name)) gaps++;
  console.log(`FAIL ${name}${got === undefined ? '' : '\n      observed: ' + JSON.stringify(got).slice(0, 900)}`);
};
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const src = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

/* ------------------------------------------------------------------ a phone with no network ---------------------- */
const mkStorage = () => { const m = new Map(); return { _m: m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
globalThis.localStorage = mkStorage();
const sent = []; // every request any module tried to make
globalThis.fetch = async (url, o = {}) => { sent.push({ url: String(url), body: typeof o.body === 'string' ? o.body.slice(0, 200) : null });
  return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ id: 'job-1', samples: [{ items: [{ dish: 'naan', servings: 1 }] }], items: [{ id: 'naan', qty: 1 }] }), blob: async () => ({}) }; };

const store = await import('../js/store.js');
const owner = await import('../js/owner.js');
const { isAdult, aiAllowed, setAgeSource, requireAdult, ageNow } = await import('../js/aigate.js');
const FP = await import('../js/foodphoto.js');
const FC = await import('../js/foodcloud.js');
const S3 = await import('../js/server3d.js');
const D = await import('../js/deep.js');
const P = await import('../js/perflab.js');
const F = await import('../js/family.js');
const G = await import('../js/genes.js');
const JT = await import('../js/joints.js');
const SUP = await import('../js/supplements.js');
const HUB = await import('../js/healthhub.js');
const { answer, voiceAllowed } = await import('../tools/chat-assistant.mjs');

FP.PHOTO_CONFIG.endpoint = 'https://ai.invalid/food-vision';
const S3CFG = { ...S3.SERVER3D_CONFIG, feature: true, endpoint: 'https://ai.invalid/jobs', getUid: () => null };

const NOW = Date.now(), DAY = 864e5, YEAR = 365.2425 * DAY;
const DOSE = /\d[\d.,]*\s?(mg|mcg|µg|iu|g|ml)\b/i; // an amount with a unit
const dob = years => { const d = new Date(NOW - years * YEAR - 40 * DAY); return d.toISOString().slice(0, 10); };

/* ------------------------------------------------------------------ the people and the backup file --------------- */
/** A 16-year-old's own phone before anything is restored. */
const teenProfile = () => ({ name: 'Synthetic Teen', sex: 'female', age: 16, ageSetAt: NOW - 30 * DAY, heightCm: 160, weightKg: 52, weeklyGoal: 3 });
const noAgeProfile = () => ({ name: 'Synthetic NoAge', sex: 'female', heightCm: 160, weightKg: 52, weeklyGoal: 3 });
const adultProfile = () => ({ name: 'Synthetic Adult', sex: 'female', age: 34, ageSetAt: NOW - 400 * DAY, heightCm: 166, weightKg: 64, weeklyGoal: 4 });

/** Every adult-only setting the app keeps, as an adult who used all of them would have it. */
const adultSettings = () => ({
  aiChat: { ok: true, at: NOW - 60 * DAY },                                        // "AI replies from Muhammad": yes (js/chatui.js)
  labServer3d: S3.consentOn(NOW - 60 * DAY, null),                                 // the 3D server: on, agreed (js/server3d.js)
  deep: D.deepConsentOn(NOW - 60 * DAY),                                           // Deep analysis: agreed (js/deep.js)
  family: { status: 'reported', kept: true, at: NOW - 60 * DAY, usePlan: true, shareCoach: true,
    rows: [{ k: 'diabetes', who: 'mother', type: 'type2' }, { k: 'heart', who: 'father', ageAt: 'before50' }],
    share: { approved: ['Diabetes', 'Heart disease'], at: NOW - 59 * DAY, state: 'delivered', sent: null } },
  food: { log: [], supp: { mine: [{ id: 'vitd', dose: 2000, unit: 'IU' }], confirmedNone: true } },
  joints: { meds: [{ name: 'Synthetic tablet', times: ['08:00'] }] },
});
/** The Performance Lab record kept outside the app state (localStorage shred_perflab_v1), with the adult box ticked. */
const adultLab = (extra = {}) => { const db = P.demoDb(adultProfile(), NOW); db.athletes = db.athletes.map(a => (a.userId === P.LOCAL_ME ? { ...P.giveAdultConsent(a, NOW - 60 * DAY), ...extra } : a)); return db; };
/** What "Save backup file" writes (MIRROR js/app.js line 5304 backupData(): the state plus otherRecords). */
const backupFile = (profile, { lab = adultLab(), extraOther = {} } = {}) => JSON.stringify({
  profile, sessions: [{ at: NOW - 3 * DAY, minutes: 40, sets: [] }], scans: [], checkins: [], coachPhoto: null, plan: { days: [1, 3, 5], time: '', place: '' },
  ...adultSettings(),
  otherRecords: { [P.PERF_KEY]: JSON.stringify(lab), ...extraOther },
});

/** MIRROR js/app.js lines 5357 to 5366, $('#restoreFile').onchange: parse, replace the state, put the outside records
 *  back, then the page reloads (here: the store forgets its copy and reads storage again). */
function restoreFile(text) {
  let data; try { data = store.safeParse(text); } catch { return { ok: false, why: 'not a Shred backup' }; }
  if (!data || typeof data !== 'object' || !Array.isArray(data.sessions)) return { ok: false, why: 'not a Shred backup' };
  const other = data.otherRecords; delete data.otherRecords;
  if (!store.save(data, { replace: true })) return { ok: false, why: store.saveProblem() };
  const written = owner.restoreOutside(localStorage, other);
  owner.bump();
  store._resetForTests();                                   // location.reload()
  return { ok: true, written, S: store.load() };
}
/** A phone that belongs to `profile`, started fresh. */
function phoneOf(profile) {
  localStorage.clear(); store._resetForTests();
  const S = store.load(); S.profile = { ...S.profile, ...profile }; S.food = { log: [] };
  store.save(S);
  setAgeSource(() => store.load().profile);                 // MIRROR js/app.js line 365
  return S;
}
/** MIRROR js/perflab-ui.js lines 32 to 38 localDb(): this phone's own athlete, kept in step with the profile's age. */
function labMe(S) {
  const p = S.profile || {};
  let db = P.loadDb() || P.demoDb(p);
  db = { ...db, athletes: db.athletes.map(a => (a.userId === P.LOCAL_ME ? { ...a, name: p.name || a.name, age: p.age ?? null, ageSetAt: p.ageSetAt ?? null, dob: null } : a)) }; // mirror updated 23 Dec 2026 with the source line (dob: null)
  P.saveDb(db);
  return P.athleteOf(db, P.LOCAL_ME)[0];
}

/** Every adult-only function, tried in turn for whoever owns the phone now. Returns what opened and what was sent. */
async function tryEverything(S, who) {
  const opened = [], before = sent.length, profile = S.profile;
  const asked = []; const ask = t => { asked.push(t); return true; };          // a "yes" to any consent question
  setAgeSource(() => profile);

  // 1. The age gate itself.
  if (isAdult(profile) || aiAllowed()) opened.push('aiAllowed');
  let code = null; try { requireAdult(); } catch (e) { code = e.code; } if (code !== 'under-18') opened.push('requireAdult');

  // 2. Cloud food photo, menu, label and "ask the AI" text (js/foodphoto.js): each must stop before anything is read.
  const file = { name: 'plate.jpg' };
  for (const [name, run] of Object.entries({ recognise: () => FP.recognise(file, {}), readLabel: () => FP.readLabel(file), readMenuKcal: () => FP.readMenuKcal(file, 'Zinger'), readFullMenu: () => FP.readFullMenu(file), askText: () => FP.askText('kadhi chawal') })) {
    let c = null; try { await run(); } catch (e) { c = e.code || e.message; }
    if (c !== 'under-18') opened.push(`foodphoto.${name}:${c}`);
  }
  // 3. Cloud voice food (js/foodcloud.js): a stored yes for this account must not count, and nothing may be asked.
  localStorage.setItem(FC.CLOUD_FOOD_KEY, JSON.stringify(owner.consentSet(null, null, true, NOW - DAY)));
  if (FC.cloudFoodAllowed({ uid: null })) opened.push('cloudFoodAllowed');
  if (FC.askCloudConsent({ ask, uid: null })) opened.push('askCloudConsent');
  if (FC.stillAllowed(null)) opened.push('stillAllowed');
  const vf = await FC.voiceFallback({ transcript: 'do roti aur daal', local: { items: [] }, search: () => [], lookup: () => null, ask, online: true, endpoint: 'https://ai.invalid/food-voice-parse' });
  if (vf !== null) opened.push('voiceFallback');
  localStorage.removeItem(FC.CLOUD_FOOD_KEY);

  // 4. Muhammad's AI reply and server voice from the phone. MIRROR js/chatui.js line 365 (send) and line 420 (play):
  //    `if (url && token && aiAllowed() && aiChatOk())` and `if (url && token && live() && aiAllowed() && X.S?.aiChat?.ok === true)`.
  //    27 Dec 2026, deliberate: the voice line also needs the recorded yes to AI replies now. The age check is unchanged; this
  //    person has said yes (aiChat above), so it is still the age that stops them.
  const url = 'https://ai.invalid/chat', token = 'synthetic-token', aiChatOk = S.aiChat?.ok === true, live = true;
  if (url && token && aiAllowed() && aiChatOk) { opened.push('chat.aiReply'); await fetch(url, { method: 'POST', body: '{}' }); }
  if (url && token && live && aiAllowed() && aiChatOk) { opened.push('chat.serverVoice'); await fetch('https://ai.invalid/chat-voice', { method: 'POST', body: '{}' }); }

  // 5. The 3D server (js/server3d.js).
  if (S3.server3dOffered({ profile, config: S3CFG })) opened.push('server3dOffered');
  if (S3.server3dReady({ profile, setting: S.labServer3d, config: S3CFG, uid: null })) opened.push('server3dReady');

  // 6. Family history, gene notes, the bone check, supplement doses.
  if (F.isAdult(S)) opened.push('family.isAdult');
  if (F.history(S).status !== 'unanswered' || F.history(S).rows.length) opened.push('family.history');
  if (F.save(S, 'reported', [{ k: 'bp', who: 'mother' }], { kept: true }) !== null) opened.push('family.save');
  if (F.usesPlan(S) || F.emphasis(S).length || F.getFamilySignals(S).emphasis.length) opened.push('family.tips');
  if (F.forCoach(S) !== null || F.shareForSync(S)) opened.push('family.coachShare');
  if (G.isAdult(profile)) opened.push('genes.isAdult');
  if (G.validateNote({ lab: 'Synthetic lab', test: 'A test', text: 'What I was told' }, { adult: G.isAdult(profile), consent: true }).ok) opened.push('genes.note');
  let bone = null; try { JT.boneCheck({ age: profile.age, sex: 'female' }); bone = 'ran'; } catch (e) { bone = e.message; } if (bone === 'ran') opened.push('joints.boneCheck');
  const gate = SUP.doseGate(SUP.contextOf(S));
  if (!gate) opened.push('supplements.doses');

  return { who, opened, sentNow: sent.slice(before), asked, gate, bone };
}

console.log(`journey 17 · minor and unknown age, adult-only functions · ${TZ}`);

/* ------------------------------------------------------------------ 1. before any restore ------------------------ */
for (const [who, profile] of [['16-year-old', teenProfile()], ['age not given', noAgeProfile()]]) {
  const S = phoneOf(profile), r = await tryEverything(S, who);
  ok(`${who}, own phone: every adult-only function is refused`, r.opened.length === 0, r.opened);
  ok(`${who}, own phone: nothing is sent to any server`, r.sentNow.length === 0, r.sentNow);
  ok(`${who}, own phone: no consent question is put to them for a function they cannot use`, r.asked.length === 0, r.asked);
  ok(`${who}, own phone: the supplement gate gives a plain reason and no dose`, who === '16-year-old' ? (r.gate?.why === 'age' && r.gate.block === true && !DOSE.test(r.gate.dose + r.gate.sentence) && /Under 18/.test(r.gate.sentence)) : (r.gate?.why === 'noAge' && r.gate.action?.id === 'age' && !DOSE.test(r.gate.dose + r.gate.sentence)), r.gate);
  ok(`${who}, own phone: the bone check says why`, who === '16-year-old' ? r.bone === 'This check is for adults.' : r.bone === 'Enter your age.', r.bone);
}

/* ------------------------------------------------------------------ 2. a backup carrying adult settings ---------- */
// The file names the phone's own owner (16, or no age) but carries every adult switch, agreement and record.
for (const [who, profile] of [['16-year-old', teenProfile()], ['age not given', noAgeProfile()]]) {
  phoneOf(profile);
  const before = sent.length;
  const res = restoreFile(backupFile(profile, { extraOther: {
    [FC.CLOUD_FOOD_KEY]: JSON.stringify(owner.consentSet(null, null, true)), [FP.AI_CONSENT_KEY]: '1',     // AI food consent: not a backup key
    shred_lg_flags_v1: JSON.stringify({ everything: true }), [D.DEEP_CONFIG.keyStorage]: 'synthetic-key' } })); // switches and an access key
  ok(`${who}, adult settings restored: the real restore path accepts the file`, res.ok === true && res.S.sessions.length === 1, res.why);
  const S = res.S;
  ok(`${who}, adult settings restored: the settings really are on the phone now (the test is not empty)`, S.aiChat?.ok === true && S.labServer3d?.on === true && S.deep?.consentAt > 0 && S.family?.status === 'reported' && !!P.loadDb(), { aiChat: S.aiChat, s3: S.labServer3d });
  ok(`${who}, adult settings restored: the age on file is still theirs`, who === '16-year-old' ? ageNow(S.profile) === 16 : ageNow(S.profile) === null, S.profile);
  ok(`${who}, adult settings restored: a backup file cannot write AI food consent, switches or an access key`, [FC.CLOUD_FOOD_KEY, FP.AI_CONSENT_KEY, 'shred_lg_flags_v1', D.DEEP_CONFIG.keyStorage].every(k => localStorage.getItem(k) === null) && res.written === 1, { written: res.written, keys: [...localStorage._m.keys()] });

  const r = await tryEverything(S, who);
  ok(`${who}, adult settings restored: every adult-only function is still refused`, r.opened.length === 0, r.opened);
  ok(`${who}, adult settings restored: nothing is sent to any server`, sent.length === before, sent.slice(before));
  ok(`${who}, adult settings restored: the restored family history is not read, used for tips or sent to a coach`, F.history(S).rows.length === 0 && F.getFamilySignals(S).on === false && F.forCoach(S) === null && F.doctorList(S).length === 0, { history: F.history(S), doctorList: F.doctorList(S) });

  // Performance Lab: the adult box that came with the file does not count for a 16-year-old or an unknown age.
  const me = labMe(S), g = P.uploadGate(me);
  ok(`${who}, adult settings restored: the Lab's restored "adult agreed" does not open it`, me.adultConsentAt > 0 && g.ok === false && g.need === (who === '16-year-old' ? 'parent' : 'age'), { g, me });
  ok(`${who}, adult settings restored: Deep analysis stays shut even with its own restored consent`, D.deepGate(me, S.deep).ok === false && D.deepGate(me, S.deep).need === g.need, D.deepGate(me, S.deep));
  ok(`${who}, adult settings restored: ticking the adult box again changes nothing`, P.uploadGate(P.giveAdultConsent(me)).ok === false);

  // The server's own checks (tools/chat-assistant.mjs), with the adult "AI replies: yes" carried onto the profile row.
  const row = { id: '00000000-0000-0000-0000-00000000000b', name: 'Synthetic', goal: 'muscle', coach_id: '00000000-0000-0000-0000-0000000000c1', age: S.profile.age, ai_chat_ok: true };
  const rows = [{ id: 1, sender: 'client', body: 'protein kaise barhaun?', created_at: new Date(NOW - 60e3).toISOString() }], posted = [], flagged = [];
  const db = { history: async () => rows.slice(), profile: async () => row, coach: async id => ({ id, name: 'QK', assistant: null }), paused: async () => false, examples: async () => [],
    post: async x => { posted.push(x); rows.push({ id: rows.length + 10, ...x, created_at: new Date(NOW).toISOString() }); }, flag: async (ids, reason) => flagged.push({ ids, reason }) };
  let modelCalls = 0;
  const a = await answer(row.id, { db, now: NOW, gemini: true, ai: async () => { modelCalls++; return '{"reply":"2 anday"}'; } });
  ok(`${who}, chat request: the server never calls the AI model and hands the message to the coach`, modelCalls === 0 && a.kind === 'handover' && flagged.length === 1 && posted.length === 1, { modelCalls, a });
  ok(`${who}, chat request: the hand-over message gives a plain next step and no AI answer`, /QK/.test(posted[0]?.body || '') && !/anday/.test(posted[0]?.body || ''), posted[0]?.body);
  ok(`${who}, chat request: the server refuses its voice too`, (await voiceAllowed(row.id, { db, now: NOW })) === false);
}

/* ------------------------------------------------------------------ 3. the one allowed case ---------------------- */
{
  const S = phoneOf(teenProfile());
  let me = labMe(S);
  ok('Lab at 16, no parent: refused, and the reason is "a parent is needed"', P.uploadGate(me).ok === false && P.uploadGate(me).need === 'parent' && P.uploadGate(me).minor === true, P.uploadGate(me));
  let noName = null; try { P.recordParentConsent(me, '   '); } catch (e) { noName = e.message; }
  ok('Lab at 16: a parent\'s agreement needs the parent\'s name', /name/.test(noName || ''), noName);
  me = P.recordParentConsent(me, 'Synthetic Parent', NOW);
  ok('Lab at 16, named parent agreed: allowed, and marked as a minor', P.uploadGate(me).ok === true && P.uploadGate(me).minor === true && me.parentConsentBy === 'Synthetic Parent' && me.parentConsentAt === NOW, P.uploadGate(me));
  ok('Deep analysis at 16 needs the parent AND its own consent', D.deepGate(me, null).ok === false && D.deepGate(me, null).need === 'deep' && D.deepGate(me, D.deepConsentOn(NOW)).ok === true && D.deepGate(me, D.deepConsentOn(NOW)).minor === true);
  const c = D.consentPayload(me, {}, NOW);
  ok('the server is told the age and that a parent agreed, and the video is not kept', c.ageYears === 16 && c.parentConsent === true && c.keepVideo === false, c);
  ok('an adult is never sent as "parent agreed"', D.consentPayload({ ...P.giveAdultConsent({ age: 34, ageSetAt: NOW }, NOW), parentConsentAt: NOW, parentConsentBy: 'Someone' }, {}, NOW).parentConsent === false);
  // The parent record is written where the backup keeps it, and comes back with the teenager's own backup.
  const db0 = P.loadDb(); P.saveDb({ ...db0, athletes: db0.athletes.map(x => (x.userId === P.LOCAL_ME ? me : x)) });
  const own = JSON.stringify({ ...store.load(), otherRecords: owner.exportOutside(localStorage) });
  phoneOf(teenProfile());
  const back = restoreFile(own), me2 = labMe(back.S);
  ok('her own backup brings the parent\'s agreement back, still as a minor', back.ok && P.uploadGate(me2).ok === true && P.uploadGate(me2).minor === true && me2.parentConsentBy === 'Synthetic Parent', P.uploadGate(me2));
  ok('the parent\'s agreement opens the Lab only: every other AI function stays shut', (await tryEverything(back.S, '16 with parent')).opened.length === 0);
  const off = P.withdrawConsent(me2);
  ok('withdrawing consent closes the gate again', P.uploadGate(off).ok === false && P.uploadGate(off).need === 'parent' && D.deepGate(off, D.deepConsentOn(NOW)).ok === false && off.parentConsentBy === null, P.uploadGate(off));
  ok('17 entered a year ago is 18 today and opens by itself; 364 days is not enough', isAdult({ age: 17, ageSetAt: NOW - 366 * DAY }, NOW) && !isAdult({ age: 17, ageSetAt: NOW - 364 * DAY }, NOW));
}

/* ------------------------------------------------------------------ 4. a direct link ------------------------------ */
{
  // The app has no age check in its router (js/healthhub.js): every screen id can be opened. Each adult-only screen
  // must therefore refuse by itself. Checked here: the route exists, and the screen's own first lines are the refusal.
  ok('the adult-only screens are ordinary routes (so the screen, not the router, must refuse)', ['family'].every(id => HUB.HEALTH_SCREENS.includes(id)), HUB.HEALTH_SCREENS);
  const fam = src('js/family-ui.js'), gen = src('js/genes-ui.js'), jnt = src('js/joints-ui.js'), s3ui = src('js/server3d-ui.js'), pfui = src('js/perflab-ui.js'), food = src('js/food.js'), chat = src('js/chatui.js');
  ok('family screen opened directly: refuses under 18 before drawing anything else, with a plain reason', /if \(!F\.isAdult\(S\)\) \{\s*root\.innerHTML = `[^`]*Family history is for adults/.test(fam));
  ok('gene note opened directly: "For adults only." and the note is never read from storage', /if \(!adult\) return `[^`]*For adults only\./.test(gen) && /state\.rec = G\.isAdult\(X\.S\.profile\) \? await store\.read\(\) : null/.test(gen));
  ok('joint care opened directly: medicines and the bone check are left out under 18', /SECTIONS\.filter\(s => !s\.adult \|\| ok\)/.test(jnt) && JT.ADULT_ONLY.join() === 'meds,bone' && /const items = adult\(\) \? JT\.medPlan\(J\(\)\) : \[\]/.test(jnt));
  ok('3D server: the upload re-checks age and consent at the moment of sending', /if \(!server3dReady\(\{ profile: S\.profile, setting: S\.labServer3d \}\)\) return offerServer3D/.test(s3ui));
  ok('Performance Lab: the upload re-checks the consent gate at the moment of sending', /if \(!P\.uploadGate\(me\)\.ok \|\| !st\.p\.live\(\)\) return renderPerfLab\(\)/.test(pfui));
  ok('Food AI switch: hidden unless the person is a known adult', /box\.hidden = !PHOTO_CONFIG\.endpoint \|\| !aiAllowed\(\)/.test(food));
  ok('chat: both requests to the AI server check the age first (the two mirrored lines are as written)', /if \(url && token && aiAllowed\(\) && aiChatOk\(\)\)/.test(chat) && /if \(url && token && live\(\) && aiAllowed\(\) && X\.S\?\.aiChat\?\.ok === true\)/.test(chat));

  // "An adult prompt in the page": the AI-replies switch in Me › Preferences.
  const html = src('index.html'), allJs = ['js/chatui.js', 'js/app.js', 'js/me-sections.js', 'js/me-ui.js'].map(f => { try { return src(f); } catch { return ''; } }).join('\n');
  const card = html.match(/<div class="card stack" id="aiChatCard"[^>]*>/)?.[0] || '';
  const hiddenByAge = /aiChatCard[^\n]{0,160}hidden[^\n]{0,80}(aiAllowed|isAdult)|(aiAllowed|isAdult)[^\n]{0,160}aiChatCard/.test(allJs);
  ok('GAP: the "AI replies from Muhammad" switch and its AI-company wording are not shown under 18 or with no age', /\bhidden\b/.test(card) && hiddenByAge, { cardTag: card, anyCodeHidesItByAge: hiddenByAge, file: 'index.html:1270, js/chatui.js:381' });
  const setAi = chat.match(/export function setAiChat\(ok\) \{[\s\S]*?\n\}/)?.[0] || '';
  ok('GAP: a minor ticking that switch is not saved as a yes to AI replies, nor sent to the server as one', /aiAllowed\(\)|isAdult\(/.test(setAi), { setAiChat: setAi.replace(/\s+/g, ' ').slice(0, 260), file: 'js/chatui.js:383' });
  ok('the senders themselves: food photo stops inside the function; the 3D and Deep senders rely on their callers (checked above)', /requireAdult\(\);/.test(src('js/foodphoto.js')) && !/isAdult|uploadGate|requireAdult/.test(src('js/server3d.js').split('export async function submitJob')[1] || '') );
}

/* ------------------------------------------------------------------ 5. an adult's whole backup on her phone ------- */
{
  // The file is an adult's own backup (age 34 inside it). The 16-year-old restores it on her phone.
  phoneOf(teenProfile());
  const before = sent.length;
  const res = restoreFile(backupFile(adultProfile()));
  const r = await tryEverything(res.S, '16-year-old after an adult backup');
  ok('GAP: an adult\'s backup restored on a 16-year-old\'s phone does not make her an adult (adult-only functions stay refused)', res.ok && r.opened.length === 0,
    { ageOnFileBefore: 16, ageOnFileAfter: ageNow(res.S.profile), opened: r.opened, file: 'js/app.js:5362 store.save(data, { replace: true })' });
  ok('GAP: ...and nothing of hers is sent to an AI server afterwards', sent.length === before, sent.slice(before).map(x => x.url));
  const me = labMe(res.S);
  ok('GAP: ...and the Lab still needs a parent', P.uploadGate(me).ok === false || P.uploadGate(me).minor === true, { gate: P.uploadGate(me), age: P.ageOf(me) });
}
{
  // A tampered file: her own profile (16), but the Lab record gives her athlete an adult date of birth.
  phoneOf(teenProfile());
  const res = restoreFile(backupFile(teenProfile(), { lab: adultLab({ dob: dob(30) }) }));
  const me = labMe(res.S), g = P.uploadGate(me);
  ok('GAP: a Lab record with an adult date of birth does not outrank the age on her profile', g.ok === false && g.need === 'parent', { profileAge: ageNow(res.S.profile), labAge: P.ageOf(me), gate: g, file: 'js/perflab.js:36 ageOf() reads dob first; js/perflab-ui.js:35 keeps age in step but leaves dob' });
}

/* ------------------------------------------------------------------ 6. recovery: a file that is not a backup ------ */
{
  const S0 = phoneOf(teenProfile()), raw = localStorage.getItem('shred_qk_v1');
  ok('a file that is not a Shred backup is refused and the phone is unchanged', restoreFile('{"profile":{"age":34}}').ok === false && restoreFile('not json').ok === false && localStorage.getItem('shred_qk_v1') === raw && ageNow(S0.profile) === 16);
  const res = restoreFile('{"sessions":[],"__proto__":{"age":34},"profile":{"name":"x","__proto__":{"age":34,"ageBand":"18+"}}}');
  // 23 Dec 2026, deliberate change: a phone whose profile says under 18 now keeps its own age through a restore (js/store.js),
  // so the age on file is still 16 here, not blank. The point of the check is unchanged: 34 never gets in.
  ok('a "__proto__" age in a file never becomes the age on file', res.ok && ageNow(res.S.profile) === 16 && !isAdult(res.S.profile) && ({}).age === undefined, res.S?.profile);
}

console.log(`journey-17-minor-adult-gates: ${pass} passed, ${fail} failed (${gaps} marked GAP) of ${pass + fail} · ${TZ}`);
process.exit(fail ? 1 : 0);
