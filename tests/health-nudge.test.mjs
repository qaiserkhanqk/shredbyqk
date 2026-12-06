// Home "Connect Apple Health" card (A-to-Z #5): iPhone only, first 3 days, gone once connected or dismissed.
import { healthNudgeShown, NUDGE_DAYS } from '../js/health-ui.js';
let fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) fail++; };
const now = Date.UTC(2026, 11, 7, 8);
check('new iPhone user: shown', healthNudgeShown({}, { now, ios: true }));
check('web or Android: not shown', !healthNudgeShown({}, { now, ios: false }));
check('already asked for Health: not shown', !healthNudgeShown({ health: { asked: { resting_hr: true } } }, { now, ios: true }));
check('dismissed: not shown', !healthNudgeShown({ prog: { healthNudgeOff: true } }, { now, ios: true }));
check('day 2 after first shown: still shown', healthNudgeShown({ prog: { healthNudgeFirst: now - 2 * 864e5 } }, { now, ios: true }));
check(`after ${NUDGE_DAYS} days: gone`, !healthNudgeShown({ prog: { healthNudgeFirst: now - NUDGE_DAYS * 864e5 } }, { now, ios: true }));
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('health-nudge: all pass');
