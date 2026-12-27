// Optional: Muhammad (the chat assistant) rewords a client's weekly summary lines so they read less like a list.
// Off by default; QK turns it on with a toggle on the coach dashboard ("This week"). Muhammad may only reword: the
// deterministic lines from js/weekly-summary.js are the source, and his version is thrown away, and the original
// lines shown, when it
//   - has a different number of lines (a dropped or added line),
//   - has an empty line, or a line far longer than its source,
//   - contains any number that isn't in its source line, or leaves out a number its source line had,
//   - uses a word we never say (claims, promises, hype),
//   - or the call fails or takes longer than 3 seconds.
// The guard is pure and unit tested with fake replies (tests/summary-reword.test.mjs). No API keys here: the request
// goes to the same chat server the app already uses, signed in as the coach; the server holds the model key.

export const TIMEOUT_MS = 3000;
/**
 * Privacy allowlist (13 Dec 2026 review, coach.md C2). Only these summary lines may leave for rewording: each is built
 * from numbers, weekdays and fixed words in js/weekly-summary.js, never from what the client typed. Lines that can carry
 * their own words (check-in notes and reasons, custom tags and food patterns, pain and exercise names, sore areas) stay
 * on the coach's screen as built. A new line id is not sent until it is added here on purpose.
 */
export const REWORD_LINE_IDS = Object.freeze(['training', 'skip-legs', 'skip-upper', 'food', 'food-partial', 'protein', 'kcal', 'weight', 'sleep', 'sleep-usual', 'rough', 'habits', 'seen']);
const ALLOW = new Set(REWORD_LINE_IDS);
/** Which of a summary's lines may be sent: [{ i, text }] for lines { id, text } on the allowlist. Plain strings: none. */
export const rewordable = lines => (lines || []).map((l, i) => ({ i, id: l?.id, text: l?.text })).filter(l => typeof l.text === 'string' && ALLOW.has(l.id)).map(({ i, text }) => ({ i, text }));
export const TASK = 'reword-summary';
const BANNED = /\b(accurate|validated|approved|guarantee[sd]?|unlock|elevate|revolutioni[sz]e|game-?changer|cure[sd]?|diagnos\w*|treat(s|ment)?)\b/i;

/** Every number in a line, normalised: "7,000" → "7000", "6.0" → "6", "-0.4" and "−0.4" → "-0.4". */
export function numbersIn(text) {
  // A minus counts only after a space or bracket, so "3-4" reads as 3 and 4, and "7-day" as 7.
  return (String(text ?? '').replace(/−/g, '-').replace(/([\w.])-(?=\d)/g, '$1 ').match(/-?\d[\d,]*(?:\.\d+)?/g) || [])
    .map(n => String(Number(n.replace(/,/g, ''))));
}

