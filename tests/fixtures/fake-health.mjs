// SYNTHETIC Apple Health / Health Connect samples in the plugin's shape, for tests only. The numbers are invented
// (a steady person plus optional changes); they say nothing about real physiology or any real device.
const DAY = 864e5;
const rnd = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const addDays = (key, n) => new Date(Date.parse(key + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);

/**
 * o: { today 'YYYY-MM-DD', days, tz (minutes), seed, source, hrvType 'hrv_sdnn'|'hrv_rmssd',
 *      rhr, hrv, sleepH, breathing, temp, missing: [night keys], lastNightSleepH, rhrToday (value for today), hrvLast7Factor }
 * Night N is the sleep that starts on the evening of N (local 23:00) and ends the morning of N+1.
 */
export function fakeHealth(o = {}) {
  const c = { days: 40, tz: 240, seed: 3, source: { name: 'Oura', bundleId: 'com.ouraring.oura', model: 'Ring Gen3', firmware: '2.1' }, hrvType: 'hrv_sdnn',
    rhr: 55, hrv: 50, sleepH: 7.5, breathing: 14, temp: 34.1, missing: [], ...o };
  const r = rnd(c.seed), out = [], loc = (key, h) => Date.parse(key + 'T00:00:00Z') + h * 3600e3 - c.tz * 60e3;
  const base = { tzOffsetMin: c.tz, source: c.source };
  for (let i = c.days; i >= 1; i--) {
    const night = addDays(c.today, -i), morning = addDays(night, 1);
    if (!c.missing.includes(night)) {
      const h = i === 1 && c.lastNightSleepH != null ? c.lastNightSleepH : c.sleepH + (r() - 0.5) * 0.6;
      const s = loc(night, 23), mid = s + (h / 2) * 3600e3, e = s + h * 3600e3 + 20 * 60e3; // two pieces with a 20-minute wake between
      out.push({ ...base, type: 'sleep', stage: 'core', start: s, end: mid });
      out.push({ ...base, type: 'sleep', stage: 'awake', start: mid, end: mid + 20 * 60e3 });
      out.push({ ...base, type: 'sleep', stage: 'deep', start: mid + 20 * 60e3, end: e });
      const f = i === 1 && c.hrvLastNightFactor ? c.hrvLastNightFactor : i <= 7 && c.hrvLast7Factor ? c.hrvLast7Factor : 1;
      for (let k = 1; k <= 3; k++) out.push({ ...base, type: c.hrvType, value: Math.round(c.hrv * f * (1 + (r() - 0.5) * 0.2)), unit: 'ms', start: s + k * 3600e3, end: s + k * 3600e3 + 60e3 });
      for (let k = 1; k <= 2; k++) out.push({ ...base, type: 'breathing_rate', value: +(c.breathing + (r() - 0.5)).toFixed(1), unit: 'brpm', start: s + k * 2 * 3600e3, end: s + k * 2 * 3600e3 + 60e3 });
      out.push({ ...base, type: 'skin_temp', value: +(c.temp + (r() - 0.5) * 0.2).toFixed(2), unit: 'degC', tempKind: 'absolute', start: s, end: e });
    }
    // Resting heart rate for the day that morning belongs to (the watch's daily value).
    const v = morning === c.today && c.rhrToday != null ? c.rhrToday : Math.round(c.rhr + (r() - 0.5) * 3);
    if (morning !== c.today || c.rhrToday != null) out.push({ ...base, type: 'resting_hr', value: v, unit: 'bpm', start: loc(morning, 7), end: loc(morning, 7) });
  }
  return out;
}
/** A fake Capacitor Health plugin serving these samples (records what was asked). */
export function fakePlugin(samples, { granted = null } = {}) {
  const calls = [];
  return { calls, async requestAuthorization({ types }) { calls.push(['ask', types]); return { granted }; },
    async read({ from, to, types }) { calls.push(['read', types]); return { samples: samples.filter(s => types.includes(s.type)) }; } };
}
