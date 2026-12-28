// The error report a member can choose to send (build 2, backend, 23 Dec 2026).
//
// The app already keeps a short list of its own faults on the phone (js/crash-guard.js: the last 50, scrubbed). Until
// now the only way to pass it on was "Export error log", a file. This module makes the report a member sees, word for
// word, before anything leaves the phone, and sends it only when they press Send.
//
// What is in a report, and nothing else: for each fault its time (to the hour), kind, scrubbed message, file, line
// and column; the build, the app version, the launch switches, and the kind of phone ("iPhone, iOS 18", never the
// full browser string). No name, no account, no health record, no page address, no text the member typed.
// The list of fields is fixed here (ENTRY_FIELDS) and pinned by tests/error-report.test.mjs.
//
// Where it goes: ENDPOINT below. It is EMPTY, so nothing can be sent to a server: the member is offered Share or Copy
// instead (to QK by WhatsApp or email, their choice). QK sets the address when the backend is live
// (docs/server/go-live.md).
//
// Third-party crash reporting (a hosted crash service): NOT included. No such code is loaded and nothing is sent
// automatically. The one hook, setReporter(), exists so a reporter can be plugged in later if QK decides so; nobody
// calls it.
export const ENDPOINT = ''; // QK decision: the address reports are posted to. Empty = sending is off.
export const ENTRY_FIELDS = ['at', 'type', 'message', 'file', 'line', 'col', 'build', 'started', 'fails'];
const TYPES = ['error', 'promise', 'start', 'resource', 'note'];

