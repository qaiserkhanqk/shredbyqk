// 13 Dec 2026 review, recovery.md R1 follow-up: the private cramps offer card is actionable.
// Keep plan / Review an easier option / Skip. Easier is her own tap, today only, with an Undo; never iron, never the coach;
// a safety hold always wins. Run: TZ=Asia/Dubai node tests/review-cramps-offer.test.mjs
import * as T from '../js/brain-today.js';
import * as BS from '../js/brain-signals.js';
import { phaseInfo } from '../js/cycle/phase.js';
import * as M from '../js/cycle/model.js';
import { setExtra } from '../js/brain-checkin.js';
import { addDays } from '../js/health.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const DAY = 864e5, ID = 'cycle.period-cramps';
const day = '2026-08-14', now = Date.parse(day + 'T12:00:00+04:00');

const setup = ({ ill = false } = {}) => {
  const m = M.blankState('fixture'); M.giveConsent(m, new Date(now - DAY).toISOString()); M.logPeriodStart(m, day, { today: day, at: new Date(now).toISOString() });
  const cycle = BS.cycleForBrain({ status: 'natural', phase: phaseInfo(m, day) });
  const S = { profile: { sex: 'female', age: 28 }, moodLog: [{ day, at: now, mood: 3, x: { cramps: 2 } }] };
  if (ill) S.moodLog = setExtra(S.moodLog, day, 'ill', true);
  return { S, decide: (o = {}) => T.decideToday(S, { now, cycle, ...o }) };
};
const setOf = d => Object.fromEntries(d.changes.map(c => [c.setting, c.value]));

/* ---- Nothing changes without the tap ---- */
{
  const { S, decide } = setup();
  const d = decide();
  const card = d.cards.find(c => c.id === ID);
  ok('offer card shown with three choices', card && JSON.stringify(card.offer) === '["keep","easier","skip"]', card);
  ok('no change before the tap', d.changes.length === 0 && T.planAdjust(d) === null, d.changes);
  // 18 Dec 2026, deliberate change: QK switched every feature on, so these switches now ship on; the off path is checked with an explicit off. Was: stays false.
  // 22 Dec 2026, expected behaviour changed (QK one-phone brief §5: never force a change from cycle phase): off again. Was: ships on.
  ok('CYCLE_AUTO_LIGHTER is off: a cycle pattern never lightens a day by itself', T.CYCLE_AUTO_LIGHTER === false);
  ok('an unknown choice is refused', T.chooseOffer(S, day, ID, 'harder') === false && !S.dayBrain.offers[day]);
  ok('a card without an offer cannot be answered', T.chooseOffer(S, day, 'recovery.hrv-low', 'easier') === false);
}

/* ---- Easier: lighter today, private, with an Undo, never iron, never the coach ---- */
{
  const { S, decide } = setup();
  ok('easier is accepted', T.chooseOffer(S, day, ID, 'easier') === true);
  const d = decide();
  ok('easier: lighter session + one set fewer', setOf(d).intensity === 'lighter' && setOf(d).volume === 'less', d.changes);
  ok('easier: every change is marked as her offer and private', d.changes.every(c => c.offer === ID && c.private && !c.undone));
  const pa = T.planAdjust(d);
  ok('easier: the plan gets 5% less weight and one set fewer', pa && pa.load === 0.95 && pa.setDelta === -1 && !pa.hold, pa);
  ok('easier: never mentions iron', !/iron/i.test(JSON.stringify(d.changes) + JSON.stringify(pa)) && !d.changes.some(c => c.setting === 'food'));
  ok('easier: the offer card is gone, the plan card is shown', !d.cards.some(c => c.id === ID) && d.cards.some(c => c.kind === 'plan'));
  const sync = T.forSync(S, d);
  ok('easier: nothing reaches the coach', sync.changes.length === 0 && !/cycle|cramp|period|offer/i.test(JSON.stringify(sync)), sync);
  T.applyToday(S, d, now);
  ok('easier: not saved as a brain setting (no-flip rule unaffected)', Object.keys(S.dayBrain.days[day].set).length === 0, S.dayBrain.days[day]);
  ok('easier: coach copy saved by applyToday is empty', S.dayBrain.sync.changes.length === 0);
  // Undo
  ok('undo works', T.undoOffer(S, day, ID) === true);
  const u = decide();
  ok('undo: back to the written plan', u.changes.length === 0 && T.planAdjust(u) === null, u.changes);
  ok('undo: the offer card shows again', u.cards.some(c => c.id === ID));
  ok('undo twice: nothing to undo', T.undoOffer(S, day, ID) === false);
}

/* ---- Expires at local midnight ---- */
{
  const { S, decide } = setup();
  T.chooseOffer(S, day, ID, 'easier');
  const next = addDays(day, 1), tomorrow = Date.parse(next + 'T00:30:00+04:00');
  const t = T.decideToday({ ...S, moodLog: [] }, { now: tomorrow });
  ok('tomorrow: no easier change carried over', !t.changes.some(c => c.offer), t.changes);
  T.chooseOffer(S, next, ID, 'skip');
  ok('an answer on a new day drops the old days', !S.dayBrain.offers[day] && S.dayBrain.offers[next]?.[ID] === 'skip', S.dayBrain.offers);
}

/* ---- Keep and Skip dismiss for today and change nothing ---- */
for (const choice of ['keep', 'skip']) {
  const { S, decide } = setup();
  T.chooseOffer(S, day, ID, choice);
  const d = decide();
  ok(`${choice}: no change`, d.changes.length === 0 && T.planAdjust(d) === null, d.changes);
  ok(`${choice}: card dismissed for today`, !d.allCards.some(c => c.id === ID));
}

/* ---- A safety hold always wins ---- */
{
  const { S, decide } = setup({ ill: true });
  T.chooseOffer(S, day, ID, 'easier');
  const d = decide();
  ok('hold: illness rest stays', setOf(d).intensity === 'rest' && setOf(d).session === 'rest-day' && T.planAdjust(d)?.hold === true, d.changes);
  ok('hold: no easier change added', !d.changes.some(c => c.offer), d.changes);
  ok('hold: the offer card is not shown', !d.cards.some(c => c.id === ID));
}

/* ---- A coach lock keeps the written plan, but her own easier tap still applies (and stays off the coach copy) ---- */
{
  const { S, decide } = setup();
  T.state(S, now).coach = { at: '2026-08-13', locks: { [day]: { intensity: 'harder' } } };
  T.chooseOffer(S, day, ID, 'easier');
  const d = decide();
  ok('coach harder + her easier: easier wins on her phone', setOf(d).intensity === 'lighter' && setOf(d).volume === 'less', d.changes);
  ok('coach copy shows no lighter session from her tap', !T.forSync(S, d).changes.some(c => c.value === 'lighter' || c.value === 'less'), T.forSync(S, d));
}

console.log(`review-cramps-offer: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
