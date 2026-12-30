import { isPrivatePlan } from './mommyplans.js'; // a pregnancy plan is never named on a coach's page
import { visibleTests } from './fitnessage.js';
import { weekAdherence, adherenceWeeks } from './train-adherence.js';
// Coach dashboard model: turns synced rows into one card per client. Pure functions, unit tested.
// Status, in plain words a coach can act on (17 Dec 2026, QK master prompt rev 3, section C "Replace blunt inactivity
// rules"; was inactive / slipping / on track). Silence is not a signal: a late watch sync, a phone left at home, a
// rest week or nothing synced yet are never "inactive". Each status says what is actually known:
//   asked           – asked QK for support (explicit request)
//   missed          – said "Skipping today" (or confirmed it) on 2+ planned sessions in 2 weeks [J]
//   form            – form dropped 10+ points on last week [J] (kept from v267), or a form review is waiting
//   not started     – nothing recorded yet (a welcome, not a warning)
//   no recent data  – nothing synced for 3+ days [J]: could be the phone, travel or a break; neutral, no nudge
//   paused          – the client chose a pause or finished their plan
//   on track        – everything else (being behind this week's days without a confirmed miss is not "slipping")
import { forSync as painForSync } from './jointflag.js';
import { LIB as PAIN_LIB } from './library.js';
import { lifetimeClean, progress as rewardProgress } from './rewards.js';
import { allScores, scoreSummary } from './scores.js';
import { e1rm } from './progression.js';
import { foodCard, foodDayRows, foodWeekSummary } from './foodsync.js';
import { forSync as habitsForSync, dayKey as hDay } from './habits.js';
import { sleepBaseline } from './signals.js';
import { perfSummary } from './coachperf.js';
import { reviewForSync } from './joints.js';
import { dayKey as lDay } from './load.js';
import { forSync as moodForSync } from './mood.js';
import { forSync as correctivesForSync } from './weaklinks.js';
import { forSync as bloodPlanForSync } from './bloodsplan.js';
import { brainForSync } from './brain-today.js';
import { confirmedMisses, pauseOn, todayKey as oKey } from './opportunity.js';
import { reportState, memberFacts } from './usage.js';

const D = 864e5;
export const weekStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }; // Monday
const ms = x => (typeof x === 'number' ? x : Date.parse(x));
const dayKey = t => new Date(t).toDateString();
const score = sets => { const xs = sets.filter(s => !s.guided && !s.manual && s.reps); const r = xs.reduce((a, s) => a + s.reps, 0); return r ? Math.round(xs.reduce((a, s) => a + Math.min(s.good || 0, s.reps), 0) / r * 100) : null; };

/**
 * @param p profile row, @param sets session rows, @param opens event rows, @param checks checkin rows
 * @param o { now, names: id → exercise name }
 */
