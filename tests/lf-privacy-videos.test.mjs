// Launch fixes, Team B, 26 Dec 2026: audit M15. "Deleted" is said only on the server's own receipt; a failed deletion
// keeps its id for the account that made it, is tried again, and is named as still waiting. No real server or video.
import assert from 'node:assert/strict';
let n = 0; const ok = (name, c, info) => { assert.ok(c, `${name} ${JSON.stringify(info ?? '')}`); n++; };
const store = new Map(); globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
let fields = {}; globalThis.document = { querySelector: s => fields[s] || null };
const { DEEP_CONFIG } = await import('../js/deep-config.js'); store.set(DEEP_CONFIG.keyStorage, 'synthetic'); const end0 = DEEP_CONFIG.endpoint; try { DEEP_CONFIG.endpoint ||= 'https://srv.example'; } catch {}
const UI = await import('../js/deep-ui.js'), D = await import('../js/deep.js');
const now = Date.now(), DAY = 864e5, on = D.deepConsentOn(now);
let answer = {}, asked = []; // answer[id]: status, 'offline', or [status, body]
globalThis.fetch = async (url, o) => { assert.equal(o.method, 'DELETE'); const id = url.split('/').pop(); asked.push(id); const a = typeof answer === 'function' ? await answer(id) : answer[id] ?? 200;
  if (a === 'offline') throw new Error('offline'); const [st, body] = Array.isArray(a) ? a : [a, JSON.stringify({ deleted: a === 200 })]; return new Response(body, { status: st }); };
const state = (ids, x = {}) => ({ ownerUid: 'uid-a', deep: { ...on, kept: ids.map(id => ({ id, until: now + 7 * DAY })), ...x } });
const ui = S => { let toast = '', saved = null; asked = []; fields = { '#dpDeleteKept': {}, '#dpWithdraw': {} };
  const ctx = { S, persist: () => { saved = JSON.stringify(S); return true; }, toast: m => { toast = m; } }; UI.wireDeep({ ctx, me: {}, send() {}, status() {} });
  return { ctx, del: () => fields['#dpDeleteKept'].onclick(), wd: () => fields['#dpWithdraw'].onclick(), get toast() { return toast; }, get saved() { return JSON.parse(saved); } }; };
const ids = S => (S.deep?.kept || []).map(k => k.id).join();
{ const S = state(['v1', 'v2']), u = ui(S); answer = {}; await u.del(); ok('confirmed: gone, and it says so', ids(S) === '' && /2 videos deleted/.test(u.toast) && S.deep.consentAt === now, u.toast); }
for (const [name, a] of [['503', 503], ['offline', 'offline'], ['404 (not a receipt)', 404], ['200 without a receipt', [200, '{}']], ['200 "deleted": false', [200, '{"deleted":false}']], ['an unreadable reply', [200, '<html>']]]) {
  const S = state(['v1']), u = ui(S); answer = { v1: a }; await u.del();
  ok(`${name}: kept, and not called deleted`, ids(S) === 'v1' && S.deep.kept[0].del > 0 && /not confirmed deleted yet/.test(u.toast) && !/^\S* ?\d* videos? deleted\./.test(u.toast), u.toast); }
{ const S = state(['v1', 'v2', 'v3']), u = ui(S); answer = { v2: 503 }; await u.del();
  ok('partly: only the failed one stays, and both numbers are given', ids(S) === 'v2' && /2 videos deleted/.test(u.toast) && /1 video not confirmed/.test(u.toast), u.toast);
  const html = UI.deepCard(S.deep); ok('the card names what is waiting, and pauses keeping new videos', /id="dpWaiting"/.test(html) && /1 video is deleted/.test(html) && /id="dpKeep" disabled/.test(html));
  const S2 = u.saved; ok('it survives a restart', ids(S2) === 'v2'); answer = {}; asked = [];
  const r = await UI.retryDeletes({ S: S2, persist() {} }); ok('and the start-up retry finishes it', r.deleted === 1 && asked.join() === 'v2' && ids(S2) === ''); }
{ const S = state(['v1']), u = ui(S); let during; answer = async () => { during = { consent: S.deep?.consentAt, saved: u.saved.deep?.consentAt, kept: ids(S) }; return 'offline'; }; await u.wd();
  ok('withdrawal stops use before the server is asked', during && during.consent === undefined && during.saved === undefined && during.kept === 'v1');
  ok('…keeps the failed id, and says it is waiting', ids(S) === 'v1' && /Agreement withdrawn/.test(u.toast) && /not confirmed/.test(u.toast) && D.deepGate({}, S.deep).ok === false);
  ok('…and the delete control is still there', /id="dpDeleteKept"/.test(UI.deepCard(S.deep)) && !/id="dpWithdraw"/.test(UI.deepCard(S.deep)) && /Try deleting again/.test(UI.keptBlock(S.deep)));
  answer = {}; await ui(S).del(); ok('once confirmed nothing is left', S.deep === null); }
{ const S = state(['v1', 'v2']), u = ui(S); answer = async id => { if (id === 'v1') S.ownerUid = 'uid-b'; return 200; }; await u.del();
  ok('the account changed mid-way: no more requests, no claim, its list untouched', asked.join() === 'v1' && u.toast === '' && ids(S) === 'v1,v2');
  answer = {}; asked = []; await UI.dropKept({ S, persist() {} }, { all: true }); ok('another account never deletes for the first one', asked.length === 0 && ids(S) === 'v1,v2'); }
{ const S = state(['v1'], { kept: [{ id: 'v1', until: now - DAY, del: now - DAY }, { id: 'old', until: now - DAY }] }); ok('an unconfirmed one is still shown a day past its date; one she never asked about is not', UI.waitingDeletes(S.deep).length === 1 && /dpWaiting/.test(UI.keptBlock(S.deep))); }
{ const S = state(['v1']); answer = { v1: 503 }; asked = []; await Promise.all([UI.dropKept({ S, persist() {} }, { all: true }), UI.dropKept({ S, persist() {} }, { all: true })]); ok('two taps never overlap or lose the id', ids(S) === 'v1' && asked.length === 2); }
try { DEEP_CONFIG.endpoint = end0; } catch {}
console.log(`lf-privacy-videos: ${n} checks passed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
