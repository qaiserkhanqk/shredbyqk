// A person's day, read from what they say to Muhammad:
//   "I wake up at 5:30, train at 6, work 9 to 5, PT at 7 pm and sleep at 11"
//   "subah 6 baje uthta hoon, sham 7 baje gym, raat 11 baje sota hoon"
// Returns times as minutes after midnight. js/fueltiming.js turns the day into a meal and fluid schedule.
// Pure, unit tested (tests/routine.test.mjs).
const WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chay: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12 };
const T = '(\\d{1,2}(?:[:.]\\d{2})?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|ek|do|teen|cha?ar|pa+nch|chay|che|saat|aath|nau|das|gyarah|barah)\\s*(a\\.?m\\.?|p\\.?m\\.?|baje)?';
const PART = { morning: 'am', subah: 'am', fajr: 'am', dawn: 'am', afternoon: 'pm', dopahar: 'pm', evening: 'pm', sham: 'pm', shaam: 'pm', night: 'pm', raat: 'pm', maghrib: 'pm', isha: 'pm', noon: 'pm' };
const KINDS = [
  ['wake', /\b(wake|woke|get up|up at|rise|uth|jaag|jag)\w*/],
  ['sleep', /\b(sleep|bed|lights out|so jata|sota|soti|sone|neend)\w*/],
  ['work', /\b(work|office|job|shift|school|college|uni|class(?:es)?|duty|kaam|daftar)\b/],
  ['train', /\b(train|training|gym|workout|work out|lift|weights|pt|personal training|session|practice|practise|nets|sparring|spar|run|running|swim|ride|cardio|match|game|bowl|bat|drill|skills|conditioning|strength|roadwork|pads|bjj|jiu|wrestl|box|kick|padel|tennis|squash|football|cricket|hockey|warzish|kasrat)\w*/],
  ['nap', /\b(nap|rest|aaram)\w*/],
  ['meal', /\b(breakfast|lunch|dinner|eat|nashta|khana|sehri|suhoor|iftar)\w*/],
];
const HARD = /\b(heavy|hard|intense|tough|match|game|sparring|spar|long|double|two[- ]a[- ]day|conditioning|sprints?|hiit|competition|bhaari|sakht)\b/, LIGHT = /\b(light|easy|recovery|stretch|mobility|yoga|walk|skills|technical|halka|halki)\b/;
const mins = (raw, ap) => {
  let h, m = 0; const w = WORD[raw.toLowerCase()];
  if (w != null) h = w; else { const [a, b] = raw.split(/[:.]/); h = +a; m = +(b || 0); }
  if (!(h >= 0 && h <= 24 && m >= 0 && m < 60)) return null;
  ap = (ap || '').replace(/\./g, '').toLowerCase();
  if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
  return { t: (h % 24) * 60 + m, fixed: ap === 'am' || ap === 'pm' || h > 12 || h === 0 };
};
export const fmtTime = t => { t = ((Math.round(t) % 1440) + 1440) % 1440; const h = Math.floor(t / 60), m = t % 60, ap = h < 12 ? 'am' : 'pm', h12 = h % 12 || 12; return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''} ${ap}`; };

/**
 * @returns null when no time of day is mentioned, else
 *   { wake, sleep, work: {from, to}|null, sessions: [{ at, mins, kind: 'hard'|'normal'|'light', what }], naps: [..], said: [...] }
 */
export function parseRoutine(text) {
  const src = String(text || '').toLowerCase().replace(/\s+/g, ' ');
  if (!src) return null;
  const out = { wake: null, sleep: null, work: null, sessions: [], naps: [], said: [] };
  const clauses = src.split(/,|;|\.(?!\d)|\bthen\b|\band then\b|\bphir\b|\bus ke baad\b|\bafter that\b|\band\b(?=[^,]*\b(?:at|from|around|by)\b)/).map(s => s.trim()).filter(Boolean);
  let last = null;
  for (const c of clauses) {
    const kind = KINDS.find(([, re]) => re.test(c))?.[0] || null;
    const part = Object.keys(PART).find(p => new RegExp(`\\b${p}\\b`).test(c));
    const kw = kind ? c.match(KINDS.find(([k]) => k === kind)[1]) : null, kwEnd = kw ? kw.index + kw[0].length : -1;
    const found = [...c.matchAll(new RegExp(`(\\b(?:at|from|around|by|till|until|to|se|tak)\\s+|[-–]\\s*)?\\b${T}(?!\\s*(?:min|hour|hr|kg|kilo|ghant|reps|sets|x\\b|k\\b|km|days?|weeks?))`, 'gi'))]
      .filter(m => m[1] || m[3] || /[:.]\d{2}/.test(m[2]) || (kwEnd >= 0 && m.index >= kwEnd && m.index - kwEnd <= 2));
    // "4 to 6 pm": the am / pm said once covers both ends of a range.
    const ap = found.map(m => (m[3] && m[3] !== 'baje' ? m[3] : '')), shared = ap.find(Boolean) || '';
    const times = found.map((m, k) => mins(m[2], ap[k] || (found.length === 2 && shared && !ap[k] ? shared : ''))).filter(Boolean);
    if (!times.length || !kind) continue;
    // am / pm when not said: from the part of day, else from what the activity usually is, else after the previous time.
    const fix = (x, k) => {
      if (x.fixed) return x.t;
      let t = x.t;
      const hint = part ? PART[part] : k === 'wake' ? 'am' : k === 'sleep' ? (t >= 300 && t < 720 ? 'pm' : 'am') : null;
      if (hint === 'pm' && t < 720) t += 720;
      else if (!hint && last != null && t < last && t + 720 > last && k !== 'wake') t += 720;
      else if (!hint && k === 'work' && t < 360) t += 720;
      return t % 1440;
    };
    const a = fix(times[0], kind), b = times[1] ? (() => { let v = fix(times[1], kind); if (!times[1].fixed && v <= a) v += 720; return v % 1440; })() : null;
    if (kind === 'wake') out.wake = a;
    else if (kind === 'sleep') out.sleep = a;
    else if (kind === 'work') out.work = { from: a, to: b ?? (a + 480) % 1440 };
    else if (kind === 'nap') out.naps.push({ at: a, mins: b != null ? (b - a + 1440) % 1440 : 30 });
    else if (kind === 'train') {
      const dur = c.match(/(\d{1,3})\s*(?:min|minutes|mins)\b/) ? +c.match(/(\d{1,3})\s*(?:min|minutes|mins)\b/)[1] : c.match(/(\d(?:\.\d)?)\s*(?:hours?|hrs?|ghante|ghanta)\b/) ? Math.round(+c.match(/(\d(?:\.\d)?)\s*(?:hours?|hrs?|ghante|ghanta)\b/)[1] * 60) : b != null ? (b - a + 1440) % 1440 : 60;
      out.sessions.push({ at: a, mins: Math.max(15, Math.min(300, dur)), kind: HARD.test(c) ? 'hard' : LIGHT.test(c) ? 'light' : 'normal', what: (c.match(KINDS[3][1]) || [''])[0] });
    }
    if (kind !== 'meal') { last = a; out.said.push(c); }
  }
  out.sessions.sort((x, y) => x.at - y.at);
  if (out.wake == null && out.sleep == null && !out.sessions.length && !out.work) return null;
  return out;
}

/** Fill the gaps with ordinary assumptions, and say which were assumed. */
export function complete(r) {
  const assumed = [], d = { ...r, sessions: [...(r?.sessions || [])], naps: [...(r?.naps || [])] };
  if (d.wake == null) { d.wake = d.sessions.length && d.sessions[0].at < 480 ? Math.max(0, d.sessions[0].at - 45) : d.work ? Math.max(0, d.work.from - 90) : 420; assumed.push('wake'); }
  if (d.sleep == null) { d.sleep = (d.wake + 16 * 60) % 1440; assumed.push('sleep'); }
  const awake = ((d.sleep - d.wake + 1440) % 1440) || 960;
  return { ...d, awake, sleepHours: Math.round((1440 - awake) / 6) / 10, assumed };
}
