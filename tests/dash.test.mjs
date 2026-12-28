// Coach dashboard model: statuses, weekly numbers, PRs, sorting, templates, demo data.
import { clientCard, sortCards, overview, TEMPLATES, fill, demoData, weekStart } from '../js/dash.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const D = 864e5, now = new Date(2026, 10, 26, 18, 0).getTime(); // Thursday evening
const wk = weekStart(now);
check('week starts on Monday', new Date(wk).getDay() === 1 && now - wk < 4 * D);

const set = (daysAgo, ex, kg, reps, good = reps, faults) => ({ at: new Date(now - daysAgo * D).toISOString(), ex, name: ex, kg, reps, good, faults });
const p = { id: 'a', name: 'Sara Ahmed', weekly_goal: 4 };
let c = clientCard(p, [set(10, 'squat', 60, 8), set(2, 'squat', 65, 8), set(1, 'bench', 40, 8)], [], [], { now });
check('on track: 2 training days by Thursday (goal 4)', c.status === 'on track' && c.daysTrained === 2, `${c.status} ${c.reason}`);
check('PR this week found', c.prs.length === 1 && c.prs[0].ex === 'squat');
check('weekly volume', c.volume === 65 * 8 + 40 * 8);
check('form score this week', c.form === 100);
check('last workout listed', c.lastWorkout.exercises.join() === 'bench');

// 17 Dec 2026 (QK master prompt rev 3, section C "Replace blunt inactivity rules"): deliberate change. Days without data
// are "no recent data" (neutral, no nudge), never "inactive"; being behind this week's days without a confirmed skip is
// not "slipping"; a form drop is "form"; nothing recorded is "not started". Was: inactive / slipping / inactive.
c = clientCard(p, [set(5, 'squat', 60, 8)], [], [], { now });
check('5 days without data → "no recent data", not inactive', c.status === 'no recent data' && c.daysAway === 5 && /5 days/.test(c.reason) && /phone, travel or a break/.test(c.reason));
c = clientCard(p, [], [{ at: new Date(now - 3600e3).toISOString() }], [], { now });
check('opened today but no training yet → still on track (no confirmed skip)', c.status === 'on track' && c.openedToday && /0 of 4/.test(c.reason), c.reason);
c = clientCard({ ...p, care: { missed: 2 } }, [set(1, 'squat', 60, 8)], [], [], { now });
check('two confirmed skips → "missed"', c.status === 'missed' && /skip 2 planned sessions/.test(c.reason), c.reason);
c = clientCard({ ...p, care: { missed: 1 } }, [set(1, 'squat', 60, 8)], [], [], { now });
check('one confirmed skip → still on track', c.status === 'on track', c.status);
c = clientCard({ ...p, care: { paused: { kind: 'pause', until: '2027-01-05' } } }, [set(9, 'squat', 60, 8)], [], [], { now });
check('a pause the client chose → "paused", never quiet or missed', c.status === 'paused' && /by choice/.test(c.reason), c.status);
c = clientCard({ ...p, care: { support: { at: now, state: 'pending' } } }, [set(9, 'squat', 60, 8)], [], [], { now });
check('an explicit request → "asked", above everything', c.status === 'asked', c.status);
c = clientCard(p, [set(8, 'squat', 100, 5, 5), set(0, 'squat', 100, 5, 2), set(1, 'squat', 100, 5, 2)], [], [], { now });
check('form dropped 10+ points → form', c.status === 'form' && /Form down/.test(c.reason), c.reason);
c = clientCard({ id: 'n', name: 'New' }, [], [], [], { now });
check('never opened → not started (a welcome, not a warning)', c.status === 'not started' && /Nothing recorded/.test(c.reason));
c = clientCard(p, [set(0, 'squat', 60, 8, 6, { sq_depth: 2 }), set(1, 'squat', 60, 8, 7, { sq_depth: 1, sq_knees: 1 })], [], [], { now });
check('most common fault over 4 weeks', c.topFault.id === 'sq_depth' && c.topFault.n === 3);