export function clientCard(p, sets = [], opens = [], checks = [], { now = Date.now(), names = {}, food = [] } = {}) {
  // 19 Dec 2026 (follow-up brief Phase 2): a set the client deleted arrives as a tombstone (deleted_at) from a server
  // with 20261219_session_sync.sql; it never counts as training, a personal best, a last workout or being seen.
  sets = sets.filter(s => !s.deleted_at).map(s => ({ ...s, at: ms(s.at) })).sort((a, b) => a.at - b.at);
  const seenTimes = [...opens.map(e => ms(e.at)), ...sets.map(s => s.at), ...checks.map(c => ms(c.at)), p.last_seen ? ms(p.last_seen) : 0].filter(Boolean);
  const lastSeen = seenTimes.length ? Math.max(...seenTimes) : null;
  // 19 Dec 2026 (follow-up brief, Phase 7): data arriving (a sync writes profiles.last_seen; sets and check-ins upload in
  // the background) is not the person opening the app. Only an 'open' event (js/sync.js opened()) counts as an open.
  const openTimes = opens.filter(e => (e?.kind || 'open') === 'open').map(e => ms(e.at)).filter(Boolean);
  const lastOpened = openTimes.length ? Math.max(...openTimes) : null;
  const daysAway = lastSeen == null ? null : Math.floor((now - lastSeen) / D);
  const wk = weekStart(now), thisWeek = sets.filter(s => s.at >= wk), lastWeek = sets.filter(s => s.at >= wk - 7 * D && s.at < wk);
  const daysTrained = new Set(thisWeek.map(s => dayKey(s.at))).size, goal = Math.min(14, Math.max(1, Math.round(+p.weekly_goal || (Array.isArray(p.plan?.days) ? p.plan.days.length : 0) || 3))); // a number whatever the client's plan JSON holds (22 Dec 2026)
  // Expected by now: the goal spread over the week (e.g. 4 days, Thursday → about 2).
  const dayOfWeek = Math.floor((now - wk) / D) + 1, expected = Math.floor(goal * dayOfWeek / 7);
  const form = score(thisWeek), formPrev = score(lastWeek);
  const adh = weekAdherence(thisWeek, { now, weekStart: wk, goal }); // a one-set day is a short session, not a full one
  const lastSet = sets[sets.length - 1] || null;
  const lastDay = lastSet ? sets.filter(s => dayKey(s.at) === dayKey(lastSet.at)) : [];
  // Personal bests this week: estimated 1RM above anything before this week.
  const prs = [];
  for (const ex of new Set(thisWeek.filter(s => s.kg > 0).map(s => s.ex))) {
    const best = Math.max(...thisWeek.filter(s => s.ex === ex).map(s => e1rm(s.kg, s.reps) || 0));
    const before = Math.max(0, ...sets.filter(s => s.ex === ex && s.at < wk).map(s => e1rm(s.kg, s.reps) || 0));
    if (before && best > before + 0.01) prs.push({ ex, name: names[ex] || lastDay.find(s => s.ex === ex)?.name || ex, e1rm: best });
  }
  const tally = {}; for (const s of sets.filter(s => s.at >= now - 28 * D)) for (const [id, n] of Object.entries(s.faults || {})) tally[id] = (tally[id] || 0) + (Number(n) || 0);
  const topFault = Object.entries(tally).sort((a, b) => b[1] - a[1])[0] || null;
  const clean = lifetimeClean(sets.map(s => ({ ...s, ex: s.ex })));
  const care = careWithAck(p.care || null, p.support_ack_at);
  const formDrop = form != null && formPrev != null && form <= formPrev - 10;
  const status = openSupport(care) ? 'asked' : care?.paused ? 'paused' : lastSeen == null ? 'not started'
    : (care?.missed || 0) >= MISSED_MIN ? 'missed' : formDrop || care?.formReview ? 'form' : daysAway >= QUIET_DAYS ? 'no recent data' : 'on track';
  const reason = {
    asked: 'Asked for support',
    paused: care?.paused?.kind === 'finished' ? 'Finished their plan by choice' : `Paused by choice${care?.paused?.until ? ` until ${care.paused.until}` : ''}`,
    'not started': 'Nothing recorded yet',
    missed: `Said they'd skip ${care?.missed} planned sessions in 2 weeks`,
    form: formDrop ? `Form down from ${formPrev}% to ${form}%` : 'A form review is waiting',
    'no recent data': `Nothing synced for ${daysAway} days. Could be the phone, travel or a break`,
  }[status] || (adh.hit ? 'Weekly goal hit' : adh.line); // 23 Dec 2026 (build 2): full sessions, with short ones named apart (js/train-adherence.js)
  return {
    id: p.id, name: p.name || 'Client', goal: p.goal, program: p.program, status, reason,
    lastSeen, lastOpened, daysAway, openedToday: lastOpened != null && dayKey(lastOpened) === dayKey(now),
    daysTrained, adh, adhWeeks: adherenceWeeks(sets, { now, weekStart: wk, weeks: 6 }), weeklyGoal: goal, sets: thisWeek.length, volume: Math.round(thisWeek.reduce((a, s) => a + (s.kg || 0) * (s.reps || 0), 0)),
    form, formPrev, prs, topFault: topFault && { id: topFault[0], n: topFault[1] },
    lastWorkout: lastSet ? { at: lastSet.at, exercises: [...new Set(lastDay.map(s => s.name || names[s.ex] || s.ex))] } : null,
    cleanReps: clean, medal: rewardProgress(clean).earned.at(-1) || null,
    checkin: checks.length ? checks.map(c => ({ ...c, at: ms(c.at) })).sort((a, b) => b.at - a.at)[0] : null,
    food: foodCard(p.food_week, food, now),
    care,
    // 18 Dec 2026 (audit brief Phase 4): the shared reporting state. On the coach's side every record arrives by sync,
    // so a quiet client is "sync missing or late", never "left" or "cancelled"; cancellation needs a billing record.
    lifecycle: reportState({ now, membership: p.membership_status || null, pause: care?.paused ? { kind: care.paused.kind === 'finished' ? 'finished' : 'pause' } : null,
      goalChoice: care?.paused?.kind === 'finished' ? 'finish' : null, goalAchieved: !!p.goal_reached_at || care?.paused?.goalReached === true, sync: { expected: true, lastAt: lastSeen },
      // 20 Dec 2026 (decision A): after a finish, only the phone's meaningful-activity count can make it "reactivated";
      // daysAway (opens and syncs) never does.
      ...(care?.paused?.kind === 'finished' && Number.isFinite(care.paused.activeAfter) ? { activeAfterFinishDays: care.paused.activeAfter, lastActiveDays: care.paused.lastActiveDays ?? daysAway } : { lastActiveDays: daysAway }) }),
  };
}

/** Ids of clients who must get no inactivity message: a pause still running (no end date, or ending today or later),
 *  a finish by choice, an open request for support (the coach answers that person directly), or a membership that is over
 *  or a member who left (28 Dec 2026, as on the phone: js/motivate.js outreachHold). cards: clientCard()s. */
