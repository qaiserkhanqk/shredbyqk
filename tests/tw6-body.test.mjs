// Six-month Twin brief, section 3 and case 08 (27 Dec 2026): body photos taken the same way, and the time windows.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../js/photos.js';
import { snapshot, LAB_WINDOWS, compare } from '../js/twin/core.js';
let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const src = f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
t('brightness, and a photo worth taking again', () => { assert.ok(Math.abs(P.brightness([0, 0, 0, 255, 255, 255, 255, 255]) - 127.5) <= 0.5); assert.equal(P.brightness([]), null); assert.equal(P.retake({ light: 20, w: 720, h: 1280 }), 'dark'); assert.equal(P.retake({ light: 240, w: 720, h: 1280 }), 'bright'); assert.equal(P.retake({ light: 120, w: 1280, h: 720 }), 'wide'); assert.equal(P.retake({ light: 120, w: 720, h: 1280 }), ''); assert.equal(P.retake({ light: null, w: 720, h: 1280 }), ''); });
t('two photos say why they are hard to compare; older ones say they were not checked', () => { const a = { light: 120, w: 720, h: 1280 }; assert.deepEqual(P.unlike(a, a), []); assert.deepEqual(P.unlike(a, { ...a, light: 200 }), ['light']); assert.deepEqual(P.unlike(a, { ...a, h: 960 }), ['shape']); assert.deepEqual(P.unlike(a, { at: 1 }), ['unknown']); });
t('photos stay on the phone: no network, no saved state; the working copy is cleared; delete all is checked', () => { const s = src('photos-ui.js'); assert.ok(!/fetch\(|XMLHttp|sendBeacon|\bS\.\w|localStorage/.test(s)); assert.match(s, /revokeObjectURL/); assert.match(s, /c\.width = c\.height = 0/); assert.match(s, /\(await all\(\)\)\.length \?/); });
t('7, 30, 90, 180 and 365 days; a gap is said, never filled in; looking writes nothing', () => {
  assert.deepEqual([...LAB_WINDOWS], [7, 30, 90, 180, 365]); const s = snapshot({ subject: 'u1', day: '2026-12-20', consent: true, rows: [{ subject: 'u1', day: '2026-12-20', key: 'steps', value: 5000, unit: 'steps', source: 'device', protocol: 'x', ok: true }] }), was = JSON.stringify(s);
  for (const w of LAB_WINDOWS) { const c = compare(s, 'steps', w); assert.equal(c.delta, null); assert.ok(c.withheld); } assert.equal(JSON.stringify(s), was);
});
t('the review draws no body score or forecast and never saves a plan', () => { for (const f of ['twin/view.js', 'twin/core.js', 'twin/lab-core.js', 'twin-whatif.js']) assert.ok(!/\bpersist\(|localStorage/.test(src(f)), f); });
console.log(`tw6-body: all ${n} pass`);
