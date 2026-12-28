// Whole-body report (15 Dec 2026): movement checks as windows into the body, cross-checked against the athlete's tests.
// Synthetic pose frames for the new checks (football kick, round kick, split-step) and the fast-bowling weight transfer.
import { FAULTS, SCREENS, ANALYSE, screensFor } from '../js/combine/screens.js';
import { TESTS, QUALITIES } from '../js/combine/combine.js';
import { CAPACITIES, crossCheck, bodyReport, bodyDraft, bodyKeyNumbers, gymLab, bannedIn, parseDose, bodyReportHTML, WEAK_BELOW } from '../js/combine/bodyreport.js';
import * as P from '../js/perflab.js';
import { BANNED, RETEST } from '../js/perflab-rules.js';
import { LIB } from '../js/library.js';
import { checkFpsRefusal, FPS_SHARE } from '../js/combine/ui.js';

let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !extra ? '' : ' :: ' + extra}`); if (!ok) fails++; };
const ids = r => (r.faults || []).map(f => f.id);
const P3 = (x, y) => ({ x, y, v: 0.99 });
const DAY = 864e5, NOW = Date.UTC(2026, 11, 15);

/* ---------------- every fault points at a physical capacity with real tests and real exercises */
for (const [id, f] of Object.entries(FAULTS)) {
  const cap = CAPACITIES[f.capacity];
  check(`fault ${id}: names a body capacity`, !!cap, f.capacity);
  if (cap) {
    check(`fault ${id}: its capacity ranks by a real quality`, !!QUALITIES[cap.quality], cap.quality);
    check(`fault ${id}: its cross-check tests exist`, cap.tests.every(t => TESTS[t]), cap.tests.join(' '));
  }
  check(`fault ${id}: every exercise is in the library`, f.ex.every(([x]) => LIB[x]), f.ex.map(x => x[0]).join(' '));
  check(`fault ${id}: labelled study or coaching`, ['study', 'coaching'].includes(f.basis));
  check(`fault ${id}: no banned wording`, !BANNED.test([f.title, f.why, f.cue].join(' ')), [f.title, f.why, f.cue].join(' ').match(BANNED)?.[0]);
}
check('no batting-technique check (batters keep the physical battery)', !Object.values(SCREENS).some(s => /bat/i.test(s.name)));
check('football gets the kick check', screensFor('football', 'cm').includes('kick'));
check('MMA strikers get the round-kick check, grapplers don\'t', screensFor('mma', 'striker').includes('mmaKick') && !screensFor('mma', 'grappler').includes('mmaKick'));
check('padel, squash and tennis get the split-step check', ['padel:left', 'squash:attack', 'tennis:allcourt'].every(k => screensFor(...k.split(':')).includes('splitStep')));
check('batters get no kick or split-step check', !screensFor('cricket', 'batPower').some(x => ['kick', 'mmaKick', 'splitStep'].includes(x)));
check('new checks are filmed facing the phone', ['kick', 'mmaKick', 'splitStep'].every(x => SCREENS[x].view === 'front'));

/* ---------------- front-on figure: hips 60 px apart, legs 190 px, shoulders over the hips */
function front({ hx, shx = hx, aL, aR, kL = null, kR = null }) {
  const px = Array.from({ length: 33 }, () => P3(hx, 250));
  px[23] = P3(hx - 30, 400); px[24] = P3(hx + 30, 400);
  px[11] = P3(shx - 40, 290); px[12] = P3(shx + 40, 290); px[0] = P3(shx, 250);
  px[27] = P3(...aL); px[28] = P3(...aR);
  px[25] = P3(...(kL || [(hx - 30 + aL[0]) / 2, (400 + aL[1]) / 2])); px[26] = P3(...(kR || [(hx + 30 + aR[0]) / 2, (400 + aR[1]) / 2]));
  px[29] = P3(aL[0], aL[1] + 6); px[31] = P3(aL[0], aL[1] + 14); px[30] = P3(aR[0], aR[1] + 6); px[32] = P3(aR[0], aR[1] + 14);
  px[15] = P3(hx - 50, 380); px[16] = P3(hx + 50, 380);
  return px;
}

/* ---------------- football kick: the left leg swings, the right leg stands */
function kicker(kneeIn) {
  const fps = 120, frames = [], hx = 400;
  for (let t = 0; t < 5.5; t += 1 / fps) {
    const k = Math.floor(t), u = t - k, on = u < 0.15;
    const aL = on ? [hx - 30 + 400 * Math.sin(Math.PI * u / 0.15), 520] : [hx - 30, 590];
    const kR = [hx + 30 - kneeIn, 495]; // knee pulled toward the midline by kneeIn px
    frames.push({ t: t * 1000, px: front({ hx, aL, aR: [hx + 30, 590], kR }) });
  }
  return frames;
}
{
  const bad = ANALYSE.kick(kicker(30)), good = ANALYSE.kick(kicker(0));
  check('kick: analyses the kicks', bad.ok && bad.reps >= 4, bad.issues?.join(' ') || bad.reps);
  check('kick: standing knee caving in is flagged', ids(bad).includes('kickSupportKneeIn'), bad.metrics.map(m => `${m.label}=${m.value}`).join(', '));
  check('kick: standing leg is the non-kicking leg', bad.side === 'R', bad.side);
  check('kick: a knee in line is not flagged', good.ok && !ids(good).includes('kickSupportKneeIn'), good.metrics?.map(m => `${m.label}=${m.value}`).join(', '));
  check('kick: says it is not technique coaching', bad.notes.some(n => /not your kicking technique/.test(n)));
}

/* ---------------- MMA round kick: sway while on one leg, and time back to stance */
function roundKicker({ wobble = 0, drift = 0 }) {
  const fps = 60, frames = [];
  for (let t = 0; t < 10; t += 1 / fps) {
    const k = Math.floor(t / 2.5), u = t - k * 2.5;
    let hx = 400 + (u < 0.45 ? wobble * Math.sin(u / 0.45 * 2 * Math.PI) : 0);
    if (u >= 0.45 && u < 0.45 + 1.3) hx += drift * (u - 0.45); else if (u >= 1.75) hx += drift * 1.3;
    const aL = u < 0.45 ? [370, 590 - 160 * Math.sin(Math.PI * u / 0.45)] : [370, 590];
    frames.push({ t: t * 1000, px: front({ hx, aL, aR: [430, 590] }) });
  }
  return frames;
}
{
  const steady = ANALYSE.mmaKick(roundKicker({})), shaky = ANALYSE.mmaKick(roundKicker({ wobble: 40 })), slow = ANALYSE.mmaKick(roundKicker({ drift: 150 }));
  check('round kick: finds the kicks', steady.ok && steady.reps >= 3, steady.issues?.join(' ') || steady.reps);
  check('round kick: steady hips are not flagged', !ids(steady).includes('kickSway'), steady.metrics?.map(m => `${m.label}=${m.value}`).join(', '));
  check('round kick: big hip sway is flagged', ids(shaky).includes('kickSway'), shaky.metrics?.map(m => `${m.label}=${m.value}`).join(', '));
  check('round kick: slow return to stance is flagged', ids(slow).includes('kickRecovery'), slow.metrics?.map(m => `${m.label}=${m.value}`).join(', '));
  check('round kick: a quick return is not flagged', !ids(steady).includes('kickRecovery'), steady.metrics?.map(m => `${m.label}=${m.value}`).join(', '));
}

/* ---------------- split-step: hop, land, pause, push sideways and back */
function splitter({ delay = 0.2, half = 100 }) {
  const fps = 60, frames = [];
  for (let t = 0; t < 12; t += 1 / fps) {
    const k = Math.floor(t / 2), u = t - k * 2, dirn = k % 2 ? -1 : 1;
    const air = u >= 0.05 && u < 0.15, mv = u - 0.15 - delay;
    const off = mv <= 0 ? 0 : mv < 0.4 ? 150 * mv / 0.4 : mv < 0.8 ? 150 * (0.8 - mv) / 0.4 : 0;
    const hx = 400 + dirn * off, y = air ? 560 : 590;
    frames.push({ t: t * 1000, px: front({ hx, aL: [hx - half, y], aR: [hx + half, y] }) });
  }
  return frames;
}
{
  const quick = ANALYSE.splitStep(splitter({})), slow = ANALYSE.splitStep(splitter({ delay: 0.6 })), narrow = ANALYSE.splitStep(splitter({ half: 50 }));
  check('split-step: finds the reps', quick.ok && quick.reps >= 4, quick.issues?.join(' ') || quick.reps);
  check('split-step: a quick push is not flagged', !ids(quick).includes('slowPushOff'), quick.metrics?.map(m => `${m.label}=${m.value}`).join(', '));
  check('split-step: a slow first push is flagged', ids(slow).includes('slowPushOff'), slow.metrics?.map(m => `${m.label}=${m.value}`).join(', '));
  check('split-step: a wide base is not flagged', !ids(quick).includes('narrowSplit'));
  check('split-step: a narrow base is flagged', ids(narrow).includes('narrowSplit'), narrow.metrics?.map(m => `${m.label}=${m.value}`).join(', '));
  check('split-step: says the drill has no ball to react to', quick.notes.some(n => /no ball to react to/.test(n)));
}

/* ---------------- fast bowling: forward weight transfer, side-on (same rig as combine-screens.test.mjs) */
function sideFig(hip, kneeL, ankleL, kneeR, ankleR, wrist) {
  const px = Array.from({ length: 33 }, () => P3(hip[0], hip[1] - 100));
  px[23] = P3(hip[0] - 1, hip[1]); px[24] = P3(hip[0] + 1, hip[1]);
  px[11] = P3(hip[0] - 1, hip[1] - 110); px[12] = P3(hip[0] + 1, hip[1] - 110); px[0] = P3(hip[0], hip[1] - 150);
  px[25] = P3(...kneeL); px[27] = P3(...ankleL); px[26] = P3(...kneeR); px[28] = P3(...ankleR);
  px[29] = P3(ankleL[0] - 6, ankleL[1] + 6); px[31] = P3(ankleL[0] + 14, ankleL[1] + 6); px[30] = P3(ankleR[0] - 6, ankleR[1] + 6); px[32] = P3(ankleR[0] + 14, ankleR[1] + 6);
  px[15] = P3(hip[0] - 20, hip[1] - 20); px[16] = P3(...wrist);
  return px;
}
function bowler(afterFfc) {
  const fps = 240, frames = []; let hx = 100;
  const bfcT = 0.3, ffcT = 0.5, relT = 0.62;
  for (let t = 0; t < 0.8; t += 1 / fps) {
    if (t < ffcT) hx += 6; else if (t < relT) hx += afterFfc;
    const hip = [hx, 400];
    const frontA = t < ffcT ? [hx + 120, 590] : [100 + ffcT * fps * 6 + 120, 590];
    const backA = t < bfcT ? [hx + 40, 590] : [100 + bfcT * fps * 6 - 20, 590];
    const kL = [(hip[0] + frontA[0]) / 2 + 3, 495], kR = [(hip[0] + backA[0]) / 2 + 3, 495];
    frames.push({ t: t * 1000, px: sideFig(hip, kL, frontA, kR, backA, [hx, t < relT ? 200 + (relT - t) * 400 : 200 + (t - relT) * 900]) });
  }
  return frames;
}
{
  const through = ANALYSE.bowlSide(bowler(4)), back = ANALYSE.bowlSide(bowler(0));
  const m = (r, l) => r.metrics?.find(x => x.label.startsWith(l))?.value;
  check('bowling: hip-over-front-foot angle is measured', Number.isFinite(m(through, 'Front leg at release')), through.issues?.join(' '));
  check('bowling: hips carried over the front foot are not flagged', !ids(through).includes('weightBack'), `${m(through, 'Front leg at release')}°`);
  check('bowling: hips left behind the front foot are flagged', ids(back).includes('weightBack'), `${m(back, 'Front leg at release')}°`);
  check('bowling: more hip travel when the weight goes through', m(through, 'Hip travel, front-foot') > m(back, 'Hip travel, front-foot'));
  check('bowling: says what one side phone can\'t see', through.notes.some(n => /behind the bowler/.test(n) && /two phones/.test(n) && /not yet checked against lab equipment|yet checked against lab equipment/.test(n)));
}

/* ---------------- cross-check: fault + weak test = body; fault + normal test = technique; no test = to confirm */
const base = { sport: 'cricket', role: 'fastSide', sex: 'm', age: 24, mode: 'full', history: {} };
{
  const f = FAULTS.frontKneeCollapse;
  check('cross-check: weak jump test confirms leg braking weakness', crossCheck(f, { ...base, results: { cmj: { value: 28 } } }).verdict === 'confirmed');
  check('cross-check: strong jump test makes it technique', crossCheck(f, { ...base, results: { cmj: { value: 45 } } }).verdict === 'technique');
  const none = crossCheck(f, { ...base, results: {} });
  check('cross-check: no test yet asks for the test', none.verdict === 'possible' && none.need.includes('cmj'), none.reason);
  const kid = crossCheck(f, { ...base, age: 14, results: { cmj: { value: 20 } } });
  // 23 Dec 2026, deliberate: the line is now under 18 (16-17 were scored on adult bands; audit 02).
  check('cross-check: under 18 goes to the coach (no adult bands)', kid.verdict === 'possible' && /Under 18/.test(kid.reason), kid.reason);
  check('cross-check: side plank strong → side-bend is technique', crossCheck(FAULTS.sideBend, { ...base, results: { sidePlank: { value: 100 } } }).verdict === 'technique');
  check('cross-check: weak test line is just under Solid', WEAK_BELOW === 45);
  check('cross-check: hip mobility (no battery test) stays with the coach', crossCheck(FAULTS.narrowSplit, { ...base, results: {} }).verdict === 'possible');
}

/* ---------------- the report */
const fastBowler = { ...base, results: { cmj: { value: 28 }, slHop: { L: 30, R: 24 }, sidePlank: { value: 95 }, fly10: { value: 30 }, nordic: { value: 70 }, hops: { value: 1.7 }, yoyo: { value: 1300 } },
  checks: { bowlSide: { ok: true, faults: [{ id: 'frontKneeCollapse', value: 30, unit: '°' }, { id: 'sideBend', value: 40, unit: '°' }] } } };
{
  const r = bodyReport(fastBowler, { now: NOW });
  check('report: leg braking strength is a confirmed weakness', r.weaknesses.some(w => w.id === 'legBrake' && w.verdict === 'confirmed'), JSON.stringify(r.weaknesses.map(w => [w.id, w.verdict])));
  const lb = r.weaknesses.find(w => w.id === 'legBrake');
  check('report: its evidence has both the test and the movement', lb?.evidence.some(e => e.kind === 'test' && /Countermovement jump/.test(e.text)) && lb?.evidence.some(e => e.kind === 'movement' && /front knee/i.test(e.text)));
  check('report: side-bend with a strong side plank is technique for the coach', r.technique.some(t => t.fault === 'sideBend'));
  check('report: technique items are not weaknesses', !r.weaknesses.some(w => w.id === 'trunkLateral'));
  check('report: weaknesses ranked by role weight (balance 3 before power 2 at similar scores)', r.weaknesses[0].quality === 'symmetry', r.weaknesses.map(w => `${w.name}:${w.rank}`).join(', '));
  check('report: strengths listed (side plank, Nordic)', r.strengths.some(s => /Side plank/.test(s.text)) && r.strengths.some(s => /Nordic/.test(s.text)));
  check('report: 6-week focus, 2 sessions a week', r.focus.weeks === 6 && r.focus.sessionsPerWeek === 2 && r.focus.blocks.length >= 1);
  check('report: retest in 6 weeks', r.retestAt === NOW + RETEST.days * DAY);
  check('report: says it is a performance screen, not checked against lab equipment', r.notes.some(n => /not a medical assessment/.test(n) && /not yet checked against lab equipment/.test(n)));
  const html = bodyReportHTML(r, null, id => LIB[id]?.name || id);
  check('report html: shows weaknesses, technique and retest', /Weaknesses, ranked/.test(html) && /Technique, for you/.test(html) && /Retest around/.test(html));
  check('report html: escapes text', !bodyReportHTML({ ...r, strengths: [{ text: '<b>x</b>' }] }).includes('<b>x</b>'));

  const d = bodyDraft(r, { lib: LIB });
  check('draft: passes the Performance Lab checks', P.checkDraft(d, LIB).length === 0, P.checkDraft(d, LIB).join(' | '));
  check('draft: no banned words in athlete lines', bannedIn(d).length === 0, bannedIn(d).join(' '));
  check('draft: technique goes to coach-only flags', d.coachFlags.some(f => /Technique, not strength/.test(f.text)));
  check('draft: 3–5 findings', d.findings.length >= 3 && d.findings.length <= 5, d.findings.length);
  check('draft: drills have sets, reps and days a week', d.findings.flatMap(f => f.drills).every(x => x.sets > 0 && x.reps && x.perWeek === 2));
  check('dose parsing', parseDose('3×8 each').sets === 3 && parseDose('3×8 each').reps === '8 each' && parseDose('4×20 m acceleration').reps === '20 m acceleration');
  check('key numbers: every scored test', bodyKeyNumbers(fastBowler).length === 7);

  // Programme: technique faults add no gym work; confirmed ones keep it.
  const g = gymLab(fastBowler.checks, fastBowler);
  check('programme: technique-only fault adds no exercises', !g.bowlSide.faults.some(f => f.id === 'sideBend'));
  check('programme: confirmed fault keeps its exercises', g.bowlSide.faults.some(f => f.id === 'frontKneeCollapse'));
  // Frame rate: a phone-speed clip is refused, not flagged (30 fps badminton final flagged 4 faults, 15 Dec 2026).
  check('fps: 30 fps split-step refused, says slow motion', /needs slow motion \(60 or more\)/.test(checkFpsRefusal('splitStep', 30) || ''));
  check('fps: 60 fps split-step accepted', checkFpsRefusal('splitStep', 60) === null && checkFpsRefusal('splitStep', 59) === null);
  check('fps: 60 fps kick refused (needs 120), 240 fps accepted', !!checkFpsRefusal('kick', 60) && checkFpsRefusal('kick', 240) === null);
  check('fps: unknown frame rate is not refused', checkFpsRefusal('kick', 0) === null && FPS_SHARE === 0.75);
  check('fps: refusal text passes the banned-word list', !BANNED.test(checkFpsRefusal('bowlSide', 30)));
  check('programme: untested fault waits for the test (no gym work yet)', gymLab(fastBowler.checks, { ...fastBowler, results: {} }).bowlSide.faults.length === 0);
}
{
  const empty = bodyReport({ ...base, results: {}, checks: {} }, { now: NOW });
  const d = bodyDraft(empty, { lib: LIB });
  check('empty report: still a valid draft asking for tests', d.findings.length >= 1 && P.checkDraft(d, LIB).length === 0, P.checkDraft(d, LIB).join(' | '));
}

/* ---------------- coach approval: nothing reaches the athlete before approve */
{
  let db = P.demoDb({ name: 'QK', age: 24 }, NOW);
  let me = P.athleteOf(db, P.LOCAL_ME)[0];
  if (!me) { me = { id: 'ath-me', clubId: P.DEMO_CLUB, userId: P.LOCAL_ME, name: 'Me', age: 24, ageSetAt: NOW }; db.athletes.push(me); }
  const r = bodyReport(fastBowler, { now: NOW }), d = bodyDraft(r, { lib: LIB });
  const before = P.athleteView(db, P.LOCAL_ME);
  const out = P.addBodyReport(db, { athleteId: me.id, by: P.LOCAL_ME, report: r, draft: d, keyNumbers: bodyKeyNumbers(fastBowler), now: NOW });
  check('perflab: body report waits for review', out.test.status === 'review' && out.test.preset === 'body');
  const mid = P.athleteView(out.db, P.LOCAL_ME);
  check('perflab: athlete sees nothing before approval', (mid.reports?.length || 0) === (before.reports?.length || 0));
  const coach = out.db.clubs.find(c => c.id === me.clubId)?.ownerId || P.LOCAL_COACH;
  const db2 = P.approve(out.db, coach, out.test.id, { lib: LIB, now: NOW + 1 });
  const rel = db2.releases.find(x => x.testId === out.test.id);
  check('perflab: approved report reaches the athlete', !!rel && rel.presetName === 'Whole-body report');
  check('perflab: athlete version has no coach flags or "why" detail', rel && !JSON.stringify(rel).includes('Technique, not strength') && !rel.findings.some(f => 'why' in f));
  const kid = { id: 'ath-kid', clubId: me.clubId, userId: 'kid', name: 'Kid', age: 15, ageSetAt: NOW };
  let threw = '';
  try { P.addBodyReport({ ...db, athletes: [...db.athletes, kid] }, { athleteId: 'ath-kid', by: 'kid', report: r, draft: d, now: NOW }); } catch (e) { threw = e.message; }
  check('perflab: under-18 needs a parent\'s agreement first', /parent or guardian/.test(threw), threw);
  const ok = P.addBodyReport({ ...db, athletes: [...db.athletes, { ...kid, parentConsentAt: NOW }] }, { athleteId: 'ath-kid', by: 'kid', report: r, draft: d, now: NOW });
  check('perflab: under-18 with parent agreement can send', ok.test.status === 'review');
}

console.log(fails ? `\n${fails} FAILED` : '\ncombine-body: all pass');
process.exit(fails ? 1 : 0);