export function outreachHeld(cards = [], { now = Date.now() } = {}) {
  const d = new Date(now), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, out = new Set();
  for (const c of cards) {
    const p = c?.care?.paused;
    if (p && (p.kind === 'finished' || !p.until || String(p.until) >= today)) out.add(c.id);
    else if (c?.status === 'asked' || ['membership-cancelled', 'membership-ended', 'service-exit'].includes(c?.lifecycle?.state)) out.add(c.id);
  }
  return out;
}

export const MISSED_MIN = 2;   // confirmed skips in 14 days before "missed" [J] (same rule as js/barrier.js)
export const QUIET_DAYS = 3;   // days with nothing synced before "no recent data" (neutral) [J]
export const QUIET_ASK_DAYS = 14; // nothing synced for 2 weeks: worth a friendly hello in "Needs you" [J]
export const STATUSES = Object.freeze(['asked', 'missed', 'form', 'not started', 'no recent data', 'on track', 'paused']);
/** CSS tone for each status (css/coach.css): needs you, worth a look, neutral, good. */
export const TONE = Object.freeze({ asked: 'inactive', missed: 'inactive', form: 'slipping', 'not started': 'quiet', 'no recent data': 'quiet', paused: 'quiet', 'on track': 'on-track' });
/** Filter groups on the coach page. */
export const GROUP = Object.freeze({ asked: 'needs', missed: 'needs', form: 'needs', 'not started': 'quiet', 'no recent data': 'quiet', paused: 'quiet', 'on track': 'on track' });
const ORDER = Object.fromEntries(STATUSES.map((s, i) => [s, i]));
/** Who needs you first: a request, confirmed skips, form, then not started and no recent data; paused last. */
export const sortCards = cards => [...cards].sort((a, b) => ORDER[a.status] - ORDER[b.status] || (b.daysAway ?? -1) - (a.daysAway ?? -1) || a.name.localeCompare(b.name));

export function overview(cards) {
  const n = s => cards.filter(c => c.status === s).length;
  return { total: cards.length, onTrack: n('on track'), needs: n('asked') + n('missed') + n('form'), missed: n('missed'), form: n('form'), asked: n('asked'),
    noData: n('no recent data'), notStarted: n('not started'), paused: n('paused'), openedToday: cards.filter(c => c.openedToday).length, prs: cards.reduce((a, c) => a + c.prs.length, 0) };
}

/**
 * "Needs you today": the clients worth the coach's time right now, most urgent first, each with one reason and
 * one thing to do. Order: an open request for support (always first, never cut off), sore or rough days (look after
 * them), confirmed skips, a form drop, not started, nothing synced for 2+ weeks, then a personal best to cheer.
 * A few days without data is never on this list (17 Dec 2026, section C). One line per client. Routine lines
 * stop at `max`; support requests are all shown, however many there are (13 Dec 2026 review, coach.md C1: a 7th
 * simultaneous request must not drop off).
 */
export function needsYou(cards = [], { max = 6 } = {}) {
  const asks = [], out = [];
  for (const c of cards) {
    const care = c.care || {};
    const why = [care.moodLow ? `low mood ${care.moodLow} days in a row` : '', care.pain?.length ? `sore ${care.pain.join(', ')}` : '', care.rough7 >= 2 ? `${care.rough7} rough days this week` : ''].filter(Boolean);
    if (openSupport(care)) asks.push({ id: c.id, name: c.name, rank: -1, support: true, at: care.support?.at ?? null, why: ['asked for support', ...why].join(' · '), action: 'Reply' });
    else if (why.length) out.push({ id: c.id, name: c.name, rank: 0, why: why.join(' · '), action: 'Check in' });
    else if (c.status === 'missed') out.push({ id: c.id, name: c.name, rank: 1, why: `said they'd skip ${c.care?.missed} planned sessions`, action: 'Check in' });
    else if (c.status === 'form') out.push({ id: c.id, name: c.name, rank: 2, why: c.reason.toLowerCase(), action: 'Look at their form' });
    else if (c.status === 'not started') out.push({ id: c.id, name: c.name, rank: 3, why: 'has not started yet', action: 'Say hello' });
    else if (c.status === 'no recent data' && c.daysAway >= QUIET_ASK_DAYS) out.push({ id: c.id, name: c.name, rank: 4, why: `nothing synced for ${c.daysAway} days`, action: 'Say hello' });
    else if (c.prs?.length) out.push({ id: c.id, name: c.name, rank: 5, why: `${c.prs.length} personal best${c.prs.length > 1 ? 's' : ''} this week`, action: 'Send a cheer' });
  }
  // Oldest request first: the person who has waited longest.
  asks.sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || a.name.localeCompare(b.name));
  return [...asks, ...out.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name)).slice(0, Math.max(0, max))];
}

