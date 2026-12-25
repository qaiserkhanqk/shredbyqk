import { visibleTests, liveFitAge, bandOf, bandShort, BANDS } from './fitnessage.js';
// "Know your biology" (Longevity overview, QK 2026-12-10): one compact tile per thing the app already measures, with
// the latest value or status, a direction arrow against the reading before, the date it was last checked, and where
// to open it. Pure (tests/biology.test.mjs). Wording rules: these are patterns in the person's own readings. No health
// score, no grade, no diagnosis. Arrows show direction only (up / down / same), never "better" or "worse".
// There is no genetic data in the main record. 23 Dec 2026: the Genes row is no longer a dead "coming soon" tile; it
// opens a guide (js/genes.js). It is information only (info: true): never a value, never a check, never the next step.
import { faceScores, similarLight } from './skincheck.js';
import { latestAll } from './bloods.js';
import { bloodsMinor } from './bloods-age.js'; // under-18s: the row counts saved tests, it reads none of them (25 Dec 2026)
import { tile as familyTile } from './family.js';

const DAY = 864e5;
const lastOf = xs => xs.filter(x => x && Number.isFinite(+x.at)).sort((a, b) => a.at - b.at);
/** Direction between two numbers; changes within `same` (absolute) count as the same. */
export function dir(prev, now, same = 0) {
  if (prev == null || now == null || !Number.isFinite(+prev) || !Number.isFinite(+now)) return null;
  const d = now - prev; return Math.abs(d) <= same ? 'same' : d > 0 ? 'up' : 'down';
}
const dayAt = k => new Date(k + 'T12:00').getTime();

