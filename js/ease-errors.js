// Plain words for a failure (23 Dec 2026, ease build 2). Many save handlers show the message of the error they caught.
// The app's own rules throw sentences written for the member ("Enter a number from 0 to 10."), and those pass through
// unchanged. A programming or network error ("Cannot read properties of undefined", "Failed to fetch") is not a
// sentence for a member: it becomes one line that says what to do next. Nothing is hidden from the console.
const RAW = /\b(TypeError|ReferenceError|RangeError|SyntaxError|DOMException|NetworkError|AbortError|QuotaExceededError|NotAllowedError|NotFoundError)\b|is not a function|is not defined|is not iterable|Cannot (read|set) propert|of (undefined|null)\b|\bundefined\b|\bNaN\b|\[object |Unexpected token|JSON\b.*position|Failed to fetch|Load failed|ERR_[A-Z_]+|^\s*[A-Z][A-Z0-9]*(_[A-Z0-9]+)+\s*$|\bat .+:\d+:\d+|https?:\/\/\S+\.js/;
const NETWORK = /Failed to fetch|Load failed|NetworkError|ERR_(INTERNET|NETWORK|CONNECTION|NAME)|timed? ?out/i;
const STORAGE = /QuotaExceeded|storage is full|exceeded the quota/i;
export const NEXT = Object.freeze({
  network: 'No connection just now. Check your internet and try again.',
  storage: 'This phone is out of space for the app. Free some space, then try again.',
  other: 'That did not work. Nothing was changed. Please try again.',
});
/** True when the text reads like a raw error, not a sentence written for a member. */
export const isRaw = msg => typeof msg !== 'string' || !msg.trim() || RAW.test(msg);
/** The message to show: the same text when it is already plain, otherwise one line that says what to do next. */
export function plainError(msg) {
  const m = msg && typeof msg === 'object' && 'message' in msg ? msg.message : msg;
  if (typeof m === 'number' && Number.isFinite(m)) return String(m);
  if (!isRaw(m)) return m;
  const t = String(m ?? '');
  return STORAGE.test(t) ? NEXT.storage : NETWORK.test(t) ? NEXT.network : NEXT.other;
}
