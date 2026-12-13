// One sleep episode, one label (QK brief, section 6 point 1). Pure helper; it does not change js/health.js or any
// stored log, and legacy logs are never shifted by a day.
//
// Convention (the same as js/health.js nightLabel and js/cycle/wearables.js nightOf): the night label is the local
// date of the episode start minus 12 hours (a local-noon boundary), so ordinary sleep ending on the morning of D is
// night D−1. The wake date (local date of the end) is kept separately: a morning answer on D refers to night D−1.
// An explicit date she chose always wins. Starts close to the noon boundary, and journeys where the label would differ
// between the start and end time zones, are marked ambiguous and should be left out of precise claims until clarified.
export const LABEL_RULE = Object.freeze({ version: 'sleep-label-1.0.0', BOUNDARY_H: 12, AMBIGUOUS_WITHIN_MIN: 90,
  note: 'AMBIGUOUS_WITHIN_MIN: starts this close to local noon are marked ambiguous (an engineering choice to review).' });

const pad = n => String(n).padStart(2, '0');
const isoDate = ms => { const d = new Date(ms); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
/** Local wall-clock date for an instant and a UTC offset in minutes (east positive). */
const localDateAt = (ms, offMin) => isoDate(ms + offMin * 60e3);

/**
 * @param ep { start, end (epoch ms), tzOffsetMin (at start), endTzOffsetMin? (at end, after travel), explicitNight? }
 * @returns { night, wakeDate, ambiguous, reasons, source: 'explicit'|'derived', start, end, tzOffsetMin }
 */
export function labelEpisode(ep, R = LABEL_RULE) {
  const reasons = [];
  const off = Number.isFinite(ep?.tzOffsetMin) ? ep.tzOffsetMin : null, endOff = Number.isFinite(ep?.endTzOffsetMin) ? ep.endTzOffsetMin : off;
  if (!Number.isFinite(ep?.start) || !Number.isFinite(ep?.end) || ep.end <= ep.start) return { night: ep?.explicitNight ?? null, wakeDate: null, ambiguous: !ep?.explicitNight, reasons: ['bad_times'], source: ep?.explicitNight ? 'explicit' : 'derived' };
  if (off == null) reasons.push('tz_unknown');
  const o = off ?? 0, wakeDate = localDateAt(ep.end, endOff ?? o);
  const derived = localDateAt(ep.start - R.BOUNDARY_H * 3600e3, o);
  const startMin = ((Math.floor((ep.start + o * 60e3) / 60e3) % 1440) + 1440) % 1440;
  if (Math.abs(startMin - R.BOUNDARY_H * 60) <= R.AMBIGUOUS_WITHIN_MIN) reasons.push('near_boundary');
  if (endOff != null && endOff !== o && localDateAt(ep.start - R.BOUNDARY_H * 3600e3, endOff) !== derived) reasons.push('time_zone_changed');
  if (ep.explicitNight) return { night: ep.explicitNight, wakeDate, ambiguous: false, reasons: reasons.length ? ['explicit_date_wins', ...reasons] : [], source: 'explicit', start: ep.start, end: ep.end, tzOffsetMin: off, derivedNight: derived };
  return { night: derived, wakeDate, ambiguous: reasons.length > 0, reasons, source: 'derived', start: ep.start, end: ep.end, tzOffsetMin: off };
}
/** The night a morning answer on `date` refers to: the preceding main sleep, night date−1. */
export const nightForMorningOf = date => isoDate(Date.parse(`${date}T00:00:00Z`) - 864e5);
