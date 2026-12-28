// "Connect WHOOP, Oura or Garmin": the folded settings card. Logic, wording and the server contract are in
// js/wear-cloud.js. Everything read stays in the phone's own store (S.wear, S.health); nothing here is part of what
// js/sync.js sends. With no runtime config a provider says "Not available yet" and shows no button.
//
// Mounting (done by the caller): put wearCloudHTML(S, cfg) where the card should be, then call initWearCloud once.
//   ctx = { S, persist, toast, cfg, openUrl?, onChange?, redirectUri? }
//     cfg          runtime config: { server, redirectUri?, whoop: { clientId }, oura: { clientId }, garmin: { … } }
//     openUrl(u)   opens the provider's sign-in page (in the phone app: the system browser). Default: this window.
//     onChange()   called after a read or a disconnect changed S.health.data, so Today and Sleep can redraw.
//   handleWearCallback(url)   call it with the return address when the phone app is reopened by a link.
import { PROVIDERS, PROVIDER_IDS, STATUS_LINE, REMOVED_SCOPE, status, configured, consentFor, countFrom, beginConnect, pendingFor, completeConnect, syncProvider, disconnect, removedText } from './wear-cloud.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BTN = 'style="min-height:44px"';
export const REREAD_MS = 3 * 3600e3; // read again when the app opens, at most every 3 hours (the providers limit requests)
let ctx = null, consentOpen = null, armed = null;

const when = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const CONNECT_ERR = Object.freeze({
  denied: 'You chose not to share. Nothing was connected.',
  state_mismatch: 'That sign-in could not be matched to this phone, so it was not used. Please try again.',
  network: 'No connection just now. Please try again.',
});

function rowHTML(S, cfg, p, now) {
  const P = PROVIDERS[p], st = status(S, p, cfg, now), w = S?.wear?.[p] || {}, c = countFrom(S, p), on = st === 'connected' || st === 'expired' || st === 'error';
  const lines = [w.status === 'rate_limited' ? STATUS_LINE.rate_limited : STATUS_LINE[st]];
  if (on && w.at) lines.push(`Last read: ${when(w.at)}.`);
  if (on) lines.push(`${c.nights} nights and ${c.readings} readings from ${P.label} are on this phone.`);
  if (st !== 'not_configured') lines.push(P.status);
  const head = `<div class="hrow"><div><b>${esc(P.label)}</b><span class="muted small" style="display:block" data-wear-status="${esc(st)}">${esc(lines.join(' '))}</span></div></div>`;
  let body = '';
  if (st === 'not_configured') body = '';
  else if (consentOpen === p) body = `<div class="stack" style="gap:6px" data-wear-consent="${esc(p)}"><span class="eyebrow">Before you connect ${esc(P.label)}</span><ul class="issues" style="margin:0">${consentFor(p, cfg).map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <div class="btn-row"><button type="button" class="ghost" ${BTN} data-wear="notnow:${esc(p)}">Not now</button><button type="button" class="cta" ${BTN} data-wear="agree:${esc(p)}">Agree and connect</button></div></div>`;
  else if (st === 'off') body = `<div class="btn-row"><button type="button" class="ghost" ${BTN} data-wear="connect:${esc(p)}">Connect ${esc(P.label)}</button></div>`;
  else body = `<div class="btn-row">${st === 'expired' ? `<button type="button" class="ghost" ${BTN} data-wear="connect:${esc(p)}">Connect again</button>` : `<button type="button" class="ghost" ${BTN} data-wear="sync:${esc(p)}">Read again</button>`}<button type="button" class="ghost" ${BTN} data-wear="disconnect:${esc(p)}">${armed === p ? 'Tap again to disconnect and delete. This cannot be undone.' : `Disconnect ${esc(P.label)}`}</button></div>${armed === p ? `<p class="muted small" style="margin:0">${esc(REMOVED_SCOPE)}</p>` : ''}`;
  return `<div class="stack" style="gap:8px" data-wear-row="${esc(p)}">${head}${body}</div>`;
}

/** The whole folded card. Pure: (S, cfg) → HTML. */
export function wearCloudHTML(S, cfg, { now = Date.now(), open = false } = {}) {
  const any = PROVIDER_IDS.some(p => configured(p, cfg));
  const intro = any ? 'Read your sleep, resting heart rate and HRV straight from your band or ring\'s own account. It stays on this phone and is not sent to your coach.'
    : 'Not available yet. Until it is, a band, ring or watch that writes to Apple Health or Health Connect can be read from there.';
  return `<details class="card" id="wearCloud"${open ? ' open' : ''}><summary>Connect WHOOP, Oura or Garmin</summary><div class="stack" id="wearCloudBody" style="margin-top:14px"><p class="muted small" style="margin:0">${esc(intro)}</p>${PROVIDER_IDS.map(p => rowHTML(S, cfg, p, now)).join('')}<p class="muted small" style="margin:0">A night or reading this phone already has from another source is kept as it is. Each source keeps its own normal.</p></div></details>`;
}

