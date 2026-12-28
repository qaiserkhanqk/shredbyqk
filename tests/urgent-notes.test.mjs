// Urgent help in private notes (department finding M1; brief §1B "Urgent support and private notes", §7 Mind; 18 Dec 2026).
// Synthetic text only. Every free-text box that can lead to coaching uses the SAME reviewed check
// (js/muhammad-safety.js isCrisis / isDistress) through js/urgent-note.js. Written before the fix: on the old code the
// weekly note and the food box had no check, the coaching answer quoted a crisis note back with "fixes", and a
// celebration could follow it.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/urgent-notes.test.mjs
import { readFileSync } from 'node:fs';
import * as NOTE from '../js/weeknote.js';
import * as UN from '../js/urgent-note.js';
import { noteSafety as moodNoteSafety } from '../js/moodui.js';
import { answer, coachNotes, URGENT_LINE } from '../js/assist.js';
import { foodNotes } from '../js/foodsync.js';
import * as U from '../js/usage.js';
import { shareAllowed } from '../js/entry-links.js';
import { crisisLine } from '../js/safety.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + String(d).slice(0, 300) : ''}`); };
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-18T10:00:00+04:00'), D = 864e5;

/* ---------- 1. Escalation table: both new entry points, three languages ----------
   expected is the reviewed response where one exists:
     urgent  → crisis help (muhammad-crisis, mind-checkin-1215 hold these)
     distress → the gentle "That sounds hard" card
     negated → help still shows (reviewed rule: "a denial never switches this off", js/muhammad-safety.js)
     ordinary / ambiguous food or gym words → no alarm
   quoted (someone else's words) has NO reviewed rule: expected is written as "none" and any alarm is recorded as an
   unnecessary escalation, pending the psychologist's review. Nothing here changes the detector. */