/* ---------- Asking the coach for support (13 Dec 2026 review, coach.md C1) ----------
 * An explicit "ask my coach for support" is its own event, separate from mood sharing: it reaches the coach whether
 * or not "share low mood" is on, and nothing else from the check-in goes with it (no faces, notes or journal).
 * Stored on the phone as S.mindShare = { at, answer: 'struggling', deliveredAt?, ack?/ackAt?, withdrawnAt? }.
 * States: pending (saved here, the server has not confirmed it) → delivered (the server confirmed the sync) →
 * acknowledged (a person saw it) → withdrawn (the person took it back). Open for SUPPORT_DAYS, like Help now.
 * Urgent help (Help now numbers) never depends on any of this. */
export const SUPPORT_DAYS = 7;
export function supportState(ms, now = Date.now()) {
  if (!ms || ms.answer !== 'struggling' || !(ms.at > 0) || now - ms.at >= SUPPORT_DAYS * D) return null;
  if (ms.withdrawnAt) return 'withdrawn';
  if (ms.ack || ms.ackAt) return 'acknowledged';
  return ms.deliveredAt ? 'delivered' : 'pending';
}
/** A new request (replaces an older one). */
export const askSupport = (S, now = Date.now()) => (S.mindShare = { at: now, answer: 'struggling' });
/** Call only after the server confirmed the sync that carried the request. */
export function supportDelivered(S, now = Date.now()) { const ms = S?.mindShare; if (supportState(ms, now) === 'pending') ms.deliveredAt = now; return supportState(ms, now); }
/** A person (the coach) saw it. */
export function supportAcknowledged(S, now = Date.now()) { const ms = S?.mindShare; if (['pending', 'delivered'].includes(supportState(ms, now))) { ms.ack = true; ms.ackAt = now; } return supportState(ms, now); }
/** The person took the request back. */
export function withdrawSupport(S, now = Date.now()) { const ms = S?.mindShare; if (supportState(ms, now) && !ms.withdrawnAt) ms.withdrawnAt = now; return supportState(ms, now); }
/**
 * The server's "a person saw it" (profiles.support_ack_at, set only by the coach through ack_support() in
 * supabase/schema.sql) covers this request when it is at or after the request time (13 Dec 2026 review, coach.md C1).
 * Never true without a server timestamp: "seen" is never assumed.
 */
export function ackCovers(ms, ackAt) {
  const t = typeof ackAt === 'number' ? ackAt : Date.parse(ackAt ?? '');
  return !!(ms && ms.at > 0 && Number.isFinite(t) && t >= ms.at);
}
/** Coach side: the client's care summary, with the request shown as seen once the server's ack covers it. */
export function careWithAck(care, ackAt) {
  if (!care?.support || care.support.state === 'acknowledged' || !ackCovers(care.support, ackAt)) return care || null;
  return { ...care, support: { ...care.support, state: 'acknowledged' } };
}
/** Is there a request the coach has not answered yet? Reads care.support, or the older care.mind field. */
export const openSupport = care => (care?.support ? ['pending', 'delivered'].includes(care.support.state) : care?.mind === 'struggling');
/** What the person is told. Never "sent" before the server confirmed it. phase: 'sending' | 'sent' | 'offline' | 'failed'. */
/** The toast for a support request just made. Signed out, nothing can leave the phone, so it never says "Sending"
 *  (23 Dec 2026, acceptance journey 13). */
export const supportToast = (signedIn, online) => (!signedIn ? SUPPORT_TOAST.signedOut : online ? SUPPORT_TOAST.sending : SUPPORT_TOAST.offline);
export const SUPPORT_TOAST = Object.freeze({
  signedOut: 'Not sent: you are not signed in, so this stays on your phone. Sign in to reach your coach.',
  sending: 'Sending to your coach… If you need help now, call your emergency number.',
  sent: 'Sent to your coach. They see that you asked for support, nothing else from this check-in.',
  offline: 'Will send when you\'re online. If you need help now, call your emergency number.',
  failed: 'Not sent yet. It will try again. If you need help now, call your emergency number.',
});

/**
 * What the coach should know to look after the client: sore areas, rough days this week, travel, Ramadan.
 * Labels and counts only (the same privacy rule as everything else: no videos, no free text).
 */
