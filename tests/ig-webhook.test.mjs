// QK brief 02 (25 Dec 2026), section 3: the permissioned Instagram connection, tested with LOCALLY SIGNED fixtures.
// Nothing here talks to Meta. The app secret, the account id and every sender are made up in this file. A pass here
// means the code handles these deliveries as written; it does not mean a real Instagram account has been connected.
import { makeIntake, memStore, sign, verifySignature, challenge, readEvents, mediaKeyOf, CODE_RE, DEFAULTS } from '../supabase/functions/_shared/igshare.js';
import { makeHandler } from '../supabase/functions/ig-webhook/handler.js';
import { IG_FLAGS, igFlag, setIgFlag, MARKET_CAPABILITY, transferOffered } from '../js/ig-flags.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const SECRET = 'test-secret-current', OLD = 'test-secret-previous', ACCOUNT = '17840000000000001', URL0 = 'https://qk.test/functions/v1/ig-webhook';
const enc = o => new TextEncoder().encode(typeof o === 'string' ? o : JSON.stringify(o));
const KARAHI = 'Chicken karahi serves 4\n1 kg boneless chicken\n300 g tomatoes\n400 g dahi\n280 g onion\n40 g oil';
const reel = (code, title = KARAHI) => ({ type: 'ig_reel', payload: { url: `https://www.instagram.com/reel/${code}/`, ...(title == null ? {} : { title }) } });
function world(cfg = {}) {
  const clock = { t: 1_800_000_000_000 }, store = memStore(), calls = [];
  const k = makeIntake({ store, now: () => clock.t, cfg: { enabled: true, verifyToken: 'verify-me', appSecrets: [SECRET, OLD], accountId: ACCOUNT, pepper: 'pepper', inbox: 'qk.test', ...cfg }, model: cfg.model || null });
  let n = 0;
  const body = (sender, message, o = {}) => ({ object: 'instagram', entry: [{ id: o.entryId || ACCOUNT, time: clock.t, messaging: [{ sender: { id: sender }, recipient: { id: o.recipient || ACCOUNT }, timestamp: o.ts ?? clock.t, message: { mid: o.mid || `m${++n}`, ...message } }] }] });
  const post = async (b, o = {}) => { const raw = o.raw || enc(b); return k.webhook(new Request(URL0, { method: 'POST', body: raw, headers: o.header === null ? {} : { 'x-hub-signature-256': o.header || await sign(o.secret || SECRET, raw) } })); };
  const link = async (uid, sender) => { const p = await k.pairStart(uid); await post(body(sender, { text: p.code })); return k.pairConfirm(uid, true); };
  return { k, store, clock, body, post, link, calls, shares: () => [...store._t.shares.values()], jobs: () => [...store._t.jobs.values()] };
}

/* ---------- Everything is off unless switched on ---------- */
const none = { getItem: () => null };
check('every switch is off by default', Object.values(IG_FLAGS).every(v => v === false) && ['fromInstagram', 'directShare', 'bulkTransfer', 'videoReading'].every(n => igFlag(n, none) === false));
check('the parts cannot be on without the whole; video reading cannot be switched on at all', (() => { const m = new Map(), st = { getItem: k => m.get(k) || null, setItem: (k, v) => m.set(k, v) }; setIgFlag('directShare', true, st); const a = igFlag('directShare', st); setIgFlag('fromInstagram', true, st); let threw = false; try { setIgFlag('videoReading', true, st); } catch { threw = true; } return a === false && igFlag('directShare', st) === true && threw && igFlag('videoReading', st) === false; })());
check('old-saves transfer is offered only when the switch is on AND the server says it is available', transferOffered({ transfer: { available: true } }, none) === false && transferOffered({ transfer: { available: false } }, { getItem: () => '{"fromInstagram":true,"bulkTransfer":true}' }) === false && transferOffered({ transfer: { available: true } }, { getItem: () => '{"fromInstagram":true,"bulkTransfer":true}' }) === true);
check('no market is reported as working with a real account', ['PK', 'AE'].every(m => MARKET_CAPABILITY[m].directShare === 'locally-tested' && MARKET_CAPABILITY[m].bulkTransfer === 'awaiting-external-approval' && MARKET_CAPABILITY[m].videoReading === 'unavailable') && !JSON.stringify(MARKET_CAPABILITY).includes('verified-real-account'));
{
  const h = makeHandler({ env: () => undefined, store: memStore() });
  check('the function answers 404 to everything until it is switched on', (await h(new Request(URL0 + '?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1'))).status === 404 && (await h(new Request(URL0, { method: 'POST', body: '{}' }))).status === 404 && (await h(new Request(URL0 + '/list', { method: 'POST', body: '{}' }))).status === 404);
}

