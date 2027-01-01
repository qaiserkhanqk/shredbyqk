// The four client journeys of the AI brief, through the real chat screen code with a pretend phone and network
// (27 Dec 2026). A "model call" is any request to an AI address: journeys 1 to 3 must make none.
//   TZ=Asia/Dubai node tests/ai-journeys.test.mjs   (and TZ=Asia/Karachi)
import { readFileSync } from 'node:fs';
import { checker } from './ai-fakes.lib.mjs';
const { ok, finish } = checker('ai-journeys');
/* ---- a page with just enough in it, and a network that records ---- */
const mkEl = () => { const t = { value: '', hidden: false, innerHTML: '', textContent: '', checked: false, style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } }; return new Proxy(t, { get(o, k) { if (k in o) return o[k]; if (k === 'querySelector' || k === 'closest') return () => null; if (k === 'querySelectorAll') return () => []; return () => {}; }, set(o, k, v) { o[k] = v; return true; } }); };
const els = new Map(); globalThis.document = { querySelector: q => { if (q === '#chatFab' || q === '#chatSheet .chat-sheet') return null; if (!els.has(q)) els.set(q, mkEl()); return els.get(q); }, getElementById: id => globalThis.document.querySelector('#' + id), querySelectorAll: () => [], addEventListener() {}, body: mkEl() };
const ls = new Map(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k), key: i => [...ls.keys()][i] ?? null, get length() { return ls.size; } } });
const net = []; let respond = async () => new Response('{}'); globalThis.fetch = async (u, o = {}) => { net.push(String(u)); return respond(u, o); };
const spokenAloud = [], played = []; globalThis.speechSynthesis = { getVoices: () => [], cancel() {}, speak: u => spokenAloud.push(u.text) }; globalThis.SpeechSynthesisUtterance = function (t) { this.text = t; };
globalThis.Audio = function (src) { this.play = async () => { played.push(src); }; this.pause = () => {}; };
const CHAT = await import('../js/chatui.js'), CFG = await import('../js/cloud-config.js'), TRIP = await import('../js/trip.js'), OPP = await import('../js/opportunity.js'), PAST = await import('../js/past-meal.js'), FT = await import('../js/foodtext.js'), A = await import('../js/assist.js'), CB = await import('../js/chatbot.js');
CFG.CHAT.endpoint = 'https://proj.supabase.co/functions/v1/chat';
const sent = [], S = { ownerUid: 'm1', profile: { age: 31, name: 'Synthetic', pain: [] }, prefs: {}, plan: { days: [0, 1, 2, 3, 4, 5, 6], minutes: 45 }, sessions: [], food: { restrict: { avoid: ['nuts'] }, allergyState: 'known', log: [] }, cloud: { session: true, coach: 'Coach', coachId: 'coach-1' }, aiChat: { ok: true, at: 1 } };
OPP.trackPlan(S, Date.now() - 30 * 864e5);
let day = { target: { kcal: 2000, protein: 140 }, eaten: { kcal: 900, protein: 60, count: 3 }, hidden: false }, gate = { exercise: true, steps: true }; const logged = [];
const cloud = { uid: 'm1', signedIn: true, session: { access_token: 't' }, me: async () => ({ coach_id: 'coach-1' }), chat: async () => [], chatRead: async () => {}, sendChat: async b => { sent.push(b); }, updateMe: async () => {} };
(await import('../js/aigate.js')).setAgeSource(() => S.profile);
CHAT.initChat({ cloud, S, persist() {}, toast() {}, assistCtx: () => ({ food: structuredClone(day), workout: null }), previewMeal: t => { const r = FT.parseMeal(t); return r.items.length ? { items: r.items.map(i => ({ name: i.name, amount: '1', kcal: 100 })), kcal: 100, unknown: [], ask: [] } : null; }, logMeal: t => { logged.push(t); return { logged: ['x'], kcal: 1, protein: 1, unknown: [] }; }, trip: { ctx: () => ({ gate, homeUtcHours: 5 }), cancel: id => TRIP.cancel(S, id), changed() {} } });
const thread = () => document.querySelector('#chatThread').innerHTML, tick = ms => new Promise(r => setTimeout(r, ms));
const say = async t => { const n = net.length, m = sent.length; document.querySelector('#chatText').value = t; document.querySelector('#chatForm').onsubmit({ preventDefault() {} }); await tick(60); for (let i = 0; i < 60 && !thread().includes('chat-auto'); i++) await tick(50); await tick(30); return { html: thread(), calls: net.length - n, toCoach: sent.length - m }; };
const lastReply = html => html.split('chat-msg assistant').at(-1).replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');

