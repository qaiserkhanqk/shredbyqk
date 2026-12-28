// Journey brief (19 Dec 2026), Longevity and data sources: checks 11, 18, 19, 20 and 21 from QK-Client-Journey-Checks.mjs
// plus the counterpart cases (valid coach reviews, opted-in Cycle, ordinary readings) and the feature-table rows for
// sleep, pulse, cycle, hair, bloods and family history. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/journey-longevity.test.mjs  (and TZ=Asia/Karachi)
import * as P from '../js/perflab.js';
import { sleepByWakeDay, sleepWindow, localDay } from '../js/daily-inputs.js';
import { brainScore } from '../js/brain.js';
import { scoreTiles } from '../js/homecard.js';
import * as BIO from '../js/biology.js';
import * as LG from '../js/lghome.js';
import * as CV from '../js/cycle/visibility.js';
import * as BP from '../js/bloodsplan.js';
import * as B from '../js/bloods.js';
import * as FAM from '../js/family.js';
import { readFileSync } from 'node:fs';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 400)}` : ''}`); } else console.log(`ok   ${name}`); };
const DAY = 864e5, now = Date.now();

/* ---------- 11 · Performance Lab sample origin ---------- */
{
  const db0 = P.demoDb({ name: 'Test', age: 30, ageSetAt: now }, now);
  ok('demo club tests made from samples carry the sample marker', db0.tests.every(t => t.sample === true), db0.tests.map(t => t.sample));
  ok('demo club released versions say sample', db0.releases.every(r => r.sample === true), db0.releases.map(r => r.sample));
  const me = P.athleteOf(db0, P.LOCAL_ME)[0];
  const db = { ...db0, athletes: db0.athletes.map(a => a.id === me.id ? P.giveAdultConsent(a, now) : a) };
  const pend = P.addTest(db, { athleteId: me.id, by: P.LOCAL_ME, result: P.sampleResult('squat', { kneeL: 88, kneeR: 102, hipAddL: 13, trunkLean: 48 }), preset: 'squat', now });
  const rel = P.approve(pend.db, P.LOCAL_COACH, pend.test.id, { now });
  const view = P.athleteView(rel, P.LOCAL_ME).reports, mine = view.find(r => r.testId === pend.test.id);
  ok('approved sample stays labelled as a sample', mine?.sample === true && P.isSample(mine), mine && Object.keys(mine));
  ok('an approved sample never stands the app\'s correctives down', P.coachCovers(view, now).kinds.length === 0, P.coachCovers(view, now));
  // Two samples of the same movement: no progress line.
  const pend2 = P.addTest(rel, { athleteId: me.id, by: P.LOCAL_ME, result: P.sampleResult('squat', { kneeL: 90, kneeR: 100 }), preset: 'squat', now: now + 1000 });
  const rel2 = P.approve(pend2.db, P.LOCAL_COACH, pend2.test.id, { now: now + 2000 });
  ok('samples earn no progress', P.athleteProgress(P.athleteView(rel2, P.LOCAL_ME).reports).length === 0);
  // Counterpart: a real (server) result approved by the coach still covers its weak links and counts as progress.
  const real = x => { const { sample, ...rest } = x; return { ...rest, engine: { name: 'SAM 3D Body + OpenSim (server)' } }; };
  const r1 = P.addTest(db, { athleteId: me.id, by: P.LOCAL_ME, result: real(P.sampleResult('squat', { kneeL: 88, kneeR: 102, hipAddL: 13, trunkLean: 48 })), preset: 'squat', now });
  const a1 = P.approve(r1.db, P.LOCAL_COACH, r1.test.id, { now }), v1 = P.athleteView(a1, P.LOCAL_ME).reports, x1 = v1.find(r => r.testId === r1.test.id);
  ok('counterpart: a real approved test is not labelled a sample', x1 && !x1.sample && !P.isSample(x1));
  ok('counterpart: a real approved programme still covers its weak links', P.coachCovers(v1, now).kinds.length > 0, P.coachCovers(v1, now));
  const r2 = P.addTest(a1, { athleteId: me.id, by: P.LOCAL_ME, result: real(P.sampleResult('squat', { kneeL: 92, kneeR: 100 })), preset: 'squat', now: now + 1000 });
  const a2 = P.approve(r2.db, P.LOCAL_COACH, r2.test.id, { now: now + 2000 });
  ok('counterpart: two real approved tests give a progress line', P.athleteProgress(P.athleteView(a2, P.LOCAL_ME).reports).length === 1);
  // Mixed: a newer sample never hides the older real programme's cover.
  const r3 = P.addTest(a1, { athleteId: me.id, by: P.LOCAL_ME, result: P.sampleResult('squat'), preset: 'squat', now: now + 3000 });
  const a3 = P.approve(r3.db, P.LOCAL_COACH, r3.test.id, { now: now + 4000 });
  ok('a newer sample does not replace the real programme\'s cover', P.coachCovers(P.athleteView(a3, P.LOCAL_ME).reports, now + 5000).kinds.length > 0);
  ok('the sample line never says it was sent to a coach', !/sent to your coach/i.test(P.SAMPLE_LINE) && /not sent/i.test(P.SAMPLE_LINE), P.SAMPLE_LINE);
  const ui = readFileSync(new URL('../js/perflab-ui.js', import.meta.url), 'utf8');
  // 23 Dec 2026 (audit 02, Performance Lab honesty): a third case was added between the two. Saved on this phone with no
  // coach server now reads P.LOCAL_LINE, never the sent line. The sample line still comes first.
  ok('the screen shows the sample line after a sample, the saved-on-this-phone line when nothing was sent, the sent line otherwise', /sentSample \? P\.SAMPLE_LINE : sentLocal \? P\.LOCAL_LINE : P\.SENT_LINE/.test(ui) && /sentSample = !!result\?\.sample/.test(ui));
  ok('the saved-on-this-phone line never says it was sent to a coach', /Saved on this phone/.test(P.LOCAL_LINE) && /not been sent/i.test(P.LOCAL_LINE));
  ok('a sample is still never uploaded to the club server', /mode === 'cloud' && !result\?\.sample/.test(ui));
}

