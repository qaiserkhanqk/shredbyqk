// Who gets a notification today, and the check-in date the phone reports.
import { plan } from '../tools/push-checkins.mjs';
import { nextCheckin } from '../js/sync.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const day = '2026-11-27';
const profiles = [{ id: 'a', name: 'Sara Khan', next_checkin: '2026-11-27' }, { id: 'b', name: 'Ali', next_checkin: '2026-11-20' }, { id: 'c', name: 'Zara', next_checkin: '2026-12-05' }];
const subs = [{ client_id: 'a', endpoint: 'e1' }, { client_id: 'a', endpoint: 'e2', last_sent: day }, { client_id: 'b', endpoint: 'e3' }, { client_id: 'c', endpoint: 'e4' }];
const plans = [{ client_id: 'c', note: 'Swapped rice for roti at dinner', updated_at: '2026-11-27T10:00:00Z', notified_at: null }, { client_id: 'b', updated_at: '2026-11-01T10:00:00Z', notified_at: '2026-11-01T18:00:00Z' }];
const jobs = plan({ profiles: profiles.filter(p => p.next_checkin <= day), subs, plans, day });
const by = k => jobs.filter(j => j.kind === k).map(j => j.sub.endpoint).sort().join();
check('due today or overdue → check-in reminder', by('checkin') === 'e1,e3', by('checkin'));
check('never twice the same day on one phone', !jobs.some(j => j.sub.endpoint === 'e2'));
// 20 Dec 2026 (QK decision H): a push shows on a lock screen anyone can see, so by default it says "Shred" and a plain
// line, never the first name or QK's note; the person's own choice (profiles.push_detail) brings the words back.
check('reminder is generic by default (no first name) and opens Food', jobs.find(j => j.sub.endpoint === 'e1').msg.title === 'Shred' && !/Sara/.test(JSON.stringify(jobs.find(j => j.sub.endpoint === 'e1').msg)) && jobs[0].msg.url === './?tab=food');
check('a plan QK just edited → a generic "something changed" line by default, never QK\'s note', by('plan') === 'e4' && !/roti/.test(jobs.find(j => j.kind === 'plan').msg.body));
{ const dj = plan({ profiles: profiles.map(p => ({ ...p, push_detail: true })), subs, plans, day }); // every profile, so the plan's owner has a choice on record
  check('with detailed previews chosen: their first name, and QK\'s note', dj.find(j => j.sub.endpoint === 'e1').msg.title === 'Check-in day, Sara' && dj.find(j => j.kind === 'plan').msg.body === 'Swapped rice for roti at dinner'); }
check('an old, already-notified plan → nothing', !jobs.some(j => j.kind === 'plan' && j.sub.endpoint === 'e3'));
const DAY = 864e5, now = Date.UTC(2026, 10, 27, 9);
const S = { food: { weights: [{ at: now - 20 * DAY, kg: 80 }], adapt: { lastAt: now - 3 * DAY } } };
check('next check-in: 7 days after the last one (weekly since 0730eb1)', nextCheckin(S, now) === '2026-12-01', nextCheckin(S, now));
check('overdue → today', nextCheckin({ food: { weights: [{ at: now - 30 * DAY, kg: 80 }], adapt: {} } }, now) === '2026-11-27');
// A client who stopped opening the app: reminded once for that due date, not every day after.
const lapsed = [{ id: 'z', name: 'Zain', next_checkin: '2026-10-01', notify: 'essential' }];
const zsub = [{ client_id: 'z', endpoint: 'z1' }];
const d1 = plan({ profiles: lapsed, subs: zsub, plans: [], day: '2026-11-27' });
const d2 = plan({ profiles: lapsed, subs: [{ ...zsub[0], last_sent: '2026-11-27', last_checkin_for: '2026-10-01' }], plans: [], day: '2026-11-28' });
check('lapsed client: one check-in reminder per due date, not daily', d1.length === 1 && d1[0].kind === 'checkin' && d1[0].due === '2026-10-01' && d2.length === 0);
check('"Off" means off, even for QK\'s plan updates', plan({ profiles: [{ id: 'o', notify: 'off' }], subs: [{ client_id: 'o', endpoint: 'o1' }], plans: [{ client_id: 'o', updated_at: '2026-11-27T01:00:00Z' }], day }).length === 0);
const never = nextCheckin({ food: { weights: [], adapt: {} } }, now);
check('never weighed in → due today (so they get reminded)', never === '2026-11-27', never);
console.log(fails ? `\n${fails} failed` : '\nall push checks pass');
process.exit(fails ? 1 : 0);