const PAIN_LABEL = { shoulder: 'shoulder', knee: 'knee', back: 'lower back', elbow: 'elbow', wrist: 'wrist', hip: 'hip' };
export function careSummary(S, now = Date.now()) {
  const p = S?.profile || {}, wk = 7 * D;
  const rough = new Set([...(S?.checkinLog || []).filter(c => ['rest', 'easy'].includes(c.level)), ...(S?.readiness || []).filter(c => /rough/.test(c.feel || '') || ['rest', 'easy'].includes(c.level))]
    .filter(c => now - c.at < wk).map(c => dayKey(c.at))).size;
  const care = {
    pain: (p.pain || []).map(a => PAIN_LABEL[a] || a),
    rough7: rough,
    travel: p.travel && now < p.travel.until ? p.travel.kind : null,
    ramadan: !!(p.ramadan && now < p.ramadan.until),
  };
  const fa = visibleTests(S,now).at(-1);
  if (fa) care.fitAge = { fa: fa.fitnessAge, age: fa.age, at: fa.at, ifStopped: null };
  // Asked for support: its own event, never gated by mood sharing (coach.md C1). A withdrawn request is not shown.
  const sr = supportState(S?.mindShare, now);
  if (sr && sr !== 'withdrawn') care.support = { at: S.mindShare.at, state: sr };
  if (S?.mindShare && now - S.mindShare.at < wk && !S.mindShare.withdrawnAt) care.mind = S.mindShare.answer;
  // Mood check-in: only how many lowest-face days in a row (3+), never the faces, energy or note (js/mood.js).
  // Only if the person turned it on (Mind → What your coach sees). A coach link alone is not consent (QK brief 12 Dec).
  const ml = S?.profile?.shareMoodLow === true ? moodForSync(S, now) : null; if (ml) care.moodLow = ml.lowDays;
  const lastRep = Object.values(S?.reports || {}).sort((x, y) => (x.week < y.week ? -1 : 1)).pop();
  if (lastRep && now - Date.parse(lastRep.week) < 15 * D) care.week = { days: lastRep.days, planned: lastRep.planned, kg: lastRep.kg, prs: lastRep.prs };
  // Confirmed skips only (explicit "Skipping today"); unknown days never leave the phone as misses. A chosen pause too.
  const missed = confirmedMisses(S, now, 14).length; if (missed) care.missed = missed;
  const pz = pauseOn(S, oKey(now)); if (pz) care.paused = { kind: pz.kind, until: pz.until || null };
  // 20 Dec 2026 (QK decision A): after a finish, the phone says whether the person resumed MEANINGFUL activity (counts
  // of days only, from js/usage.js memberFacts), so the coach sees "active again" rather than reading syncs or opens.
  if (pz?.kind === 'finished') { try { const f = memberFacts(S, { now }); if (f.goalAchieved) care.paused.goalReached = true; /* 28 Dec 2026: 'graduated' needs this; a yes or nothing, never which goal */ if (f.activeAfterFinishDays) care.paused.activeAfter = f.activeAfterFinishDays; if (f.lastActiveDays != null) care.paused.lastActiveDays = f.lastActiveDays; } catch { /* reporting never breaks */ } }
  return care.pain.length || care.rough7 || care.travel || care.ramadan || care.fitAge || care.mind || care.support || care.moodLow || care.week || care.missed || care.paused ? care : null;
}
/** Short chips for the coach: "Sore: knee", "2 rough days", "Travelling", "Ramadan". */
export const careChips = c => (c ? [...(c.pain?.length ? [`Sore: ${c.pain.join(', ')}`] : []), ...(c.rough7 ? [`${c.rough7} rough day${c.rough7 > 1 ? 's' : ''}`] : []), ...(c.travel ? ['Travelling'] : []), ...(c.ramadan ? ['Ramadan'] : []), ...(c.week ? [`Last week ${c.week.days}/${c.week.planned} days · ${c.week.kg >= 1000 ? (c.week.kg / 1000).toFixed(1) + ' t' : c.week.kg + ' kg'}${c.week.prs ? ` · ${c.week.prs} PR${c.week.prs > 1 ? 's' : ''}` : ''}`] : []), ...(c.mind || c.support ? [c.mind && c.mind !== 'struggling' && !c.support ? 'Feeling low' : c.support?.state === 'acknowledged' ? 'Asked for support (seen)' : 'Asked for support'] : []), ...(c.moodLow ? [`Low mood ${c.moodLow} days in a row`] : []), ...(c.fitAge ? [`Fitness Age ${c.fitAge.fa} (${c.fitAge.fa - c.fitAge.age > 0 ? '+' : ''}${c.fitAge.fa - c.fitAge.age})`] : [])] : []);

/** Ready-made messages. {name} is the client's first name. */
export const TEMPLATES = {
  cheer: ['Huge week, {name}. Keep it rolling!', 'New personal best, {name}! That\'s the work paying off.', 'Your form is getting cleaner every session, {name}. Proud of you.', 'Every session done this week, {name}. That\'s how results happen.'],
  // 17 Dec 2026 (section C): no guilt, no streaks, no assuming they stopped. A gap in data is not a gap in training.
  nudge: ['How are things, {name}? If the week got busy, a short session still counts.', '{name}, your plan is ready whenever you are. Want me to make this week lighter?', 'Saw a couple of sessions got skipped, {name}. No stress. What would make it easier?', '{name}, even 20 minutes today is a good session.'],
  hello: ['Hi {name}, just checking in. How are you getting on?', 'Hi {name}, anything I can change to make the plan fit better?'],
};
export const fill = (t, name) => t.replace(/\{name\}/g, (name || '').split(' ')[0] || 'champ');

