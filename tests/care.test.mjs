// Checking on the person (js/care.js): what they say is remembered, every signal can raise a follow-up,
// at most one check-in a day, never nagging, easy to pause or turn off. Pain that isn't easing leads to the rehab plan;
// a doctor is named only for signs of a major injury (QK, 2026-12-03).
import { hear, isMajor, painIn, eventDay, answerHeard, careFollowUps, pickToday, markShown, pause, watching, forget, isOff, AREAS } from '../js/care.js';
import { followUps, todayCheckin } from '../js/memory.js';
import { LIB } from '../js/library.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const DAY = 864e5, NOW = new Date(2026, 11, 3, 12).getTime(); // Thursday 3 Dec 2026, local noon
const dk = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const base = over => ({ profile: { name: 'Sara' }, sessions: [], prefs: {}, memory: { done: {} }, ...over });
const kinds = (S, now = NOW) => careFollowUps(S, { now }).map(f => f.kind);
const words = f => `${f.title} ${f.text}`;
const COPY_BAN = /\b(diagnos|treat|cure|heal|prevent|unlock|elevate|revolution|game-changer)/i;

/* ---------- Hearing pain in chat and voice ---------- */
check('"my hip hurts" → hip', painIn('my hip hurts after squats').hurt.join() === 'hip');
check('"lower back pain" → back', painIn('I have lower back pain today').hurt.join() === 'back');
check('Roman Urdu "kamar mein dard hai" → back', painIn('kamar mein dard hai').hurt.join() === 'back');
check('Roman Urdu "ghutne mein dard" → knee', painIn('ghutne mein bohat dard hai').hurt.join() === 'knee');
check('"I\'m back" and "back to training" are not back pain', !painIn("I'm back! back to training, no pain").hurt.length && !painIn('came back from holiday, legs sore').hurt.includes('back'));
check('an area with no pain word is ignored ("hip thrusts today")', !painIn('hip thrusts today were fun').hurt.length);
check('"no pain in my knee now" counts as better, not hurt', painIn('no pain in my knee now').better.join() === 'knee' && !painIn('no pain in my knee now').hurt.length);

