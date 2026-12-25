// Recipes shared to QK's own Instagram inbox: the server side (QK brief 02 section 3, 25 Dec 2026).
// Plain JavaScript with web-standard APIs only (Web Crypto, Request/Response), so the same code runs on Supabase
// (Deno), in a small Node server for local work (tools/ig-share-server.mjs) and in the Node tests.
//
// What this file is, and is not:
//   • It is the code path a real Meta webhook would take. It has been exercised ONLY with locally signed fixtures
//     (tests/ig-webhook.test.mjs). It has never received a delivery from Meta and no Instagram account is connected.
//   • Meta's requirements as checked on 25 Dec 2026 are in docs/brief-02/META-REQUIREMENTS.md, including the items
//     that could not be confirmed from Meta's pages. Field names that Instagram's own webhook pages do not document
//     (title, reel_video_id, id) are read defensively: when they are absent the share is simply "unavailable".
//
// The webhook does four things and nothing slow: check the signature on the raw bytes, check who it is for, write a
// de-duplicated job, answer 200. Reading the recipe happens later in work(). No health information is ever stored or
// sent here: allergies, targets and the plan stay on the phone, which decides what each share becomes.
import { readRecipe, gaps, validateExtraction, modelRequest, MAX_TEXT } from './recipe-reader.js';

export const IGSHARE_VERSION = 1;
export const DEFAULTS = Object.freeze({
  maxBody: 256 * 1024,        // [J] a messaging webhook batch is small; anything larger is refused unread
  maxAgeMs: 48 * 3600e3,      // Meta retries for up to 36 hours (Graph API webhooks guide); older is a replay. [J] 48 h
  futureMs: 10 * 60e3,        // [J] clock skew allowed
  pairTtlMs: 10 * 60e3,       // [J] a pairing code lives ten minutes and works once
  pairPerHour: 5,             // [J] codes one account may ask for in an hour
  sharesPerHour: 60,          // [J] shares one sender may send in an hour before the rest wait
  pairTriesPerHour: 10,       // [J] wrong codes one sender may send in an hour
  maxAttempts: 3,             // [J] tries for one extraction
  concurrency: 4,             // [J] jobs worked at once
  maxAttachments: 10,         // [J] per message
});
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const unhex = s => (typeof s === 'string' && /^[0-9a-f]+$/i.test(s) && s.length % 2 === 0 ? Uint8Array.from(s.match(/../g).map(h => parseInt(h, 16))) : null);
export async function sha256(text) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(String(text)))); }
const hmacKey = secret => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
/** The header Meta sends for a body: "sha256=<hex>". Used by the tests to sign fixtures and by nothing else. */
export async function sign(secret, raw) { return 'sha256=' + hex(await crypto.subtle.sign('HMAC', await hmacKey(secret), raw)); }
/**
 * Check X-Hub-Signature-256 over the RAW request bytes (never over re-serialised JSON). Web Crypto's verify does the
 * comparison in constant time. `secrets` may hold the current and the previous app secret, so a secret can be
 * rotated without dropping deliveries.
 */
export async function verifySignature(raw, header, secrets = []) {
  const m = /^sha256=([0-9a-f]{64})$/i.exec(String(header || '').trim()); if (!m) return false;
  const sig = unhex(m[1]); if (!sig) return false;
  for (const s of secrets.filter(Boolean)) { try { if (await crypto.subtle.verify('HMAC', await hmacKey(s), sig, raw)) return true; } catch { /* a bad key never verifies */ } }
  return false;
}
/** The subscription check Meta makes once: hub.mode=subscribe, hub.verify_token, hub.challenge → echo the challenge. */
export function challenge(url, verifyToken) {
  const q = new URL(url).searchParams;
  if (q.get('hub.mode') !== 'subscribe' || !verifyToken || q.get('hub.verify_token') !== verifyToken) return { status: 403, body: '' };
  const c = q.get('hub.challenge') || ''; return /^[\w.-]{1,200}$/.test(c) ? { status: 200, body: c } : { status: 400, body: '' };
}

