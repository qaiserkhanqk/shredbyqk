// Eye and ear symptoms: safety of what the screen shows (QK final brief §3, 19 Dec 2026).
// Renders js/senses-ui.js and js/hearing-ui.js against a small DOM stand-in (no browser), and checks the pure rules
// in js/senses.js. The browser journey is tests/hearing-ui.cjs.
// Reproduced on v304 / 5a617201 before the fix: a lone Yes to the sudden eye or sudden hearing question left the
// listening exercise card visible, showed the routine plan and "What stands out" tiles, gave only a generic
// "needs a professional soon" line, and a fully answered eye area with the sudden-eye Yes said "Nothing stands out".
// Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/senses-safety.test.mjs
import assert from 'node:assert/strict';

const nodes = {};
const el = id => nodes[id] ||= {
  id, hidden: false, innerHTML: '', textContent: '', focused: 0, scrolled: 0, attrs: {},
  addEventListener(type, fn) { this['on' + type] = fn; },
  querySelectorAll() { return []; }, querySelector() { return null; },
  focus() { this.focused++; }, scrollIntoView() { this.scrolled++; },
  setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; },
  classList: { contains: () => true },
};
let flagOn = true, writes = 0, message = '';
const docListeners = {};
globalThis.document = { querySelector: el, querySelectorAll: () => [], addEventListener(t, fn) { (docListeners[t] ||= []).push(fn); }, hidden: false };
globalThis.localStorage = { getItem: k => k === 'shred_proto_flags_v1' ? JSON.stringify({ listeningPractice: flagOn, hearingCheck: flagOn }) : null, setItem() {} };
const S = { profile: {}, senses: { answers: {} } };
const app = { S, persist() { writes++; }, toast(t) { message = t; }, go() {} };

const SE = await import('../js/senses.js');
const UI = await import('../js/senses-ui.js');
const HU = await import('../js/hearing-ui.js');
UI.initSenses(app); HU.initHearing(app);
const click = (id, sel, dataset = {}) => el(id).onclick({ target: { closest: s => (s === sel ? { dataset } : null) } });
const answer = (seq, v = true) => click('#senses', '[data-seq]', { seq, v: v ? '1' : '0' });
const shown = () => [el('#seUrgent').hidden ? '' : el('#seUrgent').innerHTML, el('#seCheck').innerHTML, el('#seResultPlan').innerHTML, el('#seHearing').hidden ? '' : el('#seHearing').innerHTML].join(' ');
const reset = () => { S.senses = { answers: {} }; for (const k of Object.keys(nodes)) delete nodes[k]; UI.initSenses(app); HU.initHearing(app); };

let n = 0, fails = 0;
const ok = async (name, fn) => { try { await fn(); n++; console.log('ok  ', name); } catch (e) { fails++; console.log('FAIL', name, '\n     ', e.message); } };

