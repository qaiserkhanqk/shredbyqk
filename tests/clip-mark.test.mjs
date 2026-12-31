import assert from 'node:assert/strict';
import * as L from '../js/clip-mark.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ', name); };
const yes = { code: 'P01', adult: true, agreed: true, at: 1 };
const P = L.consentFor(yes).person;
const sess = { meta: { kind: 'form', exercise: 'squat', ua: 'iPhone QK' }, frames: [{ t: 0, p: [[1, 2, 1]] }] };

t('camera kinds land in the three areas', () => { assert.deepEqual(['form', 'rom', 'gait', 'jump', 'c_cmj'].map(L.areaOf), ['training', 'rehab', 'performance', 'performance', 'performance']); assert.equal(L.areaOf(undefined), null); });
t('no adult, no yes or no person: no consent', () => { for (const bad of [{ adult: false }, { adult: undefined }, { agreed: false }, { agreed: 'yes' }, { code: 'Sara' }]) assert.equal(L.consentFor({ ...yes, ...bad }).ok, false); });
t('video is a separate yes', () => { assert.equal(P.video, false); assert.equal(L.consentFor({ ...yes, video: true }).person.video, true); });
t('no record without consent', () => { for (const person of [null, {}, { code: 'P01' }, { code: 'P01', agreed: true }, { code: 'P01', adult: true }]) assert.throws(() => L.record({ id: 'a', person, kind: 'form', session: sess }), /No consent/); });
// 31 Dec 2026, stricter on purpose: the file name is never kept. A yes to the video is not a yes to a name in its title.
t('the record drops the phone details and the file name, with or without the video yes', () => {
  assert.equal(JSON.stringify(L.record({ id: 'a', person: { ...P, video: true }, kind: 'form', session: sess, file: { name: 'Sara squat.mp4', size: 9, type: 'video/mp4' } })).includes('Sara'), false);
  const r = L.record({ id: 'a', person: P, kind: 'form', session: sess, file: { name: 'Sara squat.mp4', size: 9 } });
  assert.equal(JSON.stringify(r).includes('iPhone'), false); assert.equal(JSON.stringify(r).includes('Sara'), false); assert.equal(sess.meta.ua, 'iPhone QK'); });
const count = L.answer({ key: 'reps', type: 'count', value: 3 }), angle = L.answer({ key: 'knee', type: 'measure', value: 118, unit: '°' }), flag = L.answer({ key: 'fault:sq_valgus', type: 'flag', value: true, reps: [2] });
t('a count is corrected by eye, with a whole number that differs', () => { assert.equal(L.correction(count, { verdict: 'wrong', value: 5 }).truth.value, 5); for (const value of ['', null, 2.5, -1, 3]) assert.equal(L.correction(count, { verdict: 'wrong', value }).ok, false); });
t('an angle cannot be judged by eye, right or wrong', () => { for (const c of [{ verdict: 'right' }, { verdict: 'wrong', value: 110 }, { verdict: 'measured', how: 'tool', value: '' }]) assert.equal(L.correction(angle, c).ok, false); assert.equal(L.correction(angle, { how: 'tool', value: '112' }).truth.value, 112); });
t('can\'t tell keeps no value', () => { for (const a of [count, angle, flag]) assert.equal(L.correction(a, { verdict: 'cant-tell' }).truth.value, null); });
t('no choice is not an answer', () => assert.equal(L.correction(count, {}).ok, false));
t('rep lists are cleaned', () => assert.deepEqual(L.cleanReps('5, 3 and 3, 0'), [3, 5]));
t('one person is always on one side; about 1 in 5 people are kept for testing', () => { const c = Array.from({ length: 1000 }, (_, i) => 'P' + String(i + 1).padStart(2, '0')); assert.deepEqual(c.map(L.sideOf), c.map(L.sideOf)); const k = c.filter(x => L.sideOf(x) === 'test').length; assert.ok(k > 150 && k < 250, String(k)); });
t('the first 30 people include some of each side', () => { const c = Array.from({ length: 30 }, (_, i) => L.sideOf('P' + String(i + 1).padStart(2, '0'))); assert.ok(c.includes('test') && c.includes('train')); });
t('one reading is not agreement', () => { assert.equal(L.disagreement([{ answers: { reps: 5 } }]), null); assert.equal(L.disagreement([{ answers: { reps: 5 } }, { answers: { reps: 5 } }]), 0); assert.ok(L.disagreement([{ answers: { reps: 5 } }, { answers: { reps: 3 } }]) > .3); assert.equal(L.disagreement([{ answers: { a: true } }, { answers: {} }]), 1); });
t('clips where models disagree come first; marked ones leave the list', () => { const q = L.queue([{ id: 'same', readings: [{ answers: { r: 5 } }, { answers: { r: 5 } }] }, { id: 'differ', readings: [{ answers: { r: 5 } }, { answers: { r: 1 } }] }, { id: 'done', marked: true }]); assert.deepEqual(q.map(x => x.id), ['differ', 'same']); });
const rec = (id, person, truths, kind = 'form') => L.record({ id, person, kind, session: sess, answers: [count, flag, angle], truths });
t('no percentage from a handful of answers', () => { const s = L.summary([rec('a', P, [L.correction(count, { verdict: 'right' }).truth])]); assert.equal(s.training.right, 1); assert.equal(s.training.pct, null); });
t('withdrawing removes every clip of that person only', () => { const P2 = { ...P, code: 'P02' }; const left = L.withdraw([rec('a', P, []), rec('b', P2, []), rec('c', P, [])], 'P01'); assert.deepEqual(left.map(x => x.id), ['b']); });
t('export leaves out anyone without consent on file', () => { const e = L.exportPack([rec('a', P, [])], []); assert.equal(e.clips.length, 0); assert.equal(L.exportPack([rec('a', P, [])], [P]).clips.length, 1); });
t('a lift label needs a settled count; unsettled faults are named, not passed as clean', () => {
  const r = v => L.correction(count, { verdict: 'wrong', value: v }).truth;
  assert.equal(L.liftLabel(rec('a', P, [])), null); assert.equal(L.liftLabel(rec('a', P, [L.correction(count, { verdict: 'cant-tell' }).truth])), null);
  const l = L.liftLabel(rec('a', P, [r(5), L.correction(flag, { verdict: 'right' }).truth, { key: 'fault:sq_depth', missed: true, verdict: 'wrong', value: true, how: 'eye' }]));
  assert.equal(l.reps, 5); assert.deepEqual(l.faults, { sq_valgus: [2] }); assert.deepEqual(l.unsettled, ['sq_depth']); });