/* ---------- 18 · Sleep: one figure per wake day ---------- */
{
  const night = (daysAgo, hours, tz = true) => { const w = new Date(now); w.setDate(w.getDate() - daysAgo); w.setHours(7, 0, 0, 0); const end = Math.min(w.getTime(), now); return [localDay(end), { asleepMin: hours * 60, end, start: end - hours * 36e5, ...(tz ? { tz: -new Date(end).getTimezoneOffset() } : {}) }]; };
  const typed = (daysAgo, h) => { const w = new Date(now); w.setDate(w.getDate() - daysAgo); w.setHours(8, 0, 0, 0); return { at: Math.min(w.getTime(), now), sleepH: h }; };
  const tile = S => scoreTiles({}, brainScore(S, now), S).find(t => t.key === 'sleep');
  // Device only.
  const dev = { health: { data: { nights: Object.fromEntries([0, 1, 2, 3].map(i => night(i, 7))) } }, readiness: [], sessions: [] };
  const t1 = tile(dev);
  ok('device only: Home shows recorded nights, no typing needed', t1.value === 7 && /recorded/i.test(t1.reason) && /4 of the last 7 nights/.test(t1.window), t1);
  ok('device only: the source names the device route', /watch, ring or phone/.test(t1.source));
  // Manual only (legacy input: typed hours, no device).
  const man = { readiness: [typed(1, 6), typed(2, 8)], sessions: [] };
  const t2 = tile(man);
  ok('manual only: typed hours still count (legacy input)', t2.value === 7 && /you entered/.test(t2.reason), t2);
  // 28 Dec 2026, deliberate (QK: "I tried adding my sleep manually but it is not being saved"). Was: one day left the tile empty.
  // Now that night's hours show, said as one night; an average still needs two days.
  const tOne = tile({ readiness: [typed(1, 7)] });
  ok('manual only, one day: that night shows, said as one night, never as an average', tOne.value === 7 && /one night so far/.test(tOne.label) && !/a night/.test(tOne.label) && sleepWindow({ readiness: [typed(1, 7)] }, { now }).h == null, tOne);
  // Overlap: never added. 20 Dec 2026: QK decision D (pre-launch brief) changed who wins on an overlapping day. Before:
  // any typed figure replaced the recorded night. Now the recorded night is preferred and only an explicit correction
  // (readiness[].sleepFix, saved when the person changes the device's prefilled hours) replaces it. Both cases asserted.
  const both = { health: { data: { nights: Object.fromEntries([1, 2].map(i => night(i, 8))) } }, readiness: [typed(1, 6)], sessions: [] };
  const w = sleepWindow(both, { now });
  ok('overlap: a routine typed figure does not replace its recorded night (8 and 8, never 14) (decision D)', w.h === 8 && w.nights === 2 && w.corrected === 0 && w.src === 'recorded', w);
  ok('overlap: Home never adds device and typed hours', tile(both).value === 8, tile(both));
  const fixed = { ...both, readiness: [{ ...typed(1, 6), sleepFix: { from: 8, at: typed(1, 6).at } }] };
  const wf = sleepWindow(fixed, { now });
  ok('overlap: an explicit correction replaces its recorded night (6 and 8, not 14) (decision D)', wf.h === 7 && wf.nights === 2 && wf.corrected === 1 && wf.src === 'recorded', wf);
  ok('overlap: Home shows the corrected figure, never a sum', tile(fixed).value === 7, tile(fixed));
  ok('overlap: the fix route says a correction replaces the device night', /replaces the device night/.test(tile(both).fix));
  // Stale: device nights older than a week do not fill this week.
  const old = { health: { data: { nights: Object.fromEntries([10, 11, 12].map(i => night(i, 7))) } }, readiness: [], sessions: [] };
  ok('stale device data: no figure for this week', tile(old).value == null && sleepWindow(old, { now }).nights === 0);
  // Nothing at all: the empty tile offers both routes.
  ok('no data: the reason offers typing or connecting a device', /connect a watch, ring or phone/.test(tile({}).reason));
  // The all-time wake-day reading is unchanged (other readers: monthly report, Recent changes, twin).
  // 20 Dec 2026 (decision D): the all-time reading now resolves each wake day once. The typed figure on a recorded day is
  // kept as history (days[].reportedH, dropped.overlap) rather than listed as a second reading of the same night.
  const sb = sleepByWakeDay(both, { now }), d1 = sb.days.find(d => d.reportedH === 6);
  ok('sleepByWakeDay keeps both inputs apart: one figure per wake day, the typed one kept as history', sb.recorded.length === 2 && sb.reported.length === 0 && sb.dropped.overlap === 1 && d1 && d1.recordedH === 8 && d1.h === 8 && d1.src === 'recorded', sb);
}

