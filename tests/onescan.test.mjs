// One Scan rules (31 Dec 2026): one start, one result, one Save; a failed part never touches the others.
// Run: node tests/onescan.test.mjs   On screen: node tests/onescan-ui.cjs
import fs from 'node:fs';
import * as OS from '../js/onescan.js';
import { STEPS } from '../js/scalplive.js';
import { medianPose, analyse, stanceProblem } from '../js/bodyscan.js';
import { toPx } from '../js/angles.js';
import { setupIssue } from '../js/cam-setup.js';
let n = 0, fails = 0; const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && d ? '  — ' + d : ''}`); };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), st = s => s.map(p => p.id + ':' + p.state).join(' ');
const run = (rs, opt) => { const s = OS.create(opt); let id; while ((id = OS.next(s))) OS.settle(s, id, rs[id]); return s; };
const good = { ok: true }, bad = { ok: false, why: 'Too dark.' };

/* Order, and who may use it */
{ const s = OS.create(), seen = []; let id; while ((id = OS.next(s))) { seen.push(id); OS.settle(s, id, good); } check('order: posture, face, hair', seen.join() === 'stand,face,hair', seen.join()); }
check('hair scanner switched off: the other two still run', st(run({ stand: good, face: good }, { hair: false })) === 'stand:ready face:ready');
check('adults only, and only with the switch on', OS.allowed({ profile: { age: 30 } }) && !OS.allowed({ profile: { age: 17 } }) && !OS.allowed({ profile: { ageBand: 'under18' } }) && !OS.allowed({ profile: { age: 30 } }, false));
check('hair stops are real ones, in the scanner\'s own order', STEPS.filter(s => OS.HAIR_STOPS.includes(s.view)).length === 2);

/* One failed part */
for (const id of ['stand', 'face', 'hair']) {
  const s = run({ stand: good, face: good, hair: good, [id]: bad });
  check(`${id} fails: only ${id} is offered again, with its reason`, s.every(p => (p.id === id ? p.state === 'again' && p.why === 'Too dark.' : p.state === 'ready' && !p.why)), st(s));
  check(`${id} again: runs that part alone`, OS.again(s, id) && OS.next(s) === id && (OS.settle(s, id, good), OS.next(s) === null) && OS.ready(s).length === 3, st(s));
}
check('a part that is ready cannot be scanned over by accident', !OS.again(run({ stand: good, face: good, hair: good }), 'face'));
{ const s = OS.create(); OS.settle(s, 'stand', good); OS.settle(s, 'face', { closed: true }); check('closing: no further camera opens, what was read is kept', OS.next(s) === null && st(s) === 'stand:ready face:again hair:again', st(s)); }
{ const s = OS.create(); OS.settle(s, 'stand', { ok: false, why: 'No camera.', noCamera: true }); check('no camera: said once for all, not asked three times', OS.next(s) === null && s.every(p => p.why === 'No camera.')); }
{ const s = OS.create(); OS.settle(s, 'stand', { ...good, halt: true }); check('app left: the finished part is kept, no camera opens in the background', OS.next(s) === null && st(s) === 'stand:ready face:again hair:again', st(s)); }

{ const s = OS.create(); OS.settle(s, 'stand', good); OS.settle(s, 'stand', { closed: true }); check('a late tap on close does not throw away a finished part', st(s) === 'stand:ready face:todo hair:todo', st(s)); }

/* Save */
{
  const s = run({ stand: good, face: bad, hair: good }), calls = [], sv = Object.fromEntries(['stand', 'face', 'hair'].map(id => [id, async () => { calls.push(id); return good; }]));
  check('nothing is saved before Save', calls.length === 0);
  await Promise.all([OS.saveAll(s, sv), OS.saveAll(s, sv)]); await OS.saveAll(s, sv);
  check('Save tapped three times: each ready part once, the failed one never', calls.join() === 'stand,hair', calls.join());
  OS.again(s, 'face'); OS.settle(s, 'face', good); await OS.saveAll(s, sv);
  check('the missing part added later saves alone', calls.join() === 'stand,hair,face', calls.join());
}
{
  const s = run({ stand: good, face: good, hair: good }), warn = console.warn; console.warn = () => {};
  const r = await OS.saveAll(s, { stand: async () => good, face: async () => { throw new Error('x'); }, hair: async () => ({ ok: false, why: 'No space.' }) }); console.warn = warn;
  check('one save failing: the rest go through, the failed ones wait with a reason', r.saved === 1 && r.left === 2 && s[0].state === 'saved' && s[1].state === 'ready' && !!s[1].why && s[2].why === 'No space.', st(s));
}

/* Standing part: the same reading as the photo route */
const W = 480, H = 640, body = side => { const l = Array.from({ length: 33 }, () => ({ x: .5, y: .15, z: 0, visibility: .95 })), set = (i, x, y, v = .95) => { l[i] = { x, y, z: 0, visibility: v }; };
  for (const [i, y, wide] of [[11, .25, .095], [13, .37, .11], [15, .48, .11], [23, .5, .06], [25, .69, .06], [27, .88, .06], [29, .9, .06], [31, .92, .07]]) for (const k of [0, 1]) set(i + k, side ? .5 + (i === 31 ? .06 : 0) : .5 + (k ? -wide : wide), y, side && k ? .3 : .95);
  return l; };
const F = toPx(body(false), W, H), D = toPx(body(true), W, H), front = OS.breadth(F);
check('several identical frames give exactly the single-photo reading', JSON.stringify(analyse(toPx(medianPose([1, 2, 3, 4, 5].map(() => body(false))), W, H), 'front')) === JSON.stringify(analyse(F, 'front')));
{ const shaky = body(false); shaky[11].y += .2; check('one shaky frame in five does not move the reading', JSON.stringify(medianPose([body(false), shaky, body(false), body(false), body(false)])) === JSON.stringify(medianPose([body(false)]))); }
{ const low = body(false); low[11].y += .04; const t = analyse(toPx(low, W, H), 'front').findings.map(f => f.title).join(); check('front camera: the person\'s own left stays left', /left side lower/.test(t), t); }
check('both test poses pass the posture check\'s own refusals', !stanceProblem(F, 'front') && !stanceProblem(D, 'side'), `${stanceProblem(F, 'front')} ${stanceProblem(D, 'side')}`);
check('front view is never guessed at', OS.seenAs('front', D, 0) === null && OS.seenAs('front', F, 0) === null);
check('side view: judged against the person\'s own front view', OS.seenAs('side', F, front) === 'front' && OS.seenAs('side', D, front) === 'side');
check('narrow-looking shoulders facing the phone are not taken for side-on', OS.seenAs('side', F.map((p, i) => (i === 11 || i === 12 ? { ...p, x: 240 + (p.x - 240) * .75 } : p)), front) === 'front');
const issue = (px, view) => setupIssue({ px, w: W, h: H, view, seenView: OS.seenAs(view, px, front), joints: OS.jointsFor(view, px) });
check('side-on with the far side hidden is ready; still facing is told to turn', issue(D, 'side') === null && issue(F, 'side') === 'side', `${issue(D, 'side')} ${issue(F, 'side')}`);
check('front view needs both sides', issue(F, 'front') === null && issue(F.map((p, i) => (i === 28 ? { ...p, v: .2 } : p)), 'front') === 'joints');
check('voice: a new line waits for the last one, the same line is not repeated at once', OS.speakNow('a', null, 0) && !OS.speakNow('b', { text: 'a', at: 0 }, 1000) && OS.speakNow('b', { text: 'a', at: 0 }, 3000) && !OS.speakNow('a', { text: 'a', at: 0 }, 3000));

/* Joined to the app */
const app = read('js/app.js'), ui = read('js/onescan-ui.js'), html = read('index.html');

/* The monthly moves (1 Jan 2027) */
{ const s = OS.create({ moves: true }), seen = []; let id; while ((id = OS.next(s))) { seen.push(id); OS.settle(s, id, good); } check('moves due: they come straight after standing, before the face', seen.join() === 'stand,moves,face,hair', seen.join()); }
{ const s = OS.create({ heart: true, moves: true }), seen = []; let id; while ((id = OS.next(s))) { seen.push(id); OS.settle(s, id, good); } check('heart comes first, rested, before any squats', seen.join() === 'heart,stand,moves,face,hair', seen.join()); }
check('heart only on a clear yes', [undefined, {}, { heart: false }, { heart: 'yes' }].every(o => OS.create(o).every(p => p.id !== 'heart')));
{ const s = OS.create({ heart: true }); OS.settle(s, 'heart', { skipped: true }); check('heart skipped: everything else still runs', st(s) === 'heart:again stand:todo face:todo hair:todo' && OS.rested(s), st(s)); }
{ const s = OS.create({ heart: true, moves: true }); OS.settle(s, 'heart', { skipped: true }); const before = OS.rested(s); OS.settle(s, 'stand', good); OS.settle(s, 'moves', good); check('no pulse is offered once the moves have been reached', before && !OS.rested(s)); }
check('moves not due, or no clear yes: not in the scan at all', [undefined, {}, { moves: false }, { moves: null }, { moves: 'yes' }].every(o => OS.create(o).every(p => p.id !== 'moves')));
for (const [how, r] of [['skipped', { skipped: true }], ['not read', bad]]) { const s = run({ stand: good, moves: r, face: good, hair: good }, { moves: true }); check(`moves ${how}: standing, face and hair stay, only the moves are offered again`, st(s) === 'stand:ready moves:again face:ready hair:ready' && s[1].why === (r.why || ''), st(s)); }
{ const s = OS.create({ moves: true }); OS.settle(s, 'stand', good); OS.settle(s, 'moves', { closed: true }); check('closing during the moves keeps the standing result', st(s) === 'stand:ready moves:again face:again hair:again', st(s)); }
{ const s = OS.create({ moves: true }); OS.settle(s, 'stand', good); OS.leaveOut(s, 'moves'); OS.leaveOut(s, 'stand'); check('a hold that arrives before the moves takes them out and nothing else', st(s) === 'stand:ready face:todo hair:todo', st(s)); }
{ const s = OS.create({ moves: true }); OS.settle(s, 'stand', bad); check('standing not read: the face is next, the moves wait on the result', OS.next(s) === 'face' && st(s) === 'stand:again moves:again face:todo hair:todo', st(s)); }
check('the moves are asked about twice: at the start, and again right before the first one', /moves: movesOn\(\)/.test(ui) && /OS\.next\(scan\) === 'moves'\) \{ if \(movesOpen\(\)\) return startMoves\(a\); OS\.leaveOut/.test(ui) && /id === 'moves' && !movesOpen\(\)/.test(ui));
check('the standing result is settled before any move starts', ui.indexOf("OS.settle(scan, 'stand', { ok: true") > 0 && ui.indexOf("OS.settle(scan, 'stand', { ok: true") < ui.indexOf('if (movesOpen()) return startMoves(a)'));
check('same steps and same saving as the Biomechanics Scan: one copy of each', !/const BM_STEP/.test(app) && /BM_TIMES/.test(app) && (app.match(/BS\.recordScan\(/g) || []).length === 1 && /const b = demo \? .* : saveBodyMap\(b0, why\)/.test(app) && /saveMoves: saveBodyMap/.test(app));
{ // The silent answer, run beside the app's own start guard on every mix of facts: never looser.
  const cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
  const src = cut('function holdGuard()', '/**\n * 25 Dec 2026') + cut('function startStop(may)', 'function openOverview()') + cut('function scanMovesOpen()', 'function renderBodyMapTile()');
  const names = ['todayAdjust', 'gateNow', 'readyLevelNow', 'condNow', 'DEC', 'painDue', 'painCtx', 'painNow', 'S', 'toast', 'renderNext', 'painCheckGuard', 'console', 'OP'];
  const boom = () => { throw new Error('unread'); }, free = { reasons: [], reason: null, exercise: true }, yes = { ok: true };
  const ask = (o = {}) => { const S = { rehab: o.rehab ? { active: {} } : {} }, due = o.due ?? (() => null); return Function(...names, src + ';return { stop: holdGuard(), open: scanMovesOpen() };')(o.adjust || (() => ({ hold: false })), o.gate || (() => free), () => null, o.cond || (() => ({})), { mayDo: () => o.may || yes }, due, () => ({}), o.pain || (() => []), S, () => {}, () => {}, () => { try { return !!due(); } catch { return false; } }, { warn() {} }, { previewOn: () => !!o.preview }); };
  check('nothing in the way: the moves are on', ask().open === true && ask().stop === false);
  check('scanning somebody else: no moves, the app knows nothing about them', ask({ preview: true }).open === false);
  const gates = ['doctor', 'safety-stop', 'medical', 'warning', 'ill', 'hold', 'pause', 'finished', 'rest', 'recover', 'rehab'].map(r => () => ({ reasons: [r], reason: r, exercise: r === 'rehab', text: r }));
  const one = { adjust: [() => ({ hold: true }), boom], gate: [...gates, () => null, () => ({}), boom], may: [{ ok: false, reason: 'doctor' }, { ok: false, reason: 'unknown' }, {}], due: [() => ({ area: 'Knee' }), boom], pain: [() => ['knee'], boom], rehab: [true], cond: [...['noImpact', 'lowImpact', 'noMax', 'noAdd', 'noRun'].map(k => () => ({ [k]: true })), () => ({ maxSets: 2 }), () => null, boom] };
  const bad1 = Object.entries(one).flatMap(([k, list]) => list.map((v, i) => [k + i, ask({ [k]: v })])).filter(([, r]) => r.open);
  check('any one hold, sore area, rehab, limit or unread answer leaves the moves out', !bad1.length, bad1.map(x => x[0]).join());
  let looser = 0, n2 = 0; for (const a of [undefined, ...one.adjust]) for (const g of [undefined, ...one.gate]) for (const m of [undefined, ...one.may]) for (const d of [undefined, ...one.due]) { const r = ask({ adjust: a, gate: g, may: m, due: d }); n2++; if (r.stop && r.open) looser++; }
  check(`never looser than the app's own start guard (${n2} mixes)`, looser === 0, String(looser)); }
{ const { activityGate } = await import('../js/activity-gate.js'), BS = await import('../js/bioscan.js'), T = Date.UTC(2026, 11, 31, 9), S = { profile: { age: 30, exSafety: { doctorNo: true, answeredAt: T } }, sessions: [] }, was = JSON.stringify([activityGate(S, { now: T }), S.profile.exSafety]);
  S.profile.body = { ok: true, v: 2, at: T, kneeMin: 80, shinAtDepth: 30, shoulderFlex: 170, hingeMin: 95 }; BS.recordScan(S, S.profile.body, {}, { now: T });
  check('a saved month of moves never lifts a doctor\'s hold', activityGate(S, { now: T }).exercise === false && JSON.stringify([activityGate(S, { now: T }), S.profile.exSafety]) === was);
  check('once saved they are not due again for 30 days', !BS.isDue(S, T + 29 * 864e5) && BS.isDue(S, T + 30 * 864e5)); }
