// Twin laboratory brief (QK, 18 Dec 2026): switches, design tokens, the one asset registry, the knee drawing and the
// lab logic (timeline, before/after, muscle map, joined-up week, monthly story, brain regions). Synthetic data only.
// Run: TZ=Asia/Dubai node tests/twin-lab.test.mjs
import { readdirSync, statSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROTO_FLAGS, readProtoFlags, twinLabOn, bodyReviewOn } from '../js/proto-flags.js';
import { LAB, TISSUE, contrast } from '../js/twin/tokens.js';
import { ASSETS, assetFor, usable, forDepartment } from '../js/asset-registry.js';
import { kneeSvg, tibiaPoint, patellaAt, KNEE_LEGEND, KNEE_MAX } from '../js/twin/knee.js';
import { atDate, beforeAfter, timeline, muscleMap, MAP_WORDS, coordinated, story, BRAIN_REGIONS, PCT_OK } from '../js/twin/lab-core.js';
import { snapshot, shift, compare } from '../js/twin/core.js';
import { dailyRow } from '../js/twin/bridge.js';

let n = 0, f = 0; const ok = (m, c, d = '') => { n++; if (!c) { f++; console.log('FAIL', m, d === '' ? '' : JSON.stringify(d).slice(0, 400)); } else console.log('ok  ', m); };
const ROOT = new URL('..', import.meta.url).pathname;
const mem = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const flags = o => mem({ shred_proto_flags_v1: JSON.stringify(o) });

/* ---- Switches ---- */
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app") and confirmed the Atlas licences. Was: off by default / unverified.
ok('L1 the four new switches exist and are on by default', ['twinLab', 'viewerLarge', 'kneeModel', 'homeCalendar'].every(k => PROTO_FLAGS[k]?.default === true) && ['twinLab', 'viewerLarge', 'kneeModel', 'homeCalendar'].every(k => readProtoFlags(mem())[k] === true));
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app") and confirmed the Atlas licences. Was: off by default / unverified.
ok('L2 twinLab needs Review my body on, and stays off for a known under-18', !twinLabOn({}, flags({ twinLab: true, bodyReview: false })) && twinLabOn({}, flags({ twinLab: true, bodyReview: true })) && !twinLabOn({ profile: { age: 16 } }, flags({ twinLab: true, bodyReview: true })));
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app") and confirmed the Atlas licences. Was: off by default / unverified.
// 19 Dec 2026, deliberate change: the atlasV2 switch was retired (QK final brief, "Remove Atlas comprehensively"), so the
// "nothing else off" check now uses switches that still exist. Was: ... && readProtoFlags(...).atlasV2 === true.
ok('L3 turning the lab off turns nothing else off', bodyReviewOn({}, flags({ twinLab: false })) && readProtoFlags(flags({ twinLab: false })).viewerLarge === true && readProtoFlags(flags({ twinLab: false })).kneeModel === true);

/* ---- Design tokens (§3) ---- */
const texts = ['text', 'text2', 'muted', 'emerald', 'lime', 'good', 'warn', 'bad'], surfaces = ['bg', 'surface', 'surface2'];
const low = texts.flatMap(t => surfaces.map(s => [t, s, contrast(LAB[t], LAB[s])])).filter(x => x[2] < 4.5);
ok('L4 every lab text colour passes WCAG AA (4.5:1) on every lab surface', !low.length, low);
ok('L5 text on emerald and lime buttons passes AA', contrast(LAB.onAccent, LAB.emerald) >= 4.5 && contrast(LAB.onAccent, LAB.lime) >= 4.5);
ok('L6 tissue colours are natural, not fluorescent (saturation under 75%)', Object.values(TISSUE).every(({ color }) => { const c = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255), mx = Math.max(...c), mn = Math.min(...c); return mx === 0 || (mx - mn) / mx < 0.75; }));

