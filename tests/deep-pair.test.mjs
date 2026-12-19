// Two-phone → live Deep server contract (js/deep-pair.js ↔ server/deep/deep/pairing.py). Mocked network: no GPU, no
// real key, no real secret. The cross-language part feeds the body the phone builds into the server's own Python check.
import * as DP from '../js/deep-pair.js';
import { setMoveFlag } from '../js/move-contract.js';
import { pairSync } from '../js/capture-timing.js';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

let n = 0, fail = 0;
const ok = (c, name) => { n++; if (!c) { fail++; console.log('FAIL', name); } };
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const CFG = { feature: true, endpoint: 'https://example.invalid/', keyStorage: 'k' };
const ts = (hz, n = 90, drop = []) => Array.from({ length: n }, (_, i) => i * 1000 / hz).filter((_, i) => !drop.includes(i));
const asm = { id: 'pa-abc123', athleteId: 'ath_007' };
const consent = { consent: true, consentVersion: 1, ageYears: 30, parentConsent: false, keepVideo: false };

// Switch and key gate
const st = mem(); st.setItem('k', 'test-key');
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
ok(DP.pairedOffered({ storage: st, config: CFG }), 'pairCapture ships on');
setMoveFlag('pairCapture', false, st); ok(!DP.pairedOffered({ storage: st, config: CFG }), 'switched off on this phone: not offered');
setMoveFlag('pairCapture', true, st);
ok(DP.pairedOffered({ storage: st, config: CFG }), 'on with switch, endpoint and key');
ok(!DP.pairedOffered({ storage: st, config: CFG, key: '' }), 'no key → not offered');

// Timing summary from the phone's own sync check
const good = pairSync({ timestampsMs: ts(30), view: 'side', clockOffsetMs: 12 }, { timestampsMs: ts(30), view: 'front' }, { calib: { ok: true, reprojPx: 1 } });
const t = DP.timingSummary(good);
ok(Math.abs(t.fpsA - 30) < 0.5 && Math.abs(t.fpsB - 30) < 0.5 && t.offsetKnown && t.syncFrames === 0 && t.droppedA === 0, 'timing summary from pairSync');
const loose = DP.timingSummary(good, { syncMs: 70 });
ok(loose.syncFrames > 2, 'a 70 ms sync is more than two frames at 30 fps');
const noOffset = DP.timingSummary(pairSync({ timestampsMs: ts(30), view: 'side' }, { timestampsMs: ts(30), view: 'front' }));
ok(noOffset.offsetKnown === false && noOffset.syncFrames === null, 'no clock offset → offsetKnown false');

// Pairing code request (mock server)
const calls = [];
const fetchOk = async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, json: async () => ({ code: 'pc1.pa-abc123.999.sig', expiresInS: 600 }) }; };
const r = await DP.requestPairCode(asm, { config: CFG, key: 'test-key', fetchFn: fetchOk });
ok(r.code.startsWith('pc1.') && calls[0].url === 'https://example.invalid/pairing', 'pairing code from POST /pairing');
ok(JSON.parse(calls[0].init.body).athleteId === 'ath_007' && calls[0].init.headers['x-shred-key'] === 'test-key', 'binds athlete, sends key');
const fetch503 = async () => ({ ok: false, status: 503, json: async () => ({ detail: 'x' }) });
let msg = ''; try { await DP.requestPairCode(asm, { config: CFG, key: 'k', fetchFn: fetch503 }); } catch (e) { msg = e.message; }
ok(/isn’t set up/.test(msg), 'no server secret → plain message, nothing sent');
msg = ''; try { await DP.requestPairCode({ id: 'x' }, { config: CFG, fetchFn: fetchOk }); } catch (e) { msg = e.message; }
ok(/missing/.test(msg), 'no athlete → refused before any network call');

