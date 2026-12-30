// QK Studio cards for the thirteen routes that had only a summary (20 Dec 2026, area gaps; js/studio-gaps-data.js).
// Each check is the appendix completion check for that route, or a §10 boundary. Run: node tests/studio-gaps.test.mjs
import { readFileSync } from 'fs';
import * as G from '../js/studio-gaps-data.js';
let n = 0, fails = 0; const check = (name, ok, got) => { n++; if (!ok) { fails++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const DAY = 864e5, NOW = new Date(2026, 11, 20, 15, 0).getTime();
const all = c => [c.eyebrow, c.title, ...c.lines, c.warn || '', c.note, c.act?.label || ''].join(' ');
const ROUTES13 = ['calm', 'cycle', 'fitage', 'vitals', 'bodycomp', 'gut', 'skin', 'skinroutine', 'skincheck', 'hair', 'scalp', 'senses', 'family'];

// Every route: a hero, at most one action, an empty state with no number, and none of the banned words.
for (const id of ROUTES13) {
  const c = G.routeCard(id, { profile: { age: 30 } }, NOW);
  check(`${id}: card exists with a title and a note`, !!c && !!c.title && (!!c.note || id === 'cycle'), c); // Cycle: its own orange line says it (29 Dec 2026)
  check(`${id}: empty profile shows no metric (no digits in the title)`, !/\d/.test(c.title), c.title);
  check(`${id}: one action at most, pointing at a classic control`, !c.act || (/^#/.test(c.act.sel) && !!c.act.label), c.act);
  check(`${id}: no banned or clinical words`, !/accurate|validated|diagnos(e|is)|treat|cure|unlock|elevate|revolutionis|game-changer|healthy/i.test(all(c)), all(c));
}
check('the thirteen routes (and hearing) have cards', ROUTES13.every(id => G.GAP_ROUTES.includes(id)));

// calm: works with animation and sound off (said), and an aborted session is not counted.
{ const c = G.routeCard('calm', { calm: [{ at: NOW - DAY, minutes: 1.2 }, { at: NOW - 2 * 36e5, aborted: true }] }, NOW);
  check('calm: last finished session, aborted one not counted', /yesterday/.test(c.title) && /1 session/.test(c.lines[0]), c);
  check('calm: animation and sound off stated', /animation and sound off/.test(c.note)); }

// cycle: reads no record; no ovulation, fertility or pregnancy claim; missing/irregular stays unknown.
{ const c = G.routeCard('cycle', { cycle: { periods: [{ start: '2026-12-01' }] } }, NOW);
  check('cycle: no ovulation / fertile / pregnancy claim', !/ovulat|fertil|pregnan(t|cy) (is|likely|chance)|due date|next period/i.test(all(c)), all(c));
  const { BLANK_NOTE } = await import('../js/cycle/calendar.js'); check('cycle: no second line above the orange one, and a blank day is still "not logged"', c.note === '' && /not logged/.test(BLANK_NOTE));
  check('cycle: the card reads no cycle record', !/S\.cycle|periods/.test(readFileSync(new URL('../js/studio-gaps-data.js', import.meta.url), 'utf8').split('cycle() {')[1].split('},')[0])); }

// fitage: insufficient input suppresses the estimate; hidden stays hidden; a valid test shows its date, not an age.
{ check('fitage: no test → no estimate, no number', G.routeCard('fitage', { fitage: [] }, NOW).title === 'No estimate yet');
  check('fitage: an invalid record (out of range) is not an estimate', G.routeCard('fitage', { fitage: [{ at: NOW - DAY, fitnessAge: 7 }] }, NOW).title === 'No estimate yet');
  const ok = { at: NOW - 3 * DAY, fitnessAge: 33, rhrSource: 'camera' };
  const c = G.routeCard('fitage', { fitage: [ok] }, NOW);
  check('fitage: valid test → dated estimate with its heart-rate source, no age figure in the card', /^Estimate from/.test(c.title) && /camera reading/.test(c.lines[0]) && !/\b33\b/.test(all(c)), c);
  const h = G.routeCard('fitage', { fitage: [ok], prefs: { hideFitnessAge: true } }, NOW);
  check('fitage: hidden → nothing shown, no action', h.title === 'Estimate hidden' && !h.act, h); }

// vitals: a stale reading is never live.
{ const c = G.routeCard('vitals', { vitals: [{ at: NOW - 3 * DAY, kind: 'hr', bpm: 61.6, source: 'camera' }] }, NOW);
  check('vitals: a 3-day-old reading says its age and "not live"', /62 beats a minute · 3 days ago/.test(c.title) && /not live/.test(c.lines[0]) && !/\bnow\b|live reading|right now/i.test(c.title), c);
  const t = G.routeCard('vitals', { vitals: [{ at: NOW - 60e3, kind: 'hr', bpm: 70, source: 'taps' }] }, NOW);
  check('vitals: even a minute-old reading is "today", saved, not live', /today/.test(t.title) && /not live/.test(t.lines[0]) && /tapped/.test(t.lines[0]), t); }

// bodycomp: grouped by method, never from a photo, never one mixed figure.
{ const c = G.routeCard('bodycomp', { scans: [{ at: NOW - 2 * DAY, bfFrom: 'tape', waistCm: 80, bf: 18 }, { at: NOW - 9 * DAY, bfFrom: 'device', bf: 20 }], food: { weights: [{ at: NOW - DAY, kg: 70 }] } }, NOW);
  check('bodycomp: three method groups, each with its own count and date', c.lines.length === 3 && /^Tape measure: 1 entry, last 2 days ago/.test(c.lines[0]) && /^Scale or scan report: 1 entry/.test(c.lines[1]) && /^Weigh-ins: 1 entry, last yesterday/.test(c.lines[2]), c.lines);
  check('bodycomp: no body-fat figure and the photo boundary stated', !/%|\b18\b|\b20\b/.test(c.lines.join(' ')) && /never used to estimate body fat/.test(c.note)); }

// gut: a shared date never proves causation.
{ const c = G.routeCard('gut', { gut: { log: [{ at: NOW - DAY, comfort: 2, meal: 'biryani' }, { at: NOW - DAY + 36e5, comfort: 2 }, { at: NOW - 20 * DAY, comfort: 3 }] } }, NOW);
  check('gut: days with a note counted in the last 14, not entries', /Notes on 1 of the last 14 days/.test(c.title), c.title);
  check('gut: no cause claimed from a shared date; the boundary is said', !/caused by|because of|trigger|biryani/i.test(c.title + c.lines.join(' ')) && /do not prove one caused the other/.test(c.note)); }

// skin: unmatched lighting is disclosed; matched light is said too; surface only.
{ const ph = [{ at: NOW - 14 * DAY, light: 120 }, { at: NOW - DAY, light: 170 }];
  const c = G.routeCard('skin', { skin: { photos: ph } }, NOW);
  check('skin: different light between first and latest photo → disclosed', c.unmatched && /differs from your first/.test(c.warn), c);
  const m = G.routeCard('skin', { skin: { photos: [ph[0], { at: NOW - DAY, light: 130 }] } }, NOW);
  check('skin: similar light → said, no warning', !m.unmatched && !m.warn && /similar light/.test(m.lines.join(' ')), m);
  check('skin: a phone never sees below the skin', /cannot see below the skin/.test(c.note)); }

// skinroutine: an editable checklist; no diagnosis or product blame.
{ const k = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)(new Date(NOW));
  const c = G.routeCard('skinroutine', { beauty: { skin: { routine: { answers: { type: 'oily', at: NOW - 5 * DAY } } } }, skin: { done: { [k]: { am: ['cleanse', 'spf'], pm: [] } } } }, NOW);
  check('skinroutine: ticks today counted from the classic ticks', c.title === '2 steps ticked today' && c.act.sel === '#srMine', c);
  check('skinroutine: no product diagnosis or treatment', /never names a skin condition or blames a product/.test(c.note) && !/oily skin means|acne|eczema/i.test(all(c))); }

// skincheck: denial allows exit; every exit stops the camera (said; the browser test proves it).
{ const c = G.routeCard('skincheck', { skinCheck: { checks: [{ at: NOW - 2 * DAY }] } }, NOW);
  check('skincheck: last scan dated, saved privately', /2 days ago/.test(c.title) && /privately/.test(c.lines[0]));
  check('skincheck: the denial path and camera stop are said', /say no to the camera you can still leave/.test(c.note) && /stops the camera/.test(c.note)); }

// hair: no density from photos; typed comb counts only.
{ const c = G.routeCard('hair', { beauty: { hair: { counts: [{ at: NOW - 7 * DAY, n: 40 }], photos: [{ at: NOW - DAY, light: 120 }] } } }, NOW);
  check('hair: typed comb counts and photos listed by date, no figures from photos', /Comb counts you typed: 1/.test(c.lines[0]) && /Photos: 1, last yesterday/.test(c.lines[1]) && !/density|%|\b40\b/.test(c.lines.join(' ')), c.lines);
  check('hair: no count or density from a photo', /No hair count or density figure is made from a photo/.test(c.note)); }

// scalp: retake easy, raw photos removable; nothing measures density (the share/width figures are not shown).
{ const c = G.routeCard('scalp', { beauty: { hair: { scalp: { scans: [{ at: NOW - DAY, measures: { share: 0.31, width: 4 } }] } } } }, NOW);
  check('scalp: retake and delete said; no measure shown', /Retake any one, or delete the raw photos/.test(c.lines[0]) && !/31|0\.31|width/.test(all(c)) && /Nothing here measures hair density/.test(c.note), c); }

// senses: eyes and ears separate; no simulated examination.
{ const c = G.routeCard('senses', { senses: { answers: { near: true, test2y: true, noise: false }, answeredAt: NOW - DAY } }, NOW);
  check('senses: eyes and ears on separate lines with their own counts', /^Eyes: 2 of 6 answered, 1 concern/.test(c.lines[0]) && /^Ears and hearing: 1 of 4 answered, 0 concerns/.test(c.lines[1]), c.lines);
  check('senses: not an eye or hearing test', /not an eye or hearing test/.test(c.note)); }

// family: a relative's condition never becomes the client's; read only through the classic tile.
{ const S = { profile: { age: 40 }, family: { status: 'reported', kept: true, at: NOW - DAY, rows: [{ k: 'diabetes', who: 'mother' }, { k: 'bp', who: 'father' }] } };
  const c = G.routeCard('family', S, NOW);
  check('family: entry count only; no condition named, nothing said to be yours', c.title === '2 entries noted' && !/diabet|blood pressure|\bbp\b|you have|your risk/i.test(all(c).replace("is never counted as yours", '')), all(c));
  check('family: the state is unchanged by reading it', JSON.stringify(S.profile) === '{"age":40}' && !('conditions' in S));
  check('family: under 18 → no entry point', G.routeCard('family', { profile: { age: 16 } }, NOW).act === null);
  check('family: the data file never reads S.family itself (only via the classic tile)', !/S\.family|from '\.\/family/.test(readFileSync(new URL('../js/studio-gaps-data.js', import.meta.url), 'utf8'))); }

console.log(`studio-gaps: ${n - fails}/${n} passed`);
if (fails) process.exit(1);