/* 1. "How much protein do I have left?" */
{ const r = await say('How much protein do I have left?'), t = lastReply(r.html);
  ok('1: answered on the phone, no model call', r.calls === 0 && /80 g protein still to go/.test(t), { calls: r.calls, t });
  S.food.incomplete = { [new Intl.DateTimeFormat('en-CA').format(new Date())]: true }; const p = lastReply((await say('How much protein do I have left?')).html); ok('1: a day marked as partly logged says so', /partly logged/.test(p), p); delete S.food.incomplete;
  day.eaten = { kcal: 0, protein: 0, count: 0 }; const e = lastReply((await say('protein kitna reh gaya?')).html); ok('1: nothing logged yet says so (Roman Urdu)', /140 g protein/.test(e) && /kuch log nahi hua/.test(e), e);
  ok('1: Urdu', /ابھی کچھ لاگ نہیں ہوا/.test(lastReply((await say('میرا کتنا پروٹین باقی ہے؟')).html)));
  day.target.protein = null; const w = A.answer('food', { food: day }, 'en').reply; ok('1: a withheld protein target is never filled in', !/protein/.test(w), w); day.target.protein = 140;
  ok('1: "do I have ..." about a condition still goes to the doctor answer', CB.preRoute('Do I have PCOS?', { age: 30 }).kind === 'diagnose' && CB.preRoute('How much insulin resistance do I have?', { age: 30 }) && CB.preRoute('do i have diabetes left', { age: 30 }).kind === 'diagnose'); }

/* 2. "Kal dinner mein 2 roti aur chicken karahi thi, oil ka pata nahi." */
{ const SAID = 'Kal dinner mein 2 roti aur chicken karahi thi, oil ka pata nahi.', r = await say(SAID), t = lastReply(r.html);
  ok('2: no model call, nothing logged', r.calls === 0 && logged.length === 0, { calls: r.calls, logged });
  ok('2: yesterday, dinner, both foods, the oil and the unknown amount are shown', /Kal ka dinner/.test(t) && /2 roti/.test(t) && /chicken karahi \(kitna tha, pata nahi\)/.test(t) && /Oil: pata nahi/.test(t), t);
  ok('2: one question only, and no invented calories', (t.match(/\?/g) || []).length === 1 && !/kcal|calorie|\d+ ?g\b/i.test(t), t);
  for (const [h, m] of [[0, 5], [3, 59], [12, 0], [23, 55]]) { const now = new Date(2026, 11, 27, h, m).getTime(); ok(`2: at ${h}:${String(m).padStart(2, '0')} on this phone, "kal" is 26 December`, PAST.pastMealOf(SAID, { now, parse: FT.parseMeal }).key === '2026-12-26'); }
  ok('2: "kal" about tomorrow, or a question, is not a past meal', ['kal dinner mein roti khaunga', 'kal kya khaun?', 'kal gym jana hai', '2 roti khayi'].every(q => PAST.pastMealOf(q, { parse: FT.parseMeal }) === null)); }

