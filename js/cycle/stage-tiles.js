// The four life-stage tiles (29 Dec 2026): one tap to the answers this screen already keeps. Pure rules, no storage of
// their own: a tile only ever changes the "Your cycle" answers (status.js applySetup) and the matching situation, or
// opens the form that already exists for it.
//   • Pregnant: opens the existing pregnancy form (a due date, or the last period). Nothing is set until she fills it in.
//     A pregnancy that is on is ended only on its own card ("My baby was born", "My pregnancy ended"), never by a tile.
//   • Perimenopause: offered to adults only, never while pregnant, after a birth or breastfeeding, and only while midlife mode is on.
//   • Trying for a baby: Cycle keeps no such answer. Estimated fertile days (fertile.js) are the same whatever she says here. The
//     answer lives in Health profile, so the tile shows it (who.trying, 30 Dec 2026) and leads there to change it.
import { applySetup, cleanSetup } from './status.js';
import { setSituation, CycleError, topicsHidden } from './model.js';

export const TILES = Object.freeze({ track: 'Track my cycle', trying: 'Trying for a baby', pregnant: 'Pregnant', perimenopause: 'Perimenopause' });
const has = (s, k) => !!s.situation?.[k] || !!s.setup?.affects?.includes(k);
const afterBirth = s => has(s, 'postpartum') || !!s.postpartum || has(s, 'breastfeeding') || has(s, 'recentBaby');
/** Which tile is on: 'pregnant', 'perimenopause' or 'track'. */
export const stageNow = s => (has(s, 'pregnant') || s.pregnancy ? 'pregnant' : has(s, 'perimenopause') ? 'perimenopause' : 'track');
/** The tile to light: Cycle's own answer first; with none, "trying" when Health profile says so (never while she hides those topics). */
export const stageShown = (s, who = {}) => { const now = stageNow(s); return now === 'track' && who.trying === true && who.adult === true && !topicsHidden(s) ? 'trying' : now; };
/** The tiles she sees. who: { adult, blocked, trying } from the app (js/app.js midlifeWho); f: the feature switches. */
export function tilesFor(s, who = {}, f = {}) {
  // Trying: Health profile asks adults only.
  const now = stageNow(s), lit = stageShown(s, who), peri = now === 'perimenopause' || (f.midlifeMode && who.adult === true && !who.blocked && now !== 'pregnant' && !afterBirth(s));
  return Object.entries(TILES).filter(([k]) => (k !== 'perimenopause' || peri) && (k !== 'trying' || who.adult === true) && !(topicsHidden(s) && (k === 'trying' || k === 'pregnant'))).map(([id, label]) => ({ id, label, on: id === lit }));
}
/** What a tap leads to: null (already on) or { kind: 'switch' | 'form' | 'health' | 'card', text, yes }.
 *  'switch' saves; 'form' opens the pregnancy form; 'health' goes to Health profile; 'card' points at the pregnancy card. */
export function askFor(s, to, f = {}, who = {}) {
  const now = stageNow(s), lit = stageShown(s, who), kept = 'Your past logs are kept.';
  if (!(to in TILES) || to === lit) return null;
  if (now === 'pregnant' && s.pregnancy) return { kind: 'card', text: 'Pregnancy mode is on. End it on your pregnancy card first.', yes: 'Show me' };
  if (to === 'trying' || (to === 'track' && lit === 'trying')) return { kind: 'health', text: `This is set in Health profile. ${kept}`, yes: 'Yes, open it' };
  if (to === 'pregnant' && f.pregnancyMode) return { kind: 'form', text: `Switch to Pregnant? Next, your due date. ${kept}`, yes: 'Yes' };
  return { kind: 'switch', text: `Switch to ${TILES[to]}? ${kept}`, yes: 'Yes' };
}
/** Save a switch she said yes to. Everything else she told Cycle (contraception, a condition, breastfeeding) stays. */
export function switchStage(s, to, { at } = {}) {
  if (!['track', 'pregnant', 'perimenopause'].includes(to)) throw new CycleError('INVALID_INPUT');
  if (s.pregnancy && to !== 'pregnant') throw new CycleError('INVALID_INPUT'); // ended on its own card only
  if (to === 'perimenopause' && afterBirth(s)) throw new CycleError('INVALID_INPUT'); // a birth recorded since the question was asked
  const cur = cleanSetup(s.setup || {}), rest = cur.affects.filter(k => k !== 'pregnant' && k !== 'perimenopause' && !(to !== 'track' && k === 'none'));
  applySetup(s, { ...cur, affects: to === 'track' ? rest : [...rest, to] }, setSituation, at ? { at } : undefined);
  for (const k of ['pregnant', 'perimenopause']) if (!!s.situation?.[k] !== (k === to)) setSituation(s, k, k === to, at ? { at } : undefined); // ticks made in the situations list
  return s;
}
