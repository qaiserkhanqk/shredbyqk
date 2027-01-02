// Friends and moments: what this phone may send (1 Jan 2027). The screen is js/community/friends-ui.js, inside the existing
// "Train with friends" group; the server part is supabase/migrations/20270101_club_friends.sql.
// A number leaves the phone only when the member has said yes to that person for that number. Only these four exist here:
// Nothing read from Apple Health goes to a friend (Apple's rules; compliance check, 1 Jan 2027): sleep is only hours the
// person typed, and only an activity added by hand can carry a photo.
// cycle, bloods, mood, rehab, weight and body scans have no path out of this file. Adults only.
import { refHours } from '../sleep-core.js';
import { typedSleep } from '../daily-inputs.js';
import { recoveryScore } from '../scores.js';
import { loadEntries, pointsOf } from '../loadone.js';
import { streak } from '../store.js';
import { activities } from '../acts.js';
import { addDays, keyOf } from '../evidence.js';

export const KINDS = Object.freeze([
  { id: 'sleep', label: 'Sleep', unit: '%' }, { id: 'recovery', label: 'Recovery', unit: '%' },
  { id: 'effort', label: 'Effort', unit: '' }, { id: 'streak', label: 'Streak', unit: '' },
].map(Object.freeze));
/** Never on a moment: they say something about health or mood. The server holds the same list. */
export const PRIVATE_ACTS = Object.freeze(['physio', 'recovery', 'massage', 'breathing', 'other']);
/** Why something is reported. The ids are the server's (club_reports.reason). */
export const REASONS = Object.freeze([['unkind', 'Unkind'], ['unsafe', 'Unsafe or sexual'], ['spam', 'Spam'], ['wrong', 'Not true'], ['other', 'Something else']].map(([id, label]) => Object.freeze({ id, label })));
export const PHOTO_MAX = 1080, PHOTO_BYTES = 300000;

/** Only someone whose age is known to be 18 or over. */
export const allowed = S => +S?.profile?.age >= 18;
/** Hours slept against the low end of the usual need for the age (js/sleep-core.js), 0 to 100. */
export const sleepPct = (h, age) => { const need = refHours(age); return Number.isFinite(h) && h > 0 && need > 0 ? Math.round(Math.min(1, h / need) * 100) : null; };
const READ = {
  sleep: (S, now) => sleepPct(typedSleep(S, { now, days: 1 })[0]?.h ?? null, +S.profile.age),
  recovery: (S, now) => recoveryScore(S, now).score,
  effort: (S, now) => { const l = loadEntries(S, { now, rehab: false }).filter(x => keyOf(x.at) === keyOf(now) && !/rehab|physio/i.test(x.kind || '')); return l.length ? l.reduce((a, x) => a + pointsOf(x), 0) : null; },
  streak: S => streak(S),
};
/** Today's figures for the numbers asked for. One that is not known is left out, never sent as 0. */
export function numbers(S, kinds, now = Date.now()) {
  const out = {}; if (!allowed(S)) return out;
  for (const { id } of KINDS) if (kinds.includes(id)) { let v = null; try { v = READ[id](S, now); } catch { /* not known */ } if (Number.isFinite(v)) out[id] = Math.round(v); }
  return out;
}
const newest = p => Object.values(p.theirs || {}).map(x => x.day).sort().pop() || '';
/** Everyone but me: today's numbers first, then yesterday's, then none; by name within each. */
export const listed = (people, today) => (people || []).filter(p => !p.me).sort((a, b) => (newest(b) === today) - (newest(a) === today) || newest(b).localeCompare(newest(a)) || String(a.name).localeCompare(String(b.name)));
export const dayWord = (day, today) => (day === today ? '' : day === addDays(today, -1) ? 'yesterday' : 'earlier');
/** Today's and yesterday's activities a photo may go with: the name and the minutes, nothing else about them. */
export function shareable(S, now = Date.now()) {
  if (!allowed(S)) return [];
  const from = addDays(keyOf(now), -1);
  return activities(S, { now }).filter(w => w.hand === true && !PRIVATE_ACTS.includes(w.activity) && w.start <= now && keyOf(w.start) >= from).map(w => ({ id: w.id, what: w.activity, label: w.label, mins: Math.round(w.mins), day: keyOf(w.start) }));
}
/** Only the person who runs the group may take somebody out (the server decides who that is). */
export const canRemove = (fr, p) => fr?.lead === true && !!p && !p.me;
export const ready = d => !!(d?.photo && d.to?.length && d.act);
export const fit = (w, h) => { const s = Math.min(1, PHOTO_MAX / Math.max(w, h)); return { w: Math.round(w * s), h: Math.round(h * s) }; };
