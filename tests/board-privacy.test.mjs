// Leaderboard privacy and late replies (brief §1B "Privacy and asynchronous state", 17 Dec 2026). Drives the real
// board screen (js/board-ui.js) against a tiny stand-in page and a fake server whose replies the test releases by hand.
// No jsdom. Run: TZ=Asia/Dubai node tests/board-privacy.test.mjs
import { setConsent } from '../js/comprules.js';

let pass = 0, fail = 0;
const ok = (m, c, extra = '') => { if (c) { pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m, extra); } };

/* ---- a stand-in page: only what board-ui.js touches ---- */
const els = {};
const el = sel => (els[sel] ||= { sel, innerHTML: '', textContent: '', hidden: false, checked: false, value: '', placeholder: '', classList: { toggle() {} }, remove() {} });
globalThis.document = { querySelector: s => (s.includes(' ') ? null : el(s)), querySelectorAll: () => [], addEventListener() {} };
const B = await import('../js/board-ui.js');

/* ---- a fake server: every call waits until the test resolves or rejects it ---- */
function deferred() { let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); return { p, res, rej }; }
function server(uid = 'uA') {
  const c = { uid, calls: [], prizeCalls: [] };
  c.boardFor = (period, wk, months, opts = {}) => { const d = deferred(); c.calls.push({ period, months, signal: opts.signal, ...d }); return d.p; };
  c.prizes = (opts = {}) => { const d = deferred(); c.prizeCalls.push({ signal: opts.signal, ...d }); return d.p; };
  return c;
}
const rank2of10 = period => [{ period, rank: 1, name: 'Ali', score: 80, me: false, players: 10 }, { period, rank: 2, name: 'Me', score: 70, me: true, players: 10 }];
const flush = () => new Promise(r => setTimeout(r, 0));

function setup({ consent = 'named', uid = 'uA', coach = 'QK' } = {}) {
  for (const k of Object.keys(els)) delete els[k];
  const S = { profile: { name: 'Test' }, cloud: { coach }, prefs: {}, sessions: [], checkins: [] };
  setConsent(S.profile, consent, Date.now() - 1000);
  let cloud = server(uid);
  const ctx = { S, persist() {}, toast() {}, cloud: () => cloud, sync: async () => {} };
  B.initBoard(ctx); B.setRange('month');
  return { S, get cloud() { return cloud; }, set cloud(v) { cloud = v; }, ctx };
}
const leave = () => { const j = el('#bJoin'); j.checked = false; j.onchange({ target: j }); };
const join = () => { const j = el('#bJoin'); j.checked = true; j.onchange({ target: j }); };
const list = () => el('#bList').innerHTML, prizes = () => el('#bPrizes');
const noRank = S => !S.board?.month?.rank && !S.board?.week?.rank;
const prizesHidden = () => prizes().hidden === true && !/prize/i.test(prizes().innerHTML);
const shows2 = () => /🥈|#2|70<\/b>/.test(list());

// 1. Delayed monthly reply, opt out, then the reply says "rank 2 of 10".
{ const t = setup(); B.renderBoard(); await flush();
  const call = t.cloud.calls[0]; ok('1a a monthly request is in flight', !!call && call.months === 1);
  leave(); await flush();
  ok('1b leaving aborts the request where the platform can', call.signal?.aborted === true);
  call.res(rank2of10(call.period)); await flush(); await flush();
  ok('1c private mode remains on screen', /You are private/.test(list()) && !shows2(), list().slice(0, 160));
  ok('1d nothing cached: no rank, no player count, no gap', noRank(t.S) && !t.S.board?.month?.gap);
  ok('1e prizes stay hidden and were never asked for', prizesHidden() && t.cloud.prizeCalls.length === 0);
}

// 2. Pending prizes: the board rendered, prizes still loading, then opt out and the prizes arrive.
{ const t = setup(); B.renderBoard(); await flush();
  t.cloud.calls[0].res(rank2of10(t.cloud.calls[0].period)); await flush(); await flush();
  ok('2a the board and my rank show while I am on it', shows2() && t.S.board.month?.rank === 2);
  const pc = t.cloud.prizeCalls[0]; ok('2b prizes are in flight', !!pc);
  leave(); await flush();
  pc?.res({ 1: 'Protein tub', 2: 'Gym towel', 3: 'Shaker' }); await flush(); await flush();
  ok('2c prizes stay hidden after leaving', prizesHidden(), prizes().innerHTML.slice(0, 80));
  ok('2d the saved rank, players and gap were cleared on leave', noRank(t.S));
  ok('2e private mode remains', /You are private/.test(list()) && !shows2());
}

