// Live face and scalp scanners (27 Dec 2026): the rules behind the pictures. Drawn data only, no real person.
// Covers: the same mark reads the same on light and deep skin or is not shown at all; coloured and mixed light; nothing
// is lit that was not read; areas to work on; an unsaved scan never reaches another person; scalp cues, stops and words.
// Run: TZ=Asia/Dubai node tests/livescan.test.mjs
import fs from 'fs';
import * as K from '../js/skincheck.js';
import * as SC from '../js/skinscan.js';
import * as S from '../js/scalp.js';
import * as SL from '../js/scalplive.js';
import { WHERE, BADGE, SPEC } from '../js/skinlayers.js';
import { faceImage, faceLandmarks, disc } from './fixtures/skinface.mjs';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); };
// Google's Monk Skin Tone scale, ten swatches, light to deep (skintone.google).
const MONK = [[246, 237, 228], [243, 231, 219], [247, 234, 208], [234, 218, 186], [215, 189, 150], [160, 126, 86], [130, 92, 67], [96, 65, 52], [58, 49, 42], [41, 36, 32]];
const W = 240, H = 320, lm = faceLandmarks(W, H);

/* 1. Tones. Eight equal dark spots, each 60% as bright as the skin round them, on every tone. */
const spotty = skin => faceImage({ w: W, h: H, skin, noise: 1.2, paint: set => { for (const [x, y] of [[80, 165], [84, 176], [92, 182], [88, 190], [150, 165], [156, 176], [148, 182], [152, 190]]) disc(set, x, y, 2.6, skin.map(v => v * 0.6)); } });
const byTone = MONK.map(t => K.analyseFace(spotty(t), lm, { maps: true })), cheek = r => { const v = ['cheekL', 'cheekR'].map(z => r.zones[z]?.scores?.spots).filter(Number.isFinite); return v.length ? Math.max(...v) : null; }; // 1 Jan 2027, deliberate change: dark spots and uneven tone are not shown to anyone (js/skinheld.js); the measuring itself is still checked
const shown = byTone.map(cheek).filter(v => v != null);
ok('spots: read on at least eight of the ten tones in even light', shown.length >= 8, byTone.map(cheek));
ok('spots: the same marks read alike on every tone where they are shown', Math.max(...shown) - Math.min(...shown) <= 12, byTone.map(cheek));
const plain = MONK.map(t => K.analyseFace(faceImage({ w: W, h: H, skin: t, noise: 1.2 }), lm, { maps: true }));
ok('plain skin: no tone gets an area to work on', plain.every(r => !SC.workAreas(r.zones).length), plain.map(r => SC.workAreas(r.zones).map(a => `${a.sign} ${a.value}`)));
ok('texture and redness are withheld, not guessed, where the picture is too dark for them', ['texture', 'redness'].every(s => plain[9].zones.cheekL.scores[s] == null && SC.unreadViews(plain[9].zones).some(v => v.id === s)));

/* 2. Nothing lit that was not read; the lit pictures are the size of the reading. */
for (const [i, r] of byTone.entries()) for (const v of SC.VIEWS) if (!Object.values(r.zones).some(z => z.scores[v.id] != null) && r.maps.layers[v.id].some(x => x)) ok(`tone ${i + 1}: ${v.id} is lit though it was not read`, false);
ok('a view that was not read is never lit', true);
ok('a view that was read has pixels only inside the measured zones', byTone.every(r => SC.VIEWS.every(v => r.maps.layers[v.id].every((x, i) => !x || r.maps.zoneOf[i] >= 0 || v.id === 'spots'))));
ok('dark spots are lit as spots and not a second time as texture', byTone.every(r => r.maps.layers.spots.every((x, i) => !x || !r.maps.layers.texture[i])));

/* 3. Light. */
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }, enc = v => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055);
const lit = (skin, t) => K.lightCheck(K.lightStats(faceImage({ w: W, h: H, skin: skin.map((v, i) => enc(Math.min(1, lin(v) * t[i]))) }), lm)), first = r => r.issues[0]?.id || 'ok';
ok('daylight passes on Monk 1 to 9', MONK.slice(0, 9).every(t => first(lit(t, [1, 1, 1])) === 'ok'), MONK.map(t => first(lit(t, [1, 1, 1]))));
ok('an ordinary warm bulb is not called coloured on any tone', MONK.every(t => first(lit(t, [1.15, 1, 0.72])) !== 'coloured'));
ok('red and purple light are refused on every tone', [[1.3, 0.5, 0.5], [1.1, 0.5, 1.2]].every(l => MONK.every(t => first(lit(t, l)) !== 'ok')));
ok('green light is refused on at least nine of ten tones (Monk 8 is a known gap)', MONK.filter(t => first(lit(t, [0.6, 1.1, 0.6])) !== 'ok').length >= 9);
ok('strong blue light is refused on at least eight of ten tones (Monk 6 and 7 are a known gap)', MONK.filter(t => first(lit(t, [0.55, 0.8, 1.3])) !== 'ok').length >= 8);
const mixed = MONK.map(t => { const im = faceImage({ w: W, h: H, skin: t }); for (let y = 0; y < H; y++) for (let x = W / 2; x < W; x++) { const i = (y * W + x) * 4; [1.15, 1, 0.6].forEach((m, k) => { im.data[i + k] = enc(Math.min(1, lin(im.data[i + k]) * m)); }); } return first(K.lightCheck(K.lightStats(im, lm))); });
ok('two kinds of light are refused on every tone', mixed.every(x => x !== 'ok'), mixed);
ok('an old saved check without the new light figures still reads as it did', !K.lightCheck({ L: 60, clipped: 0, crushed: 0, side: 0, warm: 15 }).issues.some(i => ['coloured', 'mixed'].includes(i.id)));

