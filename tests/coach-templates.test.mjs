// Saved templates and sending one programme to several clients (js/coach-templates.js, five-star roadmap Coaching,
// 22 Dec 2026). Synthetic clients only.
// Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/coach-templates.test.mjs
import * as T from '../js/coach-templates.js';
import { assignable, programLabel } from '../js/coachperf.js';
let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${typeof got === 'string' ? got : JSON.stringify(got)}`.slice(0, 500)}`); };
const now = new Date(2026, 11, 22, 10, 0).getTime(), D = 864e5;
const A = assignable(), GYM = A.gym[0].id, GYM2 = A.gym[1].id, SPORT = `${A.sport[0].id}-${A.phases[0].id}`;

let t = T.cleanTemplates(null);
ok('empty shelves to start', t.messages.length === 0 && t.programmes.length === 0);
const m1 = T.addMessage(t, 'cheer', '  Strong week, {name}.   Same again?  ', now);
ok('a message is saved tidied, with its kind', m1.text === 'Strong week, {name}. Same again?' && m1.kind === 'cheer' && t.messages.length === 1);
ok('the same wording twice is kept once; an empty one is not saved', T.addMessage(t, 'nudge', 'strong week, {NAME}. same again?', now).id === m1.id && T.addMessage(t, 'cheer', '   ') === null && t.messages.length === 1);
T.addMessage(t, 'nudge', 'Shall I make this week lighter, {name}?', now); T.addMessage(t, 'made-up', 'Unknown kind falls back', now);
ok('messages are offered by kind; an unknown kind is filed as a cheer', T.messagesFor(t, 'nudge').length === 1 && T.messagesFor(t, 'cheer').length === 2 && T.messagesFor(t, 'hello').length === 0);
ok('a message is cut at the limit', T.addMessage(T.cleanTemplates(null), 'cheer', 'x'.repeat(900), now).text.length === T.TPL_LIMITS.text);

const p1 = T.addProgramme(t, 'New starter', GYM, 'Three weeks of this, then we review.', now);
ok('a programme template holds a name, a real programme and the note', p1 && p1.programId === GYM && p1.note.startsWith('Three weeks') && t.programmes.length === 1);
ok('a sport programme with its season phase can be saved too', T.addProgramme(t, 'Pre-season', SPORT, '', now)?.programId === SPORT);
ok('no name, or a programme the app does not have: nothing saved', T.addProgramme(t, '', GYM) === null && T.addProgramme(t, 'Ghost', 'notAProgramme') === null && T.addProgramme(t, 'Ghost', null) === null && t.programmes.length === 2);
ok('saving under the same name replaces the choice, not a second copy', T.addProgramme(t, 'new STARTER', GYM2, 'Changed', now).id === p1.id && t.programmes.length === 2 && t.programmes[0].programId === GYM2);
const fullT = T.cleanTemplates(null); for (let i = 0; i < 40; i++) { T.addMessage(fullT, 'cheer', `msg ${i}`, now + i); T.addProgramme(fullT, `tpl ${i}`, GYM, '', now + i); }
ok(`each shelf holds at most ${T.TPL_LIMITS.each}`, fullT.messages.length === T.TPL_LIMITS.each && fullT.programmes.length === T.TPL_LIMITS.each);
ok('removing works on either shelf, once', T.removeTemplate(t, m1.id) && !T.removeTemplate(t, m1.id) && T.removeTemplate(t, p1.id) && t.programmes.length === 1);
const cleaned = T.cleanTemplates({ messages: [{ id: 'a', kind: 'nudge', text: 'ok' }, { id: 'a', kind: 'nudge', text: 'same id' }, { id: 'b', text: '' }, null, 'junk'], programmes: [{ id: 'p', name: 'Good', programId: GYM, note: 'n' }, { id: 'q', name: 'Removed programme', programId: 'deletedOne' }, { id: 'r', name: '', programId: GYM }] });
ok('cleaning drops duplicates, blanks and programmes the app no longer has', cleaned.messages.length === 1 && cleaned.messages[0].text === 'ok' && cleaned.programmes.length === 1 && cleaned.programmes[0].name === 'Good', cleaned);

// ---- sending one programme to several clients ----
const card = (id, name, o = {}) => ({ id, name, care: null, program: null, ...o });
const cards = [card('a', 'Amy'), card('b', 'Bo', { program: { id: GYM } }), card('c', 'Cy', { care: { paused: { kind: 'pause', until: '2026-12-30' } } }), card('d', 'Di', { care: { paused: { kind: 'finished' } } }), card('e', 'Eve'), card('f', 'Fay'), card('g', 'Gus', { care: { paused: { kind: 'pause', until: '2026-12-20' } } }), card('h', 'Not ticked')];
const programs = { e: { id: GYM, at: new Date(now - D).toISOString(), acceptedAt: null }, f: { id: GYM2, at: new Date(now - D).toISOString(), acceptedAt: null }, a: { id: GYM2, at: new Date(now - 30 * D).toISOString(), acceptedAt: new Date(now - 29 * D).toISOString() } };
const plan = T.bulkPlan(cards, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'zzz'], GYM, { programs, now });
const row = id => plan.rows.find(r => r.id === id);
ok('only ticked clients on the list are considered', plan.rows.length === 7 && !row('h') && !row('zzz') && plan.label === programLabel(GYM));
ok('a client with nothing in the way gets it', row('a').send && row('a').why === '');
ok('already on that programme: left out, with the reason', !row('b').send && /already on this programme/.test(row('b').why));
ok('on a pause they chose, or finished by choice: left out (no nudges during a break)', !row('c').send && /pause they chose/.test(row('c').why) && !row('d').send && /finished their plan by choice/.test(row('d').why));
ok('…a pause that has ended no longer holds them back', row('g').send);
ok('the same programme already waiting in their app: not sent twice', !row('e').send && /already waiting/.test(row('e').why));
ok('a different unstarted programme is replaced, and the row says which', row('f').send && row('f').why === `replaces ${programLabel(GYM2)}, which they have not started`, row('f').why);
ok('the send list is exactly the rows marked send', plan.send.join() === 'a,f,g');
ok('an unknown programme plans nothing', T.bulkPlan(cards, ['a'], 'nope').programId === null && T.bulkPlan(cards, ['a'], 'nope').send.length === 0 && T.bulkPlan(null, null, GYM).rows.length === 0);
ok('the result line counts sent, left out and failed', T.bulkSummary(plan, [{ id: 'a', ok: true }, { id: 'f', ok: true }, { id: 'g', ok: false }]) === `${programLabel(GYM)}: sent to 2 clients · 4 left out · 1 not sent, try those again` && T.bulkSummary(T.bulkPlan(cards, ['a'], GYM2, { now }), [{ id: 'a', ok: true }]) === `${programLabel(GYM2)}: sent to 1 client`);
const banned = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
ok('no banned word in any row reason', !plan.rows.some(r => banned.test(r.why)));

console.log(fail ? `coach-templates: ${fail} of ${pass + fail} FAILED` : `coach-templates: all ${pass} pass`); process.exit(fail ? 1 : 0);