/* ---------- Reading a delivery ---------- */
const SHARE_TYPES = { ig_reel: 'ig_reel', reel: 'ig_reel', ig_post: 'ig_post', post: 'ig_post', share: 'legacy' };
const idOk = v => (typeof v === 'string' || typeof v === 'number') && /^[\w.:-]{1,80}$/.test(String(v));
/** A stable name for a piece of media: its documented id when the payload has one, else the post's own address
 *  (instagram.com/reel/<code> or /p/<code>). A temporary file address is not an identity. */
export function mediaKeyOf(type, p = {}) {
  const id = p.reel_video_id ?? p.id ?? p.media_id ?? p.ig_post_media_id;
  if (idOk(id)) return `id:${id}`;
  try { const u = new URL(String(p.url || '')); if (/(^|\.)instagram\.com$/i.test(u.hostname)) { const m = /^\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]{5,40})/.exec(u.pathname); if (m) return `ig:${m[1].replace(/s$/, '')}:${m[2]}`; } } catch { /* not an address */ }
  return null;
}
const permalinkOf = p => { try { const u = new URL(String(p?.url || '')); return /(^|\.)instagram\.com$/i.test(u.hostname) && u.protocol === 'https:' ? `https://www.instagram.com${u.pathname}` : null; } catch { return null; } };
/**
 * Turn the JSON body into events. Nothing in the message is trusted to say who the client is: only sender.id (the
 * Instagram-scoped id Meta attaches) is used, and only after the signature has been checked.
 * Returns [{ kind: 'share'|'text'|'delete'|'ignored', why?, sender, recipient, mid, ts, items?, text? }].
 */
export function readEvents(body, cfg = DEFAULTS) {
  const out = [];
  if (!body || body.object !== 'instagram' || !Array.isArray(body.entry)) return [{ kind: 'ignored', why: 'not-instagram' }];
  for (const entry of body.entry.slice(0, 1000)) for (const ev of (Array.isArray(entry?.messaging) ? entry.messaging : []).slice(0, 1000)) {
    const base = { sender: idOk(ev?.sender?.id) ? String(ev.sender.id) : null, recipient: idOk(ev?.recipient?.id) ? String(ev.recipient.id) : null, entryId: idOk(entry?.id) ? String(entry.id) : null, mid: typeof ev?.message?.mid === 'string' ? ev.message.mid.slice(0, 300) : null, ts: Number.isFinite(ev?.timestamp) ? ev.timestamp : null };
    const msg = ev?.message;
    if (!msg || !base.sender || !base.recipient || !base.mid) { out.push({ ...base, kind: 'ignored', why: msg ? 'malformed' : 'not-a-message' }); continue; }
    if (msg.is_echo || msg.is_self) { out.push({ ...base, kind: 'ignored', why: 'echo' }); continue; }
    if (msg.is_deleted) { out.push({ ...base, kind: 'delete' }); continue; }
    if (msg.is_unsupported) { out.push({ ...base, kind: 'ignored', why: 'unsupported' }); continue; }
    const atts = Array.isArray(msg.attachments) ? msg.attachments.slice(0, cfg.maxAttachments) : [];
    const items = [];
    for (const a of atts) {
      const t = SHARE_TYPES[a?.type]; if (!t) continue;
      const p = a.payload && typeof a.payload === 'object' ? a.payload : {};
      items.push({ srcType: t, mediaKey: mediaKeyOf(a.type, p), link: permalinkOf(p), title: typeof p.title === 'string' ? p.title : null });
    }
    // Meta sent the old `share` form beside the new `ig_post` form for a while: one post, counted once.
    const modern = items.filter(i => i.srcType !== 'legacy');
    const kept = modern.length ? [...modern, ...items.filter(i => i.srcType === 'legacy' && i.mediaKey && !modern.some(m => m.mediaKey === i.mediaKey || (m.link && m.link === i.link)) && modern.length < items.length - modern.length)] : items;
    const uniq = []; for (const i of kept) if (!uniq.some(u => u.mediaKey && u.mediaKey === i.mediaKey)) uniq.push(i);
    if (uniq.length) out.push({ ...base, kind: 'share', items: uniq.map(i => ({ ...i, srcType: i.srcType === 'legacy' ? 'ig_post' : i.srcType })) });
    else if (typeof msg.text === 'string' && msg.text.trim()) out.push({ ...base, kind: 'text', text: msg.text.slice(0, 200) });
    else out.push({ ...base, kind: 'ignored', why: atts.length ? 'unsupported-attachment' : 'empty' });
  }
  return out.length ? out : [{ kind: 'ignored', why: 'no-events' }];
}