/** Sample clients for trying the dashboard before the server is connected. */
export function demoData(now = Date.now()) {
  const P = (id, name, goal, program, wg, extra = {}) => ({ id, name, goal, program: { id: program, block: 2 }, weekly_goal: wg, age: 30 /* synthetic adults: AI rewording is 18+ only (js/aigate.js) */, ...extra });
  const profiles = [P('d1', 'Sara Ahmed', 'muscle', 'hypertrophyLab', 4), P('d2', 'Omar Khan', 'hyrox', 'raceReady', 4), P('d3', 'Lena Fischer', 'lose', 'shredCircuit', 3), P('d4', 'Bilal Raza', 'strength', 'platformPrep', 4), P('d5', 'Maya Chen', 'glutes', 'gluteLab', 3), P('d6', 'Jon Park', 'powerbuild', 'powerPump', 4)];
  const WHO = { d1: ['female', 'physical'], d2: ['male', 'performance'], d3: ['female', 'physical'], d4: ['male', 'rehab'], d5: ['female', 'mental'], d6: ['male', 'physical'] };
  for (const pr of profiles) if (WHO[pr.id]) [pr.sex, pr.area] = WHO[pr.id];
  const sets = [], opens = [];
  const train = (id, daysAgo, ex, name, kg, reps, good) => { for (let i = 0; i < 3; i++) sets.push({ client_id: id, at: now - daysAgo * D + i * 4e5, ex, name, kg, reps, good: good ?? reps, faults: good < reps ? { sq_depth: reps - good } : null }); opens.push({ client_id: id, at: now - daysAgo * D }); };
  const wd = Math.floor((now - weekStart(now)) / D); // days since Monday
  // Sara: on track, PR this week.
  train('d1', 9, 'squat', 'Back Squat', 60, 8); train('d1', Math.min(wd, 1), 'squat', 'Back Squat', 65, 8); train('d1', 0, 'benchPress', 'Barbell Bench Press', 40, 8);
  // Omar: on track.
  train('d2', 8, 'squat', 'Back Squat', 80, 6); train('d2', 0, 'deadlift', 'Deadlift', 120, 5);
  // Lena: inactive 5 days.
  train('d3', 5, 'gobletSquat', 'Goblet Squat', 16, 12); train('d3', 12, 'gobletSquat', 'Goblet Squat', 14, 12);
  // Bilal: slipping, form dropped.
  train('d4', 8, 'squat', 'Back Squat', 140, 3, 3); train('d4', 0, 'squat', 'Back Squat', 142.5, 3, 1);
  // Maya: opened the app, not trained this week.
  train('d5', 10, 'hipThrust', 'Barbell Hip Thrust', 80, 10); opens.push({ client_id: 'd5', at: now - 3600e3 });
  // Jon: never opened.
  // Food for two sample clients: Sara logs well; Lena logs little and eats out.
  const dk = d => new Date(now - d * D).toISOString().slice(0, 10), food = [];
  for (let d = 0; d < 6; d++) food.push({ client_id: 'd1', at: dk(d), kcal: 2350 + d * 40, protein: 138, carbs: 260, fat: 75, water: 9, steps: 8200, items: [{ meal: 'Lunch', name: 'Chicken tikka / tandoori (leg piece)', kcal: 260 }, { meal: 'Dinner', name: 'Daal masoor', kcal: 230 }] });
  for (const d of [1, 4]) food.push({ client_id: 'd3', at: dk(d), kcal: 2650, protein: 70, carbs: 300, fat: 120, water: 4, steps: 3900, items: [{ meal: 'Dinner', name: 'KFC · Zinger Burger', kcal: 420 }, { meal: 'Dinner', name: 'Butt Karahi · Chicken karahi (per person)', kcal: 713 }] });
  profiles[0].food_week = { logged: 6, kcal: 2450, protein: 138, target: { kcal: 2600, protein: 130 }, focus: ['Add colour: salad or fruit with two meals'], wins: ['Protein averaged 138 g a day'], weightPerWeek: 0.2 };
  profiles[3].care = { pain: ['knee'], rough7: 2, travel: null, ramadan: false }; // Bilal: sore knee, two rough days → his form drop makes sense
  profiles[2].food_week = { logged: 2, kcal: 2650, protein: 70, target: { kcal: 1850, protein: 130 }, focus: ['Add a protein to each meal', 'One easy swap a day'], wins: [], weightPerWeek: null };
  // Habits for two sample clients: Sara ticks most days, Lena few.
  const hlog = (ids, days) => Object.fromEntries(days.map(d => [hDay(now - d * D), Object.fromEntries(ids.map(i => [i, true]))]));
  const since = hDay(now - 13 * D);
  profiles[0].habits = { list: [{ id: 'steps', kind: 'steps', target: 8000, since }, { id: 'bed', kind: 'bed', target: '23:00', since }], log: { ...hlog(['steps', 'bed'], [1, 2, 3, 5]), ...hlog(['steps'], [0, 4]) } };
  profiles[2].habits = { list: [{ id: 'water', kind: 'water', target: 2.5, since }, { id: 'protein', kind: 'protein', target: 130, since }], log: hlog(['water'], [2, 6]) };
  profiles[3].sleep = { avg7: 5.9, n7: 5, avg28: 7.1, n28: 22 }; // Bilal: short nights this week
  // Readiness, load, jumps and Combine (js/coachperf.js), built by the same code the app syncs with, so every alert
  // type shows in the demo: Bilal 3 low readiness days, Omar a load spike and a jump drop, Lena stopped checking in.
  for (const [i, S] of Object.entries(demoPerfStates(now))) profiles[i].perf = perfSummary(S, now);
  profiles[2].perf.weekly = { due: lDay(now - 4 * D) };
  return { profiles, sets, opens, checks: [], food };
}

