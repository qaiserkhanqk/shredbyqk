// Injury & Recovery brief, section G (camera helper, 25 Dec 2026): the limits the person reported.
//
// "Did your doctor or physio ask you to avoid anything?" The answer is kept here, in its own list (S.rehab.limits),
// apart from any file. Deleting a file never removes a limit. "No" and "Skip" never remove one. Nothing in the app can
// lift one: not a date, not a file, not Clinician mode (the app cannot verify who typed the name). A limit ends only
// when a verified order supersedes it, and this build has no verified-order channel yet, so a limit stays for that
// injury (docs/injury-recovery/camera.md, "waits for a provider").
//
// A limit can only take things away: exercises, camera and strength tests, moving to the next phase, and (when
// everything is paused) the session reminders. The narrowing itself is js/rehab-report-policy.js restrict().
//
// Also here: the one-time carry-over of the scan tick-list. Until 25 Dec 2026 the unsigned draft tick-list rules
// (js/rehab-scan-rules.js) held exercises back "for review". They no longer steer a programme (unsigned rules cannot),
// so whatever they were holding back on that day is copied into this list first, with no end date. Nothing is released.
// Pure: no DOM, no storage, no clock (pass `now`). Tested by tests/rehab-limits.test.mjs.
import { restrict, statement, actions } from './rehab-report-policy.js';
import { GROUPS, decide } from './rehab-scan-rules.js';

export const LIMIT_KINDS = actions;
/** Plain words for each kind (the chips). */
export const LIMIT_WORDS = Object.freeze({ running: 'Running', jumping: 'Jumping', turning: 'Twisting', lifting: 'Lifting', 'weight-bearing': 'Putting weight on it', other: 'Something else', unsure: 'Not sure what' });
// Which existing exercise groups (js/rehab-scan-rules.js GROUPS) each plain word covers. [J] every mapping: it errs
// wide. "Putting weight on it" covers every standing exercise and every exercise with weight through the arms.
export const KIND_GROUPS = Object.freeze({ running: ['running'], jumping: ['jumping'], turning: ['pivoting'], lifting: ['heavySpineLoad', 'armLoad', 'overhead'], 'weight-bearing': ['standing', 'armWeightBearing'] });
const GROUP_KIND = { running: 'running', jumping: 'jumping', pivoting: 'turning', heavySpineLoad: 'lifting', armLoad: 'lifting', overhead: 'lifting', standing: 'weight-bearing', armWeightBearing: 'weight-bearing' };

/** Tags for one exercise: every plain word whose groups hold it. An exercise in no group is plain strength work. */
export function exerciseTags(id) {
  const t = Object.entries(KIND_GROUPS).filter(([, gs]) => gs.some(g => (GROUPS[g] || []).includes(id))).map(([k]) => k);
  return t.length ? t : ['strength'];
}
// Camera and strength tests. Standing, kneeling and hopping tests put weight through the legs. [J] errs wide.
const TEST_TAGS = { landingFPPA: ['jumping', 'weight-bearing'], hop: ['jumping', 'weight-bearing'], chairStand30: ['weight-bearing'], calfRaiseEndurance: ['weight-bearing'],
  hipFlexion: ['weight-bearing'], hipExtension: ['weight-bearing'], trunkFlexion: ['weight-bearing', 'range'], trunkExtension: ['weight-bearing', 'range'], ankleDorsiflexion: ['weight-bearing', 'range'],
  shoulderFlexion: ['range'], shoulderAbduction: ['range'], thoracicRotation: ['weight-bearing', 'range'], hipInternalRotation: ['range'], kneeFlexion: ['range'], kneeExtension: ['range'],
  shoulderER: ['range'], shoulderIR: ['range'], wristFlexion: ['range'], wristExtension: ['range'] };
export function testTags(id, { lower = false } = {}) {
  const t = TEST_TAGS[id] || [...(/hop|jump|land/i.test(id) ? ['jumping'] : []), ...(/run|sprint|walk|tug/i.test(id) ? ['running'] : []), ...(lower || /hop|jump|land|stand|squat|step|calf|walk|tug|balance/i.test(id) ? ['weight-bearing'] : []), 'strength'];
  return ['test', ...new Set(t)];
}

const LIMB = /Knee|Hip|Thigh|Shin|Ankle|Shoulder|Elbow|Wrist/;
/** The injury a limit belongs to: the body area, so it carries from the first questions into the programme and any
 *  later programme for the same area. side: 'left' | 'right' | 'both' | 'central'. */
export function episodeFor(area, injured = null) {
  const a = String(area || 'General');
  return { id: `ep:${a}`, side: injured === 'L' ? 'left' : injured === 'R' ? 'right' : LIMB.test(a) ? 'both' : 'central' };
}
export const sideWords = { left: 'left', right: 'right', both: '', central: '' };

/** Every limit still in force for the person (none is ever lifted here). */
export const activeLimits = S => (Array.isArray(S?.rehab?.limits) ? S.rehab.limits.filter(h => h && !h.supersededBy) : []);
export const limitsFor = (S, ep) => activeLimits(S).filter(h => h.episode === ep.id);

/**
 * Record what the person said. answer: 'yes' | 'no' | 'unsure'. Returns { committed, hold }. "No" records nothing and
 * removes nothing. The same eventId twice is one record (a double tap, a retry).
 */
