// The member's own calendar day (25 Dec 2026, five-star batch 4: Pakistan and UAE fit). Pure; tests/local-day.test.mjs.
//
// What was wrong: several screens made a day key with `new Date(t).toISOString().slice(0, 10)`, which is the day in
// UTC. Dubai is 4 hours ahead of UTC and Karachi 5, so from midnight until 04:00 (Dubai) or 05:00 (Karachi) those
// screens still had "yesterday": a posture fix ticked at 01:00 went on the day before, a run after midnight counted on
// the wrong day, and a date picker would not accept today's date.
//
// The rule: a day key is the date on the phone's own clock. This is the one place that writes it. Day keys are plain
// 'YYYY-MM-DD' text, so adding days to a key is done in UTC on the key itself (no time zone can move it).
const pad = n => String(n).padStart(2, '0');
/** 'YYYY-MM-DD' on this phone's clock. tzMin: minutes east of UTC the reading was taken in (when it is known). */
export const localDay = (t = Date.now(), tzMin) => {
  if (Number.isFinite(tzMin)) return new Date(+t + tzMin * 60e3).toISOString().slice(0, 10);
  const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** 'YYYY-MM' on this phone's clock. */
export const localMonth = (t = Date.now()) => localDay(t).slice(0, 7);
/** A day key moved by n days. */
export const addDay = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
