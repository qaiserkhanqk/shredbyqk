// The symptom grid (js/cycle/glance.js symptomGrid, overview-ui.js gridHTML) and the life-stage tiles
// (js/cycle/stage-tiles.js). Synthetic dates only. 29 Dec 2026.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import * as PG from '../js/cycle/pregnancy.js';
import { symptomGrid } from '../js/cycle/glance.js';
import { gridHTML, calendarHTML } from '../js/cycle/overview-ui.js';
import { newDraft, toggleTick } from '../js/cycle/ticks.js';
import { TILES, stageNow, tilesFor, askFor, switchStage } from '../js/cycle/stage-tiles.js';
import { addDays } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; }; const ok = (v, m) => { assert.ok(v, m); n++; };
const T = '2026-12-29', ago = k => addDays(T, -k);
const woman = (starts = [], cats = ['pain', 'mood']) => { const s = M.blankState('t'); M.giveConsent(s, '2026-01-01T00:00:00.000Z'); for (const c of cats) M.setCategory(s, c, true); for (const d of starts) M.logPeriodStart(s, d, { today: T }); return s; };
const log = (s, d, f) => M.logDay(s, d, f, { today: T });

// Grid.
const s = woman([ago(60), ago(32), ago(3)]);
eq(symptomGrid(s, T), null, 'nothing logged'); ok(/Nothing logged yet\./.test(gridHTML(s, T)));
log(s, ago(60), { pain: 'severe' }); log(s, ago(58), { pain: 'mild' }); log(s, ago(50), { mood: 'good' });
{ const g = symptomGrid(s, T, 'pain'); eq(g.enough, false, 'one cycle only'); ok(/id="cyGridFew"/.test(gridHTML(s, T, 'pain')) && !/role="img"/.test(gridHTML(s, T, 'pain'))); }
log(s, ago(32), { pain: 'none' }); log(s, ago(3), { pain: 'moderate' });
{ const g = symptomGrid(s, T, 'pain'); eq(g.rows.map(r => r.start), [ago(3), ago(32), ago(60)], 'newest first'); eq(g.rows.map(r => r.cells.length), [4, 29, 28]); eq(g.days, 29);
  eq(g.rows[0].cells, ['strong', null, null, null]); eq(g.rows[1].cells[0], 'logged', 'answered "None" is a logged day'); eq(g.rows[2].cells.slice(0, 4), ['strong', null, 'logged', null]); ok(g.rows[1].cells.slice(1).every(c => c === null), 'a day without an entry is unknown, not "none"');
  const h = gridHTML(s, T, 'pain'); ok(/role="img" aria-label="Pain: cycle days with moderate or severe pain\./.test(h) && /Not logged/.test(h)); ok(!/pattern|predict|fertil|ovulat|usually|expect/i.test(h.replace(/<[^>]*>/g, ' ')), 'no claim'); }
eq(symptomGrid(s, T, 'gone').key, 'pain', 'a symptom that is no longer there falls back');
{ const x = woman([ago(100), ago(2)]); log(x, ago(100), { pain: 'mild' }); log(x, ago(2), { pain: 'mild' }); eq(symptomGrid(x, T).days, 45, 'a very long cycle is cut, not squeezed'); }
{ const x = woman([ago(130), ago(65), ago(2)]); log(x, ago(130 - 55), { pain: 'mild' }); log(x, ago(65 - 58), { pain: 'mild' }); eq(symptomGrid(x, T).enough, false, 'only past the last day drawn: said, not an empty grid'); }
{ const b = JSON.stringify(s); symptomGrid(s, T); eq(JSON.stringify(s), b); }

// The calendar while ticking.
{ const h = calendarHTML(s, T, { ym: '2026-12', ticks: toggleTick(s, newDraft(), ago(2), T) }), cell = d => new RegExp(`<button[^>]*data-date="${d}"[^>]*>`).exec(h)[0];
  ok(/aria-checked="true"/.test(cell(ago(3))) && /aria-checked="true"/.test(cell(ago(2))) && /aria-checked="false"/.test(cell(ago(1)))); ok(/disabled/.test(cell('2026-12-30')) && !/disabled/.test(cell(T)), 'today can be ticked, tomorrow cannot');
  ok(/data-act="tickCancel">Cancel/.test(h) && /data-act="tickSave">Save/.test(h) && /Blank means not logged\./.test(h)); ok(/data-act="calNext"[^>]*disabled/.test(h), 'no later month while ticking');
  ok(/data-act="tickOpen"[^>]*>Edit period dates/.test(calendarHTML(s, T, {}))); ok(/2025|January/.test(calendarHTML(woman(), T, { ym: '2026-01', ticks: newDraft() })), 'an empty record can still go back a year'); }

// Tiles.
const F = { midlifeMode: true, pregnancyMode: true }, adult = { adult: true }, tile = (x, who = adult, f = F) => tilesFor(x, who, f).map(t => t.id + (t.on ? '*' : ''));
const w = () => { const x = woman([ago(60), ago(32), ago(3)]); log(x, ago(3), { pain: 'severe' }); x.setup = { contraception: null, affects: ['pmos'], regularity: 'regular', at: '2026-05-01T00:00:00.000Z' }; return x; };
eq(Object.values(TILES), ['Track my cycle', 'Trying for a baby', 'Pregnant', 'Perimenopause']); eq(tile(w()), ['track*', 'trying', 'pregnant', 'perimenopause']);
eq(tile(w(), {}), ['track*', 'pregnant'], 'age unknown or under 18: no midlife, no trying'); eq(tile(w(), { adult: true, blocked: true }), ['track*', 'trying', 'pregnant']); eq(tile(w(), adult, { pregnancyMode: true }), ['track*', 'trying', 'pregnant']);
{ const x = w(), logs = JSON.stringify([x.periods, x.days]); eq(askFor(x, 'track', F), null); ok(/past logs are kept/.test(askFor(x, 'perimenopause', F).text)); switchStage(x, 'perimenopause'); eq([stageNow(x), x.situation.perimenopause, x.setup.affects, x.setup.at, x.setup.regularity], ['perimenopause', true, ['pmos', 'perimenopause'], '2026-05-01T00:00:00.000Z', 'regular']);
  switchStage(x, 'track'); eq([stageNow(x), x.situation.perimenopause, x.setup.affects], ['track', undefined, ['pmos']]); eq(JSON.stringify([x.periods, x.days]), logs, 'no log is touched'); }
{ const x = w(); M.setSituation(x, 'perimenopause', true); switchStage(x, 'track'); eq(stageNow(x), 'track', 'a tick made in the situations list goes too'); }
{ const x = w(); eq(askFor(x, 'pregnant', F).kind, 'form', 'the existing form asks for the date'); eq(askFor(x, 'pregnant', {}).kind, 'switch'); PG.startPregnancy(x, { dueDate: addDays(T, 100), today: T });
  eq(tile(x), ['track', 'trying', 'pregnant*']); eq(askFor(x, 'track', F).kind, 'card', 'a pregnancy ends on its own card'); assert.throws(() => switchStage(x, 'track'), e => e.code === 'INVALID_INPUT'); n++; ok(x.pregnancy && x.situation.pregnant); }
{ const x = w(); M.setSituation(x, 'postpartum', true); ok(!tile(x).includes('perimenopause'), 'not after a birth'); assert.throws(() => switchStage(x, 'perimenopause'), e => e.code === 'INVALID_INPUT'); n++; switchStage(x, 'track'); ok(x.situation.postpartum, 'and Track does not end it'); }
{ const t = askFor(w(), 'trying', F); eq(t.kind, 'health'); ok(/set in Health profile/.test(t.text)); assert.throws(() => switchStage(w(), 'trying'), e => e.code === 'INVALID_INPUT'); n++; }
// 30 Dec 2026: she said "trying" in Health profile, so its tile is lit here too. Cycle's own pregnant or perimenopause comes first; hidden topics stay hidden.
{ const who = { adult: true, trying: true }; eq(tile(w(), who).filter(t => t.endsWith('*')), ['trying*']); eq(askFor(w(), 'trying', F, who), null); eq(askFor(w(), 'track', F, who).kind, 'health', 'changed where it was said');
  const p = w(); PG.startPregnancy(p, { dueDate: addDays(T, 100), today: T }); eq(tile(p, who).filter(t => t.endsWith('*')), ['pregnant*']);
  const h = w(); h.settings.hideTopics = true; eq(tile(h, who).filter(t => t.endsWith('*')), ['track*']); ok(!tile(h, who).some(t => /^trying/.test(t))); eq(tile(w(), { adult: false, trying: true }).filter(t => t.endsWith('*')), ['track*']); }
console.log(`cycle-grid-stage: all pass (${n})`);