// 19 Dec 2026 (follow-up Phase 7): deliberate change. "Opened the app today" now counts app-open events only; a set
// that arrived by sync is data, not an open. Bo's open today is given explicitly. Was: Bo's set today counted as an open.
const cards = [clientCard({ id: '1', name: 'Bo' }, [set(0, 'x', 10, 5)], [{ at: new Date(now - 3600e3).toISOString(), kind: 'open' }], [], { now }), clientCard({ id: '2', name: 'Al' }, [set(4, 'x', 10, 5)], [], [], { now }), clientCard({ id: '3', name: 'Cy' }, [set(9, 'x', 10, 5)], [], [], { now })];
check('who needs you first: no recent data sorted longest gap first, after anyone who needs you', sortCards(cards).map(x => x.name).join() === 'Cy,Al,Bo');
const ov = overview(cards);
check('overview counts (17 Dec 2026: no "inactive" count)', ov.total === 3 && ov.noData === 2 && ov.needs === 0 && ov.openedToday === 1 && !('inactive' in ov));
check('templates use the first name', fill(TEMPLATES.nudge[0], 'Sara Ahmed') === 'How are things, Sara? If the week got busy, a short session still counts.');
check('no streak or guilt words in any coach template', !Object.values(TEMPLATES).flat().some(t => /streak|missed a few|haven't seen/i.test(t)));

const demo = demoData(now);
const dc = demo.profiles.map(pp => clientCard(pp, demo.sets.filter(s => s.client_id === pp.id), demo.opens.filter(e => e.client_id === pp.id), [], { now }));
const st = Object.fromEntries(dc.map(x => [x.name.split(' ')[0], x.status]));
check('demo statuses (17 Dec 2026): Lena no recent data, Jon not started, Bilal form, Maya and Sara on track', st.Lena === 'no recent data' && st.Jon === 'not started' && st.Bilal === 'form' && st.Maya === 'on track' && st.Sara === 'on track', JSON.stringify(st));

// What the coach should know: labels and counts only.
{
  const { careSummary, careChips } = await import('../js/dash.js');
  const now = Date.now(), c = careSummary({ profile: { pain: ['knee'], travel: { kind: 'hotel', until: now + 864e5 } }, checkinLog: [{ at: now - 864e5, level: 'rest' }, { at: now - 2 * 864e5, level: 'easy' }] }, now);
  check('care: sore knee, 2 rough days, travelling → chips for the coach', careChips(c).join('|') === 'Sore: knee|2 rough days|Travelling', careChips(c).join('|'));
  check('care: nothing to flag → null', careSummary({ profile: {} }, now) === null);
  check('care: latest Fitness Age shown to the coach', careChips(careSummary({ profile: {}, fitage: [{ at: now, fitnessAge: 31, age: 35 }] }, now)).join() === 'Fitness Age 31 (-4)');
}
// Needs you today
{ const { needsYou } = await import('../js/dash.js');
  const cs = [
    { id: 'a', name: 'Aisha', status: 'on track', prs: [1], care: {}, daysTrained: 3, weeklyGoal: 3 },
    { id: 'b', name: 'Bilal', status: 'form', reason: 'Form down from 90% to 70%', prs: [], care: { pain: ['knee'], rough7: 2 }, daysTrained: 1, weeklyGoal: 4 },
    { id: 'c', name: 'Dawood', status: 'missed', prs: [], care: { missed: 3 }, daysAway: 1, daysTrained: 0, weeklyGoal: 3 },
    { id: 'd', name: 'Hina', status: 'form', reason: 'Form down from 90% to 75%', prs: [], care: {}, daysTrained: 1, weeklyGoal: 4 },
    { id: 'e', name: 'Zain', status: 'on track', prs: [], care: {}, daysTrained: 2, weeklyGoal: 3 },
    { id: 'f', name: 'Faris', status: 'no recent data', prs: [], care: {}, daysAway: 5, daysTrained: 0, weeklyGoal: 3 },
  ];
  const ny = needsYou(cs);
  // 17 Dec 2026 (section C): deliberate change. Was "sore or rough days, then quiet, then slipping, then a PR".
  check('needs you: sore or rough days first, then confirmed skips, then form, then a personal best', ny.map(x => x.id).join() === 'b,c,d,a', ny.map(x => x.id).join());
  check('needs you: each line has one plain reason and one action', /sore knee · 2 rough days/.test(ny[0].why) && ny[0].action === 'Check in' && /skip 3 planned sessions/.test(ny[1].why) && /form down/.test(ny[2].why) && ny[3].action === 'Send a cheer');
  check('needs you: 5 days without data is not on the list (no nudge for a late sync)', !ny.some(x => x.id === 'f'));
  check('needs you: 2 weeks without data → a friendly hello, never a nudge', (() => { const r = needsYou([{ id: 'g', name: 'G', status: 'no recent data', prs: [], care: {}, daysAway: 15 }]); return r.length === 1 && r[0].action === 'Say hello'; })());
  check('needs you: people on track with nothing new are left out; never more than 6', !ny.some(x => x.id === 'e') && needsYou(Array.from({ length: 20 }, (_, i) => ({ id: 'x' + i, name: 'N' + i, status: 'missed', prs: [], care: { missed: 2 }, daysAway: 1 }))).length === 6);
}
// Groups: women, men, by main focus
{ const { audienceOf: aud, AUDIENCES: A, demoData: demo } = await import('../js/dash.js');
  const cl = [{ id: '1', name: 'Sara', sex: 'female', area: 'physical' }, { id: '2', name: 'Omar', sex: 'male', area: 'performance' }, { id: '3', name: 'Hina', sex: 'female', area: 'rehab' }, { id: '4', name: 'Ali', sex: null, area: null }];
  check('groups: women and men', aud(cl, 'women').map(c => c.name).join() === 'Sara,Hina' && aud(cl, 'men').map(c => c.name).join() === 'Omar');
  check('groups: by main focus (athletes, rehab)', aud(cl, 'performance').map(c => c.name).join() === 'Omar' && aud(cl, 'rehab').map(c => c.name).join() === 'Hina');
  check('groups: someone who did not say is only in "Everyone"', aud(cl, 'all').length === 4 && !aud(cl, 'women').concat(aud(cl, 'men')).some(c => c.name === 'Ali'));
  check('groups are offered in the "Who gets it" list', ['women', 'men', 'performance', 'rehab', 'mental', 'physical'].every(id => A.some(a => a.id === id)));
  check('sample clients have a sex and focus so the groups can be tried', demo().profiles.filter(p => p.sex).length >= 5);
}
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('dash: all pass');