// Words an engine or the app's own code uses in messages. Any other word that starts with a capital letter in the
// middle of a message could be a name or a place, so it is replaced. [J] A name typed in small letters would pass: that
// is why the member reads the whole report before sending it.
const TECH = new Set('Error TypeError RangeError ReferenceError SyntaxError DOMException AbortError TimeoutError NetworkError NotAllowedError NotFoundError QuotaExceededError SecurityError InvalidStateError DataError JSON HTTP HTTPS Promise Object Array String Number Boolean Symbol Map Set Date Math Blob File URL Response Request Worker WebGL WebGLRenderingContext IndexedDB IDBDatabase Cannot Failed Unexpected Uncaught Invalid Maximum Load Script Loading Unable The A An No Not In Shred Safari Chrome Android Home Food Training Longevity Rehab Cycle Settings'.split(' '));
/** Quoted text, numbers, addresses, tokens, emails and likely names are removed again here, whatever wrote the entry. */
export function scrub(text) {
  return String(text ?? '')
    .replace(/"[^"]*"|'[^']*'|`[^`]*`|“[^”]*”/g, '[text]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[link]')
    .replace(/\bBearer\s+\S+/gi, '[token]')
    .replace(/\b[A-Za-z0-9_-]{8,}\.[A-Za-z0-9._-]{4,}\b|\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{16,}\b/g, '[token]')
    .replace(/\d+/g, '#')
    .replace(/\p{Lu}[\p{L}\p{M}'’-]*/gu, w => (TECH.has(w) || /Error$|Exception$/.test(w) ? w : '[word]'))
    .replace(/[^\x20-\x7E]+/g, ' ') // text in another script could be anything the member typed
    .replace(/(\[word\]\s*)+/g, '[word] ').replace(/\s+/g, ' ').trim().slice(0, 200);
}
/** 'js/app.js' from 'https://site/js/app.js?v=3:10:2' and line/column apart; '' when it is not one of the app's files. */
export function fileOf(where) {
  const m = /([\w./-]+\.(?:js|mjs|html|css|wasm))(?:\?[^:]*)?(?::(\d+))?(?::(\d+))?/.exec(String(where ?? '').replace(/^[a-z]+:\/\/[^/]+\//i, ''));
  return m ? { file: m[1].replace(/^\/+/, '').slice(-80), line: m[2] ? +m[2] : null, col: m[3] ? +m[3] : null } : { file: '', line: null, col: null };
}
/** "iPhone, iOS 18" / "Android 14" / "Mac" / "other": the family and major version only. */
export function deviceOf(ua) {
  const s = String(ua ?? '');
  let m;
  if ((m = /(iPhone|iPad|iPod).*? OS (\d+)/.exec(s))) return `${m[1]}, iOS ${m[2]}`;
  if ((m = /Android (\d+)/.exec(s))) return `Android ${m[1]}`;
  if (/Macintosh/.test(s)) return 'Mac';
  if (/Windows/.test(s)) return 'Windows';
  return 'other';
}
const hour = at => { const t = typeof at === 'number' ? at : Date.parse(at); return Number.isFinite(t) ? new Date(Math.floor(t / 3600e3) * 3600e3).toISOString().slice(0, 13) + ':00Z' : null; };

/** The report: only the fixed fields, each one cleaned. `entries` is the on-phone list (ErrorLog.read()). */
export function buildReport({ entries = [], build = 'unknown', app = '', switches = null, ua = '', native = false, now = Date.now() } = {}) {
  const list = (Array.isArray(entries) ? entries : []).filter(e => e && typeof e === 'object').slice(-50).map(e => {
    const w = fileOf(e.where || e.file || '');
    const out = {
      at: hour(e.at), type: TYPES.includes(e.type) ? e.type : 'other', message: scrub(e.message),
      file: w.file, line: Number.isInteger(e.line) ? e.line : w.line, col: Number.isInteger(e.col) ? e.col : w.col,
      build: /^[\w.-]{1,40}$/.test(String(e.build ?? '')) ? String(e.build) : null,
      started: typeof e.started === 'boolean' ? e.started : null, fails: Number.isInteger(e.fails) ? e.fails : null,
    };
    return Object.fromEntries(ENTRY_FIELDS.map(k => [k, out[k] ?? null]));
  });
  const flags = switches && typeof switches === 'object' && !Array.isArray(switches)
    ? Object.fromEntries(Object.entries(switches).filter(([k, v]) => /^[\w.-]{1,40}$/.test(k) && typeof v === 'boolean').slice(0, 80)) : {};
  return { kind: 'error-report', v: 1, made: hour(now), build: /^[\w.-]{1,40}$/.test(String(build)) ? String(build) : 'unknown', app: /^[\w.-]{1,20}$/.test(String(app)) ? String(app) : '', device: deviceOf(ua), native: !!native, switches: flags, errors: list };
}

/** The words the member reads before sending: exactly the report, as text. */
export function asText(report) {
  const head = `Shred error report\nBuild ${report.build}${report.app ? `, app ${report.app}` : ''}, ${report.device}${report.native ? ', app from the store' : ''}\n${report.errors.length} ${report.errors.length === 1 ? 'entry' : 'entries'}`;
  const on = Object.entries(report.switches).filter(([, v]) => v).map(([k]) => k);
  const lines = report.errors.map(e => `${e.at || '?'}  ${e.type}  ${e.message || '(no message)'}${e.file ? `  [${e.file}${e.line != null ? `:${e.line}` : ''}${e.col != null ? `:${e.col}` : ''}]` : ''}${e.build ? `  ${e.build}` : ''}`);
  return [head, on.length ? `Switches on: ${on.join(', ')}` : '', '', ...lines].filter((l, i) => l !== '' || i === 2).join('\n');
}

/**
 * Posts a report. Returns { sent, reason }. Never sends when the address is empty, not https, or the page is asked
 * to send to somewhere other than the fixed address. No cookies, no sign-in token, no page address.
 */
export async function send(report, { endpoint = ENDPOINT, fetchFn = globalThis.fetch, timeoutMs = 10000 } = {}) {
  if (!endpoint) return { sent: false, reason: 'off' };
  let u; try { u = new URL(endpoint); } catch { return { sent: false, reason: 'off' }; }
  if (u.protocol !== 'https:') return { sent: false, reason: 'off' };
  const ac = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(() => ac?.abort(), timeoutMs);
  try {
    const r = await fetchFn(u.href, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', ...(ac ? { signal: ac.signal } : {}) });
    return r?.ok ? { sent: true } : { sent: false, reason: 'refused' };
  } catch { return { sent: false, reason: 'network' }; } finally { clearTimeout(t); }
}

/* ---------- The hook for a crash-reporting service: present, unused ---------- */
let reporter = null;
/** Plug in a reporter (a function given a built report). Nobody calls this today: see the note at the top. */
export function setReporter(fn) { reporter = typeof fn === 'function' ? fn : null; }
export const hasReporter = () => !!reporter;
/** Hands a report to the plugged-in reporter, if there is one. Returns false when there is none. */
export function relay(report) { if (!reporter) return false; try { reporter(report); } catch { /* a reporter must never break the app */ } return true; }

/* ---------- Screen: Settings > App health ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Shows the report and the buttons. ctx: { $, entries(), build, app, switches(), toast, clear() }. */
export function open(ctx, { endpoint = ENDPOINT, nav = globalThis.navigator } = {}) {
  const box = ctx.$('#errReport'); if (!box) return;
  const report = buildReport({ entries: ctx.entries(), build: ctx.build, app: ctx.app, switches: ctx.switches?.(), ua: nav?.userAgent, native: !!globalThis.Capacitor?.isNativePlatform?.() });
  const text = asText(report), canSend = !!endpoint && /^https:/.test(endpoint);
  if (!report.errors.length) { box.innerHTML = '<p class="muted small" style="margin:0">No errors are recorded on this phone.</p>'; box.hidden = false; return; }
  box.innerHTML = `<p class="small" style="margin:0"><b>This is everything in the report.</b> No name, no account and no health records. Nothing is sent until you choose.</p>
    <pre class="week-text err-text" id="errText" tabindex="0"></pre>
    <div class="btn-row">${canSend ? '<button class="ghost" type="button" id="errSend">Send to Shred</button>' : ''}<button class="ghost" type="button" id="errShare">${nav?.share ? 'Share' : 'Copy'}</button><button class="ghost" type="button" id="errClose">Close</button></div>
    <p class="small" id="errMsg" role="status" hidden></p>`;
  box.querySelector('#errText').textContent = text; box.hidden = false;
  const say = m => { const el = box.querySelector('#errMsg'); el.textContent = m; el.hidden = !m; };
  box.querySelector('#errClose').onclick = () => { box.hidden = true; box.innerHTML = ''; };
  box.querySelector('#errShare').onclick = async () => {
    try { if (nav?.share) { await nav.share({ text }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
    try { await nav.clipboard.writeText(text); say('Copied. Paste it into a message to QK.'); } catch { say('Select the text above and copy it.'); }
  };
  const sendBtn = box.querySelector('#errSend');
  if (sendBtn) sendBtn.onclick = async () => {
    sendBtn.disabled = true; say('Sending…');
    const r = await send(report, { endpoint });
    sendBtn.disabled = false;
    say(r.sent ? 'Sent. Thank you.' : r.reason === 'network' ? 'Not sent: no answer from the server. Try again, or use Share.' : 'Not sent. Use Share instead.');
  };
}