// ---------- Reproductions (failed before the fix) ----------
for (const [id, words] of [['suddenSight', 'Seek emergency care now.'], ['suddenEye', 'Seek emergency care now.'], ['suddenEar', 'Get medical help immediately.']]) {
  await ok(`a lone Yes to ${id} shows "${words}" at once, focused and announced, and hides plan, tiles and practice`, () => {
    reset(); UI.renderSenses(); assert.ok(!/Seek emergency|medical help immediately/.test(shown()));
    S.senses.answers[id] = true; UI.renderSenses(); // a saved answer: re-entry, a deep link or a restored session
    const u = el('#seUrgent');
    assert.equal(u.hidden, false, 'urgent block visible');
    assert.ok(u.innerHTML.includes(words), u.innerHTML);
    assert.ok(u.focused >= 1, 'focus moves to the urgent block');
    assert.equal(el('#seHearing').hidden, true, 'listening practice hidden');
    assert.equal(el('#seResultPlan').innerHTML, '', 'no tiles, plan or reassurance');
    assert.ok(!/Nothing stands out|All answered|to work on/i.test(shown()));
  });
}
await ok('the same urgent state from a tap: focus, persisted at once (no Save needed), practice withdrawn', () => {
  reset(); UI.renderSenses(); writes = 0; answer('suddenEar');
  assert.ok(el('#seUrgent').innerHTML.includes('Get medical help immediately.'));
  assert.ok(el('#seUrgent').focused >= 1); assert.ok(writes >= 1, 'answer saved without pressing Save');
  assert.equal(el('#seHearing').hidden, true);
  // 25 Dec 2026, deliberate change (Digital Twin brief, requirement 20; tests/tw-senses.test.mjs). Was: tapping Yes
  // again (answer blank) hid the urgent action. A blank is not a No, so the action stays, asks for an answer, and the
  // practice stays withdrawn; an explicit No is what closes it.
  answer('suddenEar'); // tap Yes again: answer blank
  assert.equal(el('#seUrgent').hidden, false); assert.ok(el('#seUrgent').innerHTML.includes('Get medical help immediately.')); assert.ok(el('#seUrgent').innerHTML.includes('A blank is not a No'));
  assert.equal(el('#seHearing').hidden, true);
  answer('suddenEar', false); // an explicit No
  assert.equal(el('#seUrgent').hidden, true);
});
await ok('a fully answered eye area with an urgent Yes never says "Nothing stands out"', () => {
  reset(); Object.assign(S.senses.answers, { test2y: true, near: false, screens: false, diabetes: false, flashes: false, suddenSight: false, eyeUrgent: true });
  UI.renderSenses(); assert.ok(!/Nothing stands out/i.test(shown())); assert.ok(el('#seUrgent').innerHTML.includes('urgent eye care today'));
});

// ---------- Rules ----------
await ok('emergency (sight loss, severe pain) is separate from other urgent eye symptoms', () => {
  assert.equal(SE.urgency({ suddenSight: true }).level, 'emergency');
  assert.equal(SE.urgency({ eyeUrgent: true }).level, 'urgent');
  assert.equal(SE.urgency({ suddenEar: true }).level, 'urgent');
  assert.equal(SE.urgency({ suddenEar: true, eyeUrgent: true }).level, 'urgent');
  assert.equal(SE.urgency({ suddenEar: true, suddenSight: true }).items[0].id, 'suddenSight', 'emergency listed first');
  assert.equal(SE.urgency({}).level, null); assert.equal(SE.urgency({ suddenSight: false, suddenEar: false }).level, null);
  assert.equal(SE.urgency({ suddenEar: true }).items[0].head, 'Get medical help immediately.');
  assert.equal(SE.urgency({ suddenSight: true }).items[0].head, 'Seek emergency care now.');
  assert.match(SE.urgency({ eyeUrgent: true }).items[0].body, /flashes|floaters|shadow|painful red eye/);
});
await ok('the old combined answer (suddenEye) is handled as an emergency, never split by guesswork', () => {
  const u = SE.urgency({ suddenEye: true });
  assert.equal(u.level, 'emergency'); assert.equal(u.items[0].head, 'Seek emergency care now.');
  assert.match(u.items[0].body, /flashes|floaters|painful red eye/);
});
await ok('an unanswered or part-answered area gives no all-clear; a complete one gives no reassurance either', () => {
  assert.equal(SE.areaStatus({}, 'eyes').state, 'unanswered');
  assert.equal(SE.areaStatus({ test2y: true }, 'eyes').state, 'partial');
  const all = Object.fromEntries(SE.AREAS.find(a => a.id === 'eyes').qs.map(q => [q.id, !!q.good]));
  assert.equal(SE.areaStatus(all, 'eyes').state, 'complete');
  for (const a of [{}, { test2y: true }, all]) assert.ok(!/nothing stands out|all clear|healthy|normal/i.test(SE.areaStatus(a, 'eyes').label || ''));
});
await ok('a mouth ulcer red flag counts in its own area (no all-clear) but does not hide the plan', () => {
  const mouth = { bleed: false, twice: true, dentist: true, tobacco: false, ulcer: true };
  assert.notEqual(SE.areaStatus(mouth, 'mouth').label, 'All answered');
  reset(); Object.assign(S.senses.answers, mouth); UI.renderSenses();
  assert.equal(el('#seUrgent').hidden, true, 'not an emergency');
  assert.ok(/3 weeks/.test(el('#seResultPlan').innerHTML));
});
await ok('the mouth section is kept', () => assert.ok(SE.AREAS.some(a => a.id === 'mouth' && a.qs.length >= 5)));
await ok('no diagnosis, cure or accuracy words in anything the screen can show', () => {
  const texts = [...SE.AREAS.flatMap(a => a.qs.map(q => q.q)), ...Object.values(SE.URGENT).flatMap(x => [x.head, x.body])].join(' ');
  for (const bad of ['diagnos', 'accurate', 'validated', 'cure', 'unlock', 'elevate', 'treat']) assert.ok(!texts.toLowerCase().includes(bad), bad);
});

