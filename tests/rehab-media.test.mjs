// The picture spot in the rehab session (js/rehab-media.js, 29 Dec 2026). A clip plays only once a physio has checked it;
// until then the drawing shows; neither shows when the plan changes how the exercise is done.
// Run: node tests/rehab-media.test.mjs
import fs from 'node:fs';
import { REHAB_CLIPS, clipFor, plainDose, mediaFor, mediaHtml, startClip } from '../js/rehab-media.js';
import { stepsOf } from '../js/rehab-session.js';
import { resolveRows } from '../js/ir-prescription.js';
import { CONDITIONS, phaseExercises } from '../js/rehab.js';
import { MEDIA } from '../js/cloud-config.js';
import { LIB } from '../js/library.js';

let fails = 0, n = 0; const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && d ? '  — ' + d : ''}`); };
const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const step = (id, dose, changes = []) => stepsOf(resolveRows([[id, dose]], { lib: LIB, changes }))[0];
const base = 'https://media.example/rehab/', clips = { gluteBridge: { file: 'glute-bridge', checked: '2026-01-02' }, quadSet: { file: 'quad-set' } };
const get = (id, dose, o = {}) => mediaFor(step(id, dose, o.changes), { lib: LIB, clips, base, ...o });

// Which one shows.
check('a checked clip plays', get('gluteBridge', '3×10')?.video === 'https://media.example/rehab/glute-bridge.mp4');
check('a clip no physio has checked never plays', clipFor('quadSet', { clips, base }) === null && get('quadSet', '3×10') === null);
check('a date that is not a date is not a check', clipFor('x', { clips: { x: { file: 'x', checked: true } }, base }) === null && clipFor('x', { clips: { x: { file: 'x', checked: 'soon' } }, base }) === null);
check('no address: no clip, the drawing shows', get('gluteBridge', '3×10', { base: '' })?.video === null && get('gluteBridge', '3×10', { base: '' }).pics.length === 2);
check('only a secure address or the app\'s own folder', clipFor('gluteBridge', { clips, base: 'http://media.example' }) === null && clipFor('gluteBridge', { clips, base: 'media/rehab' }) === 'media/rehab/glute-bridge.mp4');
check('no clip and no drawing: nothing', get('chinTuck', '2×10') === null);
check('the gym clips are not used in rehab: a drawing instead', get('gobletSquat', '3×10')?.video === null && get('gobletSquat', '3×10').pics.length === 2);

// A plan that changes the exercise shows neither.
for (const d of ['3×10', '3×10 each side', '3×12 slow', '3×8 heavy, slow', '2×20 s each leg', '3×12 slow, light', '3×10 each', '10–20 min', '3×10 steps each way', '3×30 s', '2×6 each side, 5 s hold']) check(`plain: "${d}"`, plainDose(d));
for (const d of ['2×10, small range', '3×10 to 70°', '3×10 to 70–90°', '3×12, from knee bent at 90° to about 45° only', '3×10 to a chair', '5×30 s shallow', '5×30 s at a pain-free depth', '3×10, low step',
  '3×8, part range then full', '3×10, on fists or push-up bars first', '3×15 two legs, on flat ground', '3×10, only if allowed', '3×10, within your precautions', '3×10 · use a higher seat', 'some new wording']) check(`changed: "${d}"`, !plainDose(d));
check('a changed exercise shows no clip and no drawing', get('gluteBridge', '2×10, small range') === null && get('legPress', '3×10 to 70°') === null);
check('a range rule\'s note or swap shows neither, whatever its words', get('gluteBridge', '3×10', { changes: [{ kind: 'note', from: 'gluteBridge', note: 'x' }] }) === null && get('gluteBridge', '3×10', { changes: [{ kind: 'swap', from: 'y', to: 'gluteBridge' }] }) === null);
let shown = 0, wrong = [];
for (const c of CONDITIONS) c.phases.forEach((_, i) => { for (const [id, d] of phaseExercises(c, i, { phase: i })) { const m = mediaFor(step(id, d), { lib: LIB }); if (m) { shown++; if (/°|range|depth|shallow|only|low step|chair|allowed|precaution|flat|fists/i.test(d)) wrong.push(`${id} ${d}`); } } });
check(`every programme: no drawing beside a limited dose (${shown} rows show one)`, shown > 100 && !wrong.length, wrong.join('; '));

// The real list.
check('every listed clip is a rehab exercise with a plain file name', Object.entries(REHAB_CLIPS).every(([id, c]) => LIB[id] && /^[a-z0-9-]+$/.test(c.file)));
check('nothing is listed yet and no address is set: none filmed', !Object.keys(REHAB_CLIPS).length && MEDIA.rehabVideos === '');
check('every drawing file is in the app', CONDITIONS.every(c => c.phases.every(p => p.exercises.every(([id]) => (LIB[id].img || []).every(f => fs.existsSync(new URL(`../${f}`, import.meta.url)))))));

// The markup.
const v = mediaHtml(get('gluteBridge', '3×10'), 'A "b" <c>', { esc }), p = mediaHtml(get('gluteBridge', '3×10', { base: '' }), 'Glute Bridge', { esc });
check('the clip is silent, loops and stays in the page', ['muted', 'loop', 'playsinline', 'glute-bridge.mp4'].every(x => v.includes(x)) && !/autoplay/.test(v));
check('names are escaped', !v.includes('<c>') && v.includes('A &quot;b&quot; &lt;c&gt;'));
check('drawings carry the name for a screen reader, once', (p.match(/<img/g) || []).length === 2 && p.includes('alt="Glute Bridge"') && p.includes('alt=""'));
check('nothing to show: no empty box', mediaHtml(null, 'x', { esc }) === '');

// Playing it.
const fake = (play = () => Promise.resolve()) => { const on = {}, el = { controls: false, muted: false, paused: true, played: 0, removed: false, outerHTML: null, addEventListener: (k, f) => { on[k] = f; }, play() { this.played++; this.paused = false; return play(); }, pause() { this.paused = true; } }; return { el, on, box: { querySelector: () => el } }; };
let f = fake(); startClip(f.box, { reduce: false }); check('plays by itself, silent', f.el.played === 1 && f.el.muted === true && !f.el.controls);
f.on.click(); check('a tap pauses it', f.el.paused); f.on.click(); check('…and a tap plays it again', !f.el.paused);
f = fake(); startClip(f.box, { reduce: true }); check('"reduce motion": waits, with the play button', f.el.played === 0 && f.el.controls);
f = fake(() => Promise.reject(new Error('low power'))); startClip(f.box, { reduce: false }); await new Promise(r => setTimeout(r)); check('the phone refuses to play by itself: the play button shows', f.el.controls);
f = fake(); startClip(f.box, { reduce: false, fallback: '<img>' }); f.on.error(); check('no signal: the drawing takes its place', f.el.outerHTML === '<img>');
check('no clip: nothing happens', startClip({ querySelector: () => null }, {}) === undefined && startClip(null) === undefined);

// In the session.
const ui = read('js/rehab-session-ui.js');
check('the session draws it, above the count', /mediaHtml\(/.test(ui) && ui.indexOf('${pic}') > 0 && ui.indexOf('${pic}') < ui.indexOf('timedStep ? big('));
check('offline: the file is in the app\'s list', read('sw.js').includes("'js/rehab-media.js'"));
console.log(fails ? `\n${fails} of ${n} failed` : `\nall ${n} passed`); process.exit(fails ? 1 : 0);