/** Sample app states behind the demo clients' readiness, load, jumps and Combine numbers. */
function demoPerfStates(now) {
  // d days ago, about 7 am; never in the future (before 7 am, today's sample is a minute ago instead of later today).
  const ago = (d, h = 7) => Math.min(now - d * D + (h - new Date(now).getHours()) * 36e5 - 60e3, now - d * D - 60e3);
  const hooper = (d, h) => { const a = Math.floor(h / 4), r = h - a * 4; return { at: ago(d), sleepH: 7, sleepQ: a + (r > 0), fatigue: a + (r > 1), stress: a + (r > 2), soreness: a }; };
  const checks = (from, to, fn) => { const out = []; for (let d = from; d >= to; d--) { const h = fn(d); if (h) out.push(hooper(d, h)); } return out; };
  const usual = d => [8, 10, 9, 11, 8, 10, 12][d % 7];
  const loads = (weeks, perDay) => { const out = []; for (let d = weeks * 7 - 1; d >= 0; d--) if (d % 7 !== 3 && d % 7 !== 6) out.push({ at: ago(d, 18), rpe: 6, minutes: Math.round(perDay(d)) }); return out; };
  const jumps = cms => cms.map(([d, cm]) => ({ at: ago(d, 9), cm }));
  return {
    0: { readiness: checks(41, 0, usual), loads: loads(6, () => 60), jumps: jumps([[20, 31.2], [13, 31.8], [6, 32.0], [1, 32.4]]),
      combine: { sport: 'football', role: 'cm', sex: 'f', age: 27, results: { cmj: { value: 32.4, at: ago(1) }, hops: { value: 1.7, at: ago(1) }, slHop: { L: 18, R: 19, at: ago(1) } } } },
    1: { readiness: checks(30, 0, d => (d % 2 ? 9 : 10)), loads: loads(6, d => (d < 7 ? 130 : 55)), jumps: jumps([[22, 41.0], [15, 40.2], [8, 41.4], [0, 35.6]]),
      combine: { sport: 'football', role: 'st', sex: 'm', age: 24, results: { cmj: { value: 35.6, at: ago(0) }, hops: { value: 2.1, at: ago(8) }, slHop: { L: 30, R: 26, at: ago(8) } } } },
    2: { readiness: checks(19, 5, usual), loads: loads(4, () => 40) },
    3: { readiness: checks(24, 0, d => (d < 3 ? [14, 13, 13][d] : usual(d))), loads: loads(6, () => 70) },
  };
}

export const LOCAL_ID = 'this-phone';
/** A finished class as a guided set, so it counts as a training day. */
export const classRow = c => ({ at: c.at, ex: 'class:' + c.class, name: c.name, reps: 0, good: 0, secs: (c.minutes || 0) * 60, guided: true });
export const DEMO_INBOX = 'qk_demo_inbox';
/** Demo mode: the training saved on this device (the app's local state) as one more client. */
export function localClient(S, now = Date.now()) {
  if (!S?.profile?.name && !(S?.sessions || []).length) return null;
  const sets = [...(S.sessions || []).filter(s => !s.demo), ...(S.classes || []).map(classRow)].map(s => ({ ...s, client_id: LOCAL_ID }));
  const opens = [{ client_id: LOCAL_ID, at: now }]; // you're looking at it on this device right now
  const profile = { id: LOCAL_ID, name: `${S.profile?.name || 'You'} (this phone)`, goal: S.profile?.goal, sex: S.profile?.sex || null, area: S.profile?.area || null, weekly_goal: S.profile?.weeklyGoal || S.plan?.days?.length || 3, plan: S.plan,
    program: S.program && !isPrivatePlan(S.program.id) ? { id: S.program.id, block: S.program.block || 1, name: (S.customPrograms || []).find(p => p.id === S.program.id)?.name } : null };
  profile.food_week = foodWeekSummary(S, now);
  profile.care = careSummary(S, now);
  profile.diet_plan = S.food?.plan || null;
  profile.scores = scoreSummary(allScores(S, now));
  profile.habits = habitsForSync(S.habits, now);
  profile.sleep = sleepBaseline(S, now);
  profile.pain_flags = painForSync(S.jointFlags, PAIN_LIB, { now });
  profile.perf = perfSummary(S, now);
  profile.correctives = correctivesForSync(S.weakLinks);
  profile.blood_plan = bloodPlanForSync(S);
  profile.cycle_flag = null; // cycle information never goes to a coach (ChatGPT review 02A, 2026-12-12)
  profile.brain = brainForSync(S);
  profile.review_request = S.joints ? reviewForSync(S.joints) : null;
  return { profile, sets, opens, checks: (S.checkins || []).map(c => ({ ...c, client_id: LOCAL_ID })), food: foodDayRows(LOCAL_ID, S, now) };
}