/* ---------- The subscription check ---------- */
check('challenge: the right token echoes the challenge', (() => { const c = challenge(URL0 + '?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=1158201444', 'verify-me'); return c.status === 200 && c.body === '1158201444'; })());
check('challenge: a wrong token, a wrong mode, no token set, or an odd challenge is refused', challenge(URL0 + '?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=1', 'verify-me').status === 403 && challenge(URL0 + '?hub.mode=unsubscribe&hub.verify_token=verify-me&hub.challenge=1', 'verify-me').status === 403 && challenge(URL0 + '?hub.mode=subscribe&hub.verify_token=&hub.challenge=1', '').status === 403 && challenge(URL0 + '?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=%3Cscript%3E', 'verify-me').status === 400);

/* ---------- The signature, over the raw bytes ---------- */
{
  const raw = enc('{"object":"instagram","entry":[],"note":"é ✓"}');
  check('a body signed with the app secret verifies', await verifySignature(raw, await sign(SECRET, raw), [SECRET]));
  check('the previous secret still verifies while a secret is being rotated', await verifySignature(raw, await sign(OLD, raw), [SECRET, OLD]) && !(await verifySignature(raw, await sign(OLD, raw), [SECRET])));
  check('the same JSON re-serialised (one space added) does not verify: the check is on the bytes', !(await verifySignature(enc('{"object": "instagram","entry":[],"note":"é ✓"}'), await sign(SECRET, raw), [SECRET])));
  check('wrong secret, missing header, sha1 header, short or non-hex signature, no secret configured: all refused', !(await verifySignature(raw, await sign('other', raw), [SECRET])) && !(await verifySignature(raw, null, [SECRET])) && !(await verifySignature(raw, 'sha1=abc', [SECRET])) && !(await verifySignature(raw, 'sha256=abcd', [SECRET])) && !(await verifySignature(raw, 'sha256=' + 'z'.repeat(64), [SECRET])) && !(await verifySignature(raw, await sign(SECRET, raw), [])));
  const w = world();
  check('webhook: no signature → 401; bad signature → 401; nothing stored', (await w.post(w.body('111', { attachments: [reel('AAAAA11111')] }), { header: null })).status === 401 && (await w.post(w.body('111', { attachments: [reel('AAAAA11111')] }), { secret: 'wrong' })).status === 401 && w.shares().length === 0 && w.k.counts()['rejected:signature'] === 2);
  check('webhook: signed but not JSON → 400; a body over the limit → 413 before anything is read', (await w.post(null, { raw: enc('not json') })).status === 400 && (await w.post(null, { raw: new Uint8Array(DEFAULTS.maxBody + 1) })).status === 413);
  check('webhook: other methods are refused', (await w.k.webhook(new Request(URL0, { method: 'PUT', body: '{}' }))).status === 405);
}

