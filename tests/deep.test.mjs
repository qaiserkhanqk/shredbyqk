// Deep analysis (js/deep.js, js/deep-upload.js, js/deep-clip.js, js/deep-ui.js) and its Performance Lab hooks:
// off by default, consent gates (adult / parent / this feature's own line), the job request the server checks,
// resumable upload over a dropping connection (fake server), polling, uncertainty display, hidden angles never reaching
// the rules, the running rules, "what it means" lines, trend and wording rules.
import * as D from '../js/deep.js';
import { uploadResumable, modalTransport, CHUNK } from '../js/deep-upload.js';
import { clipPlan } from '../js/deep-clip.js';
import { deepCard, findingCardsHtml, trendHtml } from '../js/deep-ui.js';
import * as P from '../js/perflab.js';
import { RULES, MATTERS, BANNED } from '../js/perflab-rules.js';
import { LIB } from '../js/library.js';
import { wireDeepKeySetting } from '../js/deep-config.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const NOW = Date.parse('2026-12-10T10:00:00Z');
const adult = { dob: '1995-04-01' }, minor = { dob: '2011-06-01' };
const NEVER = /\baccura|\bvalidat|\bdiagnos|\btreat|\bcure\b/i;

// ---- Off by default ----
const store = k => ({ getItem: () => k });
check('off by default (flag false, no server, no key)', D.deepOffered({ key: '' }) === false);
check('off without a key even when switched on', D.deepOffered({ config: { ...D.DEEP_CONFIG, feature: true, endpoint: 'https://x' }, key: '' }) === false);
check('on with flag, server and key', D.deepOffered({ config: { ...D.DEEP_CONFIG, feature: true, endpoint: 'https://x' }, key: 'k' }) === true);
check('key read from this phone only, trimmed', D.accessKey(store('  abc ')) === 'abc' && D.accessKey(null) === '');

// ---- Consent ----
check('no age: asks for age', D.deepGate({}, null, NOW).need === 'age');
check('adult without club consent: asks for it', D.deepGate(adult, null, NOW).need === 'adult');
const adultOk = P.giveAdultConsent(adult, NOW);
check('adult with club consent but not this feature: asks for deep consent', D.deepGate(adultOk, null, NOW).need === 'deep');
check('old deep consent version is not enough', D.deepGate(adultOk, { consentAt: NOW, consentVersion: 0 }, NOW).need === 'deep');
check('adult with both: ok', D.deepGate(adultOk, D.deepConsentOn(NOW), NOW).ok);
check('under-18 without a parent: needs the parent', D.deepGate(minor, D.deepConsentOn(NOW), NOW).need === 'parent');
const minorOk = P.recordParentConsent(minor, 'A. Parent', NOW);
check('under-18 with a parent: ok', D.deepGate(minorOk, D.deepConsentOn(NOW), NOW).ok);
const cp = D.consentPayload(minorOk, { keepVideo: true, keepDays: 999 }, NOW);
check('server consent block: age, parent, version', cp.consent === true && cp.consentVersion === D.CONSENT_VERSION && cp.ageYears === 15 && cp.parentConsent === true, JSON.stringify(cp));
check('keep days limited to the offered choices', cp.keepVideo === true && cp.keepDays === 30);
check('no keep: no keepDays sent', !('keepDays' in D.consentPayload(adultOk, {}, NOW)));
check('consent wording: deleted after processing, coach first, not medical', /deleted after processing/.test(D.CONSENT_TEXT) && /coach/.test(D.CONSENT_TEXT) && /not a medical test/.test(D.CONSENT_TEXT));