/* ---------- A store for tests and local work (the same interface the database store implements) ---------- */
export function memStore() {
  const t = { links: new Map(), pairs: new Map(), deliveries: new Map(), shares: new Map(), jobs: new Map(), hits: [], n: 0 };
  const id = p => `${p}-${(++t.n).toString(36).padStart(5, '0')}`; // letters, digits and hyphens only, like the uuids in production
  return {
    _t: t,
    async firstDelivery(key, at) { if (t.deliveries.has(key)) return false; t.deliveries.set(key, at); return true; },
    async hit(bucket, windowMs, now) { t.hits = t.hits.filter(h => now - h.at < 3600e3 * 2); t.hits.push({ bucket, at: now }); return t.hits.filter(h => h.bucket === bucket && now - h.at < windowMs).length; },
    async putPair(row) { t.pairs.set(row.codeHash, { ...row }); },
    async takePair(codeHash, now) { const p = t.pairs.get(codeHash); if (!p || p.usedAt || p.expiresAt <= now) return null; p.usedAt = now; return { ...p }; },
    async pairOf(uid, now) { return [...t.pairs.values()].filter(p => p.uid === uid && !p.usedAt && p.expiresAt > now).sort((a, b) => b.expiresAt - a.expiresAt)[0] || null; },
    async dropPairs(uid) { for (const [k, p] of t.pairs) if (p.uid === uid) t.pairs.delete(k); },
    async linkBySender(senderHash) { return [...t.links.values()].find(l => l.senderHash === senderHash && l.state !== 'revoked') || null; },
    async linksOf(uid) { return [...t.links.values()].filter(l => l.uid === uid && l.state !== 'revoked').map(l => ({ ...l })); },
    async putLink(row) { const l = { id: row.id || id('lnk'), ...row }; t.links.set(l.id, l); return { ...l }; },
    async shareByKey(owner, mediaKey) { return [...t.shares.values()].filter(s => s.owner === owner && s.mediaKey === mediaKey).sort((a, b) => b.ver - a.ver)[0] || null; },
    async shareByMid(owner, mid) { return [...t.shares.values()].filter(s => s.owner === owner && s.mid === mid); },
    async putShare(row) { const s = { sid: row.sid || id('sh'), ...row }; t.shares.set(s.sid, s); return { ...s }; },
    async shareOf(owner, sid) { const s = t.shares.get(sid); return s && s.owner === owner ? { ...s } : null; },
    async sharesOf(owner, since = 0) { return [...t.shares.values()].filter(s => s.owner === owner && s.updatedAt > since).map(s => ({ ...s })); },
    async deleteShares(owner) { let n = 0; for (const [k, s] of t.shares) if (s.owner === owner) { t.shares.delete(k); n++; } for (const [k, j] of t.jobs) if (j.owner === owner) t.jobs.delete(k); return n; },
    async enqueue(job) { const j = { jid: id('job'), attempts: 0, state: 'queued', ...job }; t.jobs.set(j.jid, j); return { ...j }; },
    async claim(n, now) { const got = [...t.jobs.values()].filter(j => j.state === 'queued' && (j.notBefore || 0) <= now).sort((a, b) => a.at - b.at).slice(0, n); for (const j of got) { j.state = 'working'; j.attempts++; j.claimedAt = now; } return got.map(j => ({ ...j })); },
    async putJob(j) { t.jobs.set(j.jid, { ...j }); },
    async jobsOf(owner) { return [...t.jobs.values()].filter(j => j.owner === owner).map(j => ({ ...j })); },
    async cancelJobs(owner, state) { let n = 0; for (const j of t.jobs.values()) if (j.owner === owner && (j.state === 'queued' || j.state === 'working')) { j.state = state; n++; } return n; },
  };
}