/* ---------- Pairing ---------- */
{
  const w = world();
  check('a share from someone who is not connected is accepted (200) and leaves no record at all', (await w.post(w.body('111', { attachments: [reel('AAAAA11111')] }))).status === 200 && w.shares().length === 0 && w.jobs().length === 0 && w.store._t.links.size === 0 && w.k.counts()['ignored:unlinked'] === 1);
  const p = await w.k.pairStart('user-A');
  check('a signed-in account gets a short code that expires', p.ok && CODE_RE.test(p.code) && p.expiresAt === w.clock.t + DEFAULTS.pairTtlMs && p.inbox === 'qk.test');
  check('the code itself is not stored, only its hash', !JSON.stringify([...w.store._t.pairs.values()]).includes(p.code.slice(3)));
  await w.post(w.body('111', { text: `hi ${p.code.toLowerCase()} thanks` }));
  check('the code sent from Instagram makes a pending link, shown back as a hint only', (await w.k.pairStatus('user-A')).state === 'pending' && (await w.k.pairStatus('user-A')).hint === '…111');
  check('the sender\'s Instagram id is kept only as a salted hash', !JSON.stringify([...w.store._t.links.values()]).includes('"111"') && [...w.store._t.links.values()][0].senderHash.length === 64);
  await w.post(w.body('111', { attachments: [reel('AAAAA11111')] }));
  check('nothing is taken while the link is only pending', w.shares().length === 0);
  check('the account confirms in the app; only then is it connected', (await w.k.pairConfirm('user-A', true)).state === 'connected' && (await w.k.pairStatus('user-A')).state === 'connected');
  // replay and expiry
  const before = w.store._t.links.size;
  await w.post(w.body('222', { text: p.code }));
  check('the same code sent again by someone else does nothing (single use)', w.store._t.links.size === before && w.k.counts()['pair:bad-code'] === 1);
  const p2 = await w.k.pairStart('user-B'); w.clock.t += DEFAULTS.pairTtlMs + 1;
  await w.post(w.body('222', { text: p2.code }));
  check('an expired code does nothing', (await w.k.pairStatus('user-B')).state === 'none' && w.k.counts()['pair:bad-code'] === 2);
  // collision
  const p3 = await w.k.pairStart('user-B'); await w.post(w.body('111', { text: p3.code }));
  check('an Instagram account already connected to one QK account cannot be claimed by another', (await w.k.pairStatus('user-B')).state === 'collision' && (await w.k.pairStatus('user-A')).state === 'connected' && w.k.counts()['pair:collision'] === 1);
  // a guess
  await w.post(w.body('333', { text: 'QK-ABCDEFGH' }));
  check('a guessed code makes nothing', w.k.counts()['pair:bad-code'] === 3 && !(await w.store.linkBySender('whatever')));
  // "no, not me"
  const w2 = world(), q = await w2.k.pairStart('user-C'); await w2.post(w2.body('444', { text: q.code }));
  check('"No, not me" drops the link', (await w2.k.pairConfirm('user-C', false)).state === 'none' && (await w2.k.pairStatus('user-C')).state === 'none');
  // too many codes
  const w3 = world(); let last; for (let i = 0; i < DEFAULTS.pairPerHour + 1; i++) last = await w3.k.pairStart('user-D');
  check('asking for codes over and over is limited', last.ok === false && last.why === 'rate');
  check('a new code replaces the old one (one live code per account)', w3.store._t.pairs.size === 1);
}

