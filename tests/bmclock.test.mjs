// "Map my body" stopping midway (QK, 2026-12-10): the map's clock pauses when the person is out of view or the app is
// in the background, carries on from the same step, and a map cut short keeps what it measured.
// Run: node tests/bmclock.test.mjs
import { BodyMapClock, BMC } from '../js/bmclock.js';
import { analyseBodyMap, bmParts, mergeBodyMap } from '../js/bodymap.js';
import { BodyMapDemo, BODYMAP_SECS } from '../js/demo.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

// 1. Clock: seen time counts, time out of view doesn't.
{
  const c = new BodyMapClock(); let t = 0, st;
  for (; t <= 10000; t += 33) st = c.tick(t, true);
  check('10 s in view → about 10 s on the map clock', Math.abs(st.el - 10) < 0.1, st.el);
  let paused = 0;
  for (t = 10033; t <= 20000; t += 33) { st = c.tick(t, false); if (st.pause) paused++; }
  check('10 s out of view → the clock stands still', Math.abs(st.el - 10) < 0.1, st.el);
  check('…and it says "paused" once', paused === 1 && st.paused, paused);
  let resumed = 0;
  for (t = 20033; t <= 25000; t += 33) { st = c.tick(t, true); if (st.resume) resumed++; }
  check('back in view → carries on from where it was (about 15 s), "resume" once', Math.abs(st.el - 15) < 0.2 && resumed === 1, `${st.el}, ${resumed}`);
}
// 2. App in the background: a 40 s gap between frames never counts.
{
  const c = new BodyMapClock(); let st;
  for (let t = 0; t <= 5000; t += 33) st = c.tick(t, true);
  st = c.tick(45000, true);
  check('a 40 s gap (phone locked) adds nothing', Math.abs(st.el - 5) < 0.1, st.el);
}
// 3. Giving up: quickly on the last step (people walk to the phone), only after 30 s otherwise.
{
  const c = new BodyMapClock(); c.tick(0, true); c.tick(33, false);
  check(`mid-map: still waiting after ${BMC.GIVE_UP_S - 1} s out of view`, !c.giveUp(33 + (BMC.GIVE_UP_S - 1) * 1000, false));
  check(`mid-map: ends with what it has after ${BMC.GIVE_UP_S} s`, c.giveUp(33 + (BMC.GIVE_UP_S + 0.5) * 1000, false));
  check(`last step: ends after ${BMC.LAST_STEP_S} s out of view`, c.giveUp(33 + (BMC.LAST_STEP_S + 0.5) * 1000, true));
}
// 4. Partial results: stopped after the squats → measured parts kept, missing parts listed.
{
  const demo = new BodyMapDemo(), all = [];
  for (let t = 0; t <= BODYMAP_SECS * 1000; t += 1000 / 30) all.push({ t, px: demo.frame(t) });
  const full = analyseBodyMap(all);
  const early = analyseBodyMap(all.filter(f => f.t < 8000)); // stand + toes only
  check('stopped before the squats: not a full map, but marked partial with proportions measured', !early.ok && early.partial && early.femurTorso != null, JSON.stringify({ ok: early.ok, p: early.partial, ft: early.femurTorso }));
  const parts = bmParts(early);
  check('…lists what was measured and what is still to do', parts.done.includes('stand') && parts.missing.includes('squat') && parts.missing.includes('front'), JSON.stringify(parts));
  const none = analyseBodyMap(all.filter(f => f.t < 500));
  check('half a second: nothing to keep (not partial)', !none.ok && !none.partial);
  // A map that skipped the facing-camera steps keeps them from the previous full map.
  const noFront = { ...full, kneeRatioStand: undefined, kneeRatioBottom: undefined, shoulderAbd: undefined };
  const merged = mergeBodyMap(noFront, full);
  check('a new map missing the facing-camera steps keeps them from the last full map, marked as kept', merged.kneeRatioStand === full.kneeRatioStand && merged.kept?.includes('front'), JSON.stringify(merged.kept));
  check('a complete map keeps nothing from before', !mergeBodyMap(full, full).kept);
}

console.log(fails ? `${fails} FAILED` : 'bmclock: all pass'); process.exit(fails ? 1 : 0);