{ const S = base(); const got = hear(S, 'my hip hurts', NOW - 3 * DAY);
  check('hear: a new pain is remembered', got[0]?.kind === 'pain' && got[0].area === 'hip' && S.care.heard.length === 1);
  hear(S, 'hip still hurts', NOW - 3 * DAY + 3600e3);
  check('hear: saying it twice keeps one item', S.care.heard.filter(h => h.kind === 'pain').length === 1);
  const f = careFollowUps(S, { now: NOW }).find(x => x.kind === 'heardPain');
  check('"How\'s the hip today?" three days after it was mentioned', f?.title === "How's the hip today?" && /You mentioned it on/.test(f.text), JSON.stringify(f));
  check('…with Better / Same / Worse', f?.actions.map(a => a.label).join() === 'Better,Same,Worse');
  check('…not before day 3', !careFollowUps(S, { now: NOW - DAY }).some(x => x.kind === 'heardPain'));
  const S2 = base(); hear(S2, 'my hip hurts', NOW - 4 * DAY); hear(S2, 'hip is fine now, no pain', NOW - DAY);
  check('"it\'s fine now" closes it: no follow-up', !kinds(S2).includes('heardPain'));
}
{ const S = base({ profile: { name: 'Sara', pain: ['knee'] } });
  check('a pain already set in the app is not doubled (memory.js asks weekly)', !hear(S, 'my knee hurts', NOW).length);
  const R = base({ rehab: { active: { cond: 'x', area: 'Shoulder', startedAt: NOW - 2 * DAY, checkins: [] } } });
  check('a pain in the area of an active rehab plan is left to the rehab check-in', !hear(R, 'my shoulder is sore', NOW).length);
}
/* ---------- Answers: better, same, worse ---------- */
{ const S = base(); hear(S, 'my hip hurts', NOW - 3 * DAY); const id = S.care.heard[0].id;
  check('better → closed, no physio', JSON.stringify(answerHeard(S, id, 'better', NOW)) === '{}' && S.care.heard[0].closed);
  const S2 = base(); hear(S2, 'my hip hurts', NOW - 3 * DAY); const id2 = S2.care.heard[0].id;
  const r1 = answerHeard(S2, id2, 'same', NOW);
  check('same once → asked again in 4 days, no physio yet', !r1.physio && S2.care.heard[0].nextAt === NOW + 4 * DAY);
  const again = careFollowUps(S2, { now: NOW + 4 * DAY }).find(x => x.kind === 'heardPain');
  check('…second ask offers a rehab plan, no doctor', /rehab plan/.test(again?.text || '') && !/doctor|physio/.test(again?.text || ''), JSON.stringify(again));
  const r2 = answerHeard(S2, id2, 'same', NOW + 4 * DAY);
  check('same twice → rehab plan and works around it (no doctor)', r2.rehab && !r2.doctor && r2.workAround === 'hip' && S2.care.heard[0].closed);
  const S3 = base(); hear(S3, 'my back hurts', NOW - 3 * DAY); const r3 = answerHeard(S3, S3.care.heard[0].id, 'worse', NOW);
  check('worse (ordinary pain) → rehab plan, not a doctor', r3.rehab && !r3.doctor && r3.workAround === 'back');
}
/* ---------- Major injury: only then a doctor ---------- */
check('major-injury signs: pop, swelling, can\'t walk, fell, numb, Roman Urdu sooj', ['my knee popped and hurts', 'ankle is swollen and painful', "can't walk, knee pain", 'I fell and my wrist hurts', 'numb hand and neck pain', 'ghutne mein sooj aur dard'].every(isMajor));
check('…ordinary soreness is not major', !['my hip hurts after squats', 'back is a bit sore', 'shoulder aches'].some(isMajor));
{ const S = base(); hear(S, 'my knee popped playing football and it hurts', NOW - DAY);
  const f = careFollowUps(S, { now: NOW }).find(x => x.kind === 'heardPain');
  check('major: asked the next day, and names a doctor', /doctor/.test(f?.text || ''), JSON.stringify(f));
  const r = answerHeard(S, S.care.heard[0].id, 'same', NOW);
  check('major: not better → doctor', r.doctor && !r.rehab);
  const B = base(); hear(B, 'my knee popped and hurts', NOW - DAY);
  check('major: better → closed, no doctor', !answerHeard(B, B.care.heard[0].id, 'better', NOW).doctor);
}
/* ---------- Events: "match on Saturday" ---------- */
check('eventDay: "tomorrow", a weekday, "today"', eventDay('exam tomorrow', NOW) === new Date(2026, 11, 4).getTime() && eventDay('match on saturday', NOW) === new Date(2026, 11, 5).getTime() && eventDay('fight tonight', NOW) === new Date(2026, 11, 3).getTime());
{ const S = base(); hear(S, 'I have a match on Saturday', NOW);
  check('an event with no follow-up before it happens', !kinds(S).includes('event') && !kinds(S, NOW + 2 * DAY).includes('event'));
  const f = careFollowUps(S, { now: NOW + 3 * DAY }).find(x => x.kind === 'event');
  check('"How did the match go?" the day after', f?.title === 'How did the match go?', JSON.stringify(f));
  check('…and not a week later', !kinds(S, NOW + 9 * DAY).includes('event'));
  const W = base(); hear(W, 'watching the match on saturday', NOW);
  check('watching a match is not their event', !W.care?.heard?.some(h => h.kind === 'event'));
  const U = base(); hear(U, 'shaadi on friday', NOW);
  check('Roman Urdu "shaadi" → wedding', U.care.heard[0]?.what === 'wedding');
}
/* ---------- Sleep said in chat ---------- */
{ const S = base(); hear(S, "couldn't sleep last night", NOW - DAY);
  check('"couldn\'t sleep" → next day "Sleep any better last night?"', careFollowUps(S, { now: NOW }).some(f => f.kind === 'heardSleep' && f.title === 'Sleep any better last night?'));
  check('…only the next day', !kinds(S, NOW + DAY).includes('heardSleep'));
}
/* ---------- Rehab ---------- */
{ const plan = checkins => base({ rehab: { active: { cond: 'hipOA', startedAt: NOW - 20 * DAY, checkins } } });
  const areaOf = () => 'Hip';
  const quiet = careFollowUps(plan([{ at: NOW - 4 * DAY, during: 2, after: 2 }]), { now: NOW, areaOf }).find(f => f.kind === 'rehab');
  check('rehab: no pain check-in for 4 days → "How\'s the hip today?"', quiet?.title === "How's the hip today?" && /No pain check-in since/.test(quiet.text), JSON.stringify(quiet));
  check('rehab: a check-in yesterday → nothing', !careFollowUps(plan([{ at: NOW - DAY, during: 2 }]), { now: NOW, areaOf }).some(f => /^rehab/.test(f.kind)));
  const ks = [10, 9, 8].map(d => ({ at: NOW - d * DAY, during: 2, nextMorning: 2 })).concat([2, 1].map(d => ({ at: NOW - d * DAY, during: 3, nextMorning: 5 })));
  const up = careFollowUps(plan(ks), { now: NOW, areaOf }).find(f => f.kind === 'rehabUp');
  check('rehab: mornings sorer (5/10) → log pain so the plan adjusts, no doctor', /sorer/.test(up?.title || '') && /plan adjusts/.test(up?.text || '') && /2 to 5/.test(up?.text || '') && !/doctor|physio/.test(up?.text || ''), JSON.stringify(up));
  const hi = [10, 9, 8].map(d => ({ at: NOW - d * DAY, nextMorning: 3 })).concat([2, 1].map(d => ({ at: NOW - d * DAY, nextMorning: 8 })));
  const upHi = careFollowUps(plan(hi), { now: NOW, areaOf }).find(f => f.kind === 'rehabUp');
  check('rehab: mornings at 7/10 or more → a doctor (major sign)', /doctor/.test(upHi?.text || ''), JSON.stringify(upHi));
}
/* ---------- Sleep, steps, food ---------- */
{ const r = h => [0, 1, 2].map(i => ({ at: NOW - i * DAY - 3600e3, sleepH: h }));
  check('three short nights in a row (under 6 h) → check-in', kinds(base({ readiness: r(5) })).includes('nights'));
  check('…two short nights → nothing; 6.5 h nights → nothing', !kinds(base({ readiness: r(5).slice(0, 2) })).includes('nights') && !kinds(base({ readiness: r(6.5) })).includes('nights'));
}
{ const steps = (usual, recent) => { const st = {}; for (let i = 4; i <= 17; i++) st[dk(NOW - i * DAY)] = usual; [1, 2, 3].forEach(i => st[dk(NOW - i * DAY)] = recent); return base({ food: { steps: st } }); };
  const q = careFollowUps(steps(9000, 3000), { now: NOW }).find(f => f.kind === 'steps');
  check('steps under half the usual for 3 days → "A quieter few days?"', q?.title === 'A quieter few days?' && /9,000/.test(q.text), JSON.stringify(q));
  check('…steps at 70% of usual → nothing', !kinds(steps(9000, 6300)).includes('steps'));
  const W = steps(8000, 8000); W.food.steps[dk(NOW - DAY)] = 15000; for (let i = 18; i <= 30; i++) W.food.steps[dk(NOW - i * DAY)] = 8000;
  check('best step day of the month → a small win', kinds(W).includes('stepsWin'));
}
{ const log = days => ({ food: { log: days.map(i => ({ at: NOW - i * DAY })) } });
  check('7 days of food logged in a row → celebrated once', kinds(base(log([1, 2, 3, 4, 5, 6, 7]))).includes('foodStreak'));
  check('a regular diary quiet for 3 days → gentle check-in', kinds(base(log([3, 4, 5, 6, 7, 8, 9, 10, 11]))).includes('food'));
  check('…someone who rarely logs is not nagged', !kinds(base(log([5, 12]))).includes('food'));
  check('…"Taking a break" stops it for two weeks', !kinds(base({ ...log([3, 4, 5, 6, 7, 8, 9, 10, 11]), care: { foodBreakUntil: NOW + 5 * DAY } })).includes('food'));
}
/* ---------- Wins, mood, labs ---------- */
check('a new win in the lifelong record → celebrated', kinds(base({ life: { wins: [{ id: 'w25', at: NOW - DAY, text: '25 workouts', kind: 'train' }] } })).includes('win'));
check('…bests are left to memory.js (no double)', !kinds(base({ life: { wins: [{ id: 'pr:bench:2026-12', at: NOW - DAY, text: 'Bench: new best', kind: 'strength' }] } })).includes('win'));
check('"a bit low" 3 days ago → asked again kindly', kinds(base({ mind: [{ at: NOW - 3 * DAY, answer: 'low' }] })).includes('mindAfter'));
check('…"good" → not asked again', !kinds(base({ mind: [{ at: NOW - 3 * DAY, answer: 'good' }] })).includes('mindAfter'));
{ const lab = careFollowUps(base({ longevity: { lastReportAt: NOW - 31 * DAY } }), { now: NOW }).find(f => f.kind === 'labs');
  check('lab report a month ago → "New blood work yet?"', lab?.title === 'New blood work yet?' && lab.actions.map(a => a.act).join() === 'labs,labs:later');
  check('…"Not yet" snoozes a week', !kinds(base({ longevity: { lastReportAt: NOW - 31 * DAY, bloodSnooze: NOW + 3 * DAY } })).includes('labs'));
  check('…29 days → not yet', !kinds(base({ longevity: { lastReportAt: NOW - 29 * DAY } })).includes('labs'));
}
/* ---------- One a day, never nagging ---------- */
const busy = () => { const S = base({ readiness: [0, 1, 2].map(i => ({ at: NOW - i * DAY - 3600e3, sleepH: 5 })), longevity: { lastReportAt: NOW - 40 * DAY }, mind: [{ at: NOW - 3 * DAY, answer: 'low' }] }); hear(S, 'my knee hurts', NOW - 3 * DAY); return S; };
{ const S = busy(), list = followUps(S, { now: NOW, lib: LIB });
  check('several due at once: they are all in the list…', ['heardPain', 'nights', 'labs', 'mindAfter'].every(k => list.some(f => f.kind === k)));
  check('…pain comes first', list[0].kind === 'heardPain', list.map(f => f.kind).join());
  const first = todayCheckin(S, { now: NOW, lib: LIB }); markShown(S, first, NOW);
  check('the first one of the day stays until answered', todayCheckin(S, { now: NOW + 3600e3, lib: LIB })?.id === first.id);
  S.memory.done[first.id] = NOW + 3600e3; answerHeard(S, first.heard, 'better', NOW + 3600e3);
  check('answered → nothing else that day', todayCheckin(S, { now: NOW + 2 * 3600e3, lib: LIB }) === null);
  const next = todayCheckin(S, { now: NOW + DAY, lib: LIB });
  check('next day → the next one', !!next && next.id !== first.id, JSON.stringify(next));
  check('answered ones never come back', !followUps(S, { now: NOW + DAY, lib: LIB }).some(f => f.id === first.id));
}
{ const S = busy(); pause(S, NOW);
  check('paused → nothing for a week', todayCheckin(S, { now: NOW + 6 * DAY, lib: LIB }) === null);
  const S2 = busy(); S2.profile.careOff = true;
  check('turned off → nothing', isOff(S2) && todayCheckin(S2, { now: NOW, lib: LIB }) === null);
  const S3 = busy(); S3.profile.careOff = true; S3.mindReply = { at: NOW - 60e3, title: 'Thanks for telling me', text: 'x' };
  check('QK\'s reply to something they just answered still shows when off', todayCheckin(S3, { now: NOW, lib: LIB })?.kind === 'mindReply');
}
/* ---------- Copy rules and privacy ---------- */
{ const S = busy(); hear(S, 'match on monday', NOW - 4 * DAY);
  const all = [...careFollowUps(S, { now: NOW }), ...careFollowUps(base({ rehab: { active: { cond: 'x', area: 'Knee', startedAt: NOW - 9 * DAY, checkins: [10, 9, 8, 2, 1].map(d => ({ at: NOW - d * DAY, nextMorning: d > 5 ? 2 : 6 })) } } }), { now: NOW })];
  check('every check-in: headline 2–6 words', all.every(f => { const n = f.title.split(/\s+/).length; return n >= 2 && n <= 6; }), all.map(f => f.title).join(' | '));
  check('every check-in: one short sentence of 15 words or fewer', all.every(f => f.text.split(/(?<=[.?!])\s+/).every(s => s.split(/\s+/).length <= 15)), all.map(f => f.text).join(' | '));
  check('no diagnosis, treatment or banned words', all.every(f => !COPY_BAN.test(words(f))));
  check('no check-in names a doctor or physio unless it is a major sign', all.filter(f => /doctor|physio/.test(f.text)).every(f => f.kind === 'rehabUp' && /up to \d/.test(f.text)));
}
{ const S = base(); hear(S, 'my hip hurts', NOW - 3 * DAY); hear(S, 'match on saturday', NOW);
  const w = watching(S, { now: NOW });
  check('"Keeping an eye on" lists what they mentioned, with Forget', w.some(x => /hip/.test(x.text) && x.forget) && w.some(x => /match/.test(x.text)));
  forget(S, S.care.heard[0].id);
  check('Forget → no more follow-up', !kinds(S).includes('heardPain'));
  check('S.care is not in the fields the cloud sync sends', !/S\.care\b/.test(await (await import('node:fs/promises')).readFile(new URL('../js/sync.js', import.meta.url), 'utf8')));
}
check('area labels are plain words', Object.values(AREAS).every(a => /^[a-z]+$/.test(a.label)));

console.log(fail ? `\n${fail} FAILED` : '\nall care checks passed');
process.exit(fail ? 1 : 0);