/* ---------- Deliveries ---------- */
{
  const w = world(); await w.link('user-A', '111');
  const first = w.body('111', { attachments: [reel('AAAAA11111')] }, { mid: 'mid-1' });
  const r1 = await w.post(first);
  check('a share from a connected client is received and queued, and the webhook answers at once', r1.status === 200 && (await r1.text()) === 'EVENT_RECEIVED' && w.shares().length === 1 && w.shares()[0].state === 'received' && w.jobs().length === 1 && w.jobs()[0].state === 'queued');
  await w.post(first); await w.post(first);
  check('Meta\'s retries of the same delivery change nothing (idempotent)', w.shares().length === 1 && w.jobs().length === 1 && w.k.counts().duplicate === 2);
  await w.post(w.body('111', { attachments: [reel('AAAAA11111')] }, { mid: 'mid-2' }));
  check('the same post sent again in a new message is one recipe, not two', w.shares().length === 1 && w.jobs().length === 1);
  check('reading happens in the worker, not in the webhook', (await w.k.work()) === 1 && w.shares()[0].state === 'extracted' && w.shares()[0].x.dish === 'chicken_karahi' && w.shares()[0].x.servings === 4);
  await w.post(w.body('111', { attachments: [reel('AAAAA11111', KARAHI + '\n1 tsp cumin')] }, { mid: 'mid-3' }));
  check('the same post with a changed caption is a new version, kept beside the old one', w.shares().length === 2 && w.shares().map(s => s.ver).sort().join() === '1,2');
  await w.post(w.body('111', { attachments: [reel('BBBBB22222', null)] }, { mid: 'mid-4' }));
  check('a share with no caption passed on is "unavailable": stored honestly, never guessed, no job', w.shares().find(s => s.mediaKey === 'ig:reel:BBBBB22222').state === 'unavailable' && w.jobs().length === 2);
  const l = await w.k.list('user-A');
  check('the owner\'s list shows only safe fields (no caption text, no sender, no media key)', l.shares.length === 3 && l.shares.every(s => !('text' in s) && !('owner' in s) && !('mediaKey' in s) && !('mid' in s)) && l.shares.find(s => s.state === 'extracted').src.link === 'https://www.instagram.com/reel/AAAAA11111/');
}
{
  const w = world(); await w.link('user-A', '111');
  await w.post(w.body('111', { attachments: [reel('CCCCC33333')] }, { recipient: '999999' }));
  await w.post(w.body('111', { attachments: [reel('CCCCC33333')] }, { entryId: '999999' }));
  check('a delivery addressed to a different account is ignored', w.shares().length === 0 && w.k.counts()['ignored:wrong-recipient'] === 2);
  await w.post(w.body('111', { attachments: [reel('CCCCC33333')] }, { ts: w.clock.t - DEFAULTS.maxAgeMs - 1 }));
  await w.post(w.body('111', { attachments: [reel('CCCCC33333')] }, { ts: w.clock.t + DEFAULTS.futureMs + 1 }));
  check('a delivery older than Meta\'s retry window, or dated in the future, is a replay and is ignored', w.shares().length === 0 && w.k.counts()['ignored:stale'] === 2);
  await w.post(w.body('111', { is_echo: true, attachments: [reel('CCCCC33333')] }));
  await w.post(w.body('111', { is_unsupported: true }));
  await w.post(w.body('111', { attachments: [{ type: 'image', payload: { url: 'https://cdn.example/x.jpg' } }] }));
  await w.post(w.body('111', { attachments: [{ type: 'story_mention', payload: { url: 'https://cdn.example/s' } }] }));
  await w.post(w.body('111', { text: 'hello, can you help with my plan?' }));
  await w.post({ object: 'page', entry: [] });
  await w.post({ object: 'instagram', entry: [{ id: ACCOUNT, changes: [{ field: 'comments', value: {} }] }] });
  check('echoes, unsupported messages, photos, story mentions, ordinary chat and other event kinds make no recipe', w.shares().length === 0 && w.jobs().length === 0);
  await w.post(w.body('111', { attachments: [reel('DDDDD44444'), { type: 'ig_post', payload: { url: 'https://www.instagram.com/p/EEEEE55555/', title: 'Daal masoor serves 2\n200 g dry masoor\n20 g oil' } }, { type: 'image', payload: { url: 'https://cdn.example/x.jpg' } }] }));
  check('one message with two posts and a photo is two shares', w.shares().length === 2 && w.shares().map(s => s.srcType).sort().join() === 'ig_post,ig_reel');
  await w.post(w.body('111', { attachments: [{ type: 'share', payload: { url: 'https://www.instagram.com/p/FFFFF66666/' } }, { type: 'ig_post', payload: { url: 'https://www.instagram.com/p/FFFFF66666/', title: 'x' } }] }));
  check('the old "share" form beside the new "ig_post" form for one post is one share', w.shares().filter(s => s.mediaKey === 'ig:p:FFFFF66666').length === 1);
  const mid = 'mid-del'; await w.post(w.body('111', { attachments: [reel('GGGGG77777')] }, { mid })); await w.k.work();
  await w.post(w.body('111', { is_deleted: true }, { mid }));
  check('a message the client unsends removes its share and its caption', (() => { const s = w.shares().find(x => x.mid === mid); return s.state === 'removed' && s.text === null && s.x === null && s.link === null; })());
  check('media identity: the documented id when present, else the post address; a temporary file address is not an identity', mediaKeyOf('ig_reel', { reel_video_id: '178999', url: 'https://lookaside.fbsbx.com/x' }) === 'id:178999' && mediaKeyOf('ig_post', { url: 'https://www.instagram.com/someone/p/ABCDE12345/?igsh=zz' }) === 'ig:p:ABCDE12345' && mediaKeyOf('ig_reel', { url: 'https://lookaside.fbsbx.com/ig_messaging_cdn/?asset_id=1&signature=x' }) === null && mediaKeyOf('ig_reel', { url: 'https://www.instagram.com.evil.example/reel/ABCDE12345/' }) === null);
  check('only an https instagram.com address is ever kept as the link', readEvents({ object: 'instagram', entry: [{ id: ACCOUNT, messaging: [{ sender: { id: '1' }, recipient: { id: ACCOUNT }, timestamp: 1, message: { mid: 'x', attachments: [{ type: 'ig_reel', payload: { url: 'javascript:alert(1)', title: 'x' } }] } }] }] })[0].items[0].link === null);
}

