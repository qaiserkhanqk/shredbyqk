// Mind practices in the Brain section: gratitude (three good things), a private journal, and visualisation.
// Everything written here stays on the phone: it is not synced to the coach or the cloud (like worry time).
// Claims are kept modest until the evidence review is in (docs/research/reaction-anticipation-2026-11-30.md,
// section F): each practice "may help", none is described as treating anything.
// Pure, unit tested (tests/reflect.test.mjs).
const DAY = 864e5, pad = n => String(n).padStart(2, '0');
const dk = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const clean = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const LIMITS = Object.freeze({ gratitudeItems: 3, itemLen: 140, noteLen: 2000, keepNotes: 300, keepGratitude: 1000 });
export const blank = () => ({ gratitude: [], notes: [], imagery: [] });
const tidy = r => ({ ...blank(), ...(r || {}) });

export const GRATITUDE_PROMPTS = Object.freeze(['One thing that went well today', 'Someone you are thankful for', 'Something small you enjoyed']);
/** Save today's "three good things" (1 to 3 lines). Saving again the same day replaces it. */
export function addGratitude(r, items, now = Date.now()) {
  const list = (items || []).map(x => clean(x, LIMITS.itemLen)).filter(Boolean).slice(0, LIMITS.gratitudeItems);
  if (!list.length) throw new Error('Write at least one thing.');
  const t = tidy(r), day = dk(now);
  return { ...t, gratitude: [...t.gratitude.filter(g => g.day !== day), { day, at: now, items: list }].slice(-LIMITS.keepGratitude) };
}
/** Days in a row with an entry, ending today or yesterday. */
export function gratitudeStreak(r, now = Date.now()) {
  const days = new Set((r?.gratitude || []).map(g => g.day)); let n = 0, t = now;
  if (!days.has(dk(t))) t -= DAY;
  while (days.has(dk(t))) { n++; t -= DAY; }
  return n;
}
export const gratitudeToday = (r, now = Date.now()) => (r?.gratitude || []).find(g => g.day === dk(now)) || null;
/** One line from an earlier entry, to show on a low day (never today's). */
export function lookBack(r, now = Date.now()) { const old = (r?.gratitude || []).filter(g => g.day !== dk(now)); if (!old.length) return null; const g = old[Math.floor(now / DAY) % old.length]; return { day: g.day, text: g.items[0] }; }

export const JOURNAL_PROMPTS = Object.freeze([
  { id: 'free', label: 'Whatever is on your mind', hint: 'Write for a few minutes without stopping or fixing it. Nobody else reads this.' },
  { id: 'training', label: 'How training is going', hint: 'What went well this week? What is in the way? What will you try next?' },
  { id: 'friend', label: 'A hard thing', hint: 'Describe it plainly. Then write what you would say to a friend in the same spot.' },
  { id: 'tomorrow', label: 'Tomorrow', hint: 'The one thing that matters most tomorrow, and the first small step.' },
]);
export function addNote(r, text, prompt = 'free', now = Date.now()) {
  const body = String(text ?? '').trim().slice(0, LIMITS.noteLen); if (body.length < 3) throw new Error('Write a few words first.');
  const t = tidy(r); return { ...t, notes: [...t.notes, { id: 'n' + now.toString(36), at: now, prompt: JOURNAL_PROMPTS.some(p => p.id === prompt) ? prompt : 'free', text: body }].slice(-LIMITS.keepNotes) };
}
export const deleteNote = (r, id) => ({ ...tidy(r), notes: tidy(r).notes.filter(n => n.id !== id) });
export const JOURNAL_CAUTION = 'If writing about something painful leaves you feeling worse for more than a short while, stop, and talk to someone you trust or a professional.';

/**
 * Visualisation scripts. Each is a short rehearsal in real time, seen through your own eyes, with the feel of the
 * movement, in the place and kit you will really use (the PETTLEP idea: Holmes & Collins 2001).
 * Steps are [seconds, line]. The whole thing takes 3 to 4 minutes.
 */
