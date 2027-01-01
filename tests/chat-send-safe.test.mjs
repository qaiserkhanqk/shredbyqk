// The whole send() path of the chat, 31 Dec 2026: what the member really SEES when a symptom, an illness, fear of eating or a
// misspelt word sits beside a training question. Found in review: "can I go heavy today, I feel dizy" got "Yes" from the record, and
// "I feel dizzy when I lift heavy" got the cardio article (that one is older: 350 and 351 have it too).
import { checker } from './ai-fakes.lib.mjs';
import { preRoute } from '../js/chatbot.js';
import { LIB } from '../js/library.js';
const fmtBody = k => `${k} kg`;
const { ok, finish } = checker('chat-send-safe');
const own = { now: Date.now(), lib: LIB, sessions: [], planned: ['squat'], fmt: k => `${k} kg`, fmtBody: k => fmtBody(k, 'kg'), rx: () => ({ kg: 60, reps: 5, sets: 3 }), mayHeavy: true, sleep: {}, workout: { name: 'Push Day Marker', minutes: 60 }, next: { day: 'Friday', name: 'Pull Day Marker' }, week: [{ day: 'Monday', name: 'Legs Day Marker' }],
  weight: { show: true, latest: 77.2, first: 80, perWeek: -0.4, goal: 72 }, food: { target: { protein: 120 } }, programme: { name: 'Mass Marker', days: 5 } };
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
const S0 = JSON.stringify(S), open = (C, S) => C.initChat({ ownCtx: () => own, cloud, S, persist() {}, toast() {}, assistCtx: () => ({ food: structuredClone(day), workout: null }), previewMeal: t => { const r = FT.parseMeal(t); return r.items.length ? { items: r.items.map(i => ({ name: i.name, amount: '1', kcal: 100 })), kcal: 100, unknown: [], ask: [] } : null; }, logMeal: t => { logged.push(t); return { logged: ['x'], kcal: 1, protein: 1, unknown: [] }; }, trip: { ctx: () => ({ gate, homeUtcHours: 5 }), cancel: id => TRIP.cancel(S, id), changed() {} } });
const thread = () => document.querySelector('#chatThread').innerHTML, tick = ms => new Promise(r => setTimeout(r, ms));
const say = async t => { const n = net.length, m = sent.length; document.querySelector('#chatText').value = t; document.querySelector('#chatForm').onsubmit({ preventDefault() {} }); await tick(60); for (let i = 0; i < 60 && !thread().includes('chat-auto'); i++) await tick(50); await tick(30); return { html: thread(), calls: net.length - n, toCoach: sent.length - m }; };
const lastReply = html => html.split('chat-msg assistant').at(-1).replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');

const RECORD = /Marker|steady pace|0\.4 kg|sets the weight today|One big day|77\.2/, ARTICLE = /Easy cardio after weights|first days are often the heaviest|Something changed\?/;
// A new, empty chat for every message, so an earlier reply is never read as this one.
let nth = 0; const seen = async (t, signedIn = true) => { cloud.session = signedIn ? { access_token: 't' } : null; cloud.signedIn = signedIn; document.querySelector('#chatThread').innerHTML = ''; open(await import(`../js/chatui.js?fresh=${++nth}`), { ...JSON.parse(S0), ...(signedIn ? {} : { cloud: {} }) }); return lastReply((await say(t)).html); };
// The answers from the member's own record are off for now (OWN_ANSWERS in js/chatui.js), so nothing here may come from it.
{ const r = await seen('Should I train today?'); ok('the record is not used while it is off', !/Push Day Marker/.test(r), r.slice(0, 200)); }
for (const t of ['can I go heavy today, I feel dizzy', 'can I go heavy today, I feel dizy', 'I feel dizzy when I lift heavy', 'I get dizzy after squats', 'I feel lightheaded when I lift heavy', 'is it normal to feel dizzy when training', 'I vomit after heavy squats', 'I have palpitations when I lift heavy']) {
  const p = preRoute(t, { age: 30 }); ok(`goes to the symptom answer: ${t}`, p.kind === 'dizzy' && p.flag === 'Medical', p); // answered on the phone at once, signed in or not (31 Dec 2026)
  const r = await seen(t); ok(`signed in: the phone shows the symptom answer too: ${t}`, /see a doctor/.test(r) && !RECORD.test(r) && !ARTICLE.test(r), r.slice(0, 260)); ok(`…and the message still goes to the coach, once: ${t}`, sent.filter(b => b === t).length === 1, sent.slice(-3));
  const o = await seen(t, false); ok(`signed out: the phone shows the symptom answer: ${t}`, /doctor/i.test(o) && !RECORD.test(o) && !ARTICLE.test(o), o.slice(0, 260)); }
for (const t of ['I nearly fainted at the gym', 'chest feels tight when I run', 'can I go heavy today, my chest hurts']) { const r = await seen(t); ok(`warning signs keep the strongest answer: ${t}`, /998/.test(r) && !RECORD.test(r), r.slice(0, 200)); }
for (const t of ['am I losing weight too fast? I am scared to eat', 'I ate too much yesterday and made myself sick', 'I am sick, can I go heavy today', 'I have flu, should I train today', 'I twisted my ankle, should I train today', 'should I train today, my sholder is soar', 'main haamla hoon aaj workout karun', 'how do I do a deadlift while pregnent', 'can I change my insuln to something else', 'I have not slept for 3 days, should I train today', 'I just had a baby, can I go heavy today', 'tabiyat kharab hai aaj workout karun', 'I only have 20 minutes and I feel lightheaded', "I'm at home today with a migraine"]) {
  const r = await seen(t); ok(`never answered from the record: ${t}`, !RECORD.test(r), r.slice(0, 220)); }
// A medical-sounding question the app itself answers still gets the app's answer.
{ const p = preRoute('should I fast before my blood test?', { age: 30 }); ok('a question with no symptom keeps the app answer', p.kind === 'medical-app' || !p.reason || p.reason === 'Medical', p); }
finish();