/* ---------- Two clients, one post; ownership ---------- */
{
  const w = world(); await w.link('user-A', '111'); await w.link('user-B', '222');
  await w.post(w.body('111', { attachments: [reel('HHHHH88888')] })); await w.post(w.body('222', { attachments: [reel('HHHHH88888')] })); await w.k.work();
  const la = await w.k.list('user-A'), lb = await w.k.list('user-B');
  check('two clients send the same post: each has their own share, and neither sees the other\'s', la.shares.length === 1 && lb.shares.length === 1 && la.shares[0].sid !== lb.shares[0].sid && w.shares().length === 2);
  check('one client cannot remove or read another\'s share', (await w.k.remove('user-B', la.shares[0].sid)).ok === false && (await w.store.shareOf('user-B', la.shares[0].sid)) === null && (await w.k.list('user-C')).shares.length === 0);
  check('an owner can remove their own share; its caption goes with it', (await w.k.remove('user-A', la.shares[0].sid)).ok && w.shares().find(s => s.sid === la.shares[0].sid).text === null && (await w.k.list('user-A')).shares[0].state === 'removed');
  check('export gives an owner everything held for them, and only theirs', (await w.k.exportAll('user-B')).shares.length === 1 && (await w.k.exportAll('user-B')).shares[0].text === KARAHI && (await w.k.exportAll('user-B')).link.state === 'connected');
}

/* ---------- Revoked while jobs are waiting or running ---------- */
{
  const w = world(); await w.link('user-A', '111');
  for (const c of ['JJJJJ00001', 'JJJJJ00002', 'JJJJJ00003']) await w.post(w.body('111', { attachments: [reel(c)] }));
  const d = await w.k.disconnect('user-A');
  check('disconnect cancels the waiting work and stops new shares at once', d.cancelled === 3 && (await w.k.work()) === 0 && w.shares().every(s => s.state === 'received') && (await w.post(w.body('111', { attachments: [reel('JJJJJ00004')] }))).status === 200 && w.shares().length === 3);
  const w2 = world(); await w2.link('user-A', '111');
  await w2.post(w2.body('111', { attachments: [reel('KKKKK00001')] }));
  const claim = w2.store.claim.bind(w2.store); let cut = false;
  w2.store.claim = async (...a) => { const got = await claim(...a); if (!cut) { cut = true; for (const l of await w2.store.linksOf('user-A')) await w2.store.putLink({ ...l, state: 'revoked' }); } return got; }; // revoked after the job was taken
  await w2.k.work();
  check('a job already running when the link is revoked writes nothing', w2.shares()[0].state === 'revoked' && w2.shares()[0].x === null && w2.shares()[0].text === null);
  const w3 = world(); await w3.link('user-A', '111'); await w3.post(w3.body('111', { attachments: [reel('LLLLL00001')] })); await w3.k.work();
  const dd = await w3.k.disconnect('user-A', { deleteShares: true });
  check('disconnect and delete removes every imported share and job on the server', dd.deleted === 1 && w3.shares().length === 0 && w3.jobs().length === 0 && (await w3.k.pairStatus('user-A')).state === 'none');
}