/* ---------- 19 · Cycle: one visibility rule ---------- */
{
  const woman = { profile: { age: 30, gender: 'woman', sex: 'female' } };
  const rows = S => LG.records(BIO.tiles(S), S);
  ok('counterpart: an adult woman sees the Cycle row and the offer', rows(woman).some(r => r.id === 'cycle') && CV.cycleOffered(woman));
  const hid = { ...woman, prefs: { cycleHidden: true } };
  ok('hidden feature: no Cycle row, no offer, no Home card', !rows(hid).some(r => r.id === 'cycle') && !CV.cycleOffered(hid) && !CV.cycleHomeCard(hid, { tracking: true }));
  ok('hidden feature: her saved cycle data is not touched by the rule', (() => { const S = { ...hid, cycle: { periods: [{ at: 1 }] } }; rows(S); return S.cycle.periods.length === 1; })());
  // Hiding details only on Home is a different setting: the feature, the row and the Home card stay.
  ok('hiding details on Home keeps the feature, the Longevity row and the Home card', rows(woman).some(r => r.id === 'cycle') && CV.cycleHomeCard(woman, { tracking: true }));
  ok('Home card follows tracking: off means no card', !CV.cycleHomeCard(woman, { tracking: false }));
  ok('under 18 by age: no row', !rows({ profile: { age: 16, gender: 'woman', sex: 'female' } }).some(r => r.id === 'cycle'));
  ok('under 18 by band only: no row and no offer', !rows({ profile: { ageBand: 'under18', gender: 'woman', sex: 'female' } }).some(r => r.id === 'cycle') && !CV.cycleOffered({ profile: { ageBand: 'under18', gender: 'woman' } }));
  // 20 Dec 2026 (journey brief, integrator): changed on purpose. Someone who already tracks or has saved periods keeps
  // their own records whatever the gender answer (the v306 row showed them; the journey simulation flagged the loss).
  // Kept: no row for a man without Cycle data, and Cycle is never OFFERED to a man.
  ok('a man with his own cycle data keeps the row', rows({ profile: { gender: 'man', sex: 'male' }, cycle: { on: true } }).some(r => r.id === 'cycle'));
  ok('a man without cycle data: no row, no offer', !rows({ profile: { gender: 'man', sex: 'male' } }).some(r => r.id === 'cycle') && !CV.cycleOffered({ profile: { gender: 'man', age: 30 } }));
  ok('own cycle data under 18: still no row', !rows({ profile: { age: 16, gender: 'woman', sex: 'female' }, cycle: { on: true } }).some(r => r.id === 'cycle'));
  ok('own cycle data but the feature hidden: no row', !rows({ profile: { gender: 'man', sex: 'male' }, prefs: { cycleHidden: true }, cycle: { on: true } }).some(r => r.id === 'cycle'));
  ok('unknown age: row allowed (the Cycle screen asks), offer withheld', rows({ profile: { sex: 'female' } }).some(r => r.id === 'cycle') && !CV.cycleOffered({ profile: { gender: 'woman' } }));
  ok('tracking switched on with no sex on file: row shown when the caller passes tracking', LG.records([], { profile: {} }, { cycleTracking: true }).some(r => r.id === 'cycle'));
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  // 20 Dec 2026 (QK decision L): Me's entry reads cycleEntry, which is cycleOffered plus "she already has records", so
  // hiding Cycle never locks her out of her own records. Sign-up still reads cycleOffered and Home cycleHomeCard.
  ok('Me, sign-up and Home all read the same rule', /b\.hidden = !cycleEntry\(S, /.test(app) && /!cycleOffered\(S\)/.test(app) && /cycleHomeCard\(S, \{ tracking: on \}\)/.test(app)
    && /cycleEntry = \(S, \{ tracking = false \} = \{\}\) => !isMinor\(S\?\.profile \|\| \{\}\) && \(cycleOffered\(S\) \|\| ownCycleData\(S, tracking\)\)/.test(readFileSync(new URL('../js/cycle/visibility.js', import.meta.url), 'utf8')));
  ok('the new module is cached for offline use', /'js\/cycle\/visibility\.js'/.test(readFileSync(new URL('../sw.js', import.meta.url), 'utf8')));
}

/* ---------- 20 · Hair: a dated scalp photo is activity, not an assessment ---------- */
{
  const scan = (at, view = 'crown') => ({ id: 's' + at, at, view, rv: 4, light: { mean: 120 }, measures: { share: 0.2 } });
  const hair = S => BIO.tiles(S).find(t => t.id === 'hair');
  const h1 = hair({ beauty: { hair: { counts: [], scalp: { scans: [scan(now - 2 * DAY)] } } } });
  ok('photo only: dated, named view, no value, no direction', h1.at === now - 2 * DAY && h1.value == null && h1.dir == null && /^Crown photo/.test(h1.sub), h1);
  const row = LG.records(BIO.tiles({ beauty: { hair: { scalp: { scans: [scan(now - 2 * DAY, 'parting')] } } } }), {}).find(r => r.id === 'hair');
  ok('photo only: the record row is dated and never "assessed"', row.when !== 'Not checked yet' && row.value == null && !/assess|score|result/i.test(row.sub || ''), row);
  const both = { beauty: { hair: { counts: [{ at: now - 40 * DAY, n: 60 }, { at: now - 10 * DAY, n: 62 }], scalp: { scans: [scan(now - DAY)] } } } };
  const h2 = hair(both);
  ok('photo and counts: value and direction from comb counts only', h2.value === '62' && h2.dir === 'same' && h2.at === now - DAY && h2.changeAt === now - 10 * DAY, h2);
  const ch = LG.whatChanged(BIO.tiles(both), now).items.find(x => x.id === 'hair');
  ok('what changed runs between the two comb counts, not to the photo', ch && ch.fresh === BIO.ago(now - 10 * DAY, now), ch);
  ok('legacy: comb counts alone unchanged', hair({ beauty: { hair: { counts: [{ at: now - DAY, n: 50 }] } } }).sub == null);
}

/* ---------- 21 · Pulse: one series per method and sensor ---------- */
{
  const k = d => new Date(now - d * DAY).toISOString().slice(0, 10);
  const heart = S => BIO.tiles(S).find(t => t.id === 'heart');
  const mixed = heart({ health: { data: { daily: { resting_hr: { [k(3)]: { value: 60 } } } } }, vitals: [{ kind: 'hr', at: now, bpm: 80 }] });
  ok('one watch and one camera reading: no direction', mixed.dir == null && /camera/.test(mixed.source) && /own series/.test(mixed.source), mixed);
  const cam = heart({ vitals: [{ kind: 'hr', at: now - 5 * DAY, bpm: 70, source: 'camera' }, { kind: 'hr', at: now, bpm: 62, source: 'camera' }] });
  ok('counterpart: two camera readings give a direction', cam.dir === 'down' && cam.source === 'The phone camera', cam);
  const watch = heart({ health: { data: { daily: { resting_hr: { [k(9)]: { value: 58, sourceName: 'Apple Watch' }, [k(2)]: { value: 62, sourceName: 'Apple Watch' } } } } } });
  ok('counterpart: the same watch twice gives a direction and names it', watch.dir === 'up' && /Apple Watch/.test(watch.source), watch);
  const swap = heart({ health: { data: { daily: { resting_hr: { [k(9)]: { value: 58, sourceName: 'Apple Watch' }, [k(2)]: { value: 66, sourceName: 'Oura' } } } } } });
  ok('a new sensor starts a new baseline: no direction across devices', swap.dir == null && /Oura/.test(swap.source), swap);
  const interleaved = heart({ health: { data: { daily: { resting_hr: { [k(9)]: { value: 58 } } } } }, vitals: [{ kind: 'hr', at: now - 6 * DAY, bpm: 70 }, { kind: 'hrv', at: now - DAY, bpm: 66, rmssd: 40 }] });
  ok('the latest camera reading compares with the earlier camera reading, skipping the watch', interleaved.dir === 'down' && interleaved.prevAt === now - 6 * DAY, interleaved);
  ok('what changed never shows a heart trend from mixed methods', !LG.whatChanged(BIO.tiles({ health: { data: { daily: { resting_hr: { [k(3)]: { value: 60 } } } } }, vitals: [{ kind: 'hr', at: now, bpm: 80 }] }), now).items.some(x => x.id === 'heart'));
}

/* ---------- Feature rows kept with evidence: bloods and family history ---------- */
{
  const entry = (ago, x = {}) => ({ id: 'hb', si: 110, unit: B.marker('hb').units[0], at: now - ago * DAY, lo: 120, hi: 155, via: 'report', ...x });
  const fresh = { profile: { sex: 'female' }, longevity: { bloods: [entry(3)] } };
  BP.update(fresh, now);
  const ch = Object.values(fresh.bloodPlan?.changes || {});
  ok('bloods: a fresh low haemoglobin only proposes changes; nothing applies before she accepts', ch.length > 0 && ch.filter(c => c.area !== 'nudge').every(c => c.pending === true), ch.map(c => [c.key, c.pending]));
  const stale = { profile: { sex: 'female' }, longevity: { bloods: [entry(BP.STALE_DAYS + 35)] } };
  BP.update(stale, now);
  ok('bloods: a result over a year old changes nothing in the plan', !Object.keys(stale.bloodPlan?.changes || {}).length, stale.bloodPlan?.changes);
  const none = FAM.tile({ profile: { age: 40 }, family: { status: 'none', rows: [], at: now } }), unk = FAM.tile({ profile: { age: 40 }, family: { status: 'unknown', rows: [], at: now } });
  ok('family history: "don\'t know" is shown apart from "none that you know of"', none.sub !== unk.sub && /know/.test(unk.sub) && /None/.test(none.sub), [none.sub, unk.sub]);
}

console.log(`\njourney-longevity: ${n - fails} passed, ${fails} failed`);
process.exitCode = fails ? 1 : 0;
