// Performance Lab honesty rules that must not regress (build 2, 23 Dec 2026).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as P from '../js/perflab.js';
import * as H from '../js/perflab-history.js';
import * as C from '../js/combine/combine.js';
import { LIB } from '../js/library.js';

let n = 0; const t = (name, f) => { f(); n++; };
const src = f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
const NOW = new Date(2026, 11, 23, 12).getTime(), DAY = 864e5;
const BANNED = /\baccura(te|cy)\b|\bvalidated\b|\bclinical-grade\b|\bas good as\b|\bequivalent to\b|\bmedical-grade\b|\bgold[- ]standard\b/i;

t('the two limit lines make no claim and use no banned word', () => {
  for (const l of [H.CAMERA_LINE, H.ANGLE_LINE]) { assert.doesNotMatch(l, BANNED); assert.match(l, /not been checked against lab equipment/); for (const s of l.split(/(?<=\.)\s/)) assert.ok(s.split(/\s+/).length <= 20, s); }
  assert.match(H.ANGLE_LINE, /one phone camera/);
});

t('wherever the app prints a joint angle to a member, the angle line is printed with it', () => {
  const app = src('app.js'), cu = src('combine/ui.js'), pu = src('perflab-ui.js');
  const fn = (s, name) => { const i = s.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return s.slice(i, s.indexOf('\n}\n', i)); };
  for (const name of ['slsHTML', 'bowlBodyHTML']) { const body = fn(app, name); assert.match(body, /°/); assert.match(body, /ANGLE_LINE/, name); }
  assert.match(fn(pu, 'reportCard'), /ANGLE_LINE/);
  assert.match(cu, /r\.metrics\.some\(m => \/°\/\.test\([^)]*\)\) \? `<p class="muted small" data-angle-line="1"/); // movement screens
  assert.match(cu, /\$\{table\}\$\{table \? `<p class="muted small" data-angle-line="1"/);                          // drop jump table
  assert.match(cu, /Break point \$\{r\.breakDeg\}° from upright[^`]*ANGLE_LINE/);                                    // Nordic
  assert.doesNotMatch(app.slice(app.indexOf('function slsHTML(')).slice(0, 1200), /Screening thresholds/);          // "lines", and labelled as coaching guides
});

t('no screen that shows results claims accuracy or equivalence', () => {
  for (const f of ['perflab-ui.js', 'perflab-history-ui.js', 'perflab-export.js', 'combine/ui.js', 'combine/bodyreport.js', 'jump-avg.js', 'coach-perflab.js']) {
    const strings = src(f).split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n').replace(/\/\/[^\n]*/g, '');
    assert.doesNotMatch(strings, BANNED, f);
  }
});

t('a sample can never be a member\'s result: labelled, kept on the phone, no progress, no stand-down of correctives', () => {
  const sample = P.sampleResult('squat', { kneeL: 88 }), real = { ...P.sampleResult('squat', { kneeL: 90 }), sample: undefined };
  const rep = P.buildReport(sample, { preset: 'squat' });
  assert.equal(rep.sample, true); assert.equal(P.isSample(rep), true); assert.equal(P.isSample({ report: rep }), true); assert.equal(P.isSample(P.buildReport(real, { preset: 'squat' })), false);
  const mk = (r, at) => ({ at, preset: 'squat', keyNumbers: P.keyNumbers(P.buildReport(r, { preset: 'squat' })), ...(r.sample ? { sample: true } : {}) });
  assert.deepEqual(P.athleteProgress([mk(sample, NOW - 30 * DAY), mk(sample, NOW)]), []);                // two samples: no "first vs latest"
  assert.deepEqual(P.athleteProgress([mk(sample, NOW - 30 * DAY), mk(real, NOW)]), []);                  // a sample is never the baseline
  assert.equal(P.athleteProgress([mk(real, NOW - 30 * DAY), mk(sample, NOW - 9 * DAY), mk(real, NOW)])[0].tests, 2);
  const db = P.demoDb({ name: 'T' }, NOW), ath = db.athletes.find(a => a.id === 'ath-s2');
  assert.throws(() => P.addTest(db, { athleteId: db.athletes.find(a => a.userId === P.LOCAL_ME).id, by: P.LOCAL_COACH, result: sample, lib: LIB, now: NOW }), /Consent/); // the consent gate stands, even for a sample
  const added = P.addTest(db, { athleteId: ath.id, by: P.LOCAL_COACH, result: sample, lib: LIB, now: NOW }); // pure: returns { db, test }
  assert.equal(added.test.sample, true);
  const after = P.approve(added.db, P.LOCAL_COACH, added.test.id, { lib: LIB, now: NOW }), rel = after.releases.find(r => r.testId === added.test.id);
  assert.equal(P.isSample(rel), true);                                                                    // the label survives approval
  assert.deepEqual(P.coachCovers([rel], NOW), P.coachCovers([], NOW));                                    // and it never stands correctives down
  const ui = src('perflab-ui.js');
  assert.match(ui, /r\.sample \? 'Sample · invented numbers · '/); assert.match(ui, /mode === 'cloud' && !result\?\.sample/); assert.match(P.SAMPLE_LINE, /not sent/);
  assert.match(ui, /Its numbers are invented and are not yours/);
});

t('a demo set never becomes a jump result or a load number', () => {
  assert.match(src('app.js'), /S\.sessions\.filter\(x => !x\.demo\)|filter\(s => !s\.demo\)/);
  assert.doesNotMatch(src('jump-avg.js'), /sample|demo/i); // the jump module has no path that makes a number up
});

t('under 18: own progress only, never a score against adult bands', () => {
  const sport = Object.keys(C.SPORT_TESTS)[0], res = { cmj: { value: 30, at: NOW } };
  for (const age of [13, 16, 17]) { const p = C.profile({ sport, age, sex: 'm', results: res }); assert.equal(p.youth, true); assert.ok(p.qualities.filter(q => q.value != null).every(q => q.score == null)); assert.equal(p.limiter ?? null, null); }
  const adult = C.profile({ sport, age: 18, sex: 'm', results: res }); assert.equal(adult.youth, false); assert.ok(adult.qualities.some(q => q.score != null));
  assert.match(src('combine/ui.js'), /Under 18: your own progress counts/);
});

t('retest reminders: due after 6 weeks, quiet before, nothing when never tested', () => {
  assert.equal(H.retest(null, NOW), null);
  assert.equal(H.retest(NOW - 50 * DAY, NOW).state, 'due'); assert.notEqual(H.retest(NOW - 5 * DAY, NOW).state, 'due');
});

t('the report a member saves says how each number was read and its limits', () => {
  const ex = src('perflab-export.js'), hu = src('perflab-history-ui.js');
  assert.match(ex, /CAMERA_LINE/); assert.match(ex, /not a medical assessment/); assert.match(ex, /sourceWord/); assert.match(hu, /CAMERA_LINE/);
  assert.equal(H.sourceWord('camera'), 'camera'); assert.equal(H.sourceWord('lab'), 'lab equipment'); assert.equal(H.sourceWord('typed'), 'typed in');
});

console.log(`perflab-honesty: ${n} tests passed`);