/* ---------- Rate limits, retries, bounded work ---------- */
{
  const w = world({ sharesPerHour: 5 }); await w.link('user-A', '111');
  for (let i = 0; i < 8; i++) await w.post(w.body('111', { attachments: [reel(`MMMMM${String(i).padStart(5, '0')}`)] }));
  check('one sender is limited per hour; the webhook still answers 200 so Meta does not retry', w.shares().length === 5 && w.k.counts()['ignored:rate'] === 3);
  const many = world({ concurrency: 2 }); await many.link('user-A', '111');
  for (let i = 0; i < 5; i++) await many.post(many.body('111', { attachments: [reel(`NNNNN${String(i).padStart(5, '0')}`)] }));
  let peak = 0, live = 0; const put = many.store.putShare.bind(many.store);
  many.store.putShare = async r => { if (r.state === 'extracting') { live++; peak = Math.max(peak, live); } if (r.state === 'extracted') live--; return put(r); };
  check('the worker handles a bounded number at once and a bounded number per call', (await many.k.work({ max: 3 })) <= 4 && peak <= 2 && many.shares().filter(s => s.state === 'extracted').length >= 3);
  // a failing extraction is retried with a wait, then given up
  const f = world(); await f.link('user-A', '111'); await f.post(f.body('111', { attachments: [reel('OOOOO00001')] }));
  const putS = f.store.putShare.bind(f.store); f.store.putShare = async r => { if (r.state === 'extracted') throw new Error('disk full'); return putS(r); };
  await f.k.work();
  check('a failed read is marked for another try, not lost and not shown as done', f.shares()[0].state === 'retrying' && f.jobs()[0].state === 'queued' && f.jobs()[0].notBefore > f.clock.t && (await f.k.work()) === 0);
  f.clock.t += 60e3; await f.k.work(); f.clock.t += 120e3; await f.k.work();
  check(`after ${DEFAULTS.maxAttempts} tries it is marked failed, and stops`, f.shares()[0].state === 'failed' && f.jobs()[0].state === 'done' && f.jobs()[0].attempts === DEFAULTS.maxAttempts && (await f.k.work()) === 0);
}

/* ---------- The optional AI reader ---------- */
{
  const seen = [], model = async req => { seen.push(req); return { v: 1, dish: 'chicken karahi', servings: 4, servingsEvidence: 'serves 4', ingredients: [{ name: 'boneless chicken', qty: 800, unit: 'g', evidence: '800 g boneless chicken' }, { name: 'oil', qty: 99, unit: 'tbsp', evidence: '99 tbsp oil' }] }; };
  const text = 'Chicken karahi serves 4. Take 800 g boneless chicken and cook it down, oil as needed';
  const off = world({ model, ai: { enabled: true } }); await off.link('user-A', '111'); await off.post(off.body('111', { attachments: [reel('PPPPP00001', text)] })); await off.k.work();
  check('the AI reader is never asked unless the owner allowed it', seen.length === 0 && off.shares()[0].usedModel === false);
  const on = world({ model, ai: { enabled: true } }); await on.link('user-A', '111'); await on.k.setConsent('user-A', { ai: true }); await on.post(on.body('111', { attachments: [reel('PPPPP00002', text)] })); await on.k.work();
  check('when allowed it is sent the caption only: no account, no sender, no health information', seen.length === 1 && Object.keys(seen[0]).sort().join() === 'maxOutputTokens,schema,system,user' && !/user-A|111|allerg|target|kcal goal/i.test(JSON.stringify(seen[0]).replace(text, '')));
  check('a complete caption never goes to the AI reader (the words were enough)', await (async () => { const n = seen.length; await on.post(on.body('111', { attachments: [reel('PPPPP00003')] })); await on.k.work(); return seen.length === n; })());
  check('an amount the model made up (not in the caption) is not used', !JSON.stringify(on.shares()[0].x.ingredients).includes('1336') && !on.shares()[0].x.ingredients.some(i => i.ing === 'oil' && i.grams > 0));
  const dis = world({ model, ai: { enabled: false } }); await dis.link('user-A', '111'); await dis.k.setConsent('user-A', { ai: true }); const n0 = seen.length; await dis.post(dis.body('111', { attachments: [reel('PPPPP00004', text)] })); await dis.k.work();
  check('with the AI reader switched off on the server it is not asked even with consent', seen.length === n0);
}

