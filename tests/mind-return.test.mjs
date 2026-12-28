// Coming back to Mind after a gap, and the privacy and opt-in rules for everything added on 22 Dec 2026 (five-star Mind).
// Run: TZ=Asia/Dubai node tests/mind-return.test.mjs
import fs from 'fs';
import * as RT from '../js/mind-return.js';
import * as MD from '../js/mood.js';
import * as O from '../js/owner.js';
import { RETURN_DAYS } from '../js/homecontext.js';
import { nextStep as cardFor } from '../js/today.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5, NOW = new Date('2026-12-23T10:00:00').getTime();
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const code = f => src(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const mood = (ago, m = 3) => ({ day: MD.dayKey(NOW - ago * DAY), at: NOW - ago * DAY, mood: m });

// Last activity.
ok('nothing at all: no last activity', RT.lastActivity({}, NOW) === null && RT.lastActivity(undefined, NOW) === null);
ok('the latest of any Mind activity counts', RT.lastActivity({ moodLog: [mood(20)], calm: [{ at: NOW - 9 * DAY }], reflect: { notes: [{ at: NOW - 12 * DAY }] }, worry: { items: [{ at: NOW - 30 * DAY }] } }, NOW) === NOW - 9 * DAY);
ok('a wind-down night counts', RT.lastActivity({ mindPlus: { wind: { nights: { [MD.dayKey(NOW - 3 * DAY)]: ['lights'] } } } }, NOW) > NOW - 4 * DAY);
ok('a time in the future (wrong phone clock) is ignored', RT.lastActivity({ calm: [{ at: NOW + 5 * DAY }, { at: NOW - 8 * DAY }] }, NOW) === NOW - 8 * DAY);

// When the card shows.
ok('the gap is the same 7 days Home uses', RT.RETURN.gapDays === 7 && RETURN_DAYS === 7);
ok('new person: no welcome back', RT.returning({}, NOW) === null);
ok('6 days away: nothing', RT.returning({ moodLog: [mood(6)] }, NOW) === null);
ok('7 days away: welcome back', RT.returning({ moodLog: [mood(7)] }, NOW)?.title === 'Welcome back');
ok('counted in calendar days, not hours', RT.returning({ calm: [{ at: new Date('2026-12-16T23:50:00').getTime() }] }, NOW) !== null);
ok('60 days away: the same card, no different tone', JSON.stringify({ ...RT.returning({ moodLog: [mood(60)] }, NOW), last: 0 }) === JSON.stringify({ ...RT.returning({ moodLog: [mood(7)] }, NOW), last: 0 }));
const S = { moodLog: [mood(10)] };
S.mindPlus = RT.dismiss(S.mindPlus, S, NOW);
ok('put away: gone', RT.returning(S, NOW) === null);
ok('putting it away keeps the other saved things', RT.dismiss({ wind: { nights: { a: ['lights'] } } }, S, NOW).wind.nights.a.length === 1);
{ const later = NOW + 40 * DAY, S2 = { moodLog: [mood(10), { day: MD.dayKey(NOW + 2 * DAY), at: NOW + 2 * DAY, mood: 3 }], mindPlus: S.mindPlus };
  ok('a later gap shows it again', RT.returning(S2, later)?.title === 'Welcome back'); }
{ // Never while the care card is due: that card speaks first and alone.
  const low = { moodLog: [0, 1, 2].map(i => mood(i, 1)), calm: [] };
  ok('sanity: three lowest days in a row make the care card due', !!MD.careDue(low, NOW));
  const real = Date.now; let gapButCare;
  // A gap in everything except a run of low days cannot happen (the low days are activity), so check the guard itself.
  gapButCare = /let care = null; try \{ care = careDue\(S, now\); \} catch \{ care = null; \}\s*\n\s*if \(care\) return null;/.test(src('js/mind-return.js'));
  ok('the care-card guard is in place before the card is returned', gapButCare && RT.returning(low, NOW) === null);
  Date.now = real; }

// Wording: no guilt, no counting.
const r = RT.returning({ moodLog: [mood(45)] }, NOW), words = [r.title, r.body, r.action.label, r.close].join(' ');
ok('never says how long, never mentions a run or what was missed', !/\d+ (day|week|month)s?|\bdays\b|\bweeks\b|streak|in a row|missed|lost|broke|broken|been a while|long time|where (have|were) you|haven'?t|should|must|need to|fell off|slipp|behind|again\b/i.test(words), words);
ok('says there is nothing to catch up on and that saved things are still here', /Nothing to catch up on/.test(r.body) && /still here, on this phone/.test(r.body));
ok('offers the smallest step, a length the timer has', r.action.minutes === 2 && r.action.label === 'Two minutes of slow breathing');
ok('none of the words the app never uses', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock|elevate|revolutionis\w*|game-changer)\b/i.test(words));

/* ---------- Privacy: what was added stays on the phone ---------- */
ok('S.mindPlus is on the personal-data list, under mind and wellbeing', O.PERSONAL['mind and wellbeing'].includes('mindPlus'));
for (const f of ['js/sync.js', 'js/dash.js', 'js/coachperf.js', 'js/cloud.js', 'js/brain-today.js', 'js/foodsync.js', 'js/coach-rehab.js'])
  if (fs.existsSync(new URL('../' + f, import.meta.url))) ok(`${f} does not read S.mindPlus or import a mind-* module`, !/mindPlus|mind-(week|winddown|return|breath|plus-ui)/.test(code(f)));
for (const f of ['js/mind-breath.js', 'js/mind-week.js', 'js/mind-winddown.js', 'js/mind-return.js', 'js/mind-plus-ui.js'])
  ok(`${f} makes no network call and keeps nothing outside S`, !/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|navigator\.share|cloud\b|supabase/i.test(code(f)));
ok('the new screen code writes only S.mindPlus and the mood note it was asked to remove', (() => { const w = [...code('js/mind-plus-ui.js').matchAll(/\bS\.(\w+)\s*=[^=]/g)].map(m => m[1]); return w.sort().join() === 'mindPlus,mindPlus,moodLog'; })(), [...code('js/mind-plus-ui.js').matchAll(/\bS\.(\w+)\s*=[^=]/g)].map(m => m[1]));
ok('the export goes through the app\'s own save-file step, nowhere else', /ctx\.save\(WK\.exportName/.test(src('js/mind-plus-ui.js')) && /save: \(n, t, ty\) => saveFile\(n, t, ty\)/.test(src('js/app.js')));

/* ---------- Where it sits: never in front of Help now ---------- */
const html = src('index.html');
const pos = id => html.indexOf(`id="${id}"`);
const helpBtn = html.indexOf('data-go="help">Help now</button>');
ok('Help now is still the first button on Mind, above everything added', helpBtn > 0 && helpBtn > html.indexOf('id="brain"') && helpBtn < pos('mindHelp') && helpBtn < pos('mindBack') && helpBtn < pos('mindPlus'));
ok('order on the screen: help card, welcome back, mood check-in, recent changes, your week, tools', pos('mindHelp') < pos('mindBack') && pos('mindBack') < pos('moodMind') && pos('moodMind') < pos('mindRecent') && pos('mindRecent') < pos('mindPlus') && pos('mindPlus') < pos('mindToolsHost'), ['mindHelp', 'mindBack', 'moodMind', 'mindRecent', 'mindPlus', 'mindToolsHost'].map(pos));
ok('the welcome-back host starts hidden', /<div class="stack" id="mindBack" hidden><\/div>/.test(html));
const ui = code('js/mind-plus-ui.js');
ok('no filled button is added (one filled button per view)', !/class="[^"]*\bcta\b/.test(ui) && !/class="[^"]*\bprimary\b/.test(ui));
ok('nothing added opens a sheet, a dialog or an overlay', !/openSheet|showModal|<dialog|overlay|position:\s*fixed/.test(ui));
ok('the new code does not touch the help screen, the safety numbers or the support sheet', !/helpnow|safety\.js|urgent|showSupport|needsSupport|crisis/i.test(ui + code('js/mind-week.js') + code('js/mind-winddown.js') + code('js/mind-return.js') + code('js/mind-breath.js')));

