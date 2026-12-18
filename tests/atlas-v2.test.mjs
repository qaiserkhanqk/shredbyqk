// QK Atlas (js/atlas-v2/, supplied package 18 Dec 2026, staging only). Checks the gate, the data the viewer may show,
// the screen list, offline packaging and the model files. Browser behaviour: tests/atlas-v2-ui.cjs.
// Run: node tests/atlas-v2.test.mjs
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { atlasOn, PROTO_FLAGS, readProtoFlags } from '../js/proto-flags.js';
import { activity, approvedReport, route, monthly } from '../js/atlas-v2/host.js';
import { fromGLB } from '../js/atlas-v2/reuse.js';

let fails = 0, count = 0;
const ok = (name, cond, detail = '') => { count++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && detail ? '  — ' + detail : ''}`); };
const mem = (init = {}) => { const m = { ...init }; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; };
const ROOT = new URL('..', import.meta.url).pathname;

// --- Gate: off by default; ?atlas=1 for one tab; the atlasV2 switch for the native app.
// 18 Dec 2026, deliberate change: QK switched every feature on and confirmed the Atlas licences. Was: off by default.
ok('atlasV2 switch exists and is ON by default', PROTO_FLAGS.atlasV2?.default === true && readProtoFlags(mem()).atlasV2 === true);
ok('on with no URL and no switch set (the default)', atlasOn({ search: '' }, mem(), mem()) === true);
ok('other query parameters do not change it', atlasOn({ search: '?tab=food&demo' }, mem(), mem()) === true);
ok('switched off on this phone: off', atlasOn({ search: '' }, mem({ shred_proto_flags_v1: JSON.stringify({ atlasV2: false }) }), mem()) === false);
const tab = mem();
ok('?atlas=1 turns it on', atlasOn({ search: '?tab=train&atlas=1' }, mem(), tab) === true);
ok('it stays on for this tab after the address bar is cleaned', atlasOn({ search: '' }, mem(), tab) === true);
ok('?atlas=0 turns it off for this tab, even with the default on, and the tab remembers', atlasOn({ search: '?atlas=0' }, mem(), tab) === false && atlasOn({ search: '' }, mem(), tab) === false);
ok('the switch turns it on with no URL parameter', atlasOn({ search: '' }, mem({ shred_proto_flags_v1: '{"atlasV2":true}' }), mem()) === true);
ok('blocked storage falls back to the shipped default (on)', atlasOn({ search: '' }, { getItem() { throw new Error('blocked'); } }, { getItem() { throw new Error('blocked'); } }) === true);

// --- activity(): logged sets only; demos, deleted, warm-ups, empty and future records excluded; zero months show nothing.
const now = new Date(2026, 11, 18, 13), s = { at: +now - 10, reps: 2 };
const a = activity({ sessions: [s, { ...s, demo: true }, { ...s, deleted: true }, { ...s, deletedAt: +now }, { ...s, type: 'W' }, { ...s, reps: 0 }, { ...s, at: +now + 100 }, { ...s, at: +new Date(2026, 10, 30) }, { at: +now - 20, reps: 0, secs: 600 }] }, now);
ok('activity counts only eligible sets this month', a.metrics.map(m => m.text).join() === '1,2', JSON.stringify(a.metrics));
ok('activity keeps one bar per day of the month so far', a.days.length === 18 && a.days[17] === 2);
const empty = activity({ sessions: [] }, now);
ok('an empty month shows no bars and no metrics (the viewer shows its empty state)', empty.metrics.length === 0 && empty.days.length === 0);
ok('a missing state is safe', activity(undefined, now).metrics.length === 0);

// --- approvedReport(): only the headline lines the monthly report already shows, from approved departments.
const h = { label: 'Sessions', value: 0, text: '0' };
const rep = approvedReport({ title: 'December', features: [{ id: 'training', headline: h }, { id: 'mind', headline: { ...h, label: 'Average mood' } }, { id: 'bloods', headline: { ...h, label: 'Out of range' } }, { id: 'cycle', headline: h }, { id: 'skin', headline: { ...h, value: null } }] });
ok('report keeps a zero value', rep.metrics.length === 1 && rep.metrics[0].text === '0');
ok('mind, bloods and cycle never reach the 3D viewer', !rep.metrics.some(m => /mood|range/i.test(m.label)));
ok('report title passes through', rep.title === 'December');

// --- route(): one entry per supported screen, none elsewhere, no duplicates on re-render.
const node = () => ({ style: {}, dataset: {}, children: [], classList: { contains: c => c === 'on' }, append(el) { this.children.push(el); }, querySelector() { return this.children.find(b => b.dataset.qkAtlas); } });
const targets = {}; globalThis.document = { getElementById: id => targets[id] ??= node(), createElement: node };
const SCREENS = { train: 'Everyday training', perflab: 'Performance Lab', lab: 'Performance Lab (biomechanics lab)', gait: 'Movement tests', combine: 'Biomechanics (Athlete Combine)', rehab: 'Injury rehabilitation', skin: 'Skin health', skincheck: 'Skin check', hair: 'Hair', scalp: 'Scalp', brain: 'Brain health and neuroscience', vitals: 'Cardiovascular (body check)', longevity: 'Longevity', food: 'Nutrition', progress: 'Monthly progress' };
for (const id of Object.keys(SCREENS)) { route(id, () => ({})); route(id, () => ({})); }
ok('every department screen gets exactly one Explore button', Object.keys(SCREENS).every(id => targets[id].children.length === 1), Object.keys(SCREENS).filter(id => targets[id]?.children.length !== 1).join(' '));
route('today', () => ({})); route('workout', () => ({})); route('health', () => ({}));
ok('Home, the live workout and the old Health id get no button', !targets.today?.children.length && !targets.workout?.children.length && !targets.health?.children.length);
monthly({}); monthly({});
ok('the monthly report gets one entry', targets.bxReport.children.length === 1);

// --- Packaging: offline shell, cache bump, models on demand only.
const sw = readFileSync(ROOT + 'sw.js', 'utf8');
ok('the three Atlas modules are in the offline shell', ['host', 'reuse', 'viewer'].every(n => sw.includes(`'js/atlas-v2/${n}.js'`)));
ok('Atlas models are not precached (loaded on demand, cache-first under /models/)', !/models\/atlas-v2/.test(sw));
ok('no .mjs left in js/atlas-v2 (the iOS wrapper may not serve .mjs as JavaScript)', ['host', 'reuse', 'viewer'].every(n => !existsSync(ROOT + `js/atlas-v2/${n}.mjs`)));
const hooks = ['js/app.js', 'js/move-ui.js', 'js/brain-today-ui.js'].map(f => readFileSync(ROOT + f, 'utf8'));
ok('every hook uses the shared gate and the .js module', hooks.every(t => /atlasOn\(\)/.test(t) && t.includes("atlas-v2/host.js") && !t.includes("get('atlas')")));

// --- Model files: present, the sizes supplied, credits kept, and the app's own GLBs still match the adapter's labels.
const SUMS = { 'body.bin': 'dceb0ac55c2f37d160085099691de79dc2c3839a98cc26bc2bbdcbfa5d47c928', 'brain.bin': 'a73f39b6f6e6ce9fbd1bb0436220e8b3f73a8d18e1453e9ac855e66163c02d31', 'deep.bin': 'b953392100f9fb3204fc6f8c31bd4b28309f3948ebb1bba74d63e0b978ba68aa', 'meal.bin': '4be86bc7f722bbe6f192046a6ed5e5bfc5c5834019773c06223c507ad3f263cc', 'tissue.bin': 'f7b6cb96c97154d9489c2b0791ac006df835e884d0023f98aee8eda313ada4d1' };
for (const [f, sum] of Object.entries(SUMS)) ok(`models/atlas-v2/${f} matches the supplied checksum`, createHash('sha256').update(readFileSync(ROOT + 'models/atlas-v2/' + f)).digest('hex') === sum);
ok('credits file kept', /BodyParts3D/.test(readFileSync(ROOT + 'models/atlas-v2/CREDITS.md', 'utf8')) && /nilearn/.test(readFileSync(ROOT + 'models/atlas-v2/CREDITS.md', 'utf8')));
for (const f of Object.keys(SUMS)) { const b = readFileSync(ROOT + 'models/atlas-v2/' + f), n = b.readUInt32LE(0); ok(`${f}: header vertex count fits the file`, 4 + n * 52 < b.length && (b.length - 4 - n * 52) % 4 === 0); }
const viewer = readFileSync(ROOT + 'js/atlas-v2/viewer.js', 'utf8'), pack = JSON.parse(viewer.split('\n')[1].replace(/^const pack=/, '').replace(/;$/, ''));
const glb = n => { const b = readFileSync(ROOT + 'models/' + n + '.glb'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
let movement = null; try { movement = fromGLB(glb('skeleton/skeleton-low'), glb('skeleton/muscles-low'), null, pack.models[0].names); } catch (e) { movement = e; }
ok('the app skeleton and muscle GLBs still match the Movement labels', movement instanceof ArrayBuffer, String(movement));
let heart = null; try { heart = fromGLB(null, null, glb('heart/heart'), pack.models[4].names.map((_, i) => ['muscle', 'artery', 'pulmonary', 'vein', 'coronaryArtery', 'coronaryVein'][i])); } catch (e) { heart = e; }
ok('the app heart GLB still matches the Heart labels', heart instanceof ArrayBuffer, String(heart));

// --- Words a person reads (repo rules: no accuracy, validation, diagnosis or treatment claims; no banned marketing words).
const text = viewer.split('\n').slice(2).join('\n') + readFileSync(ROOT + 'js/atlas-v2/host.js', 'utf8');
const bad = text.match(/\b(accurate(ly)?|validated|diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevat\w*)\b/gi);
ok('no claim words in the viewer text', !bad, bad?.join(' '));
ok('the heart says it does not read your pulse', /does not read your pulse/.test(viewer));
ok('the squat demo says it cannot assess your form', /cannot assess your form/.test(viewer));
ok('photos and videos are local only', /not analysed/.test(viewer) && !/fetch\(|XMLHttpRequest|sendBeacon/.test(viewer));

console.log(`\n${count - fails}/${count} passed`); if (fails) process.exit(1);
