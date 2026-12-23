// Skin and scalp tracking depth (build 2, item 10; 23 Dec 2026): the written photo guide, the then-and-now view, the
// hair-shedding look-back and the tinted-sunscreen step. Made-up records only. Run: node tests/skin-hair-depth.test.mjs
import fs from 'node:fs';
import * as PG from '../js/photo-guide.js';
import * as LB from '../js/shed-lookback.js';
import * as K from '../js/skincheck.js';
import { SKIN_RULES } from '../js/skin-rules.js';
import { weekKey } from '../js/hair.js';
let fails = 0; const ok = (n, c, d = '') => { if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 20, 12).getTime();
const src = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const BANNED = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
const CONDITIONS = /\b(melasma|eczema|psoriasis|rosacea|acne|dermatitis|alopecia|telogen|vitiligo|cancer|melanoma|fungal|infection)\b/i;

/* ---- the photo guide ---- */
for (const kind of ['face', 'scalp']) {
  const g = PG.GUIDE[kind], h = PG.guideHTML(kind);
  ok(`${kind}: light, distance, framing and "same each time", in that order`, g.steps.map(s => s.id).join() === 'light,distance,frame,same');
  ok(`${kind}: every line is 20 words or fewer`, g.steps.every(s => s.text.split(/[.!?]\s*/).filter(Boolean).every(x => x.trim().split(/\s+/).length <= 20)), g.steps.map(s => s.text));
  ok(`${kind}: says no flash, and a distance`, /No flash/.test(g.steps[0].text) && /arm's length|hand-span/.test(g.steps[1].text));
  ok(`${kind}: the guide carries the honest line about darker skin and "cannot name a condition"`, h.includes(PG.HONEST) && h.includes(PG.NO_NAMES) && /darker skin/.test(PG.HONEST));
  ok(`${kind}: folded by default, open for a first photo`, !/<details[^>]* open/.test(h) && /<details[^>]* open/.test(PG.guideHTML(kind, { open: true })));
}
ok('unknown kind: nothing', PG.guideHTML('nails') === '');
ok('the honest line is backed by the paper on file', PG.HONEST_SOURCE === 'PMID 35960806' && /35960806/.test(src('../js/photo-guide.js')));
ok('both scan screens show the guide before the camera opens', /guideHTML\('face'/.test(src('../js/skincheck-ui.js')) && /guideHTML\('scalp'/.test(src('../js/scalp-ui.js')));

/* ---- then and now ---- */
const light = { L: 60, side: 2, warm: 3 }, zone = (v) => ({ scores: { redness: v, shine: v, texture: v, tone: v, spots: v } });
const zonesOf = v => Object.fromEntries(K.ZONES.map(z => [z.id, zone(v)]));
const chk = (id, ago, v, l = light, x = {}) => ({ id, at: NOW - ago * DAY, zones: zonesOf(v), light: l, lightOk: true, ...x });
{ const ss = K.sinceStart([chk('a', 90, 60, light, { photo: true }), chk('b', 40, 50), chk('c', 1, 40, light, { photo: true })]), m = PG.thenNow(ss);
  ok('then is the first check in similar light, now is the newest', !!m && m.then.id === 'a' && m.now.id === 'c' && m.days === 89, m && [m.then.id, m.now.id, m.days]);
  ok('each sign has a then value, a now value and one of three plain words', m.rows.length > 0 && m.rows.every(r => Number.isFinite(r.then) && Number.isFinite(r.now) && ['less visible', 'more visible', 'about the same'].includes(r.word)));
  ok('a 20-point fall reads "less visible"; nothing is called better or worse', m.rows.every(r => r.word === 'less visible') && !/better|worse|improv/i.test(JSON.stringify(m)));
  const h = PG.thenNowHTML(m);
  ok('the view has both dates, a row per sign, and a hidden photo slot filled only when both photos were kept', /id="pgThenNow"/.test(h) && h.includes(m.then.date) && h.includes(m.now.date) && (h.match(/data-pgrow=/g) || []).length === m.rows.length && /id="pgPhotos" hidden/.test(h) && m.then.photo && m.now.photo);
  ok('the view never names a condition and uses no banned word', !CONDITIONS.test(h) && !BANNED.test(h));
}
{ const other = { L: 30, side: 20, warm: 20 }, ss = K.sinceStart([chk('a', 90, 60, other), chk('c', 1, 40)]);
  ok('earlier scans in different light: no then-and-now, and it says why', PG.thenNow(ss) === null && /different light/.test(PG.thenNowHTML(null, 'Your earlier scans were in different light.')) && PG.thenNowHTML(null) === '');
  ok('one scan: nothing to show', PG.thenNow(K.sinceStart([chk('a', 1, 40)])) === null);
}

/* ---- tinted sunscreen: a cosmetic step under the register entry ---- */
{ const rule = SKIN_RULES.find(r => r.id === 'skin.tinted'), h = PG.tintedHTML(true);
  ok('the register entry exists, is a live "basic" step, and cites both papers', !!rule && rule.kind === 'basic' && /25443629/.test(rule.source) && /32335182/.test(rule.source));
  ok('the card carries the rule id, the what-to-look-for line and the two PMIDs behind a Why? fold', /data-rule="skin.tinted"/.test(h) && /iron oxides/.test(h) && /CI 77491/.test(h) && /<details class="fold"><summary>Why\?<\/summary>[^]*25443629[^]*32335182/.test(h));
  ok('it says it is cosmetic, that it does not remove marks, and when to see a dermatologist', /cosmetic step/.test(h) && /does not remove/.test(h) && /dermatologist/.test(h));
  ok('no condition is named and no banned word is used', !CONDITIONS.test(h) && !BANNED.test(h));
  ok('not shown unless pigmentation is her concern', PG.tintedHTML(false) === '');
  ok('one sentence is never over 20 words', [...PG.TINTED.lines, PG.TINTED.why, PG.TINTED.limit].join(' ').split(/[.!?]\s+/).every(x => x.trim().split(/\s+/).length <= 20));
}

/* ---- hair shedding look-back ---- */
const onset = new Date(2026, 9, 1, 12).getTime(); // 1 Oct 2026: window is 3 Jun to 2 Aug 2026
const wk = t => weekKey(t), weeksIn = (from, to, v) => { const o = {}; for (let t = from; t <= to; t += 7 * DAY) o[wk(t)] = v(t); return o; };
const W = { from: onset - 120 * DAY, to: onset - 60 * DAY };
ok('the window is 120 to 60 days before: 2 to 4 months', LB.WINDOW.farDays === 120 && LB.WINDOW.nearDays === 60 && LB.lookBack(onset, {}).from === W.from && LB.lookBack(onset, {}).to === W.to);
ok('a month she picks becomes a date; nonsense and future months do not', LB.onsetOf('2026-10', NOW) === onset && LB.onsetOf('2027-05', NOW) === null && LB.onsetOf('2026-13', NOW) === null && LB.onsetOf('soon', NOW) === null && LB.onsetOf('2020-01', NOW) === null);
{ const r = LB.lookBack(onset, { logStart: W.from - 30 * DAY, weekKey: wk, foodWeeks: weeksIn(W.from, W.to, t => t < W.from + 21 * DAY), wellWeeks: weeksIn(W.from, W.to, () => false),
    bloods: [{ id: 'ferritin', name: 'Ferritin', value: '9 µg/L', date: W.from + 20 * DAY, where: 'below' }, { id: 'tsh', name: 'TSH', value: '2.1 mIU/L', date: W.from + 20 * DAY, where: 'within' }, { id: 'ferritin', name: 'Ferritin', value: '8 µg/L', date: onset - 5 * DAY, where: 'below' }, { id: 'ldl', name: 'LDL', value: '4.4 mmol/L', date: W.from + 20 * DAY, where: 'above' }],
    illSamples: [W.from + 20 * DAY, onset - 5 * DAY], ticks: ['fever', 'nonsense'] });
  const ids = r.found.map(f => f.id);
  ok('found: low-food weeks, the ferritin result in the window, the unwell answer, and her own tick', ids.join() === 'food,blood:ferritin,ill,tick:fever', ids);
  ok('a calm sleep-and-stress record is looked at and adds nothing', !ids.includes('sleepStress') && !r.notCovered.some(x => /Sleep and stress/.test(x)));
  ok('results outside the window, inside their range, or unrelated to hair are left out', r.found.filter(f => f.id.startsWith('blood:')).length === 1);
  ok('what the log does not cover is listed, not hidden', r.notCovered.some(x => /Body stress/.test(x)) && r.covered === true && r.logNote === '');
  ok('every found line states a record; none claims a cause', r.found.every(f => !/caus|because|due to|led to|trigger/i.test(f.text)) && /cannot say what caused/.test(LB.NOT_A_CAUSE));
  ok('no condition is named anywhere in the member wording', !CONDITIONS.test([LB.INTRO, LB.NOT_A_CAUSE, ...LB.EVENTS.map(e => e.label), ...r.found.map(f => f.text), ...r.notCovered].join(' ')));
  const t = LB.doctorText(r, onset);
  ok('the note for the doctor: when it started, the window, and the lines', /since about October 2026/.test(t) && /2 to 4 months before/.test(t) && t.split('\n').length === 2 + r.found.length);
}
{ const r = LB.lookBack(onset, { logStart: onset - 10 * DAY, weekKey: wk });
  ok('a log that starts after the window: says so, finds nothing, invents nothing', r.none && !r.covered && /Your log starts on/.test(r.logNote) && r.notCovered.length === 4);
  ok('no log at all', /nothing from this window/.test(LB.lookBack(onset, {}).logNote) && LB.lookBack(NaN, {}) === null);
  ok('the doctor note with nothing found says so', /Nothing unusual in my app records/.test(LB.doctorText(r, onset)));
}
{ const counts = [10, 11, 9, 10, 12, 18, 20, 19].map((n, i) => ({ n, at: NOW - (70 - i * 7) * DAY }));
  ok('a first guess from her comb counts: the first week at 1.5 times her first three', LB.onsetFromCounts(counts) === counts[5].at && LB.onsetFromCounts(counts.slice(0, 4)) === null && LB.onsetFromCounts([10, 10, 10, 11, 12, 11].map((n, i) => ({ n, at: i * 7 * DAY }))) === null);
}
ok('the review it rests on is named, and the day window is labelled as the app\'s choice', /26500992/.test(LB.SOURCE) && /\[J\]/.test(src('../js/shed-lookback.js')));
ok('the hair screen offers the look-back and stores only a month and ticks', /lookBackHTML\(s\)/.test(src('../js/hair-ui.js')) && /lookback \|\|= \{\}\)\.month/.test(src('../js/hair-ui.js')));
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