/* ---------- Broadcasts: one message to many clients, delivered in the app and as a phone notification ---------- */
export const AUDIENCES = [
  { id: 'all', label: 'Everyone' },
  { id: 'notrain', label: 'Hasn\'t trained for…' },
  { id: 'noopen', label: 'Hasn\'t opened the app for…' },
  { id: 'active', label: 'Trained this week' },
  { id: 'top', label: 'This week\'s top 10' },
  { id: 'women', label: 'Women' },
  { id: 'men', label: 'Men' },
  { id: 'physical', label: 'Focus: physical health' },
  { id: 'mental', label: 'Focus: mental health' },
  { id: 'rehab', label: 'Focus: injury rehab' },
  { id: 'performance', label: 'Focus: performance (athletes)' },
];
export const AWAY = [[3, '3 days'], [4, '4 days'], [5, '5 days'], [7, '1 week'], [14, '2 weeks'], [30, '1 month'], [90, '3 months']];
/** "12 days", "3 weeks", "2 months", or "never". */
export const awayText = days => (days === Infinity || days == null ? 'never' : days < 1 ? 'today' : days < 14 ? `${Math.floor(days)} day${Math.floor(days) === 1 ? '' : 's'}` : days < 60 ? `${Math.floor(days / 7)} weeks` : `${Math.floor(days / 30)} months`);
/** Which clients a broadcast reaches, with how long each has been away (most away first for the "hasn't" groups).
 *  lastTrain / lastOpen: Map client → time (ms). top: Set of client ids. away: days for the "hasn't" groups. */
// held: client ids with a chosen pause, a finish by choice or an open support request (outreachHeld). They are left out
// of the "hasn't trained / opened" and quiet groups (19 Dec 2026, Phase 7: no inactivity outreach during an approved
// pause); groups that are not about inactivity still reach them.
export function audienceOf(clients = [], id = 'all', { lastTrain = new Map(), lastOpen = new Map(), top = new Set(), away = 7, now = Date.now(), held = new Set() } = {}) {
  if (['notrain', 'quiet', 'noopen'].includes(id)) clients = clients.filter(c => !held.has(c.id));
  const since = (m, c) => { const t = m.get(c.id); return t ? (now - t) / D : Infinity; };
  const days = c => since(lastTrain, c);
  const tag = list => list.map(c => ({ ...c, trainDays: days(c), openDays: since(lastOpen, c) }));
  if (id === 'notrain' || id === 'quiet') return tag(clients.filter(c => days(c) >= (id === 'quiet' ? 7 : away))).sort((a, b) => b.trainDays - a.trainDays);
  if (id === 'noopen') return tag(clients.filter(c => since(lastOpen, c) >= away)).sort((a, b) => b.openDays - a.openDays);
  return tag(audienceOfRest(clients, id, { days, top }));
}
function audienceOfRest(clients, id, { days, top }) {
  if (id === 'active') return clients.filter(c => days(c) < 7);
  if (id === 'top') return clients.filter(c => top.has(c.id));
  if (id === 'women') return clients.filter(c => c.sex === 'female');
  if (id === 'men') return clients.filter(c => c.sex === 'male');
  if (['physical', 'mental', 'rehab', 'performance'].includes(id)) return clients.filter(c => c.area === id);
  return clients;
}
/** Ready-made, with {name}. Funny ones in Roman Urdu and English: QK's voice, not a robot's. */
export const BROADCAST_TEMPLATES = [
  { title: 'Dr. Doom aa gaya', body: 'Dr. Doom aa gaya, lekin gym abhi tak aap ka intezar kar raha hai, {name}! Villain bhi time pe aata hai. Aaj ka session ready hai.' },
  { title: 'Movie night?', body: 'Movie dekhni hai? Pehle 20 minute ka session, phir popcorn guilt-free, {name}.' },
  { title: 'Biryani alert', body: 'Shaadi season hai, {name}. Biryani khaiye, lekin kal gym zaroor aaiye. Deal?' },
  { title: 'Monday motivation', body: 'Naya hafta, naya record, {name}. Your plan is set. Just press Start.' },
  { title: 'Weekend warrior', body: 'Weekend pe bhi 1 session, {name}? Your leaderboard rank will thank you.' },
  { title: 'Ramadan', body: 'Ramadan Mubarak, {name}! Ramadan mode is in the app: shorter sessions, timed around iftar.' },
  { title: 'Leaderboard', body: 'New week, new leaderboard, {name}. Who takes number 1 this time?' },
];
export const BROADCAST_MAX = 300;