console.log(`clip-mark: ${n} checks pass`);
// The answers offered from each part of the app, and the marking mode.
{
  const { applyPersona, PERSONAS, TEACH } = await import('../js/ownerpreview-personas.js');
  const { readFileSync } = await import('node:fs');
  let m = 0; const k = (name, f) => { f(); m++; console.log('ok  ', name); };
  k('a rehab range reading can only be corrected with a measured value', () => { const a = L.fromRom({ test: 'kneeFlexion', side: 'L', value: 120 }, { name: 'Knee bend' }); assert.equal(a[0].type, 'measure'); assert.equal(L.fromRom({ test: 'x', L: 10, R: 12 }).length, 2); });
  k('a Performance Lab result with a number in it is a measurement', () => { assert.equal(L.fromTest('c_cmj', { ok: true, say: 'Jump 32 cm.' }).find(a => a.key === 'result').type, 'measure'); assert.equal(L.fromTest('c_chk_lunge', { ok: true, say: 'Nothing flagged' }).find(a => a.key === 'result').type, 'flag'); });
  k('"could not read" is offered too, so missed clips can be learned from', () => assert.deepEqual(L.fromTest('gait', { ok: false }).map(a => a.key), ['read']));
  k('marking other people carries none of the owner\'s record in, and changes nothing', () => { const real = { cloud: { s: 1 }, sessions: [{}], rehab: { active: {} }, profile: { name: 'QK', heightCm: 180, conditions: ['x'] } }, was = JSON.stringify(real), s = applyPersona(real, 'teach'); assert.deepEqual(Object.keys(s), ['profile']); assert.equal(s.profile.heightCm, undefined); assert.equal(s.profile.name, undefined); assert.equal(JSON.stringify(real), was); });
  k('it is not listed as a person to view as', () => assert.ok(!PERSONAS.includes(TEACH)));
  k('the clips are wiped with "Delete all my data" and belong to the account', () => { assert.match(readFileSync('js/app.js', 'utf8'), /APP_DBS = \[[^\]]*'shred_learn'/); assert.match(readFileSync('js/owner.js', 'utf8'), /'personal-db': \[[^\]]*'shred_learn'/); });
  console.log(`clip-mark: ${m} more checks pass`);
}
{
  const { plan } = await import('../tools/clip-mark-import.mjs');
  const pack = L.exportPack([rec('a', P, [L.correction(count, { verdict: 'right' }).truth])], [P]);
  const p = plan(pack), side = L.sideOf('P01'); assert.equal(p[side].labels.length, 1); assert.equal(p[side === 'test' ? 'train' : 'test'].clips.length, 0);
  assert.throws(() => plan({ ...pack, clips: [{ ...pack.clips[0], id: '../x' }] }), /Unsafe/); assert.throws(() => plan({}), /export/);
  console.log('ok   the unpacking tool keeps each person on one side and refuses unsafe names');
}