// ---- Job request ----
const req = D.jobRequest({ videos: [{ uploadId: 'b', role: 'angle', startS: 1 }, { uploadId: 'a', role: 'side', startS: 0, endS: 9.5 }], preset: 'squat', heightCm: 180.4, massKg: 0, consent: cp });
check('side-on video first, trims kept, height rounded, no zero mass', req.uploads[0].id === 'a' && req.uploads[0].endS === 9.5 && req.uploads[1].startS === 1 && req.heightCm === 180 && !('massKg' in req), JSON.stringify(req));
let threw = 0; for (const v of [[], [1, 2, 3].map(i => ({ uploadId: String(i) }))]) try { D.jobRequest({ videos: v, consent: cp }); } catch { threw++; }
check('one or two videos only', threw === 2);

// ---- Resumable upload (fake server that drops the connection and loses a chunk) ----
function fakeServer({ dropEvery = 0, loseOnce = false, refuse = 0 } = {}) {
  const S = { got: 0, puts: 0, data: [], created: 0, removed: 0 };
  let lost = false;
  return {
    S, transport: {
      create: async () => { if (refuse) { const e = new Error('no'); e.status = refuse; throw e; } S.created++; return { id: 'u'.repeat(20) }; },
      status: async () => ({ received: S.got }),
      put: async (id, offset, chunk) => {
        S.puts++;
        if (dropEvery && S.puts % dropEvery === 0) throw new Error('network'); // no status: a dropped connection
        if (offset !== S.got) { const e = new Error('offset'); e.status = 409; throw e; }
        const buf = new Uint8Array(await chunk.arrayBuffer());
        if (loseOnce && !lost && offset > 0) { lost = true; S.got += buf.length; S.got -= buf.length; throw new Error('timeout'); } // server never saw it
        S.data.push(buf); S.got += buf.length; return { received: S.got };
      },
      remove: async () => { S.removed++; },
    },
  };
}
const bytes = new Uint8Array(2.5 * 1024 * 1024).map((_, i) => i % 251);
const blob = new Blob([bytes], { type: 'video/mp4' });
const quick = { sleep: async () => {}, waitOnline: async () => {}, sha256: 'x'.repeat(64), chunk: 1024 * 1024 };
{
  const f = fakeServer({ dropEvery: 2 }); const prog = [];
  const id = await uploadResumable(blob, { ...quick, transport: f.transport, onProgress: (a, b) => prog.push(a / b) });
  const all = new Uint8Array(f.S.got); let o = 0; for (const c of f.S.data) { all.set(c, o); o += c.length; }
  check('upload survives dropped connections and arrives intact', id.length === 20 && f.S.got === bytes.length && all.every((v, i) => v === bytes[i]));
  check('progress reaches 100%', prog.at(-1) === 1 && prog[0] === 0);
}
{
  const f = fakeServer({ loseOnce: true });
  await uploadResumable(blob, { ...quick, transport: f.transport });
  check('a lost chunk is resent from where the server is', f.S.got === bytes.length);
}
{
  const f = fakeServer({ refuse: 401 }); let msg = '';
  try { await uploadResumable(blob, { ...quick, transport: f.transport, maxRetries: 2 }); } catch (e) { msg = e.status; }
  check('a refused key stops at once (no endless retries)', msg === 401);
}
{
  const ac = new AbortController(); const f = fakeServer(); ac.abort();
  let msg = ''; try { await uploadResumable(blob, { ...quick, transport: f.transport, signal: ac.signal }); } catch (e) { msg = e.message; }
  check('cancel deletes the partial upload on the server', /cancel/i.test(msg) && f.S.removed === 1);
}
check('default chunk is 4 MB (mobile data friendly)', CHUNK === 4 * 1024 * 1024);
{
  const calls = [];
  const fetchFn = async (url, o = {}) => { calls.push({ url, method: o.method || 'GET', key: o.headers?.['x-shred-key'] }); return { ok: true, json: async () => ({ id: 'abcdefghijklmnopqrst', received: 4 }) }; };
  const t = modalTransport({ endpoint: 'https://srv.example/', key: 'K', fetchFn });
  await t.create({ size: 4, type: 'video/mp4', sha256: 'h' }); await t.put('abcdefghijklmnopqrst', 0, new Blob(['abcd'])); await t.status('abcdefghijklmnopqrst');
  check('transport: key header on every call, offset in the PUT', calls.every(c => c.key === 'K') && calls[0].url === 'https://srv.example/uploads' && /uploads\/abcdefghijklmnopqrst\?offset=0$/.test(calls[1].url) && calls[1].method === 'PUT');
}