check('both posture routes save through one function', (app.match(/\bsavePosture\(f, sd\)/g) || []).length === 2 && (app.match(/S\.scans\.push\(\{ at: Date\.now\(\), view: 'both'/g) || []).length === 1);
check('One Scan never writes health data or touches a safety hold itself', !/X\.S\.|persist|hold(?!Scan)\s*=/.test(ui.replace(/OS\.allowed\(X\.S[^)]*\)\)?/g, '')));
check('sign-out and switching person clear it', (app.match(/oneLoaded\?\.leaveOneScan\(\); skinCheckLoaded/g) || []).length === 2 && /id !== 'onescan'\) oneLoaded\?\.leaveOneScan/.test(app));
check('it works offline and is locked with the other photo screens', ['js/onescan.js', 'js/onescan-ui.js'].every(f => read('sw.js').includes(`'${f}'`)) && /onescan: 'photos'/.test(read('js/scanprivacy.js')));
const words = ui + read('js/onescan.js') + html.slice(html.indexOf('id="onescan"'), html.indexOf('id="skinhair"'));
check('the bones are waited for, but never for long and never when they cannot come', !OS.lookReady({ bones: null }, 0) && !OS.lookReady({ bones: { active: false, failed: null } }, 3400) && OS.lookReady({ bones: null }, 3500) && !OS.lookReady({ bones: { active: true } }, 900, 900) && OS.lookReady({ bones: { active: true } }, 1000, 1000) && OS.lookReady({ bones: { failed: 'slow' } }, 0) && OS.lookReady({ noBones: true }, 0));
check('the skeleton is given the 3D points: without them it never draws (31 Dec 2026)', /px\.world = r\.worldLandmarks/.test(ui) && ui.indexOf('px.world =') < ui.indexOf('L.bones?.push('));
const t3 = read('js/twin-home3d.js'), cards = read('js/bioscan-ui.js');
check('the Twin question is never ticked for them and never remembered', /i\.checked = twinYes/.test(ui) && !/twinYes = true/.test(ui) && /if \(id === 'face'\) \{ twinYes = false/.test(ui) && !/checked>/.test(ui.slice(ui.indexOf('const TWIN'), ui.indexOf('function paintTwinAsk'))));
check('without the tick the Twin is not even read', /if \(want\) try \{ read = await X\.twin\.read/.test(ui) && /const want = twinYes && twinAsk\(\)/.test(ui) && (ui.match(/twin\.(read|keep)\(/g) || []).length === 2);
check('the Twin takes a face from adults only, for the same account, as the small crop', /canTakeFace = \(\) => !!X && !L\.minorOf/.test(t3) && /X\.who\(\) !== who\) return false; await \(await import\('\.\/twin-store/.test(t3));
check('no skin reading goes with the face, and the Twin\'s permissions are not touched', !/twin-consent|TWC|S\.twin/.test(ui) && !/outcome|zones/.test(ui));
check('one reminder: the gym card is quiet for a member who has One Scan', /if \(!H \|\| whole\(\)\) return;/.test(cards) && /whole: \(\) => oneScanAllowed\(S, readProtoFlags\(\)\.oneScan\)/.test(app));
{ const { permission, grant } = await import('../js/twin-consent.js'); const P = { profile: { age: 30 }, skinCheck: { checks: [{ at: 1 }] } }; const before = permission(P).results.skin; grant(P, ['r:skin'], 5); check('skin reaches the Twin only after its own yes', before !== true && permission(P).results.skin === true); }
check('heart is never measured while marking somebody else, and says nothing about health', /heartOn = \(\) => !!X\.heart && !teaching\(\)/.test(ui) && !/normal range|healthy|risk/i.test(ui));
check('no claim words', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock|elevate|revolutioni\w*|game-changer)\b/i.test(words));
console.log(`onescan: ${n - fails} of ${n} passed`); process.exit(fails ? 1 : 0);