/* ---------- The intake ---------- */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
export const CODE_RE = /\bQK-?([A-HJKMNP-Z2-9]{8})\b/i;
function newCode() { const b = crypto.getRandomValues(new Uint8Array(8)); return [...b].map(x => CODE_ALPHABET[x % CODE_ALPHABET.length]).join(''); }
const publicShare = s => ({ sid: s.sid, src: { type: s.srcType, link: s.link || null }, at: s.at, ver: s.ver, fp: s.fp, state: s.state, reason: s.reason || null, attempts: s.attempts || 0, x: s.state === 'extracted' ? s.x : null, title: s.state === 'extracted' ? (s.x?.title || s.x?.dishEvidence || null) : null, updatedAt: s.updatedAt, via: s.via });

/**
 * cfg: { enabled, verifyToken, appSecrets: [current, previous?], accountId, pepper (for hashing sender ids), inbox
 *        (the handle clients open), ai: { enabled }, transfer: { approved: false, markets: [] }, ...DEFAULTS }
 * store: see memStore(). now: () => ms. model: async (request) => object (the AI reader; absent = never called).
 */
export function makeIntake({ store, cfg: given = {}, now = () => Date.now(), model = null }) {
  const cfg = { ...DEFAULTS, ...given }, counts = {};
  const count = (k, n = 1) => { counts[k] = (counts[k] || 0) + n; }; // numbers only: no ids, links or text
  const senderHash = id => sha256(`${cfg.pepper || ''}|ig|${id}`);

  async function onEvents(events) {
    const t = now();
    for (const ev of events) {
      if (ev.kind === 'ignored') { count(`ignored:${ev.why}`); continue; }
      // Only messages addressed to QK's own professional account are read.
      if (!cfg.accountId || ev.recipient !== String(cfg.accountId) || (ev.entryId && ev.entryId !== String(cfg.accountId))) { count('ignored:wrong-recipient'); continue; }
      if (ev.ts == null || t - ev.ts > cfg.maxAgeMs || ev.ts - t > cfg.futureMs) { count('ignored:stale'); continue; }
      const sh = await senderHash(ev.sender), link = await store.linkBySender(sh);
      if (ev.kind === 'text') {
        const m = CODE_RE.exec(ev.text); if (!m) { count('ignored:text'); continue; }
        if (!(await store.firstDelivery(await sha256(`mid|${ev.mid}`), t))) { count('duplicate'); continue; }
        if ((await store.hit(`pairtry:${sh}`, 3600e3, t)) > cfg.pairTriesPerHour) { count('ignored:rate'); continue; }
        const pair = await store.takePair(await sha256(`${cfg.pepper || ''}|code|${m[1].toUpperCase()}`), t);
        if (!pair) { count('pair:bad-code'); continue; }                       // wrong, used or expired: nothing is said back
        if (link && link.uid !== pair.uid) { count('pair:collision'); await store.putLink({ uid: pair.uid, senderHash: null, state: 'collision', at: t, updatedAt: t }); continue; }
        if (link && link.uid === pair.uid && link.state === 'connected') { count('pair:already'); continue; }
        for (const old of (await store.linksOf(pair.uid)).filter(l => l.state !== 'connected')) await store.putLink({ ...old, state: 'revoked', updatedAt: t });
        await store.putLink({ ...(link || {}), uid: pair.uid, senderHash: sh, hint: `…${ev.sender.slice(-3)}`, state: 'pending', ai: false, at: t, updatedAt: t });
        count('pair:pending');
        continue;
      }
      // A share or a delete from someone who is not a connected client leaves no recipe record behind.
      if (!link || link.state !== 'connected') { count('ignored:unlinked'); continue; }
      if (ev.kind === 'delete') { for (const s of await store.shareByMid(link.uid, ev.mid)) await store.putShare({ ...s, state: 'removed', x: null, text: null, link: null, updatedAt: t }); count('removed'); continue; }
      for (const [i, item] of ev.items.entries()) {
        if (!(await store.firstDelivery(await sha256(`mid|${ev.mid}|${i}`), t))) { count('duplicate'); continue; }   // a retried delivery
        if ((await store.hit(`share:${sh}`, 3600e3, t)) > cfg.sharesPerHour) { count('ignored:rate'); continue; }
        await takeShare(link.uid, { ...item, mid: ev.mid, at: ev.ts, via: 'dm' }, t);
      }
    }
  }
  /** One source item for one owner: de-duplicated by owner + media identity + content. Returns the share row. */
  async function takeShare(owner, item, t) {
    const text = typeof item.title === 'string' ? item.title : null;
    const fp = await sha256(`${IGSHARE_VERSION}|${text ?? ''}`);
    const prev = item.mediaKey ? await store.shareByKey(owner, item.mediaKey) : null;
    if (prev && prev.fp === fp && prev.state !== 'removed') { count('duplicate'); return prev; }                    // the same post again: no new recipe, job or signal
    const usable = text != null && text.trim().length > 0 && text.length <= MAX_TEXT;
    const row = await store.putShare({ owner, mediaKey: item.mediaKey || null, srcType: item.srcType, link: item.link || null, mid: item.mid || null, via: item.via, at: item.at, ver: prev ? prev.ver + 1 : 1, fp,
      text: usable ? text : null, state: usable ? 'received' : 'unavailable', reason: usable ? null : (text && text.length > MAX_TEXT ? 'too-long' : 'no-text-supplied'), attempts: 0, x: null, updatedAt: t });
    count(prev ? 'reshared-changed' : 'received');
    if (usable) await store.enqueue({ owner, sid: row.sid, at: t, ver: row.ver }); else count('unavailable');
    return row;
  }

  /** The HTTP face of the webhook. Always quick: nothing here reads a recipe. */
  async function webhook(req) {
    if (!cfg.enabled) return new Response('', { status: 404 });
    if (req.method === 'GET') { const c = challenge(req.url, cfg.verifyToken); return new Response(c.body, { status: c.status, headers: { 'content-type': 'text/plain' } }); }
    if (req.method !== 'POST') return new Response('', { status: 405 });
    if (+req.headers.get('content-length') > cfg.maxBody) return new Response('', { status: 413 });
    const raw = new Uint8Array(await req.arrayBuffer());
    if (raw.byteLength > cfg.maxBody) return new Response('', { status: 413 });
    if (!(await verifySignature(raw, req.headers.get('x-hub-signature-256'), cfg.appSecrets || []))) { count('rejected:signature'); return new Response('', { status: 401 }); }
    let body; try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)); } catch { count('rejected:json'); return new Response('', { status: 400 }); }
    try { await onEvents(readEvents(body, cfg)); } catch (e) { count('error:intake'); return new Response('', { status: 500 }); } // Meta retries; deliveries are idempotent
    return new Response('EVENT_RECEIVED', { status: 200, headers: { 'content-type': 'text/plain' } });
  }

  /* ----- Pairing: a signed-in QK account asks for a code; the client sends it from Instagram; the app confirms ----- */
  async function pairStart(uid) {
    const t = now(); if (!uid) return { ok: false, why: 'signed-out' };
    if ((await store.hit(`pair:${uid}`, 3600e3, t)) > cfg.pairPerHour) return { ok: false, why: 'rate' };
    await store.dropPairs(uid);                                                   // one live code per account
    const code = newCode(), expiresAt = t + cfg.pairTtlMs;
    await store.putPair({ uid, codeHash: await sha256(`${cfg.pepper || ''}|code|${code}`), expiresAt, at: t });
    return { ok: true, code: `QK-${code}`, expiresAt, inbox: cfg.inbox || null };
  }
  async function pairStatus(uid) {
    const t = now(), links = await store.linksOf(uid), l = links.find(x => x.state === 'connected') || links.find(x => x.state === 'pending') || links.find(x => x.state === 'collision') || null;
    if (l) return { state: l.state, hint: l.hint || null, handle: l.handle || null, ai: !!l.ai, at: l.at };
    const p = await store.pairOf(uid, t); return p ? { state: 'code', expiresAt: p.expiresAt } : { state: 'none' };
  }
  /** The signed-in account says "yes, that is my Instagram" (or no). Only then is anything received. */
  async function pairConfirm(uid, yes) {
    const t = now(), l = (await store.linksOf(uid)).find(x => x.state === 'pending'); if (!l) return { ok: false, why: 'nothing-pending' };
    const other = await store.linkBySender(l.senderHash);
    if (other && other.id !== l.id && other.uid !== uid) { await store.putLink({ ...l, state: 'revoked', updatedAt: t }); return { ok: false, why: 'collision' }; }
    for (const old of (await store.linksOf(uid)).filter(x => x.id !== l.id)) await store.putLink({ ...old, state: 'revoked', updatedAt: t }); // relinking replaces the old one
    await store.putLink({ ...l, state: yes ? 'connected' : 'revoked', updatedAt: t });
    return { ok: true, state: yes ? 'connected' : 'none' };
  }
  async function setConsent(uid, { ai }) { const l = (await store.linksOf(uid)).find(x => x.state === 'connected'); if (!l) return { ok: false }; await store.putLink({ ...l, ai: ai === true, updatedAt: now() }); return { ok: true }; }
  /** Stop: no new shares are taken, waiting work is cancelled. deleteShares also removes what was imported. */
  async function disconnect(uid, { deleteShares = false } = {}) {
    const t = now(); for (const l of await store.linksOf(uid)) await store.putLink({ ...l, state: 'revoked', updatedAt: t });
    await store.dropPairs(uid); const cancelled = await store.cancelJobs(uid, 'revoked');
    const deleted = deleteShares ? await store.deleteShares(uid) : 0;
    return { ok: true, cancelled, deleted };
  }
  const list = async (uid, since = 0) => ({ v: IGSHARE_VERSION, at: now(), shares: (await store.sharesOf(uid, since)).map(publicShare) });
  async function remove(uid, sid) { const s = await store.shareOf(uid, sid); if (!s) return { ok: false, why: 'not-yours' }; await store.putShare({ ...s, state: 'removed', x: null, text: null, link: null, updatedAt: now() }); return { ok: true }; }
  const exportAll = async uid => ({ v: IGSHARE_VERSION, exportedAt: now(), link: await pairStatus(uid), shares: (await store.sharesOf(uid, 0)).map(s => ({ ...publicShare(s), text: s.text })) });

  /* ----- The worker: reading, outside the webhook, a few at a time, with retries ----- */
  async function workOne(job) {
    const t = now(), s = await store.shareOf(job.owner, job.sid);
    const done = async (state, more = {}) => { await store.putJob({ ...job, state: state === 'queued' ? 'queued' : 'done', result: state, ...more }); };
    if (!s || s.ver !== job.ver || s.state === 'removed') return done('removed');
    const link = (await store.linksOf(job.owner)).find(l => l.state === 'connected');
    if (!link) { await store.putShare({ ...s, state: 'revoked', text: null, updatedAt: t }); return done('revoked'); }   // disconnected while it waited
    await store.putShare({ ...s, state: 'extracting', attempts: job.attempts, updatedAt: t });
    try {
      let x = readRecipe(s.text), usedModel = false;
      // The AI reader is asked only when the words alone were not enough, the owner allowed it, and it is switched on.
      if (model && cfg.ai?.enabled && link.ai === true && x.ok && gaps(x).length && !x.flags.includes('not-food') && (x.dish || x.ingredients.length || x.unmeasured.length)) {
        const ans = validateExtraction(await model(modelRequest(s.text)), s.text); usedModel = true; count('model:calls');
        if (ans.ok && gaps({ ...x, ingredients: ans.ingredients, unmeasured: ans.unmeasured, servings: ans.servings ?? x.servings }).length < gaps(x).length) x = { ...x, ingredients: ans.ingredients, unmeasured: ans.unmeasured, servings: ans.servings ?? x.servings, servingsEvidence: ans.servingsEvidence ?? x.servingsEvidence, flags: [...new Set([...x.flags, 'from-model'])] };
        else if (!ans.ok) count('model:rejected');
      }
      // Ownership and permission are checked again at the moment of writing.
      const again = await store.shareOf(job.owner, job.sid), still = (await store.linksOf(job.owner)).some(l => l.state === 'connected');
      if (!again || again.ver !== job.ver || again.state === 'removed') return done('removed');
      if (!still) { await store.putShare({ ...again, state: 'revoked', text: null, x: null, updatedAt: now() }); return done('revoked'); }
      await store.putShare({ ...again, state: 'extracted', x, usedModel, attempts: job.attempts, reason: null, updatedAt: now() });
      count('extracted'); return done('extracted');
    } catch (e) {
      count('error:extract');
      const last = job.attempts >= cfg.maxAttempts;
      await store.putShare({ ...s, state: last ? 'failed' : 'retrying', reason: 'extraction-failed', attempts: job.attempts, updatedAt: now() });
      return last ? done('failed') : store.putJob({ ...job, state: 'queued', notBefore: now() + 30e3 * 2 ** (job.attempts - 1) }); // [J] 30 s, 60 s back-off
    }
  }
  /** Work up to `max` waiting jobs, `concurrency` at a time. Returns how many were handled. */
  async function work({ max = 20 } = {}) {
    let n = 0;
    while (n < max) { const batch = await store.claim(Math.min(cfg.concurrency, max - n), now()); if (!batch.length) break; await Promise.all(batch.map(workOne)); n += batch.length; }
    return n;
  }

  /* ----- Old saves by Meta's own transfer: one interface, off unless really approved for that market ----- */
  /** { available, market, why }. Never true from configuration alone in this build: see docs/brief-02. */
  const transferCapability = (market) => { const ok = cfg.transfer?.approved === true && Array.isArray(cfg.transfer.markets) && cfg.transfer.markets.includes(market); return { available: ok, market, why: ok ? null : 'not-approved-by-meta-for-this-market' }; };
  /** Items from an authorised transfer: [{ mediaKey, link, title, srcType }]. Anything that is not a recipe is
   *  dropped BEFORE it is stored or read by a model. The same post already shared by DM is not taken twice. */
  async function intakeTransfer(uid, market, items = []) {
    if (!transferCapability(market).available) return { ok: false, why: 'unavailable' };
    if (!(await store.linksOf(uid)).some(l => l.state === 'connected')) return { ok: false, why: 'not-connected' };
    let taken = 0, dropped = 0;
    for (const it of items.slice(0, 5000)) {
      const x = readRecipe(typeof it?.title === 'string' ? it.title : '');
      if (!x.ok || x.flags.includes('not-food') || (!x.dish && !x.ingredients.length)) { dropped++; continue; }
      const before = counts.received || 0; await takeShare(uid, { srcType: it.srcType === 'ig_reel' ? 'ig_reel' : 'ig_post', mediaKey: mediaKeyOf(it.srcType, it), link: permalinkOf(it), title: it.title, at: now(), via: 'transfer' }, now());
      if ((counts.received || 0) > before) taken++;
    }
    count('transfer:dropped-unrelated', dropped);
    return { ok: true, taken, dropped };
  }
  return { webhook, onEvents, pairStart, pairStatus, pairConfirm, setConsent, disconnect, list, remove, exportAll, work, transferCapability, intakeTransfer, counts: () => ({ ...counts }), cfg };
}