/* ---- One asset registry (§6) ---- */
const walk = d => readdirSync(d).flatMap(x => { const p = join(d, x); return statSync(p).isDirectory() ? walk(p) : [p]; });
const shipped = walk(join(ROOT, 'models')).map(p => p.slice(ROOT.length)).filter(p => !/\.md$/.test(p) && !/\.sha256$/.test(p));
const listed = ASSETS.flatMap(a => a.files);
const unlisted = shipped.filter(p => !listed.includes(p)), twice = listed.filter((p, i) => listed.indexOf(p) !== i), gone = listed.filter(p => !existsSync(join(ROOT, p)));
ok('L7 every model file the app ships is in the registry exactly once', !unlisted.length && !twice.length, { unlisted, twice });
ok('L8 every registry file exists', !gone.length, gone);
const need = ['id', 'source', 'author', 'licence', 'licenceVerified', 'licenceChecked', 'identifiers', 'kind', 'structures', 'modification', 'review', 'resolution', 'fallback', 'gate', 'usedBy'];
ok('L9 every entry records source, author, licence, changes, review, identifiers, resolution and fallback', ASSETS.every(a => need.every(k => a[k] !== undefined && a[k] !== '')), ASSETS.filter(a => need.some(k => a[k] === undefined || a[k] === '')).map(a => a.id));
ok('L10 nothing is labelled a clinical model (reference or illustration only)', ASSETS.every(a => ['reference', 'illustration'].includes(a.kind)));
const risky = ASSETS.filter(a => !a.licenceVerified || a.review === 'rights');
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app") and confirmed the Atlas licences. Was: off by default / unverified.
ok('L11 an unverified licence is never usable, and sits behind a switch that is off by default (none left: QK confirmed the Atlas rights)', risky.every(a => !usable(a.id) && /\(off\)/.test(a.gate) && PROTO_FLAGS[a.gate.split(' ')[0]]?.default === false), risky.map(a => [a.id, a.gate]));
ok('L12 code-drawn assets point at files that exist', ASSETS.filter(a => a.code).every(a => existsSync(join(ROOT, a.code))));
ok('L13 lookup by path and by department', assetFor('models/heart/heart.glb')?.id === 'heart' && forDepartment('rehab').some(a => a.id === 'knee-drawing') && usable('skeleton'));
ok('L14 the missing-structures record exists and names every gap the brief lists', (() => { const t = readFileSync(join(ROOT, 'docs/anatomy/missing-structures.md'), 'utf8'); return ['External body surface', 'fat', 'Tendons', 'Ligaments', 'nerves', 'Central nervous', 'Circulation', 'Brain regions', 'scalp'].every(w => t.includes(w)); })());