/* 4. Areas to work on. */
const z = o => ({ scores: { redness: 0, spots: 0, shine: 0, texture: 0, ...o }, counts: {} });
const zones = { forehead: z({ shine: 80 }), nose: z({ shine: 60 }), cheekL: z({ redness: 40 }), cheekR: z({ redness: 55, spots: 30 }), chin: z({ texture: 27 }), underEyeL: z({}), underEyeR: z({}) };
const areas = SC.workAreas(zones);
// 1 Jan 2027, deliberate change: dark spots and uneven tone are not shown to anyone (js/skinheld.js), so the third area is texture on the chin.
ok('areas: at most three, strongest first, one per sign, where it shows most, and never dark spots', areas.map(a => `${a.sign}@${a.group}`).join() === 'shine@forehead,redness@cheeks,texture@chin', areas);
ok('areas: a plain word, never a number, in the text', areas.every(a => /^(A lot|Some|A little)$/.test(a.word)));
ok('areas: a sign that was not read is left out', !SC.workAreas({ forehead: { scores: { shine: null } } }).length);

/* 5. An unsaved scan: numbers in memory, for this person only. */
const me = { ownerUid: 'a' }, check = { at: Date.now(), zones };
SC.holdScan(me, check);
ok('held scan: this person can use it for today\'s routine', SC.heldScan(me) === check);
ok('held scan: another person never sees it', SC.heldScan({ ownerUid: 'a' }) === null && (me.ownerUid = 'b', SC.heldScan(me) === null));
me.ownerUid = 'a'; SC.holdScan(me, { ...check, at: Date.now() - 13 * 3600e3 }); ok('held scan: gone after twelve hours', SC.heldScan(me) === null);
SC.holdScan(null); ok('held scan: cleared on discard', SC.heldScan(me) === null);