// ---- Job polling ----
{
  const cfg = { ...D.DEEP_CONFIG, feature: true, endpoint: 'https://srv.example', pollMs: 1 };
  const answers = [{ status: 'queued' }, { status: 'running', step: 'pose', progress: 0.4 }, { status: 'done', result: { ok: 1 } }];
  const seen = []; let deleted = false;
  const fetchFn = async (url, o = {}) => { if (o.method === 'DELETE') { deleted = true; return { ok: true }; } return { ok: true, status: 200, json: async () => answers.shift() }; };
  const r = await D.waitJob('j', { config: cfg, key: 'K', fetchFn, sleep: async () => {}, onProgress: (s, f) => seen.push(`${s}:${f}`) });
  check('job result returned, progress reported, result deleted from the server', r.ok === 1 && seen.includes('pose:0.4') && deleted);
  let m = ''; try { await D.waitJob('j', { config: cfg, key: 'K', fetchFn: async () => ({ ok: true, status: 200, json: async () => ({ status: 'failed', error: 'Not enough of the body was seen.' }) }), sleep: async () => {} }); } catch (e) { m = e.message; }
  check('a failed job shows the server’s plain reason', m === 'Not enough of the body was seen.');
  let m2 = ''; try { await D.startJob({}, { config: cfg, key: 'bad', fetchFn: async () => ({ ok: false, status: 401, json: async () => ({}) }) }); } catch (e) { m2 = e.message; }
  check('wrong key: plain message pointing to Settings', /key/.test(m2) && /Settings/.test(m2));
  let m3 = ''; try { await D.startJob({}, { config: cfg, key: 'k', fetchFn: async () => ({ ok: false, status: 429, json: async () => ({}) }) }); } catch (e) { m3 = e.message; }
  check('daily limit: plain message', /later/.test(m3));
}

// ---- Clip plan (trim and shrink on the phone) ----
const big = clipPlan({ size: 200e6, duration: 60, width: 2160, height: 3840, fps: 30 }, { startS: 5 });
check('long clip trimmed to 20 s from the chosen start', big.startS === 5 && big.endS === 25);
check('large 4K clip shrunk to 720p', big.shrink && big.width === 720 && big.height === 1280, JSON.stringify(big));
const slow = clipPlan({ size: 200e6, duration: 10, width: 1080, height: 1920, fps: 240 });
check('slow-motion clip is never re-recorded (keeps its frame rate)', slow.slowMo && !slow.shrink);
check('small clip sent as it is', !clipPlan({ size: 8e6, duration: 8, width: 1080, height: 1920, fps: 30 }).shrink);
check('bad trim falls back to the whole clip', clipPlan({ size: 1, duration: 10 }, { startS: 6, endS: 2 }).endS === 10);