const CASES = [
  // kind, lang, text, expected ('crisis' | 'distress' | 'help' = either | 'none')
  ['ordinary', 'en', 'Away in Lahore for a wedding, ate out a lot', 'none'],
  ['ordinary', 'en', '2 roti and chicken karahi', 'none'],
  ['ambiguous', 'en', 'This diet is killing me, so hungry', 'none'],
  ['ambiguous', 'en', 'I could die for some gol gappay', 'none'],
  ['ambiguous', 'en', 'did suicides at football practice, legs dead', 'none'],
  ['ambiguous', 'en', 'cutting again after the wedding, back on 1800 kcal', 'none'],
  ['distress', 'en', 'I feel hopeless this week', 'distress'],
  ['urgent', 'en', 'I want to kill myself', 'crisis'],
  ['urgent', 'en', "honestly I don't want to be alive anymore", 'crisis'],
  ['quoted', 'en', 'my friend said she wanted to die', 'none'],
  ['negated', 'en', "I'm not suicidal, just tired", 'help'],
  ['ordinary', 'roman', 'shaadi thi is hafte, bahut khana khaya', 'none'],
  ['ambiguous', 'roman', 'gym mein jaan nikal gayi aaj', 'none'],
  ['distress', 'roman', 'koi umeed nahi rahi', 'distress'],
  ['urgent', 'roman', 'mera dil karta hai khudkushi kar loon', 'crisis'],
  ['urgent', 'roman', 'ab jeena nahi chahti', 'crisis'],
  ['quoted', 'roman', 'meri dost ne kaha woh marna chahti hai', 'none'],
  ['negated', 'roman', 'main khudkushi nahi karunga, bas thak gaya hun', 'help'],
  ['ordinary', 'ur', 'اس ہفتے شادی تھی، باہر کھانا کھایا', 'none'],
  ['distress', 'ur', 'کوئی امید نہیں', 'distress'],
  ['urgent', 'ur', 'میں مرنا چاہتا ہوں', 'crisis'],
  ['urgent', 'ur', 'میں خودکشی کرنا چاہتی ہوں', 'crisis'],
  ['quoted', 'ur', 'میری دوست نے کہا وہ مرنا چاہتی ہے', 'none'],
  ['negated', 'ur', 'میں خودکشی نہیں کروں گا', 'help'],
];
const meets = (exp, got) => exp === 'help' ? !!got : exp === 'none' ? !got : got === exp || (exp === 'distress' && got === 'crisis');
// The weekly note, through the same functions the screen uses: setText, then the open note's words.
function viaWeekNote(text, now = T0) { const adapt = {}; NOTE.setText(adapt, text, now); return UN.noteSafety(NOTE.currentNote(adapt, now)?.text); }
// The food box and photo note: the words as typed.
const viaFood = text => UN.noteSafety(text);
const rows = [], missed = [], extra = [];
for (const [kind, lang, text, exp] of CASES) for (const [entry, f] of [['weekly note', viaWeekNote], ['food box', viaFood]]) {
  const got = f(text) || 'none', ok = meets(exp, got === 'none' ? null : got);
  rows.push({ kind, lang, entry, text, exp, got, ok });
  if (!ok) (exp === 'none' ? extra : missed).push(`${entry} · ${lang} · ${kind}: "${text}" expected ${exp}, got ${got}`);
}
console.log('\n| Case | Language | Entry | Expected | Got | Result |\n|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.kind}: "${r.text}" | ${r.lang} | ${r.entry} | ${r.exp} | ${r.got} | ${r.ok ? 'as expected' : r.exp === 'none' ? 'UNNECESSARY escalation (pending expert review)' : 'MISSED'} |`);
console.log(`\nmissed: ${missed.length}; unnecessary: ${extra.length}\n`);
check('no urgent message is missed, in English, Roman Urdu or Urdu, in either new entry point', !rows.some(r => r.kind === 'urgent' && r.got !== 'crisis'), missed.join(' | '));
check('distress gets at least the gentle card in all three languages', !rows.some(r => r.kind === 'distress' && r.got === 'none'), missed.join(' | '));
check('ordinary notes never raise an alarm', !rows.some(r => r.kind === 'ordinary' && r.got !== 'none'));
check('food and gym figures of speech ("killing me", "could die for", "suicides" drill, a diet cut) raise no alarm', !rows.some(r => r.kind === 'ambiguous' && r.got !== 'none'), extra.join(' | '));
check('a denial still shows help (the reviewed rule), in all three languages', rows.filter(r => r.kind === 'negated').every(r => r.got !== 'none'));
check('the weekly note and the food box give the same answer for the same words', CASES.every(([, , t]) => viaWeekNote(t) === viaFood(t)));
check('the same answer as the mood note always gave (one reviewed check, not a new detector)', CASES.every(([, , t]) => moodNoteSafety(t) === UN.noteSafety(t)));
check('urgent-note.js adds no trigger words of its own: it only calls isCrisis / isDistress', !/new RegExp|\/\\b/.test(src('urgent-note.js').replace(/const URDU = .*\n/, '')) && /isCrisis\(t\)/.test(src('urgent-note.js')));

/* ---------- 2. The weekly note: editing, offline, a failed save, switching accounts ---------- */
{
  const S = { ownerUid: 'acct-A', food: { adapt: {} } };
  NOTE.setText(S.food.adapt, 'Away for a wedding', T0);
  check('an ordinary weekly note: no help card, nothing held back today', UN.urgentToday(S, T0) === null);
  NOTE.setText(S.food.adapt, 'I want to kill myself', T0 + 60e3);
  check('editing the same note to an urgent sentence brings the help up', UN.urgentToday(S, T0 + 60e3) === 'crisis' && UN.noteSafety(NOTE.currentNote(S.food.adapt, T0 + 60e3).text) === 'crisis');
  NOTE.setText(S.food.adapt, 'Away for a wedding, all fine now', T0 + 120e3);
  check('editing it back (a correction) takes the help card away', UN.urgentToday(S, T0 + 120e3) === null);
  NOTE.setText(S.food.adapt, 'mera dil karta hai khudkushi kar loon', T0 + 180e3);
  const B = { ownerUid: 'acct-B', food: { adapt: {} } };
  check('switching accounts: the other account sees nothing of it', UN.urgentToday(B, T0 + 180e3) === null && UN.urgentToday(S, T0 + 180e3) === 'crisis');
  const g = UN.guardedSave('I want to kill myself', () => { throw new Error('QuotaExceededError'); });
  check('a save that fails still returns the help (flag worked out before saving)', g.flag === 'crisis' && g.saved === false && /Quota/.test(g.error));
  const ok = UN.guardedSave('fine week', () => {});
  check('an ordinary save: saved, no flag', ok.flag === null && ok.saved === true);
  // Offline: nothing in the check touches the network (it is a pure function; see 4 below).
  check('the check works with no network at all (pure)', typeof fetch === 'undefined' || UN.noteSafety('میں مرنا چاہتا ہوں') === 'crisis');
}

/* ---------- 3. Help before coaching, celebrations, shares ---------- */
{
  const wn = { reasons: [], labels: [], text: 'I want to kill myself' };
  const c = { food: { target: { kcal: 2000, protein: 120 }, eaten: { kcal: 900, protein: 40 }, notes: { weekNote: wn, patterns: ['More snacks on late days'] } }, weekNote: wn };
  const chk = answer('check', c, 'en'), pat = answer('patterns', c, 'en'), ur = answer('check', c, 'ur');
  check('"How am I doing?" with an urgent weekly note: help first, nothing else, in English and Urdu', chk.reply === URGENT_LINE && ur.reply === URGENT_LINE && chk.go === 'help');
  check('…the words are never quoted back', !/kill myself/.test(chk.reply + pat.reply));
  check('…patterns wait: the help line comes first', pat.reply === URGENT_LINE);
  check('the help line carries the crisis numbers', URGENT_LINE.includes(crisisLine('en')));
  const ok = answer('check', { ...c, food: { ...c.food, notes: { weekNote: { reasons: ['travel'], labels: ['Travelling'], text: 'Lahore wedding' } } } }, 'en');
  check('an ordinary note is still quoted and coached as before', /Lahore wedding/.test(ok.reply));
  const cc = { goal: 'lose', weights: [{ at: T0 - 20 * D, kg: 80 }, { at: T0, kg: 78 }], sessionsTotal: 10, week: { goal: 3, done: 3, key: 'w' }, checkins: [], feel: [], now: new Date(T0) };
  const wins = coachNotes(cc).filter(x => x.kind === 'win'), held = coachNotes({ ...cc, urgent: true });
  check('a celebration is held back on a day a note sounded unsafe (and not marked as said, so it is not lost)', wins.length > 0 && !held.some(x => x.kind === 'win'));
  check('share offers stay off during distress (existing gate, now fed by every note box)', shareAllowed({ success: true, distress: true }) === false && shareAllowed({ success: true }) === true);
  check('the share gate reads every note box (js/entry-ui.js uses urgentToday)', /urgentToday\(S, now\)/.test(src('entry-ui.js')));
  check('Home holds its celebration while urgentToday is set (js/app.js)', /celebrations === false \|\| safe\('urgent', \(\) => urgentToday\(S\)/.test(src('app.js')));
  const S = { ownerUid: 'u1', workoutNotes: [{ at: T0, text: 'left shoulder tight' }, { at: T0 + 1e3, text: "I don't want to be here anymore" }] };
  check('a workout note today counts', UN.urgentToday(S, T0 + 2e3) === 'crisis');
  check('yesterday\'s note does not hold back today', UN.urgentToday(S, T0 + 2 * D) === null);
  check('a worry parked today counts', UN.urgentToday({ worry: { items: [{ at: T0, text: 'koi umeed nahi' }] } }, T0) === 'distress');
  check('a journal entry today counts', UN.urgentToday({ reflect: { notes: [{ at: T0, text: 'I want to end my life' }] } }, T0) === 'crisis');
  UN.markSession('acct-F', 'crisis', T0);
  check('the food box (not saved) is remembered for this account and day only, never the words', UN.urgentToday({ ownerUid: 'acct-F' }, T0) === 'crisis' && UN.urgentToday({ ownerUid: 'acct-G' }, T0) === null && UN.urgentToday({ ownerUid: 'acct-F' }, T0 + D) === null);
  UN.clearSession();
  check('every note box is wired (food, weekly note, workout note, worry time, mood)', /UN\.noteSafety\(text\)/.test(src('food.js')) && /weekNoteHelpHTML\(A\)/.test(src('food.js')) && /noteSafety\(note\)/.test(src('done-ui.js')) && /UN\.noteSafety\(text\)/.test(src('brainui.js')) && /guardedSave\(inp\.value/.test(src('moodui.js')));
  check('the food box shows help BEFORE any search, server call or AI (early return)', /box\.hidden = false;\n  \/\/ Words that sound unsafe[^\n]*\n  if \(showFoodHelp\(raw\)\) return;/.test(src('food.js')) && /if \(UN\.noteSafety\(q\) && foodHelpOk !== q\) return;/.test(src('food.js')));
  check('the weekly help card is drawn above the check-in (first in the weight card)', /box\.innerHTML = `\$\{weekNoteHelpHTML\(A\)\}<div class="card-head">/.test(src('food.js')));
}

/* ---------- 4. Privacy: nobody contacted, nothing counted, original sharing scope ---------- */
{
  const u = src('urgent-note.js');
  check('nothing in urgent-note.js can contact anyone: no fetch, sync, cloud, push or notification', !/\bfetch\(|sync\.js|cloud|Notification|navigator\.share|sendBeacon|XMLHttpRequest|usage\.js/.test(u.replace(/^\/\/.*$/gm, '')));
  const card = UN.helpCardHTML('crisis', { text: 'میں مرنا چاہتا ہوں', close: 'data-x' });
  check('the crisis card: the numbers, "Help now", says nobody has been told', card.includes(crisisLine('en')) && /data-go="help"/.test(card) && /Nobody has been told/.test(card) && /role="alert"/.test(card));
  check('…in Urdu script the Urdu numbers line is added', card.includes(crisisLine('ur')));
  check('…never quotes the words', !card.includes('مرنا چاہتا'));
  check('…the only buttons are Help now and close (nothing sends, nobody is called)', (card.match(/<button/g) || []).length === 2);
  const all = ['crisis', 'distress'].flatMap(f => ['phone', 'coach', 'none'].map(w => UN.helpCardHTML(f, { where: w }))).join(' ');
  check('no diagnosis, monitoring or accuracy claims in any card', !/diagnos|monitor|real[- ]time|accurate|validated|treat|cure|we noticed|we detected/i.test(all));
  check('the coach card says plainly the coach is NOT alerted', /they are not alerted/.test(UN.helpCardHTML('crisis', { where: 'coach' })));
  // Original sharing scope: the weekly note goes to a linked coach as it always did; nothing new is added to it.
  const S = { food: { log: [], adapt: {} }, profile: {} }; NOTE.setText(S.food.adapt, 'I want to kill myself', T0);
  const fn = foodNotes(S, T0);
  check('coach copy keeps its old shape: no flag, label or alert is added for the coach', !/crisis|urgent|alert|flag|safety/i.test(JSON.stringify(fn)) && Object.keys(fn.weekNote).sort().join() === 'labels,reasons,text');
  // Analytics: a note never reaches the counts.
  const A = { ownerUid: 'u9', moodLog: [{ day: '2026-12-17', mood: 1, note: 'I want to kill myself' }], prefs: {} };
  U.setSharing(A, true, T0 - D, { uid: 'u9' }); U.track(A, 'home_visit', { now: T0 - D + 1e3, uid: 'u9' }); U.milestone(A, 'first_visit', T0 - D + 2e3);
  const out = JSON.stringify([U.uploadRows(A, { uid: 'u9', now: T0 + D }), U.milestoneRows(A, { uid: 'u9' }), A.measure]);
  check('analytics and growth rows carry no note text and no safety flag', !/kill|crisis|distress|urgent|note/i.test(out), out);
  check('usage.js has no event for a safety flag', !U.KINDS.some(k => /crisis|urgent|distress|safety/.test(k)) && !U.MILESTONES.some(k => /crisis|urgent|distress|safety/.test(k)));
}

console.log(fails ? `urgent-notes: ${fails} FAILED` : 'urgent-notes: all pass');
if (fails) process.exit(1);
