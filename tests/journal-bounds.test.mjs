// The four kinds of writing and the private journal's boundary (js/journal-bounds.js), master brief 23 Dec 2026 section 10 item 3.
// Proves: each composer line says what it is, who reads it and where it is kept; the analysis opt-in is off by default;
// with it off no code path reads journal words for suggestions (the readers are listed and exercised); export and
// delete work; the journal's safety check is disclosed. Run: TZ=Asia/Dubai node tests/journal-bounds.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import * as JB from '../js/journal-bounds.js';
import * as RF from '../js/reflect.js';
import * as MA from '../js/mind-adapt.js';
import * as O from '../js/owner.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 400)}`}`); };
const ROOT = new URL('..', import.meta.url).pathname, read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const NOW = new Date(2026, 11, 23, 10, 0, 0).getTime();

/* ---- 1. Four kinds, each with one line ---- */
const lines = { journal: JB.kind('journal'), checkin: JB.kind('checkin'), shared: JB.kind('checkin', { shared: true, coachName: 'Sara Khan' }), talk: JB.kind('ai', { kept: false }), ai: JB.kind('ai'), aiLive: JB.kind('ai', { live: true, coachName: 'Sara' }), human: JB.kind('human', { coachName: 'Sara' }) };
ok('four kinds', JB.KINDS.join() === 'journal,checkin,ai,human');
ok('the four labels are different', new Set([lines.journal.label, lines.checkin.label, lines.ai.label, lines.human.label]).size === 4);
ok('journal: only you, on this phone', /Only you can read it/.test(lines.journal.line) && /Kept on this phone/.test(lines.journal.line));
ok('check-in: only you, on this phone; a shared one names the coach and says it is sent', /Only you/.test(lines.checkin.line) && /Your coach Sara can read this note/.test(lines.shared.line) && /sent/.test(lines.shared.line));
ok('AI chat: written by the app, not by a person, in every form', [lines.talk, lines.ai, lines.aiLive].every(x => /Written by the app, not by a person\./.test(x.line)));
ok('AI chat says where the words are: not saved, this phone, or the coach\'s server', /not saved or sent/.test(lines.talk.line) && /Kept on this phone/.test(lines.ai.line) && /Your coach Sara can read this chat/.test(lines.aiLive.line) && /coach's server/.test(lines.aiLive.line));
ok('message to a person: names the coach, promises no reply time', /your coach Sara/.test(lines.human.label) && /when they are available/.test(lines.human.line) && !/minutes|hours|soon|straight away/.test(lines.human.line));
ok('nothing implies a therapist, a team or monitoring', Object.values(lines).every(x => !/therapist|counsellor|team|monitor|watch/i.test(x.label + x.line)));
ok('every line is short (20 words or fewer per sentence)', Object.values(lines).every(x => x.line.split(/\.\s+/).every(s => s.split(/\s+/).length <= 20)));
ok('the HTML carries the kind for tests and screen readers read it as text', /data-write-kind="journal"/.test(JB.kindHTML('journal')) && JB.kindHTML('nope') === '');
ok('the saved line is exactly "Saved on this phone."', JB.SAVED_LINE === 'Saved on this phone.');

/* ---- 2. The opt-in: off by default, separate, withdrawn at once ---- */
const S = { prefs: {}, reflect: RF.addNote(RF.addNote(null, 'I keep worrying about the exam and what if I fail', 'free', NOW - 864e5), 'Tomorrow: call the bank', 'tomorrow', NOW) };
ok('off by default', JB.analysisAllowed(S) === false && JB.analysisAllowed({}) === false && JB.analysisAllowed(null) === false);
ok('off: journalTextFor gives nothing', JB.journalTextFor(S).length === 0 && JB.gated(S, 'what if') === '');
ok('only the exact value true switches it on', [1, 'true', 'yes', {}].every(v => JB.analysisAllowed({ prefs: { journalAnalysis: v } }) === false));
JB.setAnalysis(S, true);
ok('on: the words are available, newest last', JB.analysisAllowed(S) && JB.journalTextFor(S).length === 2 && /bank/.test(JB.journalTextFor(S)[1]));
JB.setAnalysis(S, false);
ok('withdrawn: nothing again, and the setting is removed', JB.journalTextFor(S).length === 0 && !('journalAnalysis' in S.prefs));
ok('the footer shows the box unticked by default and ticked when on', !/checked/.test(JB.footerHTML({})) && /id="jrUse" checked/.test(JB.footerHTML({ on: true })));
ok('the footer discloses the local safety check', JB.footerHTML({}).includes(JB.JOURNAL_CHECK_LINE) && /Nothing is sent/.test(JB.JOURNAL_CHECK_LINE));
ok('the footer shows the save state only after a save', !/jrSaved/.test(JB.footerHTML({})) && /Saved on this phone\./.test(JB.footerHTML({ saved: true })));
ok('delete all asks twice', /data-jx="wipe"/.test(JB.footerHTML({ count: 2 })) && /data-jx="wipe-yes"/.test(JB.footerHTML({ count: 2, confirmWipe: true })) && /cannot be undone/.test(JB.footerHTML({ count: 2, confirmWipe: true })));
ok('with no entries there is nothing to export or delete', !/data-jx/.test(JB.footerHTML({ count: 0 })));

/* ---- 3. The readers: who touches journal words ---- */
// Every file in js/ that reads the text of a journal entry (S.reflect.notes[...].text, or reflect.js's own state).
const files = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js'));
const touches = files.filter(f => /reflect\??\.notes|\.notes\b[^\n]{0,80}\.text|journalText/.test(read(`js/${f}`)) && /reflect|journal/i.test(read(`js/${f}`)));
const textReaders = touches.filter(f => { const s = read(`js/${f}`); return /reflect\??\.notes[^\n]{0,160}\.text|journalText|n\.text[^\n]{0,200}data-jdel|notes\.push\(\{[^\n]*text/.test(s); });
// Allowed, each for a stated reason. A new reader fails this test until it is added here on purpose.
const ALLOWED = {
  'reflect.js': 'the journal\'s own module: writes and deletes entries',
  'brainui.js': 'shows the member their own entries',
  'urgent-note.js': 'the disclosed safety hold on the phone (not analysis, sends nothing)',
  'journal-bounds.js': 'the gate itself, export and delete',
  'mind-adapt.js': 'a suggestion reader: gated on the opt-in (checked below)',
};
const strangers = textReaders.filter(f => !(f in ALLOWED));
ok(`journal words are read only by the listed files (${textReaders.join(', ')})`, !strangers.length, strangers);
// Wider net: any file that reaches the journal's list at all must be known. Three more only count entries by date.
const COUNT_ONLY = ['mind-return.js', 'mind-week.js', 'brain-signals.js'];
const reach = files.filter(f => /reflect\??\.notes|getRF\(\)\.notes|RF\.(addNote|deleteNote)\(/.test(read(`js/${f}`)) && /reflect/i.test(read(`js/${f}`)));
ok(`every file that reaches the journal list is known (${reach.join(', ')})`, reach.every(f => f in ALLOWED || COUNT_ONLY.includes(f)), reach.filter(f => !(f in ALLOWED) && !COUNT_ONLY.includes(f)));
ok('no file passes journalText into the suggestion engine today', !files.some(f => f !== 'mind-adapt.js' && /journalText\s*:/.test(read(`js/${f}`))), files.filter(f => f !== 'mind-adapt.js' && /journalText\s*:/.test(read(`js/${f}`))));
ok('mind-adapt.js reads journalText only behind the opt-in', (s => (s.match(/ctx\.journalText/g) || []).length === 1 && /prefs\?\.journalAnalysis === true \? ctx\.journalText : ''/.test(s))(read('js/mind-adapt.js')));
// Exercised: the same worried entry gives no "worry time" card with the opt-in off, and gives it with the opt-in on.
const base = () => ({ prefs: {}, moodLog: [], mindAdapt: {} });
const worried = 'I keep worrying about the exam and what if I fail';
const off = MA.offer(base(), NOW, { journalText: worried }), on = MA.offer({ ...base(), prefs: { journalAnalysis: true } }, NOW, { journalText: worried });
ok('opt-in off: a worried journal entry leads to no suggestion', off === null || off.why !== 'worried-note', off);
ok('opt-in on: the same entry may lead to the worry-time offer', on?.why === 'worried-note', on);
ok('the weekly Mind counts use dates only, never the words', ['mind-return.js', 'mind-week.js', 'brain-signals.js'].every(f => !/reflect\??\.notes[^\n]{0,160}\.text/.test(read(`js/${f}`))));
ok('the journal screen runs its check through the one policy, as a private note', /AP\.screen\(txt, \{ source: 'note', private: true/.test(read('js/brainui.js')));

/* ---- 4. Export and delete ---- */
const txt = JB.exportText(S.reflect, NOW);
ok('export holds every entry, oldest first, with its date', /2 entries/.test(txt) && txt.indexOf('worrying') < txt.indexOf('call the bank') && /2026-12-22/.test(txt) && /2026-12-23 \(tomorrow\)/.test(txt));
ok('export of an empty journal still makes a file', /0 entries/.test(JB.exportText(null, NOW)));
ok('the file name carries the date and is not an app storage name', JB.exportName(NOW) === 'journal-2026-12-23.txt');
const wiped = JB.deleteAll({ ...S.reflect, gratitude: [{ at: 1, items: ['tea'] }] });
ok('delete all removes every entry and leaves the rest of Reflect', wiped.notes.length === 0 && wiped.gratitude.length === 1);
ok('one entry can still be deleted on its own (existing)', RF.deleteNote(S.reflect, S.reflect.notes[0].id).notes.length === 1);

/* ---- 5. Where it is kept ---- */
const NEVER = read('tests/privacy-payloads.test.mjs');
ok('journal entries and voice notes are on the "never leaves in a sync" list', /'reflect'/.test(NEVER) && /'voiceNotes'/.test(NEVER));
ok('voice notes are in the owner inventory, with their audio store', Object.values(O.PERSONAL).flat().includes('voiceNotes') && O.STORES['personal-db'].includes('shred_voice_notes'));
ok('the opt-in lives with the app\'s settings (no new store)', 'prefs' in O.HARMLESS);
ok('deleting all data removes the voice-note audio store too', /const APP_DBS = \[[^\]]*'shred_voice_notes'/.test(read('js/app.js')));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