/* 6. Scalp: cues, head in the picture, blur, outline. */
const AW = 240, AH = 320, rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const pic = f => { const d = new Uint8ClampedArray(AW * AH * 4); for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { const c = f(x, y), i = (y * AW + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } return d; };
const r1 = rnd(5), skin = [205, 160, 135], hair = () => { const k = 0.6 + r1() * 1.6; return [38 * k, 28 * k, 24 * k]; };
const parting = pic(x => (Math.abs(x - 120) < 12 ? skin : hair())), hairline = pic((x, y) => (y > 165 ? skin.map(v => v + r1() * 6) : hair())), ceiling = pic(() => { const v = 210 + r1() * 20; return [v, v, v]; });
ok('head: a parting and a hairline count, a white ceiling never does', SL.headHere(parting, AW, AH, 'parting') && SL.headHere(hairline, AW, AH, 'front') && !SL.headHere(ceiling, AW, AH, 'front') && !SL.headHere(ceiling, AW, AH, 'crown') && !SL.headHere(ceiling, AW, AH, 'crown', 'lighter'));
const q = SL.judge(hairline, AW, AH, 'front', 'darker');
ok('a sharp hairline picture is not called blurred', q.ok, q);
const box = (d, n) => { let a = d; for (let t = 0; t < n; t++) { const b = new Uint8ClampedArray(a); for (let y = 2; y < AH - 2; y++) for (let x = 2; x < AW - 2; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) s += a[((y + j) * AW + x + i) * 4 + c]; b[(y * AW + x) * 4 + c] = s / 25; } a = b; } return a; };
ok('a blurred hairline picture still is', [3].every(n => !SL.judge(box(hairline, n), AW, AH, 'front', 'darker').ok), [0, 1, 3].map(n => SL.hairSharp(box(hairline, n), AW, AH)));
const blackHair = pic(x => { const k = r1() * 14; return Math.abs(x - 120) < 14 ? skin.map(v => v + r1() * 6) : [k + (r1() < 0.06 ? 40 : 0), k, k]; }), dim = blackHair.map((v, i) => (i % 4 === 3 ? 255 : v * 0.25));
const isDark = d => SL.judge(d, AW, AH, 'parting', 'darker').issues.some(i => i.id === 'dark');
ok('very black hair in good light is not called a dark room; the same picture in a dark room is', !isDark(blackHair) && isDark(dim) && S.quality(blackHair, AW, AH, null, { view: 'parting', tone: 'darker' }).issues.some(i => i.id === 'dark'));
const good = { ok: true, issues: [] }, stop = id => ({ ok: false, issues: [{ id, stop: true }] });
ok('cues: light first, then place, then stillness', SL.cue({ q: stop('dark'), here: false, move: 99 }).id === 'dark' && SL.cue({ q: stop('blur'), here: false, move: 99 }).id === 'lost' && SL.cue({ q: stop('framing'), here: true, move: 99 }).id === 'framing' && SL.cue({ q: good, here: true, move: 99 }).id === 'move' && SL.cue({ q: good, here: true, move: 1 }).ready);
ok('cues: only "Good" ever leads to a picture', Object.keys(SL.CUES).filter(id => id === 'good').length === 1 && !SL.cue({ q: stop('blur'), here: true, move: 1 }).ready);
ok('voice: not chattering, repeats when stuck', SL.speakNow('dark', null, 0) && !SL.speakNow('move', { id: 'dark', at: 0 }, 1000) && SL.speakNow('move', { id: 'dark', at: 0 }, 3000) && !SL.speakNow('dark', { id: 'dark', at: 0 }, 3000) && SL.speakNow('dark', { id: 'dark', at: 0 }, 8000));
const m = SL.scalpMask(parting, AW, AH, 'parting', 'darker'), wide = m.rows?.map(([, a, b]) => b - a).sort((a, b) => a - b)[m.rows.length >> 1];
ok('outline: follows the drawn parting (23 of 120 pixels wide)', !m.why && Math.abs(wide - 23) <= 2, { wide, why: m.why });
ok('outline: none on the hairline, none when hair and scalp look alike', !!SL.scalpMask(hairline, AW, AH, 'front', 'darker').why && !!SL.scalpMask(parting, AW, AH, 'parting', 'same').why);
ok('five stops, every one with words for alone and for a helper', SL.STEPS.length === 5 && SL.STEPS.every(s => S.viewById(s.view) && s.alone && s.helper && s.alone.split(' ').length <= 14));

/* 7. Scalp: what is said. */
const shot = (w, fl = 0, sh = 0) => ({ view: 'parting', est: { width: w }, skin: { flakes: fl, shine: sh, why: null } });
const was = { measures: { width: 10 } }, part = (w, b) => SL.found([shot(w)], () => b).find(a => a.id === 'parting');
ok('parting: first scan gives no size at all', part(10, null).word === 'Compare next month' && part(10, null).value === null);
ok('parting: later scans say same, wider or narrower, in words', part(10.5, was).word === 'Same' && part(14, was).word === 'Looks wider' && part(6, was).word === 'Looks narrower');
ok('specks and shine: only when seen', !SL.found([shot(10)]).some(a => a.value != null) && SL.found([shot(10, 4, 8)]).filter(a => a.value != null).length === 2);
ok('scalp skin that was not read gives no area', !SL.found([{ view: 'crown', est: {}, skin: { why: 'far' } }]).length);
const plan = SL.routine(S.scalpPlan({ ratings: {}, skin: { flakes: 9, shine: 9 } }, { concerns: ['shedding'], other: ['patches'] }, {}));
ok('hair routine: up to four steps each, and doctor lines carried through', plan.wash.length <= 4 && plan.daily.length <= 4 && plan.wash.length && plan.daily.length && plan.doctor.some(t => /patch/i.test(t)));
ok('hair routine: a picture alone never adds a shampoo for flakes', !plan.wash.some(c => c.id === 'flakes'));

/* 8. The illustration, and the words. */
ok('every view has its layer, and the drawing always carries its badge', SC.VIEWS.every(v => WHERE[v.id]) && Object.values(WHERE).every(w => SPEC[w.kind]) && BADGE === 'Illustration' && fs.readFileSync(new URL('../js/skinlayers.js', import.meta.url), 'utf8').match(/sl-badge/g).length >= 2);
const code = f => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
const banned = /\b(accurate|validated|diagnos\w*|treat(s|ed|ing|ment)?|cures?|unlock|elevate|damaged|regrow\w*|baldness|alopecia|dandruff|follicle count|grade)\b/i;
for (const f of ['skinfx', 'scalplive', 'scalplive-ui']) { const hit = code(f).match(banned); ok(`js/${f}.js: none of the words we never use`, !hit, hit?.[0]); }
ok('nothing here sends anything anywhere', ['skinfx', 'skinlayers', 'skinlayers-worker', 'scalplive', 'scalplive-ui', 'skincheck-ui'].every(f => !/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(code(f))));
console.log(`\nlivescan: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