export function renderWearCloud() {
  const el = globalThis.document?.getElementById('wearCloud'); if (!el || !ctx) return;
  const t = globalThis.document.createElement('template'); t.innerHTML = wearCloudHTML(ctx.S, ctx.cfg, { open: el.open });
  el.replaceWith(t.content.firstElementChild);
}
const done = () => { ctx.persist?.(); ctx.onChange?.(); renderWearCloud(); };
const redirectUri = () => ctx.redirectUri || ctx.cfg?.redirectUri || (globalThis.location ? globalThis.location.origin + globalThis.location.pathname : '');

async function read(p, { say = false } = {}) {
  const r = await syncProvider(ctx.S, p, { cfg: ctx.cfg });
  if (r.status === 'busy') return r;
  done();
  if (say) ctx.toast?.(r.status === 'ok' ? `Read from ${PROVIDERS[p].label}: ${r.stats.nights} nights.` : STATUS_LINE[r.status] || STATUS_LINE.error);
  return r;
}
/** Finish a sign-in from the address the provider sent the person back to. Safe to call with any address. */
export async function handleWearCallback(url) {
  if (!ctx || !pendingFor(ctx.S, url)) return false;
  const r = await completeConnect(ctx.S, url, ctx.cfg);
  ctx.persist?.(); renderWearCloud();
  if (!r.ok) { ctx.toast?.(CONNECT_ERR[r.error] || 'The sign-in did not finish. Nothing was connected. Please try again.'); return true; }
  ctx.toast?.(`${PROVIDERS[r.provider].label} is connected. Reading your nights now.`);
  await read(r.provider, { say: true });
  return true;
}
/** Read connected providers again if the last read is older than REREAD_MS (or when forced). */
export async function refreshWearCloud(force = false) {
  if (!ctx) return;
  for (const p of PROVIDER_IDS) {
    const w = ctx.S.wear?.[p];
    if (status(ctx.S, p, ctx.cfg) !== 'connected' && !(w?.status === 'error' && w.token?.access)) continue;
    if (!force && w?.at && Date.now() - w.at < REREAD_MS) continue;
    await read(p);
  }
}

async function onClick(e) {
  const b = e.target.closest?.('[data-wear]'); if (!b || !ctx) return;
  const [act, p] = String(b.dataset.wear).split(':'); if (!PROVIDERS[p]) return;
  if (act !== 'disconnect') armed = null;
  if (act === 'connect') { consentOpen = p; renderWearCloud(); return; }
  if (act === 'notnow') { consentOpen = null; renderWearCloud(); return; }
  if (act === 'agree') {
    consentOpen = null;
    try {
      const url = await beginConnect(ctx.S, p, ctx.cfg, { redirectUri: redirectUri() });
      ctx.persist?.(); renderWearCloud(); // the state must be saved before the person leaves to sign in
      if (ctx.openUrl) ctx.openUrl(url); else globalThis.location?.assign(url);
    } catch { renderWearCloud(); ctx.toast?.(STATUS_LINE.not_configured); }
    return;
  }
  if (act === 'sync') { b.disabled = true; await read(p, { say: true }); return; }
  if (act === 'disconnect') {
    if (armed !== p) { armed = p; renderWearCloud(); return; } // two taps: deleting is not undoable
    armed = null; b.disabled = true;
    const r = await disconnect(ctx.S, p, { cfg: ctx.cfg });
    done(); ctx.toast?.(removedText(p, r));
  }
}

export function initWearCloud(c) {
  ctx = c;
  const doc = globalThis.document, loc = globalThis.location;
  doc?.addEventListener('click', e => { onClick(e).catch(err => console.warn('wear-cloud', err)); });
  doc?.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') refreshWearCloud().catch(() => {}); });
  // Back from the provider's sign-in page in this same window: finish, then take the code or token out of the address bar.
  const back = loc && pendingFor(ctx.S, loc.href) ? handleWearCallback(loc.href).then(() => { try { globalThis.history?.replaceState(null, '', loc.origin + loc.pathname); } catch { /* the address stays; the state is already used up */ } }) : Promise.resolve();
  back.then(() => refreshWearCloud()).catch(err => console.warn('wear-cloud', err));
  renderWearCloud();
}