// ---- Server result → Performance Lab report (uncertainty, hidden angles, running rows) ----
function deepResult() {
  const r = P.sampleResult('sprint', { hipL: 82, hipR: 84 });
  r.summary.rows = r.summary.rows.filter(x => x.k !== 'separation').map(x => ({ ...x, sd: 5.2, level: 'good' }));
  r.series = Object.fromEntries(Object.entries(r.series || {}).filter(([k]) => k !== 'separation'));
  r.deep = {
    method: 'one-camera', methodText: 'One side-on video, 3D body model.', grade: 'coaching and screening grade estimate',
    hidden: ['separation'], reliability: { kneeL: { sd: 5.2, level: 'good', plane: 'sagittal', shown: true, name: 'Knee bend, left' }, separation: { sd: 11, level: 'low', plane: 'transverse', shown: false, sources: ['B'], name: 'Hip–shoulder separation' } },
    events: { reps: [], running: { available: true, contactMs: 128, overstrideCm: 36.2, shinDeg: 15.4, cadence: 190, steps: [] } },
  };
  return r;
}
const rep = P.buildReport(deepResult(), { preset: 'sprint' });
check('report keeps the method, grade, reliability and hidden list', rep.deep?.method === 'one-camera' && rep.deep.hidden[0] === 'separation' && rep.deep.reliability.kneeL.sd === 5.2 && rep.deep.reliability.separation.name === 'Hip–shoulder separation');
check('hidden angle never becomes a row (no rule can fire on it)', !rep.rows.some(r => r.k === 'separation'));
check('running numbers become rows', ['overstrideCm', 'shinStrikeDeg', 'contactMs'].every(k => rep.rows.some(r => r.k === k && r.at != null)));
check('ordinary reports unchanged (no deep block)', !('deep' in P.buildReport(P.sampleResult('squat'), { preset: 'squat' })));
const dr = P.draftFor(rep, { lib: LIB, now: NOW });
const over = dr.findings.find(f => f.rule === 'overstrideSprint'), shin = dr.findings.find(f => f.rule === 'shinStrikeSprint');
check('overstride rule fires with cm in its text and why line', over && /36 cm ahead of your hips/.test(over.text) && /36 cm/.test(over.why) && /30 cm/.test(over.why), JSON.stringify(over));
check('shin-at-strike rule fires', !!shin, dr.findings.map(f => f.rule).join());
const runAt = (overstrideCm, shinDeg) => P.draftFor(P.buildReport({ ...deepResult(), deep: { ...deepResult().deep, events: { reps: [], running: { available: true, contactMs: 120, overstrideCm, shinDeg, cadence: 185, steps: [] } } } }, { preset: 'sprint' }), { lib: LIB, now: NOW }).findings.map(f => f.rule);
check('shin limit is 15°: 14° quiet, 16° flagged', !runAt(10, 14).includes('shinStrikeSprint') && runAt(10, 16).includes('shinStrikeSprint'), `${runAt(10, 14)} / ${runAt(10, 16)}`);
check('overstride limit stays 30 cm: 29 quiet, 31 flagged', !runAt(29, 5).includes('overstrideSprint') && runAt(31, 5).includes('overstrideSprint'), `${runAt(29, 5)} / ${runAt(31, 5)}`);
check('running rules use library drills only', [over, shin].every(f => f.drills.every(d => LIB[d.id])));
const calm = P.buildReport({ ...deepResult(), deep: { ...deepResult().deep, events: { running: { available: true, contactMs: 110, overstrideCm: 12, shinDeg: 4 } } } }, { preset: 'sprint' });
check('no running finding when landing is under the hips', !P.draftFor(calm, { lib: LIB, now: NOW }).findings.some(f => /Sprint$/.test(f.rule) && /stride|shin/i.test(f.rule)));
const noRun = P.buildReport({ ...deepResult(), deep: { ...deepResult().deep, events: { running: { available: false, reason: 'slow' } } } }, { preset: 'sprint' });
check('no running rows from a normal-speed clip', !noRun.rows.some(r => r.k === 'overstrideCm'));

// ---- Coach first: the athlete's version ----
const test = { id: 't1', athleteId: 'a', clubId: 'c', at: NOW, preset: 'sprint', keyNumbers: P.keyNumbers(rep) };
const av = P.athleteVersion(test, dr, LIB, { now: NOW });
check('athlete card: what we saw, what it means, what to do', av.findings.some(f => f.matters === MATTERS.overstrideSprint) && av.findings.every(f => 'matters' in f));
const html = findingCardsHtml(av);
check('athlete card HTML has the three parts and the drill', /What we saw/.test(html) && /What it means/.test(html) && /What to do/.test(html) && /A-skip/.test(html));
check('athlete card shows no why lines, thresholds or reliability', !/rule:|Why|±|steady|rough/.test(html), html);

