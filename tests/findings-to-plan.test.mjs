// Posture, walking and landing findings reach the plan (QK, 30 Dec 2026: "Yes, add them"), under the same limits as form
// faults: sore areas, rehab, a clear view, Undo, a re-check. Run: node tests/findings-to-plan.test.mjs
import * as WL from '../js/weaklinks.js';
import { RULES, RULE } from '../js/correctives-rules.js';
import { LIB } from '../js/library.js';
import { readFileSync } from 'node:fs';
let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && got !== undefined ? ` — ${JSON.stringify(got).slice(0, 300)}` : ''}`); };
const DAY = 864e5, NOW = Date.UTC(2026, 11, 30, 9), CTX = { planLen: 3, nextIndex: 0, walkAdds: true }; // the walking rules behind the switch; off for members (tests/walk-results-only.test.mjs)
const base = x => ({ profile: {}, sessions: [], ...x });
const scan = (view, findings, ago = 0) => ({ at: NOW - ago * DAY, view, findings });
const walk = (view, findings, x = {}) => ({ at: NOW, mode: 'walk', view, findings, level: 'fair', angles: 'good', ...x });
const land = (L, R, x = {}) => ({ at: NOW, L, R, asym: Math.abs(L - R), n: 3, level: 'good', ...x });
const run = (S, ctx = {}, now = NOW) => WL.update(S, LIB, { ...CTX, ...ctx }, now);
const got = (S, r) => (S.weakLinks.active[r]?.items || []).map(i => i.id);
const PLAN = [['squat', 4, '6-8', 150], ['row', 3, '8-10', 90], ['calfRaise', 3, '12-15', 45]];

// Every finding the checks can write has a route, or is listed here as advice only, with the reason.
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const titles = (text, re = /title: (?:mode === '[a-z]+'\s*\? )?['`]([^'`$(]+)/g) => [...new Set([...text.matchAll(re)].map(m => m[1].trim()))];
const ADVICE = {
  posture: ['Shoulders and hips both look uneven', 'Your back looks strongly curved in this photo', 'Nothing stood out in these photos', /* 30 Dec 2026: how the legs are built, no exercise claimed */ 'Knees sitting outward', 'Toes turned out'], // physio first, or nothing found
  walking: ['Low running cadence', 'Overstriding', // running only: js/gaitplan.js
    'Slow cadence', // the pace she chose for the film, not a pattern to train
    'Stance time outside the typical range, but only slightly', 'Balanced, efficient gait', 'The leg we could see moved within typical ranges', 'No steps found for your', 'Only your', 'Hips and knees stay well aligned'],
};
const covered = (rule, t) => Object.values(RULE[rule].from).some(f => f.match.test(t)) || ADVICE[rule].some(a => t.startsWith(a));
for (const [rule, file] of [['posture', 'bodyscan.js'], ['walking', 'gait.js']]) {
  const all = titles(src(file)); ok(`${rule}: the titles were read from ${file}`, all.length >= 9, all);
  const miss = all.filter(t => !covered(rule, t)); ok(`${rule}: every finding has a route or a stated reason`, !miss.length, miss);
  for (const [k, f] of Object.entries(RULE[rule].from)) ok(`${rule}.${k} matches a real title`, all.some(t => f.match.test(t)), k);
}
ok('posture uses only exercises the posture check already shows', RULE.posture.add.every(a => src('bodyscan.js').includes(`'${a.id}'`)), RULE.posture.add.map(a => a.id));

// Posture: one notice for one photo, one exercise from each finding.
{
  const S = base({ scans: [scan('side', ['Forward head posture', 'Rounded shoulders / upper-back lean', 'Soft knees when standing'])] });
  run(S); const items = got(S, 'posture');
  ok('posture: at most 2 exercises, from the first two findings', String(items) === 'chinTuck,bandPullApart', items);
  ok('posture: one notice only', WL.openNotices(S.weakLinks).length === 1);
  const text = WL.noticeText(WL.openNotices(S.weakLinks)[0], S.weakLinks, LIB);
  ok('posture: the notice names the findings that got an exercise, not the third', /head sitting forward/.test(text) && /upper back rounding/.test(text) && !/knees/.test(text), text);
  ok('posture: no diagnosis, cause or promise', !/diagnos|caus|cure|treat|prevent|accurate|validated/i.test(text), text);
  const day = WL.forSession(PLAN, S.weakLinks, LIB, { ...CTX, dayIndex: 0 });
  ok('posture: they are in the workout, before the main lift', day.items[0][0] === 'chinTuck' && day.items.some(i => i[0] === 'squat'), day.items);
  WL.dismiss(S, 'posture', 'undo', NOW + 1); run(S, {}, NOW + 2);
  ok('posture: Undo keeps it out', !S.weakLinks.active.posture);
}
{
  const S = base({ scans: [scan('side', ['Forward head posture', 'Hips pushed forward (sway-back)'])] });
  run(S, { pain: ['back'] }); ok('sore back: the back finding stands down, the head one stays', String(got(S, 'posture')) === 'chinTuck,thoracicExt', got(S, 'posture'));
  const day = WL.forSession(PLAN, S.weakLinks, LIB, { ...CTX, dayIndex: 0, pain: ['neck'] });
  ok('neck starts to hurt later: out of the next workout', !day.items.some(i => ['chinTuck', 'thoracicExt'].includes(i[0])), day.items);
  ok('…and what the card is told agrees', !WL.placed(S.weakLinks, LIB, { ...CTX, pain: ['neck'] }, 'posture').ids.length);
}
{
  const S = base({ scans: [scan('front', ['Uneven shoulders (left side lower)', 'Hip tilt (left hip lower)', 'Shoulders and hips both look uneven'])] });
  run(S); ok('a photo that asks for a physio adds nothing', !S.weakLinks.active.posture && !S.weakLinks.notices.length);
  const T = base({ scans: [scan('front', ['Hip tilt (left hip lower)'], 20)] }); run(T, {}, NOW - 20 * DAY); const had = got(T, 'posture').length;
  T.scans.push(scan('front', ['Shoulders and hips both look uneven'])); run(T);
  ok('a later physio photo takes them out, with a notice', had > 0 && !T.weakLinks.active.posture && /physio/.test(WL.noticeText(WL.openNotices(T.weakLinks)[0], T.weakLinks, LIB)), T.weakLinks);
}
{ // the two views never answer for each other
  const S = base({ scans: [scan('side', ['Forward head posture'])] }); run(S);
  const later = NOW + 29 * DAY; S.scans.push({ at: later, view: 'front', findings: ['Nothing stood out in these photos'] }); run(S, {}, later);
  ok('re-check: a clean front photo does not clear a side finding', !!S.weakLinks.active.posture);
  S.scans.push({ at: later + DAY, view: 'side', findings: ['Nothing stood out in these photos'] }); run(S, {}, later + DAY);
  ok('re-check: a clean side photo does, and she is told', !S.weakLinks.active.posture && S.weakLinks.notices.at(-1).kind === 'removed');
  ok('…naming what is gone', /head sitting forward/.test(WL.noticeText(S.weakLinks.notices.at(-1), S.weakLinks, LIB)));
}
{ // a re-check that shows something else
  const S = base({ scans: [scan('side', ['Forward head posture'])] }); run(S);
  const later = NOW + 29 * DAY; S.scans.push({ at: later, view: 'side', findings: ['Hips pushed forward (sway-back)'] }); run(S, {}, later);
  ok('re-check shows another pattern: the exercises follow it, with a notice', got(S, 'posture')[0] === 'gluteBridge' && /hips sitting forward/.test(WL.noticeText(WL.openNotices(S.weakLinks)[0], S.weakLinks, LIB)), got(S, 'posture'));
}
ok('a photo over 4 weeks old adds nothing', (() => { const S = base({ scans: [scan('side', ['Forward head posture'], 40)] }); run(S); return !S.weakLinks.active.posture; })());
ok('a body-fat entry in the same list is ignored', (() => { const S = base({ scans: [{ at: NOW, bf: 20 }] }); run(S); return !S.weakLinks.active.posture; })());
ok('no workout plan: nothing is announced as added', (() => { const S = base({ scans: [scan('side', ['Forward head posture'])] }); run(S, { noPlan: true }); return !S.weakLinks.active.posture && !S.weakLinks.notices.length; })());
ok('rehab paused by a warning sign: nothing', (() => { const S = base({ scans: [scan('side', ['Forward head posture'])] }); run(S, { rehabPaused: true }); return !S.weakLinks.active.posture; })());
ok('neck rehab running: the head finding stands down', (() => { const S = base({ scans: [scan('side', ['Forward head posture'])] }); run(S, { rehabArea: 'Neck' }); return !S.weakLinks.active.posture; })());
ok('left out for her (pregnancy, skips): never picked', (() => { const S = base({ scans: [scan('side', ['Hips pushed forward (sway-back)'])] }); run(S, { avoid: ['gluteBridge', 'deadBug'] }); return String(got(S, 'posture')) === 'yKneelingHipFlexor'; })());

// Walking
{
  const S = base({ gaits: [walk('front', ['Hip drop on the left', 'Knee drifts inward (left)'])] }); run(S);
  ok('walking: hip drop and knee drift each get one', String(got(S, 'walking')) === 'sideLyingAbd,bandedWalk', got(S, 'walking'));
  const T = base({ gaits: [walk('side', ['Uneven steps (step length differs 14%)'])] }); run(T);
  ok('walking: step timing from a 30-frame film changes nothing', !T.weakLinks.active.walking);
  const U = base({ gaits: [walk('side', ['Uneven steps (step length differs 14%)'], { level: 'good' })] }); run(U);
  ok('walking: …and does from a clear, fast film', got(U, 'walking')[0] === 'singleLegBalance', got(U, 'walking'));
  for (const [name, g] of [['a poor view', { level: 'poor', angles: 'poor' }], ['no label (older film)', { level: undefined, angles: undefined }], ['a running film', { mode: 'run' }], ['slow pace only', { findings: ['Slow cadence'] }], ['a leg it could not find', { findings: ['Limited hip extension (left side)', 'No steps found for your right leg'] }]]) {
    const X = base({ gaits: [walk('side', ['Limited hip extension (left side)'], g)] }); run(X); ok(`walking: ${name} adds nothing`, !X.weakLinks.active.walking);
  }
  ok('angle clarity is judged apart from step timing', WL.angleLevel({ fps: 30, frames: 180, visibility: .9, clearShare: .95, jitter: .005 }) === 'good' && WL.angleLevel({ fps: 30, frames: 180, visibility: .5, clearShare: .5 }) === 'poor' && WL.angleLevel(null) === null);
}
// Landing
{
  const S = base({ landings: [land(14, 6)] }); run(S);
  ok('landing: knee in and a side gap', String(got(S, 'landing')) === 'bandedWalk,singleLegBalance', got(S, 'landing'));
  ok('landing: no jumping or landing drill is added by itself', RULE.landing.add.every(a => !/jump|hop|drop|bound/i.test(a.id)));
  for (const [name, l] of [['one landing', land(20, 4, { n: 1 })], ['a fair view', land(20, 4, { level: 'fair' })], ['an older result with no label', { at: NOW, L: 20, R: 4, asym: 16 }], ['knees in line', land(6, 4)]]) { const X = base({ landings: [l] }); run(X); ok(`landing: ${name} adds nothing`, !X.weakLinks.active.landing); }
  const K = base({ landings: [land(14, 12)] }); run(K, { pain: ['knee'] }); ok('landing: a sore knee gets nothing', !K.weakLinks.active.landing);
}
{ // several at once
  const S = base({ knees: [{ at: NOW, L: 15, R: 14, quality: 90 }], landings: [land(14, 13)], scans: [scan('both', ['Forward head posture', 'Knees drifting inward (left)'])], gaits: [walk('front', ['Knee drifts inward (left)'])] }); run(S);
  const all = Object.values(S.weakLinks.active).flatMap(a => a.items.map(i => i.id));
  ok('the same exercise is never announced twice', new Set(all).size === all.length, all);
  const day = WL.forSession(PLAN, S.weakLinks, LIB, { ...CTX, dayIndex: 0 }); ok('still at most 3 in one workout, the knee first', day.added.length === 3 && day.added[0].rule === 'kneeValgus', day.added);
  const before = JSON.stringify(S.weakLinks.active); run(S, {}, NOW + 1000); ok('running it again changes nothing', JSON.stringify(S.weakLinks.active) === before);
}
{ // a clean posture photo or walk never clears a fault seen under the bar
  const S = base({ sessions: [3, 1].map(d => ({ at: NOW - d * DAY, ex: 'squat', reps: 8, good: 4, faults: { sq_valgus: 4 } })) }); run(S);
  const later = NOW + 25 * DAY; S.scans = [{ at: later, view: 'both', findings: [] }]; S.gaits = [walk('front', ['Hips and knees stay well aligned'], { at: later })]; run(S, {}, later);
  ok('squat fault stays until a squat is clean', !!S.weakLinks.active.kneeValgus);
}
// ---- Independent review, 30 Dec 2026: six faults the tests above did not catch ----
const later = NOW + 29 * DAY, again = (S, ctx = {}) => run(S, ctx, later), titlesOf = S => WL.openNotices(S.weakLinks).map(x => WL.noticeText(x, S.weakLinks, LIB));
{ // 1. the daily posture card stands down per finding, as the workout does
  const head = { title: 'Forward head posture', ids: [['chinTuck', '2×10'], ['thoracicExt', '1×10']] }, sway = { title: 'Hips pushed forward (sway-back)', ids: [['gluteBridge', '2×12'], ['deadBug', '2×8']] };
  const P = { views: { side: [head, sway] }, routine: [...head.ids, ...sway.ids] }, card = ctx => WL.postureCard(P, LIB, ctx).map(x => x[0]);
  ok('card: nothing sore, all shown', card({}).length === 4, card({}));
  ok('card: sore neck, the head exercises go', String(card({ pain: ['neck'] })) === 'gluteBridge,deadBug', card({ pain: ['neck'] }));
  ok('card: neck rehab running, the same', String(card({ rehabArea: 'Neck' })) === 'gluteBridge,deadBug');
  ok('card: rehab paused, nothing', !card({ rehabPaused: true }).length);
  ok('card: older saved data without views still works', WL.postureCard({ routine: head.ids }, LIB, { pain: ['neck'] }).length === 0 && WL.postureCard({ routine: head.ids }, LIB, {}).length === 2 && !WL.postureCard({}, LIB, {}).length);
}
{ // 2. a film clears only what it could measure
  const start = f => { const S = base({ gaits: [walk('side', f, { level: 'good' })] }); run(S); return S; };
  const A = start(['Uneven steps (step length differs 14%)']); A.gaits.push(walk('side', ['Balanced, efficient gait'], { at: later })); again(A);
  ok('a 30-frame film does not clear uneven steps', !!A.weakLinks.active.walking);
  A.gaits.push(walk('side', ['Balanced, efficient gait'], { at: later + 1, level: 'good' })); run(A, {}, later + 2); ok('…a fast one does', !A.weakLinks.active.walking);
  const B = start(['Limited hip extension (right side)']); B.gaits.push(walk('side', ['The leg we could see moved within typical ranges', 'Only your left leg was seen clearly'], { at: later, level: 'good' })); again(B);
  ok('a film of one leg does not clear a leg finding', !!B.weakLinks.active.walking);
  const C = base({ gaits: [walk('front', ['Hip drop on the left'])] }); run(C); C.gaits.push(walk('front', ['Hips and knees stay well aligned'], { at: later, unread: ['Pelvic drop'] })); again(C);
  ok('a film that could not read the hips does not clear hip drop', !!C.weakLinks.active.walking);
}
{ // 3. what is announced is what the workouts really get
  const S = base({ knees: [{ at: NOW, L: 15, R: 14, quality: 90 }], landings: [land(14, 13)], scans: [scan('side', ['Forward head posture'])], gaits: [walk('front', ['Hip drop on the left'])] }); run(S);
  for (const id of ['landing', 'walking', 'posture']) {
    const a = S.weakLinks.active[id], days = [0, 1, 2].filter(d => WL.forSession(PLAN, S.weakLinks, LIB, { ...CTX, dayIndex: d }).added.some(x => x.rule === id)).length, nt = S.weakLinks.notices.find(x => x.rule === id);
    ok(`${id}: ${a ? 'announced, and on some day of the plan' : 'no room, so not announced'}`, a ? days > 0 && !!nt : !nt, { days, nt });
    if (a) { const placed = WL.placed(S.weakLinks, LIB, CTX, id).ids; ok(`${id}: every exercise named is really placed`, a.items.every(i => placed.includes(i.id)), { items: a.items.map(i => i.id), placed }); ok(`${id}: the days a week are the real ones`, new RegExp(`${days} days? a week`).test(WL.noticeText(nt, S.weakLinks, LIB)), [days, WL.noticeText(nt, S.weakLinks, LIB)]); }
  }
}
{ // 4 and 5. a changed finding: no notice while it stands down; the old notice goes; no notice when nothing changed
  const mk = () => { const S = base({ scans: [scan('side', ['Forward head posture'])] }); run(S); S.scans.push({ at: later, view: 'side', findings: ['Hips pushed forward (sway-back)'] }); return S; };
  for (const [n1, c] of [['rehab paused', { rehabPaused: true }], ['no plan', { noPlan: true }], ['the coach covers it', { coachCovers: ['posture'] }]]) { const S = mk(), k = S.weakLinks.notices.length; again(S, c); ok(`${n1}: no "added" notice for the new finding`, S.weakLinks.notices.length === k, S.weakLinks.notices); }
  const S = mk(); again(S); ok('one open notice after the change, about the new finding', titlesOf(S).length === 1 && /hips sitting forward/.test(titlesOf(S)[0]), titlesOf(S));
  const T = base({ scans: [scan('side', ['Forward head posture', 'Rounded shoulders / upper-back lean'])] }); run(T); const k = T.weakLinks.notices.length;
  T.scans.push({ at: later, view: 'side', findings: ['Forward head posture', 'Rounded shoulders / upper-back lean', 'Soft knees when standing'] }); again(T);
  ok('same exercises: nothing is announced again', T.weakLinks.notices.length === k, T.weakLinks.notices);
}
{ // 6. a coach's removal holds
  const S = base({ knees: [{ at: NOW, L: 15, R: 14, quality: 90 }] }); run(S); const gone = got(S, 'kneeValgus');
  WL.applyCoachEdits(S, { at: new Date(NOW + 10).toISOString(), edits: { kneeValgus: { remove: true } } }, NOW + 10);
  S.landings = [land(16, 15, { at: NOW + 20 })]; run(S, {}, NOW + 30);
  ok('exercises the coach took out do not come back through a landing film', !got(S, 'landing').some(i => gone.includes(i)), [gone, got(S, 'landing')]);
}
{ // smaller ones
  const S = base({ scans: [{ at: NOW - DAY, view: 'both', findings: ['Shoulders and hips both look uneven'] }, scan('front', ['Hip tilt (left hip lower)'])] }); run(S);
  ok('a newer front photo answers the front photo that asked for a physio', !!S.weakLinks.active.posture);
  const T = base({ scans: [scan('side', ['Forward head posture'])] }); run(T); T.scans.push({ at: later - 2 * DAY, view: 'front', findings: ['Hip tilt (left hip lower)'] }, { at: later, view: 'side', findings: [] }); T.weakLinks.active.posture.retestAt = later - DAY; again(T);
  ok('a clean side photo clears the side finding even with an older front finding', !T.weakLinks.active.posture || !got(T, 'posture').includes('chinTuck'), T.weakLinks.active.posture);
  const U = base({ landings: [land(16, 15)], gaits: [walk('front', ['Knee drifts inward (left)'])] }); run(U, { coachCovers: ['kneeValgus'] });
  ok('the coach\'s programme covers knees moving in: the checks add no second set', !U.weakLinks.active.landing && !U.weakLinks.active.walking, U.weakLinks.active);
  const V = base({ scans: [scan('side', ['Forward head posture'], 2)] }); run(V); WL.dismiss(V, 'posture', 'notnow', NOW); V.scans.push({ at: NOW + 15 * DAY, view: 'front', findings: ['Hip tilt (left hip lower)'] }); run(V, {}, NOW + 15 * DAY);
  ok('after "Not now", only what a newer photo shows comes back', String(got(V, 'posture')) === 'sideLyingAbd,clamshell', got(V, 'posture'));
}
// ---- Second look, 30 Dec 2026 ----
{ // A. a place lost later to a stronger rule
  const S = base({ scans: [scan('side', ['Forward head posture'])] }); run(S);
  S.knees = [{ at: NOW + 1, L: 15, R: 14, quality: 90 }]; S.sessions = [3, 1].map(d => ({ at: NOW - d * DAY, ex: 'bulgarian', reps: 8, good: 4, faults: { lu_torso: 4 } })); run(S, {}, NOW + 2);
  const days = [0, 1, 2].filter(d => WL.forSession(PLAN, S.weakLinks, LIB, { ...CTX, dayIndex: d }).added.some(x => x.rule === 'posture')).length, card = WL.openNotices(S.weakLinks).find(x => x.rule === 'posture');
  ok('a card about exercises that lost their place goes, or says the real days', days ? new RegExp(`${days} days? a week`).test(WL.noticeText(card, S.weakLinks, LIB)) : !card, { days, card });
  const T = base({ scans: [scan('side', ['Forward head posture'])] }); run(T); run(T, { pain: ['neck'] }, NOW + 5); run(T, {}, NOW + 6);
  ok('a sore day does not lose the card or the exercises', !!WL.openNotices(T.weakLinks).length && got(T, 'posture').length === 2);
}
{ // B. clean, but something else shows that cannot be added now
  const S = base({ scans: [scan('side', ['Forward head posture'])] }); run(S); S.scans.push({ at: later, view: 'side', findings: ['Hips pushed forward (sway-back)'] }); again(S, { pain: ['back'] });
  ok('the head exercises come out although the new finding has to wait', !S.weakLinks.active.posture && S.weakLinks.notices.at(-1).kind === 'removed', S.weakLinks.active);
  run(S, {}, later + DAY); ok('…and it is added once her back is fine', got(S, 'posture')[0] === 'gluteBridge', got(S, 'posture'));
}
{ // C. the coach took it out
  const S = base({ scans: [scan('side', ['Forward head posture'])] }); run(S); WL.applyCoachEdits(S, { at: new Date(NOW + 10).toISOString(), edits: { posture: { remove: true } } }, NOW + 10);
  for (const x of WL.openNotices(S.weakLinks)) WL.seen(S, x.id); ok('the "added" card does not come back after a coach removal', !WL.openNotices(S.weakLinks).length, WL.openNotices(S.weakLinks));
}
{ // D. one-leg films
  const mk = legs => { const S = base({ gaits: [walk('side', ['Limited hip extension (left side)', 'Only your left leg was seen clearly'], { legs: 'L' })] }); run(S); S.gaits.push(walk('side', ['The leg we could see moved within typical ranges', 'Only your leg'], { at: later, legs })); again(S); return S; };
  ok('a clean film of the same leg clears it', !mk('L').weakLinks.active.walking); const R = mk('R'); ok('a film of the other leg does not', !!R.weakLinks.active.walking);
  ok('…and she is told how to film it', /same side as before/.test(WL.retestText(R.weakLinks.active.walking, LIB)), WL.retestText(R.weakLinks.active.walking, LIB));
}
// Independent check, 30 Dec 2026, on the joined 349.
{ // E. pregnancy and after a birth: withCore() gives the kneeling side plank, so the full one may not come back from a photo
  const no = { avoid: ['sidePlank', 'sidePlankAbd'] }, S = base({ scans: [scan('front', ['Uneven shoulders (left side lower)'])] }); run(S, no);
  ok('uneven shoulders in pregnancy: no full side plank', !got(S, 'posture').includes('sidePlank'), got(S, 'posture'));
  const T = base({ scans: [scan('front', ['Uneven shoulders (left side lower)'])] }); run(T); ok('control: otherwise it is there', got(T, 'posture').includes('sidePlank'), got(T, 'posture'));
  ok('added before she was pregnant: out of the next workout', [0, 1, 2].every(d => !WL.forSession(PLAN, T.weakLinks, LIB, { ...CTX, ...no, dayIndex: d }).items.some(i => i[0] === 'sidePlank')));
  ok('the app says so for both stages', /ls\?\.pregnant \|\| ls\?\.postpartum \? \['sidePlank', 'sidePlankAbd'\]/.test(src('app.js')));
}
{ // F. a two-sided finding clears: older films without `legs`, and films that saw both legs
  const old = 'Only your left leg was seen clearly', clean = 'The leg we could see moved within typical ranges', film = (legs, dt) => walk('side', [clean, `Only your ${legs === 'L' ? 'left' : 'right'} leg was seen clearly`], { at: later + dt, legs });
  const A = base({ gaits: [walk('side', ['Stiff-knee swing', old])] }); run(A); ok('stiff knee is trained', !!A.weakLinks.active.walking); A.gaits.push(film('L', 0)); again(A);
  ok('an older film that names its leg in words: a clean film of that leg clears it', !A.weakLinks.active.walking);
  const O = base({ gaits: [walk('side', ['Stiff-knee swing', old])] }); run(O); O.gaits.push(film('R', 0)); again(O); ok('…the other leg does not', !!O.weakLinks.active.walking);
  const B = base({ gaits: [walk('side', ['Stiff-knee swing'], { legs: 'both' })] }); run(B); B.gaits.push(film('L', 0)); again(B); ok('seen with both legs: one clean leg is not enough', !!B.weakLinks.active.walking);
  B.gaits.push(film('R', 1)); run(B, {}, later + 2); ok('…a clean film of each leg is', !B.weakLinks.active.walking);
}
{ // G. exercises that come back bring their card back
  const S = base({ scans: [scan('side', ['Hips pushed forward (sway-back)'])] }); run(S); const ids = got(S, 'posture'), all = { avoid: ids };
  run(S, all, NOW + 1); ok('nothing may be placed: the card goes', !WL.openNotices(S.weakLinks).length); run(S, {}, NOW + 2);
  ok('they return: so does the card, with Undo', WL.openNotices(S.weakLinks).filter(x => x.rule === 'posture').length === 1, S.weakLinks.notices);
  WL.seen(S, WL.openNotices(S.weakLinks)[0].id); run(S, all, NOW + 3); run(S, {}, NOW + 4); ok('a card she closed stays closed', !WL.openNotices(S.weakLinks).length);
}
console.log(fails ? `findings-to-plan: ${fails} of ${n} FAILED` : `findings-to-plan: all ${n} pass`); process.exit(fails ? 1 : 0);