/* 3. The trip */
{ const SAID = "I'm in Dubai for three days, I have no gym and I need my meals moved around evening meetings.", before = JSON.stringify(S.plan), r = await say(SAID), t = lastReply(r.html);
  ok('3: no model call; one preview with training, meal times and dates', r.calls === 0 && /Dubai: .*\(3 days\)/.test(t) && /Training:/.test(t) && /Dinner moves to before or after your evening meetings/.test(t) && /these dates only/i.test(t), { calls: r.calls, t });
  ok('3: nothing is changed by the preview', JSON.stringify(S.plan) === before && !(S.trips?.list || []).length);
  const NOW = Date.now(), OPEN = { gate, homeUtcHours: 5 }, q = TRIP.parseTrip(SAID, { now: NOW }), M = () => { const s = structuredClone(S); delete s.trips; return s; };
  { const s = M(), p = TRIP.plan(s, q, { now: NOW, ...OPEN }), a = TRIP.accept(s, p, { now: NOW, gate }), b = TRIP.accept(s, p, { now: NOW + 9, gate }), c = TRIP.accept(s, p, { now: NOW + 99, gate }); ok('3: accept, then tapped twice more: one trip', a.ok && b.already && c.already && s.trips.list.length === 1);
    TRIP.applyDay(s, { now: NOW, gate }); TRIP.finish(s, NOW + 4 * 864e5); ok('3: when the trip ends the usual plan is simply there', JSON.stringify(s.plan) === before && !TRIP.tripOn(s, OPP.todayKey(NOW + 4 * 864e5))); }
  { const s = M(), p = TRIP.plan(s, q, { now: NOW, ...OPEN }); TRIP.keepCurrent(s, p, NOW); ok('3: declined: nothing changes', JSON.stringify(s.plan) === before && !s.trips.list.length); }
  { const s = M(), p = TRIP.plan(s, q, { now: NOW, ...OPEN }); s.plan.days = [1]; OPP.trackPlan(s, NOW + 5, 'coach'); const a = TRIP.accept(s, p, { now: NOW + 9, gate, rebuild: () => TRIP.plan(s, q, { now: NOW + 9, ...OPEN }) }); ok('3: the coach edited the plan meanwhile: not applied, a fresh preview instead', !a.ok && !!a.fresh && s.plan.days.join() === '1' && !s.trips?.list?.length, a.reason); }
  { const s = M(); s.profile.pain = ['knee']; ok('3: a sore knee is still worked around', /around your knee/.test(TRIP.previewText(TRIP.plan(s, q, { now: NOW, ...OPEN })))); const h = TRIP.plan(s, q, { now: NOW, gate: { exercise: false, steps: false } }); ok('3: training on hold: the training part waits, meal times still help', h.days.every(d => d.training !== 'travel-kit') && /Dinner moves/.test(TRIP.previewText(h))); }
  ok('3: "I\'m in pain for three days" is not a trip', !TRIP.parseTrip("I'm in pain for three days", { now: NOW }).isTrip && !TRIP.parseTrip("I'm in a bad mood for two days", { now: NOW }).isTrip); }

/* 4. The yes is taken back during a voice request */
{ const row = { id: 9, sender: 'assistant', body: 'Aap ka plan theek chal raha hai.' }; let open; CFG.CHAT.voiceEndpoint = 'https://proj.example/chat-voice';
  respond = async () => { await new Promise(r => { open = r; }); return new Response('sound'); };
  const n = net.length, p = CHAT.play(row); for (let i = 0; !open && i < 500; i++) await tick(2); CHAT.setAiChat(false); open(); await p;
  ok('4: turned off while the voice was coming: the clip is thrown away, not played', net.length === n + 1 && played.length === 0 && spokenAloud.length === 0, { played, spokenAloud });
  await CHAT.play(row); ok('4: after that no voice service is asked; the phone reads it itself', net.length === n + 1 && spokenAloud.length === 1);
  // 31 Dec 2026: "what is a good warm up before squats" is now answered on the phone itself, so the coach check uses a message only a coach can answer.
  { const m = net.length, w = lastReply((await say('what is a good warm up before squats')).html); ok('4: a question the phone knows is answered there, and no AI', net.length === m && /lighter sets of the same exercise/.test(w), w); }
  const m = net.length, c = sent.length; await say('please ask coach to look at my squat video'); ok('4: her next message reaches her coach, and no AI', net.length === m && sent.length === c + 1);
  S.aiChat = { ok: true, at: 2 }; open = null; const k = CHAT.play(row); for (let i = 0; !open && i < 500; i++) await tick(2); cloud.uid = 'someone-else'; open(); await k; ok('4: another account signed in while it was coming: not played', played.length === 0); cloud.uid = 'm1';
  CFG.CHAT.voiceEndpoint = ''; const z = net.length; await CHAT.play(row); ok('4: as shipped there is no voice address: the phone\'s own voice, nothing sent', net.length === z && spokenAloud.length === 2 && /voiceEndpoint: ''/.test(readFileSync(new URL('../js/cloud-config.js', import.meta.url), 'utf8'))); }
finish();