/* ---- Knee drawing (§11) ---- */
ok('L15 straight knee: tibia under the femur; bent 90°: tibia swung back (posterior is left)', Math.abs(tibiaPoint([100, 290], 0)[0] - 100) < 0.01 && tibiaPoint([100, 290], 90)[0] < 0);
ok('L16 kneecap slides down its groove as the knee bends', patellaAt(90)[1] > patellaAt(0)[1] && patellaAt(KNEE_MAX)[1] > patellaAt(90)[1]);
ok('L17 the bend is clamped to 0-140 and stated in words', kneeSvg(400).includes('bent 140 degrees') && kneeSvg(-5).includes('bent 0 degrees') && kneeSvg(30).includes('not your knee'));
ok('L18 every colour in the drawing is in the legend', (() => { const svg = kneeSvg(60), used = new Set(svg.match(/#[0-9A-F]{6}/g)), named = new Set(KNEE_LEGEND.map(l => l.color)); return [...used].every(c => named.has(c)); })());
ok('L19 no healing percentage anywhere in the knee text', !/%|heal/i.test(kneeSvg(90) + KNEE_LEGEND.map(l => l.words).join(' ')));

/* ---- Lab logic on synthetic records ---- */
const day = '2026-12-18', subject = 'p', base = { day, subject, consent: true };
const row = (i, val, key = 'steps', src = 'device', m = 'a') => dailyRow(subject, shift(day, -i), key, val, src, m);
const sess = (i, extra = {}) => ({ ...base, day: shift(day, -i), id: 'w' + i, ok: true, sport: 'gym', groups: ['Quads', 'Glutes'], minutes: 45, effort: 6, feel: 'clear', ...extra });
const snap = (rows = [], sessions = []) => snapshot({ ...base, rows, sessions });

const gap = snap([row(0, 7000), row(10, 6000)]);
ok('L20 a date with no reading near it stays empty (never filled in)', atDate(gap, 'steps', shift(day, -5)) === null && atDate(gap, 'steps', day).value === 7000);
const waist = snap([row(100, 92, 'waist', 'manual', 'tape'), row(3, 88, 'waist', 'manual', 'tape')]);
ok('L21 a sparse measure uses the latest reading before the date, and says how old it is', atDate(waist, 'waist', shift(day, -50))?.value === 92 && atDate(waist, 'waist', shift(day, -50)).age === 50);
const ba = beforeAfter(waist, 'waist', shift(day, -100), day);
ok('L22 before/after: absolute change, and a percentage only where it means something', ba.change === -4 && ba.pct === -4 && PCT_OK.includes('waist') && !PCT_OK.includes('mood') && !PCT_OK.includes('a1c'));
const mood = snap([row(20, 2, 'mood', 'manual', 'm'), row(1, 4, 'mood', 'manual', 'm')]);
const bm = beforeAfter(mood, 'mood', shift(day, -20), shift(day, -1));
ok('L23 a 1-5 rating gets no percentage', bm.change === 2 && bm.pct === null);
ok('L24 before/after on one reading says so instead of claiming a change', beforeAfter(waist, 'waist', shift(day, -2), day).why === 'Both dates fall on the same reading.');
const year = snap(Array.from({ length: 400 }, (_, i) => row(i, 6000 + (i < 30 ? 500 : 0))));
const tl = timeline(year, 'steps');
ok('L25 timeline: first reading, latest, then 7, 30, 90, 180 and 365 days', tl.map(r => r.id).join() === 'baseline,today,d7,d30,d90,d180,d365');
ok('L26 365 days against the 365 before: withheld with a reason when the year before is short', !!tl.find(r => r.id === 'd365').withheld && tl.find(r => r.id === 'd30').delta === 500);
ok('L27 sparse measures show first and latest only (no daily windows)', timeline(waist, 'waist').length === 2);
ok('L28 30 and 180 days are allowed in compare; other windows are still refused', compare(year, 'steps', 180).n === 180 && (() => { try { compare(year, 'steps', 45); return false; } catch { return true; } })());

const train = snap([], [sess(1), sess(3, { feel: 'sore', groups: ['Chest'] }), sess(2, { feel: 'pain', groups: ['Back'] }), sess(20, { groups: ['Hamstrings'] })]);
const map = muscleMap(train), g = k => map.find(r => r.group === k);
ok('L29 muscle map: pain, soreness, trained, rested and none are told apart', g('Back').state === 'pain' && g('Chest').state === 'sore' && g('Quads').state === 'trained' && g('Hamstrings').state === 'rested' && g('Calves').state === 'none');
ok('L30 every state has a symbol and words; no percentage or readiness score', Object.values(MAP_WORDS).every(w => w.symbol && w.words && !/%/.test(w.words)) && map.every(r => !('readiness' in r) && !('recovery' in r)));
ok('L31 effort is the reported average, or nothing when not reported', g('Quads').effort === 6 && muscleMap(snap([], [sess(1, { effort: null })])).find(r => r.group === 'Quads').effort === null);
ok('L32 next planned exposure only when the plan names it', g('Quads').next === null && muscleMap(train, { next: k => (k === 'Quads' ? '2026-12-20' : null) }).find(r => r.group === 'Quads').next === '2026-12-20');

const rough = snap([
  ...Array.from({ length: 7 }, (_, i) => row(i, 360, 'sleep', 'device', 'w')), ...Array.from({ length: 7 }, (_, i) => row(i + 7, 450, 'sleep', 'device', 'w')),
  ...Array.from({ length: 7 }, (_, i) => row(i, 2, 'mood', 'manual', 'm')), ...Array.from({ length: 7 }, (_, i) => row(i + 7, 4, 'mood', 'manual', 'm')),
], [sess(1, { effort: 9 }), sess(9, { effort: 5 }), sess(10, { effort: 5 }), sess(11, { effort: 6 }), sess(12, { effort: 5 }), sess(3, { effort: 8 })]);
const co = coordinated(rough);
ok('L33 several slips in one week give one joined-up response', co && co.signals.map(x => x.key).sort().join() === 'effort,mood,sessions,sleep' && co.steps.length >= 3);
ok('L34 the response states its uncertainty and that the plan does not change unless chosen', /not a finding/.test(co.uncertainty) && /does not change unless you choose/.test(co.uncertainty));
ok('L34b pain logged this week: no joined-up training suggestion (the pain check comes first)', coordinated(snap(rough.rows.map(r => dailyRow(subject, r.day, r.key, r.value, r.source, r.protocol)), [sess(1, { effort: 9, feel: 'pain' }), sess(9, { effort: 5 }), sess(10, { effort: 5 }), sess(11, { effort: 6 }), sess(12, { effort: 5 }), sess(3, { effort: 8 })])) === null);
ok('L35 one slip alone gives no response', coordinated(snap(Array.from({ length: 14 }, (_, i) => row(i, i < 7 ? 360 : 450, 'sleep', 'device', 'w')))) === null);
ok('L36 nothing recorded: no response, and the story still has a headline', coordinated(snap()) === null && /quiet month/i.test(story(snap()).headline) && story(snap()).best === null);
const st = story(snap([...Array.from({ length: 60 }, (_, i) => row(i, i < 30 ? 8000 : 6000)), row(5, 88, 'waist', 'manual', 'tape')], [sess(1), sess(2)]));
ok('L37 monthly story: headline, small win, biggest improvement, priority and next check', /Steps/.test(st.headline) && /2 training days/.test(st.win) && st.best.key === 'steps' && st.next?.key === 'waist' && st.next.due === shift(day, 23));

const want = ['Prefrontal', 'Frontal', 'Parietal', 'Temporal', 'Occipital', 'Motor', 'Somatosensory', 'auditory', 'visual', 'Hippocampus', 'Amygdala', 'Thalamus', 'Hypothalamus', 'Cerebellum', 'Brainstem', 'Basal ganglia'];
const names = BRAIN_REGIONS.map(r => r.name).join(' | ');
ok('L38 brain regions cover every region the brief lists', want.every(w => names.toLowerCase().includes(w.toLowerCase())), want.filter(w => !names.toLowerCase().includes(w.toLowerCase())));
ok('L39 brain text never says a drill measures the brain', BRAIN_REGIONS.every(r => !/measur|score|brain age/i.test(r.does + (r.practice || ''))));

/* ---- Words ---- */
const BANNED = /\b(accurate|validated|diagnos\w*|treat(s|ed|ment)?|cure[sd]?|unlock\w*|elevat\w*)\b/i;
const strings = f => [...readFileSync(join(ROOT, f), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(['`"])((?:\\.|(?!\1).)*)\1/g)].map(m => m[2]);
const hits = ['js/twin/lab.js', 'js/twin/lab-core.js', 'js/twin/knee.js', 'js/twin/twin-ui.js', 'js/proto-flags.js', 'js/ownerpreview.js'].flatMap(fl => strings(fl).filter(t => BANNED.test(t)).map(t => fl + ': ' + t.slice(0, 80)));
ok('L40 no banned words in the new app text', !hits.length, hits);


/* ---- Joints beyond the knee (QK, 18 Dec 2026: "build ... joints other than the knee") ---- */
{
  const JD = await import('../js/twin/joint-drawings.js');
  const AAOS = { hip: [-30, 120], ankle: [-20, 50], shoulder: [0, 180], elbow: [0, 150], wrist: [-70, 80], back: [-25, 80], neck: [-45, 45] };
  ok('J1 seven joints, each moved through its AAOS typical range', Object.entries(AAOS).every(([id, [lo, hi]]) => JD.JOINTS[id].min === lo && JD.JOINTS[id].max === hi));
  ok('J2 every angle in range draws a labelled SVG that says it is not the person\'s joint', Object.keys(AAOS).every(id => [JD.JOINTS[id].min, 0, JD.JOINTS[id].max].every(d => { const s = JD.jointSvg(id, d, { side: 'L' }); return s.startsWith('<svg') && s.includes(`data-joint="${id}"`) && /Educational drawing, not your/.test(s) && !/NaN|undefined/.test(s); })));
  ok('J3 angles outside the range are held at its ends', JD.jointSvg('elbow', 400).includes('data-angle="150"') && JD.jointSvg('wrist', -200).includes('data-angle="-70"'));
  ok('J4 words name the direction of movement', JD.angleWords('ankle', -10) === '10° toes up (dorsiflexion)' && JD.angleWords('ankle', 20) === '20° toes down (plantarflexion)' && JD.angleWords('neck', 0) === 'Neutral (0°)');
  ok('J5 rehab areas map to the nearest drawn joint', JD.jointForArea('Knee') === 'knee' && JD.jointForArea('Lower back') === 'back' && JD.jointForArea('Shoulder') === 'shoulder' && JD.jointForArea('Shin') === 'ankle' && JD.jointForArea('recovery') === null);
  ok('J6 the shoulder blade turns one degree for every two at the ball and socket', (() => { const s = JD.jointSvg('shoulder', 90); return s.includes('rotate(-30.0 150 150)') && s.includes('rotate(-60.0 150 110)'); })());
  ok('J7 every legend colour is a named tissue, and no banned words', Object.keys(AAOS).every(id => JD.jointLegend(id).length >= 3 && !BANNED.test(JD.jointNote(id) + JD.jointTitle(id))));
  ok('J8 the drawings are in the asset registry behind the joint switch', assetFor('js/twin/joint-drawings.js')?.gate === 'kneeModel (on)');
}
console.log(f ? `twin-lab: ${f} of ${n} FAILED` : `twin-lab: all ${n} pass`);
if (f) process.exit(1);