// 27 Dec 2026 (QK's AI scope): a reword may not change a fact of any kind, so besides the numbers these must match too:
// units, days and months, "not", limits ("only", "at least", "stop") and which side of a target it was (under or over).
const unit = u => u.toLowerCase().replace(/^calories$/, 'kcal').replace(/^(minutes?|mins?)$/, 'min').replace(/^(hours?|hrs?|h)$/, 'hour').replace(/^litres?$/, 'l').replace(/^(day|week|set|rep|step)s$/, '$1');
const UNIT = 'kg|g|mg|mcg|µg|ml|l|km|m|cm|h|%|litres?|kcal|calories|steps?|minutes?|mins?|hours?|hrs?|days?|weeks?|sets?|reps?';
const NEXT_TO_NUMBER = new RegExp(`(?<=\\d\\s?)(?:${UNIT})(?![a-z])`, 'gi'), ANYWHERE = new RegExp(`(?<![a-z])(?:${UNIT})(?![a-z])`, 'gi');
const KINDS = [
  ['a day or month', /\b(mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?s?\b|\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b|\b(yesterday|today|tomorrow|last week|this week|next week)\b/gi, d => d.toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun).*$/, '$1').replace(/^(jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec).*$/, '$1')],
  ['a "not"', /\b(?:not|no|never|none|without|nothing|missed|skipped|\w+n['’]t)\b/gi, () => 'not'],
  ['a limit', /\b(only|at least|at most|less than|more than|up to|stop|avoid|must)\b/gi, w => w.toLowerCase()],
  ['which side of a target', /\b(?:(under|below|short|lower|down|dropped|fell|lost)|(over|above|higher|up|rose|gained|exceeded))\b(?!\s+to\b)/gi, (w, m) => (m[1] ? 'low' : 'high')],
];
const all = (re, text, f) => [...String(text ?? '').matchAll(re)].map(m => f(m[0], m));
/** The first kind of fact that differs between two lines, or null. A unit beside a number must be somewhere in the other line, both ways. */
export function factMoved(a, b) {
  const missing = (x, y) => all(NEXT_TO_NUMBER, x, unit).some(u => !all(ANYWHERE, y, unit).includes(u));
  if (missing(a, b) || missing(b, a)) return 'a unit';
  return KINDS.find(([, re, f]) => !sameSet(all(re, a, f), all(re, b, f)))?.[0] || null;
}

const sameSet = (a, b) => { const A = new Set(a), B = new Set(b); return A.size === B.size && [...A].every(x => B.has(x)); };

/**
 * Check Muhammad's reply against the source lines.
 * @param source  ['Trained 3 of 4 planned days.', ...]  the deterministic lines, in order
 * @param reply   ['...', ...] or { lines: [...] }      what came back
 * @returns { ok: true, lines } or { ok: false, reason }
 */
export function guardReword(source, reply) {
  const src = (source || []).map(String);
  const out = Array.isArray(reply) ? reply : Array.isArray(reply?.lines) ? reply.lines : null;
  if (!src.length) return { ok: false, reason: 'nothing to reword' };
  if (!out) return { ok: false, reason: 'no lines in the reply' };
  if (out.length !== src.length) return { ok: false, reason: `line count changed (${src.length} → ${out.length})` };
  const lines = [];
  for (let i = 0; i < src.length; i++) {
    const t = typeof out[i] === 'string' ? out[i].replace(/[<>]/g, '').replace(/\s+/g, ' ').trim() : '';
    if (!t) return { ok: false, reason: `line ${i + 1} is empty` };
    if (t.length > src[i].length * 2 + 60) return { ok: false, reason: `line ${i + 1} is too long` };
    if (BANNED.test(t) && !BANNED.test(src[i])) return { ok: false, reason: `line ${i + 1} uses a word we don't say` };
    const want = numbersIn(src[i]), got = numbersIn(t);
    const extra = got.find(n => !want.includes(n));
    if (extra != null) return { ok: false, reason: `line ${i + 1} has a number not in the source (${extra})` };
    if (!sameSet(want, got)) return { ok: false, reason: `line ${i + 1} left out a number (${want.find(n => !got.includes(n))})` };
    const moved = factMoved(src[i], t);
    if (moved) return { ok: false, reason: `line ${i + 1} changed ${moved}` };
    lines.push(t);
  }
  return { ok: true, lines };
}

/** The chat server's address, the way the app finds it (js/chatui.js): CHAT.endpoint, else the photo server + /chat. */
export function chatEndpoint(chat = {}, photo = {}) {
  return chat?.endpoint || (photo?.endpoint ? photo.endpoint.replace(/\/food-vision.*$|\/?$/, '/chat') : '');
}

/**
 * Ask for a rewording; always resolves. Pass the summary's line objects ({ id, text }) so the allowlist applies;
 * plain strings are sent as given (callers must not pass free text). { lines, reworded: true } when Muhammad's version passed the guard,
 * else { lines: source, reworded: false, reason }.
 * @param o { endpoint, token, client, fetch, timeoutMs }
 */
export async function reword(source, o = {}) {
  // Summary lines ({ id, text }): only allowlisted lines are sent; the rest come back exactly as built, in place.
  if ((source || []).some(l => l && typeof l === 'object')) {
    const all = source.map(l => String(l?.text ?? '')), send = rewordable(source);
    if (!send.length) return { lines: all, reworded: false, reason: 'no line may be sent' };
    const r = await rewordText(send.map(l => l.text), o);
    if (!r.reworded) return { lines: all, reworded: false, reason: r.reason };
    const lines = [...all]; send.forEach((l, j) => { lines[l.i] = r.lines[j]; });
    return { lines, reworded: true, sent: send.map(l => l.i) };
  }
  return rewordText(source, o);
}
async function rewordText(source, { endpoint, token, client = null, fetch: f = globalThis.fetch, timeoutMs = TIMEOUT_MS } = {}) {
  const src = (source || []).map(String), keep = reason => ({ lines: src, reworded: false, reason });
  if (!src.length) return keep('nothing to reword');
  if (!endpoint || !f) return keep('no chat server');
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  let timer;
  const late = new Promise(res => { timer = setTimeout(() => { ctl?.abort(); res('timeout'); }, timeoutMs); });
  try {
    const call = (async () => {
      const r = await f(endpoint, { method: 'POST', signal: ctl?.signal, headers: { 'content-type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ task: TASK, ...(client ? { client } : {}), lines: src }) }); // client: whose lines these are. The server checks they are this coach's client and said yes to AI
      if (!r?.ok) return `server said ${r?.status ?? 'no'}`;
      return await r.json();
    })();
    const got = await Promise.race([call, late]);
    if (got === 'timeout') return keep(`no answer in ${timeoutMs / 1000} s`);
    if (typeof got === 'string') return keep(got);
    const g = guardReword(src, got);
    return g.ok ? { lines: g.lines, reworded: true } : keep(g.reason);
  } catch (e) {
    return keep(e?.name === 'AbortError' ? `no answer in ${timeoutMs / 1000} s` : 'call failed');
  } finally { clearTimeout(timer); }
}

/** The prompt the chat server sends the model (kept here so the rules sit next to the guard that enforces them). */
export const REWORD_SYSTEM = [
  'You reword a fitness coach\'s weekly notes about one client so they read naturally. Plain, short, friendly coach voice.',
  'Rules: return exactly one output line per input line, in the same order. Keep every number exactly as written',
  '(same digits, same units) and add no new numbers. Do not add facts, advice, claims or promises. No medical words.',
  'Reply with JSON only: {"lines": ["...", "..."]}',
].join(' ');
