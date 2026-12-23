// The honest comparison guard (js/skin-compare.js), master brief 23 Dec 2026, section 08 C, journey 10.
// Run: TZ=Asia/Dubai node tests/skin-compare.test.mjs
import * as C from '../js/skin-compare.js';
import * as SC from '../js/scalp.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 400)}`}`); };
const at = (d, h = 12) => new Date(2026, 10, d, h, 0, 0).getTime(); // local time, so the same-day rule is tested in each time zone
const NO = { harsh: false, motion: false, covering: false, filter: false, wet: false };
const scalp = (o = {}) => ({ kind: 'scalp', view: 'crown', light: 120, quality: 'ok', lens: 'back', device: 'phone-a', at: at(1), ...o, flags: { ...NO, ...(o.flags || {}) } });
const has = (r, text) => r.reasons.includes(text);

// --- A compatible repeat may be compared.
const good = C.comparable(scalp(), scalp({ at: at(29), light: 128 }));
ok('compatible repeat: ok, no reasons, nothing unknown', good.ok && !good.reasons.length && !good.unknown.length && !good.sameDay, good);

// --- Journey 10: harsh light, a scalp covering, motion or low quality never give a comparison.
const harsh = C.comparable(scalp(), scalp({ at: at(29), flags: { harsh: true } }));
ok('harsh light: blocked with a plain reason', !harsh.ok && has(harsh, C.REASONS.harsh), harsh);
const cover = C.comparable(scalp(), scalp({ at: at(29), flags: { covering: true } }));
ok('scalp covering: blocked', !cover.ok && has(cover, C.REASONS.covering), cover);
const motion = C.comparable(scalp({ flags: { motion: true } }), scalp({ at: at(29) }));
ok('motion: blocked', !motion.ok && has(motion, C.REASONS.motion), motion);
const lowq = C.comparable(scalp(), scalp({ at: at(29), quality: 'poor' }));
ok('low quality: blocked', !lowq.ok && has(lowq, C.REASONS.quality), lowq);
ok('different light level: blocked', !C.comparable(scalp(), scalp({ at: at(29), light: 200 })).ok);

// --- An improved camera is not improved skin.
const cam = C.comparable(scalp(), scalp({ at: at(29), device: 'phone-b' }));
ok('improved camera (new phone): blocked', !cam.ok && has(cam, C.REASONS.device), cam);
const lens = C.comparable(scalp({ lens: 'front' }), scalp({ at: at(29), lens: 'back' }));
ok('front against back camera: blocked', !lens.ok && has(lens, C.REASONS.lens), lens);

// --- Views, make-up, filters, wet against dry.
ok('different views: blocked', has(C.comparable(scalp(), scalp({ view: 'parting' })), C.REASONS.view));
ok('a filter in either photo: blocked', has(C.comparable(scalp({ flags: { filter: true } }), scalp()), C.REASONS.filter));
ok('wet against dry hair: blocked', has(C.comparable(scalp({ flags: { wet: true } }), scalp({ flags: { wet: false } })), C.REASONS.wet));
ok('wet both times: not blocked by that', C.comparable(scalp({ flags: { wet: true } }), scalp({ at: at(29), flags: { wet: true } })).ok);
const face = (o = {}) => ({ kind: 'face', view: 'face-front', light: { L: 60, side: 0, warm: 0 }, quality: 'ok', lens: 'front', device: 'p', at: at(1), ...o, flags: { ...NO, makeup: false, ...(o.flags || {}) } });
ok('make-up in one photo only: blocked', has(C.comparable(face(), face({ flags: { makeup: true } })), C.REASONS.makeup));
ok('face in similar light: ok', C.comparable(face(), face({ at: at(20), light: { L: 63, side: 1, warm: 1 } })).ok);
ok('face in different light: blocked', has(C.comparable(face(), face({ light: { L: 30, side: 0, warm: 0 } })), C.REASONS.light));
ok('a face photo against a scalp photo: blocked', has(C.comparable(face(), scalp()), C.REASONS.kind));

// --- Same-day retake: allowed, and said to be a check of the photo.
const sd = C.comparable(scalp({ at: at(5, 9) }), scalp({ at: at(5, 21) }));
ok('same-day retake: comparable, flagged, with the note', sd.ok && sd.sameDay && sd.note === C.SAME_DAY_NOTE, sd);
ok('next day is not the same day', !C.comparable(scalp({ at: at(5, 23) }), scalp({ at: at(6, 1) })).sameDay);
ok('a blocked same-day pair shows no note', C.comparable(scalp({ at: at(5, 9) }), scalp({ at: at(5, 21), flags: { covering: true } })).note === '');