/* ---------- Old saves by Meta's own transfer: one interface, closed ---------- */
{
  const w = world(); await w.link('user-A', '111');
  check('the capability is "not available" for both markets in this build', ['PK', 'AE'].every(m => w.k.transferCapability(m).available === false && w.k.transferCapability(m).why === 'not-approved-by-meta-for-this-market'));
  check('transfer intake is refused while unavailable, and stores nothing', (await w.k.intakeTransfer('user-A', 'AE', [{ title: KARAHI, url: 'https://www.instagram.com/p/QQQQQ00001/', srcType: 'ig_post' }])).ok === false && w.shares().length === 0);
  const t = world({ transfer: { approved: true, markets: ['AE'] } }); await t.link('user-A', '111');
  check('a market is available only when it is listed as approved', t.k.transferCapability('AE').available && !t.k.transferCapability('PK').available);
  const res = await t.k.intakeTransfer('user-A', 'AE', [{ title: KARAHI, url: 'https://www.instagram.com/p/QQQQQ00001/', srcType: 'ig_post' }, { title: 'Sunset in Hunza 🏔️', url: 'https://www.instagram.com/p/QQQQQ00002/' }, { title: 'New drop Friday 👟 sizes 6 to 12', url: 'https://www.instagram.com/p/QQQQQ00003/' }, { title: KARAHI, url: 'https://www.instagram.com/p/QQQQQ00001/', srcType: 'ig_post' }]);
  check('(fixture) a transfer keeps recipes only: unrelated saves are dropped before storage, repeats are one', res.ok && res.taken === 1 && res.dropped === 2 && t.shares().length === 1 && t.shares()[0].via === 'transfer');
  await t.post(t.body('111', { attachments: [{ type: 'ig_post', payload: { url: 'https://www.instagram.com/p/QQQQQ00001/', title: KARAHI } }] }));
  check('(fixture) a post that came by transfer and is then sent by message is still one recipe', t.shares().length === 1);
  check('(fixture) transfer for someone not connected is refused', (await t.k.intakeTransfer('user-Z', 'AE', [{ title: KARAHI, url: 'https://www.instagram.com/p/QQQQQ00009/' }])).ok === false);
}

/* ---------- The function's own routes ---------- */
{
  const env = n => ({ IG_SHARE_ENABLED: '1', IG_VERIFY_TOKEN: 'verify-me', IG_APP_SECRET: SECRET, IG_ACCOUNT_ID: ACCOUNT, IG_PEPPER: 'p', IG_WORKER_KEY: 'wk', SUPABASE_URL: 'https://supa.test' })[n];
  const fakeAuth = async (url, o = {}) => (String(url).endsWith('/auth/v1/user') && o.headers?.authorization === 'Bearer good-token' ? new Response(JSON.stringify({ id: 'user-A' })) : new Response('', { status: 401 }));
  const deferred = [], h = makeHandler({ env, fetch: fakeAuth, store: memStore(), defer: p => deferred.push(p) });
  const call = (path, body, token) => h(new Request(`${URL0}${path}`, { method: 'POST', body: JSON.stringify(body || {}), headers: token ? { authorization: `Bearer ${token}` } : {} }));
  check('app routes need a signed-in client', (await call('/list')).status === 401 && (await call('/pair/start', {}, 'bad-token')).status === 401);
  const ps = await (await call('/pair/start', {}, 'good-token')).json();
  check('a signed-in client gets a code through the function', ps.ok && CODE_RE.test(ps.code));
  check('the worker route needs its own key', (await call('/work')).status === 401 && (await h(new Request(`${URL0}/work`, { method: 'POST', headers: { 'x-worker-key': 'wk' } }))).status === 200);
  check('capability reports old-saves transfer as unavailable and video reading as off', await (async () => { const c = await (await call('/capability', { market: 'PK' }, 'good-token')).json(); return c.transfer.available === false && c.videoReading === false; })());
  check('GET with the right token answers the challenge through the function', await (async () => { const r = await h(new Request(`${URL0}?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=4242`)); return r.status === 200 && (await r.text()) === '4242'; })());
  const raw = enc({ object: 'instagram', entry: [] });
  check('a signed delivery through the function is answered 200 and the worker is kicked afterwards, not before', (await h(new Request(URL0, { method: 'POST', body: raw, headers: { 'x-hub-signature-256': await sign(SECRET, raw) } }))).status === 200 && deferred.length === 1);
  check('an oversized app request and a broken one are refused', (await call('/remove', { sid: 'x'.repeat(5000) }, 'good-token')).status === 413 && (await h(new Request(`${URL0}/list`, { method: 'POST', body: '{', headers: { authorization: 'Bearer good-token' } }))).status === 400);
}

/* ---------- What is logged ---------- */
{
  const w = world(); await w.link('user-A', '111'); await w.post(w.body('111', { attachments: [reel('RRRRR00001')] })); await w.k.work();
  const c = JSON.stringify(w.k.counts());
  check('the counters hold numbers only: no id, link, caption or sender', !/111|user-A|RRRRR|karahi|instagram\.com/i.test(c) && Object.values(w.k.counts()).every(v => Number.isInteger(v)));
}

console.log(fails ? `\n${fails} failed` : '\nall Instagram intake checks pass (locally signed fixtures; no real account)');
process.exit(fails ? 1 : 0);
