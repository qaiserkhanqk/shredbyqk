// Joined-up planning is asked once on Home, in plain words (31 Dec 2026). It was hidden at the bottom of "Why today?".
import * as Q from '../js/laterq.js';
import * as TWC from '../js/twin-consent.js';
import { readFileSync } from 'fs';
let bad = 0; const ok = (n, c, x = '') => { if (!c) { bad++; console.log('FAIL', n, x); } };
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), q = Q.QUESTIONS.find(x => x.id === 'twin');
const ctx = o => ({ profile: { signedUp: true, asked: { activity: 1, diet: 1 }, sleepScore: 5, stressScore: 5 }, postureDone: true, bloodsDone: true, area: 'mind', ...o });
ok('asked while no choice was ever made', Q.next(ctx({ twinOpen: true }))?.id === 'twin'); ok('never again after any choice', Q.next(ctx({ twinOpen: false })) === null);
ok('the safety questions still go first', Q.next(ctx({ twinOpen: true, askAge: true }))?.id === 'age');
ok('"Not now" turns nothing on and stops after two', (() => { let s = Q.answered({}, 'twin', { skip: true, today: 'a' }); s = Q.answered(s, 'twin', { skip: true, today: 'b' }); return Q.next(ctx({ twinOpen: true }), s, 'c') === null; })());
ok('every area it would use is named in the question', TWC.CATEGORIES.map(c => ({ sleep: 'sleep', checkin: 'check-ins', training: 'training', rehab: 'rehab', food: 'food', mind: 'mood ratings', schedule: 'time' })[c.id]).every(w => w && q.why.includes(w)), q.why);
// 31 Dec 2026: "stays on" became "worked out on": check-ins can go to a coach the member has linked (js/sync.js).
ok('says where it is worked out and that it asks first', /worked out on this phone/.test(q.why) && /asks before it changes/.test(q.why));
{ let S = {}; const c = { getS: () => S, save: () => true, note: { clear() {}, read() { return null; }, write() {} } }; TWC.choose(TWC.CATEGORIES.map(x => x.id), 1, c); const p = TWC.permission(S);
  ok('yes turns on the shared areas only: no private page', p.on && !Object.keys(p.results).length && !TWC.NEVER_JOINED.some(k => p.cats[k])); }
ok('adults only, and only before any choice', /twinOpen: !TWC\.planAsked\(S\) && !isYouth\(S\.profile\)/.test(app));
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