// Job body
const videos = [{ uploadId: 'u2', role: 'front', view: 'front' }, { uploadId: 'u1', role: 'side', view: 'side' }];
const body = DP.pairedJobRequest({ assessment: asm, code: r.code, videos, sync: good, consent });
ok(body.uploads[0].id === 'u1' && body.pairing.views.join() === 'side,front', 'side first, views in the same order');
ok(body.pairing.assessmentId === asm.id && body.pairing.athleteId === 'ath_007' && body.pairing.code === r.code, 'pairing block');
ok(body.consent === consent && body.preset === 'squat', 'normal Deep job fields kept');
let threw = false; try { DP.pairedJobRequest({ assessment: asm, code: r.code, videos: videos.slice(0, 1), sync: good, consent }); } catch { threw = true; }
ok(threw, 'one video refused');
threw = false; try { DP.pairedJobRequest({ assessment: asm, code: '', videos, sync: good, consent }); } catch { threw = true; }
ok(threw, 'no code refused');
const jobCalls = [];
const id = await DP.startPairedJob({ assessment: asm, code: r.code, videos, sync: good, consent }, { config: CFG, key: 'k', fetchFn: async (u, i) => { jobCalls.push({ u, i }); return { ok: true, status: 202, json: async () => ({ id: 'job1' }) }; } });
ok(id === 'job1' && jobCalls[0].u.endsWith('/jobs') && JSON.parse(jobCalls[0].i.body).pairing, 'paired job posted to /jobs');

// Evidence label shown to the coach (app copy: no "validated"/"accurate")
const NEVER = /\baccura|\bvalidat|\bdiagnos|\btreat|\bcure\b/i;
const shown = DP.pairedEvidence({ pairing: { evidence3d: 'x' } });
ok(shown.show3d && /estimate/.test(shown.label) && !NEVER.test(shown.label), '3D kept → labelled estimate');
const held = DP.pairedEvidence({ pairing: { evidence3d: null }, deep: { withheld3d: 'The two phones’ clocks were lined up less closely than one frame.' } });
ok(!held.show3d && /clocks/.test(held.label), '3D withheld → server reason shown');
ok(DP.pairedEvidence({}) === null, 'unpaired result → no label');

// Cross-language: the server's own check reads the phone's body.
const here = path.dirname(fileURLToPath(import.meta.url)), srv = path.join(here, '..', 'server', 'deep');
const py = (job) => JSON.parse(execFileSync('python3', ['-I', '-B', '-c', `
import json, sys; sys.path.insert(0, ${JSON.stringify(srv)})
from deep import pairing as P
S = "test-secret-not-real-0123456789"
b = json.loads(sys.stdin.read())
b["pairing"]["code"] = P.issue_code(b["pairing"]["assessmentId"], b["pairing"]["athleteId"], 1000, S)
ok, why, rec = P.check_paired_job(b, 1001, S)
print(json.dumps({"ok": ok, "why": why, "rec": rec}))`], { input: JSON.stringify(job), env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }).toString());
let pyOk = true; try { execFileSync('python3', ['--version']); } catch { pyOk = false; }
if (pyOk) {
  const a = py(body);
  ok(a.ok && a.rec.gates.jointAngles3d.allowed && a.rec.evidence3d, 'server accepts the phone body; 3D allowed and labelled');
  const b2 = py(DP.pairedJobRequest({ assessment: asm, code: 'x', videos, sync: good, syncMs: 70, consent }));
  ok(b2.ok && !b2.rec.gates.jointAngles3d.allowed && b2.rec.gates.jointAngles3d.reason === 'sync-loose', 'loose sync on the phone → server withholds 3D');
  const b3 = py(DP.pairedJobRequest({ assessment: asm, code: 'x', videos, sync: pairSync({ timestampsMs: ts(30), view: 'side' }, { timestampsMs: ts(30), view: 'front' }), consent }));
  ok(b3.ok && b3.rec.gates.jointAngles3d.reason === 'offset-unknown' && b3.rec.gates.sideBySide.allowed, 'no clock offset → side-by-side only');
} else console.log('skip: python3 not found (cross-language checks)');

if (fail) { console.log(`deep-pair: ${fail} of ${n} failed`); process.exit(1); }
console.log(`deep-pair: ${n} checks passed`);