const frame = (place, act, finish) => [
  [20, 'Sit or stand as you would just before. Slow breath in, slower breath out.'],
  [25, `See the place through your own eyes: ${place}. The light, the sounds, what you are wearing.`],
  [30, `Now the action, at real speed: ${act}`],
  [30, 'Run it again. This time feel it: your feet, your grip, your breathing, the timing.'],
  [25, 'One more, with something going slightly wrong. See yourself adjust and carry on.'],
  [25, `Finish it: ${finish}`],
  [15, 'Open your eyes. Pick one cue word from that to take with you.'],
];
export const IMAGERY = Object.freeze([
  { id: 'lift', name: 'A heavy lift', for: ['gym'], steps: frame('the bar, the rack, the floor under you', 'you set your feet, brace, and move the bar the whole way, smooth and strong.', 'the lockout, the bar back in the rack, one calm breath.') },
  { id: 'bat', name: 'Batting', for: ['cricket'], steps: frame('the crease, the bowler at the top of the run-up', 'you watch the hand, pick the length early, and play the ball late under your eyes.', 'the ball off the middle of the bat, and you reset for the next one.') },
  { id: 'bowl', name: 'Bowling', for: ['cricket'], steps: frame('your mark, the batter, the spot you are aiming at', 'your run-up, a tall release, and the ball landing on your spot.', 'your follow-through, and walking back to your mark calm.') },
  { id: 'penalty', name: 'A penalty or set piece', for: ['football', 'hockey'], steps: frame('the ball on the spot, the goal, the keeper', 'you choose your corner, take your run-up, and strike through the ball.', 'the ball hitting the net exactly where you chose.') },
  { id: 'fight', name: 'The walk-out and first exchange', for: ['mma', 'boxing', 'bjj', 'wrestling', 'taekwondo', 'muayThai'], steps: frame('the walk, the cage or ring, your corner', 'the first exchange: you move your feet, see the opening, and land your first clean shot or entry.', 'you back at range, breathing steady, in control.') },
  { id: 'serve', name: 'Serve and first shot', for: ['padel', 'tennis', 'squash'], steps: frame('the court, the lines, the ball in your hand', 'your serve to the spot you chose, split step, and your first shot after it.', 'the point won, and you walking to the next one.') },
  { id: 'race', name: 'The start and the hard middle', for: ['running', 'swimming'], steps: frame('the start line or the blocks', 'a clean start, settling into your pace, and holding form when it begins to hurt.', 'the last stretch, strong, through the line.') },
  { id: 'rehab', name: 'Moving well again', for: ['rehab'], steps: frame('the room where you do your exercises', 'the movement you are working on, smooth and without guarding.', 'the same movement in daily life: stairs, reaching, walking, with ease.') },
  { id: 'calm', name: 'A calm, good day', for: ['anyone'], steps: frame('where you will be tomorrow morning', 'you going through the day steady: one task, then the next, eating as you planned.', 'the evening, and you content with how it went.') },
]);
export function imageryFor({ sport = null, rehab = false } = {}) {
  const pick = IMAGERY.filter(s => (rehab && s.for.includes('rehab')) || (sport && s.for.includes(sport)));
  return [...pick, ...IMAGERY.filter(s => !pick.includes(s) && (s.for.includes('gym') || s.for.includes('anyone')))];
}
export const imageryMinutes = s => Math.round(s.steps.reduce((a, [sec]) => a + sec, 0) / 60 * 2) / 2;
export function logImagery(r, id, now = Date.now()) { const t = tidy(r); return { ...t, imagery: [...t.imagery, { at: now, id }].slice(-500) }; }

/** One line for the Brain screen tiles. */
export function summary(r, now = Date.now()) {
  const st = gratitudeStreak(r, now), today = gratitudeToday(r, now);
  return { gratitude: today ? `Done today${st > 1 ? ` · ${st} days in a row` : ''}` : st ? `${st} days in a row. Today's is waiting.` : 'Three good things from today. Two minutes.',
    journal: (r?.notes || []).length ? `${r.notes.length} private note${r.notes.length === 1 ? '' : 's'}. Only on this phone.` : 'A private place to write. Only on this phone.',
    imagery: (r?.imagery || []).filter(x => now - x.at < 7 * DAY).length ? `${(r.imagery || []).filter(x => now - x.at < 7 * DAY).length} this week` : 'Rehearse it in your head, at real speed. 3 minutes.' };
}