// --- Missing is unknown, never "same".
const noView = C.comparable(scalp({ view: null }), scalp({ view: null }));
ok('two photos with no recorded view are NOT the same view', !noView.ok && has(noView, C.REASONS.viewUnknown), noView);
ok('no recorded light: blocked', has(C.comparable(scalp({ light: null }), scalp()), C.REASONS.lightUnknown));
const old = C.comparable(scalp({ lens: null, device: null, flags: { covering: null, filter: null, wet: null } }), scalp({ at: at(29) }));
ok('camera, phone and covering not recorded: listed as unknown, not called the same', old.unknown.length >= 4 && old.unknown.some(u => /camera/.test(u)) && old.unknown.some(u => /phone/.test(u)), old);
ok('an older record without those fields can still be compared (they were never stored)', old.ok);
ok('one missing photo: blocked', !C.comparable(scalp(), null).ok && C.comparable(null, null).reasons[0] === C.REASONS.need);

// --- The app's own saved records.
const scan = (o = {}) => ({ id: 's1', at: at(1), view: 'crown', light: { mean: 120, top: 200, crushed: 0, clipped: 0 }, cast: 1, sharp: 0.2, wash: 2, partSide: null, ...o });
const fs = C.fromScalp(scan());
ok('fromScalp: view and light kept; lens and phone unknown on an old scan', fs.view === 'crown' && fs.light === 120 && fs.lens === null && fs.device === null && fs.flags.wet === null, fs);
ok('fromScalp: a new scan keeps its lens', C.fromScalp(scan({ lens: 'back' })).lens === 'back');
ok('two saved scans of one view in the same light compare', C.comparable(C.fromScalp(scan()), C.fromScalp(scan({ id: 's2', at: at(29) }))).ok);
ok('saved scans, front then back camera: blocked', !C.comparable(C.fromScalp(scan({ lens: 'front' })), C.fromScalp(scan({ id: 's2', at: at(29), lens: 'back' }))).ok);
const chk = (o = {}) => ({ id: 1, at: at(1), light: { L: 60, side: 0, warm: 0 }, lightOk: true, quality: 'ok', zones: {}, ...o });
ok('fromFace: one guided view; a failed legacy check is poor', C.fromFace(chk()).view === 'face-front' && C.fromFace(chk({ lightOk: false })).quality === 'poor' && C.fromFace(chk({ quality: 'poor' })).quality === 'poor');
ok('a legacy poor face check is never compared', !C.comparable(C.fromFace(chk({ lightOk: false })), C.fromFace(chk({ at: at(9) }))).ok);
ok('fromHair: no view was stored, so hair photos are not called the same view', !C.comparable(C.fromHair({ id: 'h1', at: at(1), light: 100 }), C.fromHair({ id: 'h2', at: at(29), light: 100 })).ok);

// --- Joined with the scalp module's own rule (wash day, parting, colour of the light).
const a = scan(), b = scan({ id: 's2', at: at(29), wash: 9 });
const m = C.merge(SC.comparable(a, b), C.comparable(C.fromScalp(a), C.fromScalp(b)));
ok('merge keeps the scalp module\'s own reason (wash day)', !m.ok && m.reasons.some(x => /wash days/.test(x)), m);
const v = C.merge(SC.comparable(a, scan({ view: 'parting' })), C.comparable(C.fromScalp(a), C.fromScalp(scan({ view: 'parting' }))));
ok('merge says a different view once', v.reasons.filter(x => /different views/.test(x)).length === 1, v);
ok('merge is ok only when both are', C.merge({ ok: true, reasons: [] }, good).ok && !C.merge({ ok: true, reasons: [] }, cam).ok && !C.merge({ ok: false, reasons: ['x'] }, good).ok);

// --- Face "since your first check": no trend when the pair is not fair.
const ss = { base: chk({ lens: 'back' }), cur: chk({ id: 2, at: at(20), lens: 'front' }), rows: [{ id: 'redness', word: 'less visible' }], series: [{}], fairLight: true, note: 'x' };
const fsn = C.fairSince(ss);
ok('fairSince: a lens change removes the rows and the lines', fsn.rows.length === 0 && fsn.series.length === 0 && fsn.fairLight === false && fsn.unfair.includes(C.REASONS.lens), fsn);
ok('fairSince: a fair pair is returned unchanged', C.fairSince({ ...ss, base: chk(), cur: chk({ id: 2, at: at(20) }) }).rows.length === 1 && C.fairSince(null) === null);

// --- What the screen shows: the fixed title, the reasons, Retake and Pick another, never a trend word.
const html = C.blockedHTML(cam.reasons, { id: 'spCmpBlocked', retake: 'data-spretake', pick: 'data-sppick' });
ok('blocked block: title, reason, two buttons', html.includes('These two photos can&#39;t be compared fairly') && html.includes('different phones') && /data-spretake>Retake</.test(html) && /data-sppick>Pick another</.test(html), html);
ok('blocked block: no trend words', !/less visible|more visible|improv|better skin|worse/i.test(html));
ok('title is the exact required sentence', C.TITLE === "These two photos can't be compared fairly");

console.log(fail ? `skin-compare: ${fail} of ${pass + fail} FAILED` : `skin-compare: all ${pass} pass`);
process.exit(fail ? 1 : 0);