function fitage(S) {
  if (S.prefs?.hideFitnessAge) return null;
  const xs = visibleTests(S), a = xs[xs.length - 1], b = xs[xs.length - 2];
  // Same last confirmed value and date as the detail screen; silence never changes it, it only says an update is due.
  const due = a ? !!liveFitAge(xs, S.sessions || [])?.needsUpdate : false;
  return { id: 'fitage', title: 'Fitness age', go: 'fitage', at: a?.at ?? null,
    // 23 Dec 2026 (audit 04 finding 8): one method. The row shows the nearest age GROUP, as the four results do, not a
    // whole-year age. The arrow moves only when the group changes: a year or two either way is noise.
    value: a ? bandShort(bandOf(a)) : null, unit: a ? 'group' : '', sub: a && a.age ? `Your age ${a.age}${due ? ' · update due' : ''}` : due ? 'Update due' : null, dir: a && b ? dir(BANDS.indexOf(bandOf(b)?.bands[0]), BANDS.indexOf(bandOf(a)?.bands[0])) : null, prevAt: a && b ? b.at : null, source: 'Your fitness tests' };
}
function heart(S) {
  const v = lastOf(S.vitals || []), hrv = v.filter(x => x.kind === 'hrv' && x.rmssd > 0);
  // Each pulse reading keeps its method (journey brief check 21, 19 Dec 2026): the phone camera (or the sensor named on
  // the reading) and the resting heart rate a watch shares through Apple Health or Health Connect, per device. A
  // direction is only ever drawn between two readings of the same series: a watch's overnight resting rate and a
  // one-minute camera reading are measured differently, and a new sensor starts a new baseline.
  const hr = v.filter(x => (x.kind === 'hr' || x.kind === 'hrv') && x.bpm > 30 && x.bpm < 130)
    .map(x => ({ at: x.at, bpm: Math.round(x.bpm), series: `phone:${x.source || 'camera'}`, method: x.source && x.source !== 'camera' ? `Your ${x.source} reading` : 'The phone camera' }));
  // Apple Health resting heart rate (S.health.data.daily.resting_hr: { day: { value, sourceName } }), when the phone shares it.
  const rs = Object.entries(S.health?.data?.daily?.resting_hr || {}).filter(([, x]) => x && x.value > 30)
    .map(([k, x]) => ({ at: dayAt(k), bpm: Math.round(x.value), series: `device:${x.sourceName || x.source || 'health'}`, method: x.sourceName ? `${x.sourceName} via Apple Health or Health Connect` : 'Apple Health or Health Connect' }));
  const pulses = lastOf([...hr, ...rs]);
  const p = pulses[pulses.length - 1], same = p ? pulses.filter(x => x.series === p.series) : [], pp = same[same.length - 2], h = hrv[hrv.length - 1];
  const mixed = !!(p && pulses.some(x => x.series !== p.series));
  const at = Math.max(p?.at || 0, h?.at || 0) || null;
  return { id: 'heart', title: 'Heart', go: 'vitals', at,
    value: p ? `${p.bpm}` : h ? `${Math.round(h.rmssd)}` : null, unit: p ? 'bpm resting pulse' : h ? 'ms HRV' : '',
    sub: p && h ? `HRV ${Math.round(h.rmssd)} ms` : null, dir: p && pp ? dir(pp.bpm, p.bpm, 1) : null, prevAt: p && pp ? pp.at : null,
    // The source names the series the latest reading (and any direction) comes from, not every source on file.
    source: p ? p.method + (mixed ? '; other methods are kept as their own series' : '') : rs.length ? 'Apple Health and the phone camera' : 'The phone camera',
    series: p?.series || null, changeAt: p && pp ? p.at : null };
}
const SKIN_SIGNS = ['shine', 'spots', 'redness', 'breakouts'];
function skin(S) {
  const xs = lastOf((S.skinCheck?.checks || []).filter(c => c.lightOk !== false)), a = xs[xs.length - 1], b = xs[xs.length - 2];
  const avg = c => { const f = faceScores(c.zones), v = SKIN_SIGNS.map(k => f[k]).filter(x => x != null); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; };
  const n = (S.skinCheck?.checks || []).length;
  return { id: 'skin', title: 'Skin', go: 'skin', at: a?.at ?? lastOf(S.skinCheck?.checks || []).pop()?.at ?? null,
    // Only two checks in similar light are compared, as on the Skin screen (13 Dec 2026 review, skin-genetics.md P1):
    // different light gives no arrow, just a prompt to retake in the same light.
    ...(() => { const fair = a && b && similarLight(b.light, a.light); return { sub: a && b ? (fair ? 'Visible signs vs last check' : 'Retake in the same light to compare') : null, dir: fair ? dir(avg(b), avg(a), 8) : null, prevAt: fair ? b.at : null, source: 'Skin checks in similar light' }; })(),
    value: n ? `${n}` : null, unit: n ? (n === 1 ? 'skin check' : 'skin checks') : '' };
}
const VIEW_NAME = { crown: 'Crown', parting: 'Parting', front: 'Front hairline', templeL: 'Left temple', templeR: 'Right temple' }; // js/scalp.js VIEWS short names
function hair(S) {
  const xs = lastOf(S.beauty?.hair?.counts || []), a = xs[xs.length - 1], b = xs[xs.length - 2];
  // A dated scalp photo is Hair activity too (journey brief check 20, 19 Dec 2026): the row shows when it was taken and
  // which view, never a value, a direction or "assessed". Photo history stays separate from comb counts, and the
  // direction still comes only from two comb counts.
  const ph = lastOf(S.beauty?.hair?.scalp?.scans || []), last = ph[ph.length - 1];
  const photo = last ? `${VIEW_NAME[last.view] || 'Scalp'} photo ${ago(last.at).toLowerCase()}` : null;
  const at = Math.max(a?.at || 0, last?.at || 0) || null;
  return { id: 'hair', title: 'Hair', go: 'hair', at,
    value: a ? `${a.n}` : null, unit: a ? 'hairs, comb count' : '', sub: photo, dir: a && b ? dir(b.n, a.n, 5) : null, prevAt: a && b ? b.at : null,
    source: 'Your comb counts', changeAt: a && b ? a.at : null, ...(last ? { photoAt: last.at, photoView: last.view || null } : {}) };
}
function bloods(S) {
  const log = S.longevity?.bloods || [], latest = latestAll(log, S.profile?.sex), look = latest.filter(r => ['urgent', 'review', 'outside'].includes(r.level)).length;
  // "All within range" only when every result sits inside its own lab's printed range. A result with no lab range
  // (oestradiol in women, anything typed without one) or one that can't be read never counts as within (13 Dec 2026
  // review, clinical.md missing range).
  const noLab = latest.filter(r => !['urgent', 'review', 'outside'].includes(r.level) && (r.level !== 'within' || r.rangeSource !== 'lab')).length;
  const at = latest.length ? Math.max(...latest.map(r => r.entry.at)) : null;
  // Under 18: adult ranges are not applied, so the row never says "to look at" or "all within range". An urgent result
  // is still raised by the safety banner above the rows (js/bloodalerts-ui.js), which does not depend on this row.
  if (bloodsMinor(S.profile)) return { id: 'bloods', title: 'Blood results', go: 'bloods', at, value: latest.length ? `${latest.length}` : null, unit: latest.length ? (latest.length === 1 ? 'test' : 'tests') : '', sub: latest.length ? 'For your doctor to read' : null, look: 0, dir: null };
  return { id: 'bloods', title: 'Blood results', go: 'bloods', at,
    value: latest.length ? `${latest.length}` : null, unit: latest.length ? (latest.length === 1 ? 'test' : 'tests') : '',
    sub: latest.length ? (look ? `${look} to look at` : noLab ? `${noLab} need${noLab === 1 ? 's' : ''} the lab's range` : 'All within your lab\'s ranges') : null, look, dir: null };
}
function body(S) {
  const scans = lastOf((S.scans || []).filter(x => +x.bf > 0)), a = scans[scans.length - 1], b = scans[scans.length - 2];
  if (a) return { id: 'body', title: 'Body composition', go: 'bodycomp', at: a.at, value: `${Math.round(a.bf * 10) / 10}`, unit: '% body fat', sub: null, dir: b ? dir(b.bf, a.bf, 0.3) : null, prevAt: b ? b.at : null, source: 'Your body scans' };
  const w = lastOf([...(S.food?.weights || []), ...(S.scans || []).filter(x => +x.weight > 0).map(x => ({ at: x.at, kg: +x.weight }))]).filter(x => +x.kg > 0);
  const c = w[w.length - 1], d = w[w.length - 2];
  if (!c) return null; // only when there is something to show
  return { id: 'body', title: 'Body composition', go: 'bodycomp', at: c.at, value: `${Math.round(c.kg * 10) / 10}`, unit: 'kg', sub: 'Weight', dir: d ? dir(d.kg, c.kg, 0.2) : null, prevAt: d ? d.at : null, source: 'Your weigh-ins' };
}
/** The tiles, in a fixed order. genes: true adds the Genes guide row (information only: no data, never a value). */
export function tiles(S = {}, { genes = true } = {}) {
  const out = [fitage(S), heart(S), skin(S), hair(S), bloods(S), body(S), familyTile(S)].filter(Boolean);
  if (genes) out.push({ id: 'genes', title: 'Genes', go: 'genes', at: null, value: null, unit: '', sub: 'What a report can and cannot tell you', soon: false, info: true, dir: null });
  return out;
}
export const ARROWS = Object.freeze({ up: ['↑', 'up since the reading before'], down: ['↓', 'down since the reading before'], same: ['→', 'about the same as the reading before'] });
export const ago = (at, now = Date.now()) => {
  if (!at) return 'Not checked yet';
  const d = Math.floor((now - at) / DAY);
  return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 14 ? `${d} days ago` : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d > 300 ? 'numeric' : undefined });
};
