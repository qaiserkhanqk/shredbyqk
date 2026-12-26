// Audit J05 (P0, 26 Dec 2026): the weekly MVP shout-out goes to everyone, and it used to name whoever scored most, even
// a private or anonymous member. It may name only members who chose to be shown, under their board name, and that is
// read again from the server just before sending. Real module (js/coach-extra.js), minimal page, invented members.
// Run: node tests/lf-coach-mvp.test.mjs   (TZ=Asia/Dubai and TZ=Asia/Karachi)
import * as C from '../js/coach-extra.js';
import { cleanProfile } from '../js/clean.js';
import { compWeekKey } from '../js/periods.js';

let fails = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass && got !== undefined ? '  — ' + JSON.stringify(got)?.slice(0, 400) : ''}`); };
const now = Date.parse('2027-01-05T12:00:00+04:00'); Date.now = () => now;
const els = {}, events = {};
const el = k => (els[k] ||= { dataset: {}, value: '', innerHTML: '', textContent: '', hidden: false, closest: () => null, scrollIntoView() {}, addEventListener(e, f) { (this['on:' + e] ||= []).push(f); }, dispatchEvent(e) { for (const f of this['on:' + e.type] || []) f(e); } });
globalThis.document = { querySelector: el, querySelectorAll: () => [], addEventListener(e, f) { (events[e] ||= []).push(f); } };
globalThis.confirm = () => true;
const click = (key, dataset = {}) => { for (const f of events.click) f({ target: { closest: k => (k === key ? { dataset } : null) } }); };

const raw = () => ['Alpha', 'Bravo', 'Charlie'].map((name, i) => ({ id: 'id' + i, role: 'client', name: `${name} Example`, board_opt_in: true, board_hidden: false }));
let server = raw(), rows = null, scores = [], sent = [], toasts = [], clientsFail = false, membersFail = null;
const state = { demo: false, raw: { profiles: [], sets: [] }, cards: [] };
const cloud = {
  uid: 'coach', scores: async () => structuredClone(scores), rewards: async () => [], prizeOffers: async () => null, me: async () => ({ community_tz: 'Asia/Dubai' }),
  clients: async () => { if (clientsFail) throw Error('offline'); return structuredClone(server); },
  boardMembers: async () => { if (membersFail) throw membersFail; return structuredClone(rows); },
  broadcast: async (ids, title, bodyFor) => { sent.push(ids.map(id => ({ id, title, body: bodyFor(id) }))); },
};
C.initCoachExtra({ cloud, state, toast: m => toasts.push(m) });
const week = compWeekKey(now), body = () => el('#bcBody').value;
const member = (i, display = 'named') => ({ client_id: 'id' + i, joined_at: '2026-10-01T08:00:00Z', display });
async function open({ change = {}, pts = [90, 80, 70], members = [member(0), member(1), member(2)] } = {}) {
  server = raw(); for (const [i, x] of Object.entries(change)) Object.assign(server[i], x);
  rows = members; sent = []; toasts = []; clientsFail = false; membersFail = null;
  scores = pts.map((score, i) => ({ client_id: 'id' + i, week, score }));
  state.raw.profiles = server.map(p => cleanProfile(structuredClone(p))); state.cards = server.map(p => ({ id: p.id }));
  el('#bcBody').value = ''; el('#bcTitle').value = '';
  await C.loadBoard(); click('[data-cbrange]', { cbrange: 'week' });
  if (!el('#cbMvp').hidden) click('#cbMvp');
}

await open(); ok('control: a member shown by name is named', /MVP is Alpha E\. with 90 points/.test(body()), body());
await el('#bcSend').onclick(); ok('control: it is sent, to everyone', sent.length === 1 && sent[0].length === 3 && /Alpha E\./.test(sent[0][0].body), toasts);
await open({ change: { 0: { nickname: 'Storm' } } }); ok('the board name is used, never the real one', /MVP is Storm/.test(body()) && !/Alpha/.test(body()), body());
await open({ change: { 0: { board_opt_in: false, board_hidden: true } }, members: [member(1), member(2)] });
ok('a private top scorer is not named', /Bravo E\. with 80 points/.test(body()) && !/Alpha|90/.test(body()), body());
ok('and nothing in the message or the note hints at them', !/hidden|private|anonymous|other|someone/i.test(body() + el('#bcTitle').value + toasts.join()), toasts);
await open({ change: { 0: { board_hidden: true } } }); ok('an anonymous top scorer is not named (profile flag)', !/Alpha|Anonymous|90/.test(body()) && /Bravo/.test(body()), body());
await open({ members: [member(0, 'anonymous'), member(1), member(2)] }); ok('nor when only the server\'s membership says anonymous', !/Alpha|90/.test(body()) && /Bravo/.test(body()), body());
await open({ members: [member(1), member(2)] }); ok('nor when the server has no active membership for them', !/Alpha|90/.test(body()), body());
await open({ change: { 0: { board_opt_in: false }, 1: { board_opt_in: false }, 2: { board_hidden: true } } });
ok('nobody shown by name: no shout-out button', el('#cbMvp').hidden === true && body() === '', body());
await open({ pts: [90, 90, 70] }); ok('a tie names both', /MVPs are Alpha E\. and Bravo E\. with 90 points each/.test(body()), body());
await open({ pts: [90, 90, 70], change: { 0: { board_hidden: true } } }); ok('a tie with an anonymous member names only the other', /MVP is Bravo E\./.test(body()) && !/Alpha|and /.test(body()), body());

for (const [what, change] of [['goes private', () => { server[0].board_opt_in = false; rows = [member(1), member(2)]; }], ['turns anonymous', () => { server[0].board_hidden = true; rows = [member(0, 'anonymous'), member(1), member(2)]; }], ['changes their board name', () => { server[0].nickname = 'Storm'; }]]) {
  await open(); change(); await el('#bcSend').onclick();
  ok(`the member ${what} after the draft: not sent, and the draft is cleared`, sent.length === 0 && body() === '' && toasts.some(t => /^Not sent/.test(t)), { sent, toasts });
  click('#cbMvp'); ok(`and a new draft follows their choice (${what})`, !/Alpha/.test(body()), body());
}
await open(); clientsFail = true; await el('#bcSend').onclick(); ok('no connection to check with: not sent, draft kept', sent.length === 0 && /Alpha/.test(body()), toasts);
await open(); membersFail = Object.assign(Error('busy'), { status: 500 }); await el('#bcSend').onclick(); ok('the membership list fails: not sent', sent.length === 0, toasts);
await open(); membersFail = Object.assign(Error('no table'), { status: 404 }); await el('#bcSend').onclick(); ok('an older server without the list: the profile\'s own choice decides', sent.length === 1, toasts);
await open(); clientsFail = true; el('#bcTitle').value = 'Hello'; el('#bcBody').value = 'Class at 7'; await el('#bcSend').onclick(); ok('control: an ordinary message is not held up', sent.length === 1, toasts);
console.log(`\nlf-coach-mvp: ${n - fails} PASS, ${fails} FAIL`); process.exitCode = fails ? 1 : 0;