{ // The word "learn" was already taken: js/learn.js is what the app has learned about one member. Kept apart on purpose.
  const { readFileSync } = await import('node:fs'); const own = readFileSync('js/learn.js', 'utf8');
  assert.match(own, /What QK has learned about one person/); console.log('ok   the member\'s own learning module is untouched');
}

{ // No id made by the marking screen may already be on a page.
  const { readFileSync } = await import('node:fs'); const ui = readFileSync('js/clip-mark-ui.js', 'utf8'), pages = readFileSync('index.html', 'utf8') + readFileSync('js/learn-ui.js', 'utf8') + readFileSync('js/app.js', 'utf8');
  const ids = [...new Set([...ui.matchAll(/id="([A-Za-z]+)"|\.id = '([A-Za-z]+)'/g)].map(m => m[1] || m[2]))]; assert.ok(ids.length >= 12, String(ids));
  for (const id of ids) assert.ok(!pages.includes(`id="${id}"`), `${id} is already used`);
  console.log(`ok   ${ids.length} ids on the marking screen, none used elsewhere`);
}

{ // 31 Dec 2026: what the independent check found.
  const { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } = await import('node:fs'); const { join } = await import('node:path'), { tmpdir } = await import('node:os');
  const c = Array.from({ length: 50 }, () => L.nextCode([])); assert.ok(c.every(x => /^P\d{6}$/.test(x)) && new Set(c).size > 45); let i = 0; assert.equal(L.nextCode([{ code: 'P111111' }], () => [111111, 222222][i++]), 'P222222'); console.log('ok   codes are random and never one already on this phone');
  const f = L.fromTest('sls', { ok: true, findings: [{ title: 'Left knee moves inward (12°)' }, { title: 'Knee drifts inward (left)' }] }).filter(a => a.key.startsWith('finding:'));
  assert.deepEqual(f.map(a => a.type), ['measure', 'flag']); assert.ok(!/\d/.test(f[0].key), f[0].key); assert.equal(L.correction(f[0], { verdict: 'right' }).ok, false); console.log('ok   a finding with a number in it cannot be confirmed by eye');
  const { dropRemoved } = await import('../tools/clip-mark-import.mjs'), dir = mkdtempSync(join(tmpdir(), 'clipmark-')); mkdirSync(join(dir, 'train'));
  for (const who of ['P111111', 'P222222']) writeFileSync(join(dir, 'train', who + 'x.json'), JSON.stringify({ person: who })); writeFileSync(join(dir, 'train', 'labels.json'), JSON.stringify([{ person: 'P111111' }, { person: 'P222222' }]));
  assert.equal(dropRemoved(dir, ['P111111']), 1); assert.ok(!existsSync(join(dir, 'train', 'P111111x.json')) && existsSync(join(dir, 'train', 'P222222x.json'))); assert.equal(JSON.parse(readFileSync(join(dir, 'train', 'labels.json'), 'utf8')).length, 1); rmSync(dir, { recursive: true }); console.log('ok   a removed person leaves the training folder too');
  // Every place that can reach the phone's reminders or lock screen asks first whether someone else's view is on.
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.name === 'vendor' ? [] : e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.js') ? [join(d, e.name)] : [])); let seen = 0;
  for (const file of walk('js')) for (const l of readFileSync(file, 'utf8').split('\n')) if (/Capacitor\.Plugins\?\.(LocalNotifications|RestActivity)/.test(l)) { seen++; assert.ok(/previewOn\(\)/.test(l), `${file}: ${l.trim().slice(0, 120)}`); }
  assert.ok(seen >= 10, String(seen)); console.log(`ok   ${seen} ways to the phone's reminders are closed while marking videos`);
  assert.match(readFileSync('js/deep.js', 'utf8'), /!previewOn\(\) && config\.feature/); assert.match(readFileSync('js/server3d.js', 'utf8'), /!previewOn\(\) && config\.feature/); console.log('ok   no video can be sent for analysis while marking videos');
}