// 3. A failed reply after leaving shows nothing about a rank, cached or not.
{ const t = setup(); t.S.board = { month: { period: 'x', uid: 'uA', rank: 2, players: 10, at: Date.now() } };
  B.renderBoard(); await flush(); const call = t.cloud.calls[0];
  t.S.board.month.period = call.period; // a cached rank for this very period exists before leaving
  leave(); await flush();
  call.rej(Object.assign(new Error('HTTP 500'), { status: 500 })); await flush(); await flush();
  ok('3a the catch path does not replace private mode', /You are private/.test(list()) && !/Couldn't load|last rank/i.test(list()), list().slice(0, 120));
  ok('3b the cached rank was forgotten, not read as consent', noRank(t.S));
}

// 4. Rapid rejoin: leave and join again before the first reply lands. The first reply belongs to the old choice.
{ const t = setup(); B.renderBoard(); await flush(); const first = t.cloud.calls[0];
  leave(); join(); await flush();
  const second = t.cloud.calls[1]; ok('4a rejoining asks again', !!second);
  first.res(rank2of10(first.period)); await flush(); await flush();
  ok('4b the reply from before leaving is ignored', !shows2() && noRank(t.S) && /Loading/.test(list()), list().slice(0, 80));
  second?.res([{ period: second.period, rank: 5, name: 'Me', score: 40, me: true, players: 10 }]); await flush(); await flush();
  ok('4c the new reply shows', /#5/.test(list()) && t.S.board.month?.rank === 5);
  second && t.cloud.prizeCalls.at(-1)?.res(null); await flush();
}

// 5. Account switch while a reply is in flight (no app hook: the request itself notices).
{ const t = setup(); B.renderBoard(); await flush(); const call = t.cloud.calls[0];
  const other = server('uB'); t.cloud = other;
  call.res(rank2of10(call.period)); await flush(); await flush();
  ok('5a a reply asked for account A is not shown to account B', !shows2() && noRank(t.S));
  ok('5b and nothing is saved under either account', !t.S.board?.month);
  // With the app's hook (sign-out / sign-in call resetBoard), a rank saved for A is also forgotten.
  t.S.board = { month: { period: call.period, uid: 'uA', rank: 2, players: 10, at: Date.now() } };
  B.resetBoard?.('account');
  ok('5c resetting on account change clears the saved rank', noRank(t.S));
}

// 6. Coach change while a reply is in flight.
{ const t = setup(); B.renderBoard(); await flush(); const call = t.cloud.calls[0];
  t.S.cloud.coach = 'Another coach';
  call.res(rank2of10(call.period)); await flush(); await flush();
  ok('6a a reply from the old coach community is not shown or saved', !shows2() && noRank(t.S));
}

// 7. Leaving the board screen (route change) while loading.
{ const t = setup(); B.renderBoard(); await flush(); const call = t.cloud.calls[0];
  B.leaveBoardScreen?.();
  call.res(rank2of10(call.period)); await flush(); await flush();
  ok('7a a reply that lands after leaving the screen is not saved', noRank(t.S) && call.signal?.aborted === true);
}

// 8. Period rollover while loading: the weekly reply for last week arrives after Monday 00:00 (Asia/Dubai).
{ const real = Date.now, sun = Date.parse('2026-12-20T23:59:30+04:00'); Date.now = () => sun;
  try {
    const t = setup(); B.setRange('week'); B.renderBoard(); await flush(); const call = t.cloud.calls[0];
    Date.now = () => sun + 60e3; // Monday 21 Dec, 00:00:30
    call.res([{ period: call.period, rank: 2, name: 'Me', score: 70, me: true, players: 10 }]); await flush(); await flush();
    ok('8a last week\'s reply is not saved or shown as this week\'s', noRank(t.S) && !shows2());
  } finally { Date.now = real; B.setRange('month'); }
}

// 9. Private members never see a cached rank on the Progress card, and the private line tells the truth about the server.
{ const t = setup({ consent: 'private' });
  t.S.board = { week: { period: 'W2026-12-14', uid: 'uA', rank: 2, players: 10, at: Date.now() } };
  B.renderBoardCard();
  ok('9a a cached rank is never read as consent', /Private/.test(el('#boardCardRank').textContent));
  t.S.profile.compRemovalPending = true; B.renderBoard(); await flush();
  ok('9b a pending removal is described as pending, not done', /next time the app syncs/.test(list()) && !/confirmed/.test(list()));
}

console.log(fail ? `board-privacy: ${fail} of ${pass + fail} FAILED` : `board-privacy: all ${pass} pass`); process.exit(fail ? 1 : 0);