/* ---------- Faith stays opt-in ---------- */
const newText = ['js/mind-breath.js', 'js/mind-week.js', 'js/mind-winddown.js', 'js/mind-return.js', 'js/mind-plus-ui.js'].map(code).join('\n');
ok('nothing added carries faith wording', !/\b(dua|du'a|quran|qur'an|recitation|alhamdulillah|inshallah|insha'allah|allah|salah|prayer|pray|surah|ayah|dhikr|sukoon|bismillah|ramadan|blessing|blessed|god)\b/i.test(newText), newText.match(/\b(dua|quran|recitation|alhamdulillah|allah|prayer|pray|sukoon|god)\b/i));
const base = { signedUp: true, focus: 'calm', calmedToday: false, noTraining: true, hour: 10, weekday: 3 };
const off = cardFor({ ...base, faith: false }), on = cardFor({ ...base, faith: true }), unset = cardFor(base);
if (off?.kind === 'calm' && on?.kind === 'calm') {
  ok('Home calm card: no recitation or dua named unless chosen', !/recitation|dua/i.test(JSON.stringify(off)) && !/recitation|dua/i.test(JSON.stringify(unset)), off);
  ok('Home calm card: someone who chose them still sees them named', /recitation and a dua/.test(on.sub || JSON.stringify(on)));
} else {
  const t = src('js/today.js');
  ok('Home calm card: recitation and dua are named only when s.faith is true', /sub: s\.faith \? 'Slow breathing, a short recitation and a dua\.' : 'Slow breathing, with a timer to follow\.'/.test(t));
  ok('Home calm card: no other line names them without the check', (t.match(/a short recitation and a dua/g) || []).length === 1);
}
ok('Home gets the choice from the Peace settings', /faith: calmFaithOn\(S\)/.test(src('js/app.js')) && /faithOn as calmFaithOn \} from '\.\/calm\.js'/.test(src('js/app.js')));
ok('gratitude sheet: "Alhamdulillah for…" only for someone who chose faith content', /One line each\.\$\{faithOn\(ctx\.S\) \? ' Alhamdulillah for…' : ''\}/.test(src('js/brainui.js')) && (src('js/brainui.js').match(/Alhamdulillah for/g) || []).length === 1);
{ const { faithOn } = await import('../js/calm.js').catch(() => ({}));
  if (faithOn) ok('the choice is off until made, and off again in secular mode', faithOn({}) === false && faithOn({ calmPrefs: {} }) === false && faithOn({ prefs: { secularCalm: true }, calmPrefs: { quran: true, dua: true } }) === false && faithOn({ calmPrefs: { quran: true } }) === true && faithOn({ calmPrefs: { quran: false, dua: false } }) === false);
  else ok('faithOn is exported by js/calm.js', /export const faithOn|export function faithOn/.test(src('js/calm.js'))); }

console.log(fail ? `mind-return: ${fail} of ${pass + fail} FAILED` : `mind-return: all ${pass} pass`);
process.exit(fail ? 1 : 0);