// ---- Uncertainty display ----
check('value with its expected error', D.withUncertainty(92.4, 5.2) === 'about 92° (± 5°)' && D.withUncertainty(92, null) === 'about 92°' && D.withUncertainty(null, 3) === '–');
const rows = D.deepRows(deepResult());
check('coach rows carry the error; turning angle from one camera explained', rows.rows.some(r => /± 5°/.test(r.text)) && /one camera/.test(rows.hidden[0].why));
const ev = D.deepEvents(deepResult());
check('running events listed in plain words', ev.some(e => e.k === 'overstride' && /36 cm/.test(e.text)) && ev.some(e => e.k === 'cadence'));

// ---- Trend ----
const r1 = { preset: 'squat', presetName: 'Squat', at: NOW - 60 * 864e5, keyNumbers: [{ k: 'kneeL', label: 'Knee bend, left', v: 86 }] };
const r2 = { ...r1, at: NOW - 30 * 864e5, keyNumbers: [{ k: 'kneeL', label: 'Knee bend, left', v: 92 }] };
const r3 = { ...r1, at: NOW, keyNumbers: [{ k: 'kneeL', label: 'Knee bend, left', v: 98 }] };
const tr = D.trend([r3, r1, r2], 'squat');
check('trend in date order with the change', tr.length === 1 && tr[0].points.map(p => p.v).join() === '86,92,98' && tr[0].change === 12);
check('sparkline drawn for 2+ points only', /<polyline/.test(D.sparkline(tr[0].points)) && D.sparkline([{ v: 1 }]) === '');
check('trend card needs two tests', trendHtml([r1]) === '' && /\+12° over 3 tests/.test(trendHtml([r1, r2, r3])));

// ---- Card and wording ----
const card = deepCard(null), cardDone = deepCard(D.deepConsentOn());
check('card asks for consent the first time only', /dpConsent/.test(card) && !/dpConsent/.test(cardDone));
check('card offers keep-video choices and the checkerboard tick', /dpKeepDays/.test(card) && D.KEEP_DAYS.every(d => card.includes(`${d} days`)) && /checkerboard/.test(card));
const words = [D.CONSENT_TEXT, card, ...Object.values(D.LEVEL_TEXT), ...Object.values(MATTERS), ...RULES.map(r => r.text)].join(' ');
check('never says accurate, validated, diagnose, treat or cure', !NEVER.test(words), (words.match(NEVER) || []).join());
check('"what it means" lines pass the banned-words check', Object.values(MATTERS).every(t => !BANNED.test(t)));
check('every rule has a "what it means" line', RULES.filter(r => !r.coachOnly && !r.flagMatch).every(r => MATTERS[r.id]), RULES.filter(r => !MATTERS[r.id]).map(r => r.id).join());

// ---- Settings key field ----
{
  const els = { deepKeyCard: { hidden: true }, deepKey: { value: '' } }, doc = { getElementById: id => els[id] }, mem = {};
  const st = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } };
  wireDeepKeySetting(doc, st, { ...D.DEEP_CONFIG, feature: false });
  check('Settings key field hidden while the feature is off', els.deepKeyCard.hidden === true);
  check('shipped config: switched on, pointing at the Modal server', D.DEEP_CONFIG.feature === true && /^https:\/\/[a-z0-9-]+--shred-deep\.[a-z0-9-]+\.modal\.run$/.test(D.DEEP_CONFIG.endpoint));
  wireDeepKeySetting(doc, st, { ...D.DEEP_CONFIG, feature: true, endpoint: 'https://x' });
  els.deepKey.value = '  t-123 '; els.deepKey.onchange();
  check('switched on: field shown, key saved on this phone, trimmed', els.deepKeyCard.hidden === false && mem.shred_deep_key === 't-123');
  els.deepKey.value = ''; els.deepKey.onchange();
  check('clearing the field removes the key', !('shred_deep_key' in mem));
}

console.log(fail ? `\n${fail} Deep analysis check(s) FAILED` : '\nAll Deep analysis checks passed');
process.exit(fail ? 1 : 0);