export function recordLimit(S, { eventId, answer, limits = [], episode, side, source = 'said' }, now) {
  if (!S?.rehab || !eventId) return { committed: false, hold: null };
  const rec = statement({ answer, limits, episode, side });
  if (!rec) return { committed: true, hold: null };
  const list = (S.rehab.limits ||= []), had = list.find(h => h.eventId === eventId);
  if (had) return { committed: true, hold: had };
  const hold = { eventId, at: now, ...rec, source, until: null }; // until: null = no end date. Never worked out from a date.
  list.push(hold);
  return { committed: true, hold };
}

/**
 * Carry the draft tick-list's holds over, once per report. items: S.rehab.imaging. What the draft rules would hold back
 * today becomes a limit with no end date; reports with nothing held are only marked as looked at.
 */
export function migrateScanHolds(S, { area = null, injured = null, now } = {}) {
  if (!S?.rehab || !Array.isArray(S.rehab.imaging)) return 0;
  let n = 0;
  for (const it of S.rehab.imaging) {
    if (!it?.ticks || !Object.keys(it.ticks).length || it.holdsMigrated) continue;
    const dec = decide([it], { now, phase: 0, oldStops: true }), ep = episodeFor(it.area || area, injured);
    it.holdsMigrated = now;
    if (!dec || (!dec.stop && dec.cap == null && !dec.block.length)) continue;
    const kinds = new Set();
    if (dec.stop) kinds.add('unsure');
    for (const [g, ids] of Object.entries(GROUPS)) if (GROUP_KIND[g] && ids.every(id => dec.block.includes(id))) kinds.add(GROUP_KIND[g]);
    (S.rehab.limits ||= []).push({ eventId: `scan:${it.id}`, at: now, episode: ep.id, side: ep.side, origin: 'member', limits: [...kinds], source: 'scan-ticks', fromItem: it.id,
      blockIds: [...dec.block], ...(dec.stop ? { stop: { level: dec.stop.level, why: dec.stop.why } } : {}), ...(dec.cap != null ? { cap: dec.cap } : {}), why: [...(dec.blockWhy || [])].slice(0, 6), until: null });
    n++;
  }
  return n;
}

/**
 * Narrow rows by the limits in force. rows: [[id, ...], ...]. kind: 'exercise' | 'test'. ep: episodeFor(...).
 * Returns { rows, paused: [ids], pauseAll, state, holds }. With no limit for this injury the rows come back untouched.
 */
export function narrowRows(S, rows = [], { ep, kind = 'exercise', tagsOf = null } = {}) {
  const holds = ep ? limitsFor(S, ep) : [];
  if (!holds.length) return { rows, paused: [], pauseAll: false, state: 'unchanged', holds };
  const exact = new Set(holds.flatMap(h => h.blockIds || []));
  // A limit said for "both / not sure" covers whichever side the programme is on. A different named side is a mismatch
  // and pauses everything until it is sorted out (js/rehab-report-policy.js: other side).
  const forPolicy = holds.filter(h => Array.isArray(h.limits) && h.limits.length).map(h => ({ episode: h.episode, side: h.side === 'both' || ep.side === 'both' ? ep.side : h.side, origin: 'member', limits: h.limits }));
  const tags = tagsOf || (kind === 'test' ? testTags : exerciseTags);
  const approved = rows.map((r, i) => ({ id: `${i}:${r[0]}`, tags: tags(r[0]), episodes: [ep.id], checked: true }));
  const d = forPolicy.length ? restrict({ route: 'continue', ledgerReady: true, episodes: [ep], approved, holds: forPolicy }) : { keep: approved.map(a => a.id), pauseAll: false, state: 'unchanged' };
  const keep = new Set(d.keep), out = rows.filter((r, i) => keep.has(`${i}:${r[0]}`) && !exact.has(r[0]));
  return { rows: out, paused: rows.filter(r => !out.includes(r)).map(r => r[0]), pauseAll: !out.length && rows.length > 0, state: out.length === rows.length ? 'unchanged' : out.length ? 'adjusted' : 'review', holds };
}

/** Is this one exercise or test held by a limit? (for the moment it would start) */
export const limitBlocks = (S, id, { ep, kind = 'exercise', lower = false } = {}) => narrowRows(S, [[id]], { ep, kind, tagsOf: kind === 'test' ? x => testTags(x, { lower }) : null }).paused.includes(id);
/** May the programme move to the next phase? Not while any limit is in force for this injury. */
export const limitsHoldProgress = (S, ep) => limitsFor(S, ep).length > 0;

/** The words for the plan screen. Empty with no limit. */
export function limitsNotice(S, ep, fmt = t => new Date(t).toLocaleDateString()) {
  const hs = limitsFor(S, ep); if (!hs.length) return null;
  const kinds = [...new Set(hs.flatMap(h => h.limits || []))], all = kinds.includes('unsure') || kinds.includes('other') || hs.some(h => h.stop);
  const named = kinds.filter(k => !['unsure', 'other'].includes(k)).map(k => LIMIT_WORDS[k].toLowerCase());
  return { all, kinds, since: Math.min(...hs.map(h => h.at)),
    title: all ? 'On hold until a clinician checks' : 'Limits on your plan',
    text: all ? 'You told us there is something to avoid, and we don\'t know exactly what. The exercises and tests for this injury are paused.' : `You told us to avoid: ${named.join(', ')}. Matching exercises, tests and the next phase are paused.`,
    tail: `From what you told us on ${fmt(Math.min(...hs.map(h => h.at)))}. No end date is set. Only a clinician can confirm when to restart.` };
}

/** Is the whole session paused by a limit (so there is nothing to remind about)? area: the programme's body area. */
export const sessionPaused = (S, area, injured = null) => { const n = limitsNotice(S, episodeFor(area, injured)); return !!n && n.all; };