// ---------- Listening practice guard ----------
  // 21 Dec 2026: QK "Turn on everything" (20 Dec): this switch now ships ON; the checks follow the new default.
await ok('practice on by default, a saved off still turns it off, and the old hearingCheck key is ignored', async () => {
  const PF = await import('../js/proto-flags.js');
  assert.equal(PF.PROTO_FLAGS.listeningPractice.default, true);
  assert.equal('hearingCheck' in PF.PROTO_FLAGS, false);
  assert.equal(PF.readProtoFlags({ getItem: () => JSON.stringify({ hearingCheck: false }) }).listeningPractice, true);
  assert.equal(PF.readProtoFlags({ getItem: () => JSON.stringify({ listeningPractice: false }) }).listeningPractice, false);
  assert.match(PF.PROTO_FLAGS.listeningPractice.label, /Listening practice/);
});
await ok('switch off: no card on the symptoms screen and the practice screen offers nothing to start', () => {
  flagOn = false; reset(); UI.renderSenses(); HU.renderHearing();
  assert.equal(el('#seHearing').hidden, true); assert.equal(el('#hrnMain').hidden, true);
  assert.ok(!/data-hrnstart/.test(el('#hrnOff').innerHTML)); flagOn = true;
});
await ok('urgent answer: the practice screen shows the urgent action instead, even by direct link', () => {
  for (const [id, words] of [['suddenEar', 'Get medical help immediately.'], ['suddenSight', 'Seek emergency care now.'], ['eyeUrgent', 'urgent eye care today']]) {
    reset(); S.senses.answers[id] = true; HU.renderHearing();
    assert.equal(el('#hrnMain').hidden, true, id); assert.ok(el('#hrnOff').innerHTML.includes(words), id);
    assert.equal(el('#hrnOff').attrs.role, 'alert', id);
  }
});
await ok('switch on, no urgent answer: card says "Listening practice" and makes no hearing claim', () => {
  // 25 Dec 2026, deliberate change (Digital Twin brief, requirement 20). Was: with every question blank the practice
  // was open. A blank is not a No: the card now asks for the sudden-hearing answer and offers no way in; an explicit
  // No opens it.
  reset(); UI.renderSenses(); HU.renderHearing();
  assert.equal(el('#seHearing').hidden, false); assert.match(el('#seHearing').innerHTML, /Listening practice/);
  assert.ok(!/Check your hearing in noise|track how well|hearing test|score/i.test(el('#seHearing').innerHTML)); assert.match(el('#seHearing').innerHTML, /cannot check your hearing/);
  assert.ok(!/data-sehearing/.test(el('#seHearing').innerHTML)); assert.match(el('#seHearing').innerHTML, /A blank is not a No/);
  assert.equal(el('#hrnMain').hidden, true); assert.ok(!/data-hrnstart/.test(el('#hrnOff').innerHTML));
  S.senses.answers.suddenEar = false; UI.renderSenses(); HU.renderHearing();
  assert.match(el('#seHearing').innerHTML, /data-sehearing/); assert.equal(el('#hrnMain').hidden, false);
});

console.log(`senses-safety: ${n} passed, ${fails} failed`);
if (fails) process.exit(1);
