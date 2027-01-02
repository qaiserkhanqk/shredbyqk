// Hair screen (Longevity tab): profile, care plan, comb count, pull test guide, optional parting photos, the person's own
// patterns, and the doctor card. Logic in js/hair.js. Everything stays on this phone: answers and counts in the app
// store (so they are in the backup file and in "Delete all my data"); photos only if the person chooses to keep them,
// in this phone's own storage (IndexedDB 'shred_hair'), never uploaded and never in the backup file.
// Cycle dates are read from the encrypted cycle store only while drawing, only when she turns it on, and never stored.
import * as H from './hair.js';
import * as B from './bloods.js';
import { uvEstimate as UV } from './skin.js';
import { beauty, isMinor } from './beauty/profile.js';
import * as FO from './beauty/focus.js';
import { foodWords, dishFits } from './hair-foods.js'; // food allergies and diet (1 Jan 2027)
import { readProtoFlags } from './proto-flags.js';
import { checkHTML } from './longevity-plan.js'; // scalp scanner prototype (js/scalp-ui.js), OFF by default // today's focus and the red-flag sources (14 Dec 2026 5/5 work (hair))
import * as SC from './scalp.js'; // newest comparable scalp result for the Scan scalp card (19 Dec 2026)
import * as CMP from './skin-compare.js'; // may these two photos be compared (audit A04, A10, 26 Dec 2026)
import * as LB from './shed-lookback.js'; // 23 Dec 2026: what her own log held 2 to 4 months before the shedding started

let X = null, editing = false, hold = null, /* the "tick any" question still open */ starts = null, sessionPhoto = '', urls = [];
let back = false; const asked = []; // the questions she has just answered, newest last, for the Back button
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
// Stored in the shared beauty profile: S.beauty.hair (js/beauty/profile.js), next to S.beauty.skin.
const st = () => { const h = beauty(X.S).hair; h.profile ||= {}; h.counts ||= []; h.pulls ||= []; h.photos ||= []; return h; };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** First sentence, then the rest (for the "More" fold). */
const split = t => { const m = String(t || '').match(/^.*?[.!?](\s|$)/); const a = m ? m[0].trim() : String(t || ''); return [a, String(t || '').slice(a.length).trim()]; };

/* ---------- Photo storage (only when "keep photos" is on) ---------- */
const db = () => new Promise((res, rej) => { const r = indexedDB.open('shred_hair', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); /* let go when a restore or "Delete all my data" needs the store */ res(r.result); }; r.onerror = () => rej(r.error); });
const put = async (id, blob) => { const d = await db(); await new Promise((res, rej) => { const t = d.transaction('photos', 'readwrite'); t.objectStore('photos').put(blob, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); d.close(); };
/** Every picture that is really on this phone: Map(id → blob). Records say what was saved; only this says what is there. */
const stored = async () => { const d = await db(); try { return await new Promise((res, rej) => { const m = new Map(), r = d.transaction('photos').objectStore('photos').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return res(m); if (c.value?.size > 0) m.set(c.key, c.value); c.continue(); }; r.onerror = () => rej(r.error); }); } finally { d.close(); } };
const clearAll = async () => { const d = await db(); try { await new Promise((res, rej) => { const t = d.transaction('photos', 'readwrite'); t.objectStore('photos').clear(); t.oncomplete = res; t.onerror = () => rej(t.error); }); } finally { d.close(); } }; // rejects on failure (19 Dec 2026)
async function shrink(file) {
  const img = await createImageBitmap(file), w = 480, h = Math.round(img.height / img.width * w), c = document.createElement('canvas');
  c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  const stats = H.photoLight(g.getImageData(0, 0, w, h).data); // light relative to the picture, so dark hair is not "too dark"
  return { blob: await new Promise(r => c.toBlob(r, 'image/jpeg', 0.75)), light: stats.mean, stats };
}

export function initHair(x) {
  X = x;
  $('#hair').addEventListener('click', onClick);
  $('#hair').addEventListener('change', onChange);
}

const region = () => H.regionOf({ shopsIn: X.S.profile?.shopsIn, city: X.place?.()?.name || X.S.prefs?.prayer?.city });
const minor = () => isMinor(X.S);
/** Last 7 days of food against targets (js/nutrition.js through X.N); false when there is no food log or no targets. */
function foodLow(endAt = Date.now()) {
  // Only fully logged days count: a day marked "I didn't log everything" or with one snack is unknown (13 Dec 2026 review).
  try { const t = X.N?.targets(X.S.profile); if (!t) return null; const inc = X.S.food?.incomplete || {}, key = at => { const x = new Date(at); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => ({ ...X.N.dayTotals(X.S.food?.log || [], endAt - i * DAY), incomplete: !!inc[key(endAt - i * DAY)] })); return days.filter(H.coveredDay).length >= 4 ? H.lowFood(days, t) : null; } catch { return null; }
}
/** Weekly sources for the pattern engine, from the app's own logs. */
function sources() {
  const s = st(), out = {};
  if (s.useCycle && starts) out.starts = starts;
  if (X.S.food?.log?.length) { const fw = {}; const first = Math.min(...X.S.food.log.map(e => e.at)); for (let t = Date.now(); t > first - 7 * DAY; t -= 7 * DAY) { const v = foodLow(t); if (v != null) fw[H.weekKey(t)] = v; } out.foodWeeks = fw; }
  if ((X.S.readiness || []).length) { const by = {}; for (const r of X.S.readiness) (by[H.weekKey(r.at)] ||= []).push(r);
    const ww = {}; for (const [k, xs] of Object.entries(by)) if (xs.length >= 3) { const a = f => xs.reduce((p, r) => p + (+r[f] || 0), 0) / xs.length; ww[k] = a('sleepQ') >= 5 || a('stress') >= 5; } out.wellWeeks = ww; }
  // Body stress weeks (js/bodyload.js history, phone only): a week counts as high with 3 or more high days; fewer than
  // 3 scored days is unknown. Absent when the app has no Body stress history.
  const bl = X.S.dayBrain?.bodyLoad?.days;
  if (bl && typeof bl === 'object') { const by = {}; for (const [k, v] of Object.entries(bl)) if (v?.l) (by[H.weekKey(new Date(`${k}T12:00`).getTime())] ||= []).push(v.l);
    const sw = {}; for (const [k, xs] of Object.entries(by)) if (xs.length >= 3) sw[k] = xs.filter(l => l === 'high' || l === 'very high').length >= 3; if (Object.keys(sw).length) out.stressWeeks = sw; }
  return out;
}
const srcOf = k => FO.RED_FLAG_SOURCES.hair[k]?.source || '';
/* ---------- Look-back: what her own log held 2 to 4 months before the shedding started (js/shed-lookback.js) ---------- */
const lbOnset = s => LB.onsetOf(s.lookback?.month) || null;
function lbSources(s) {
  const src = sources(), S = X.S, firsts = [S.food?.log?.[0]?.at, S.readiness?.[0]?.at, s.counts[0]?.at, ...B.usableLog(S.longevity?.bloods || []).map(b => b.at)].filter(Number.isFinite);
  const rows = B.usableLog(S.longevity?.bloods || []).filter(B.validEntry).map(e => { const m = B.marker(e.id), has = e.lo != null || e.hi != null; return { id: e.id, name: m.name, value: `${B.show(m, e.unit, e.si)} ${e.unit}`, date: e.at, where: has ? B.whereIn(e.si, { lo: e.lo ?? null, hi: e.hi ?? null }) || 'within' : null }; });
  const ill = Object.entries(S.longevity?.drawContext || {}).filter(([, c]) => c?.ill === 'yes').map(([k]) => B.usableLog(S.longevity?.bloods || []).find(b => (b.draw ? `d:${b.draw}` : null) === k)?.at).filter(Number.isFinite);
  return { logStart: firsts.length ? Math.min(...firsts) : NaN, weekKey: H.weekKey, foodWeeks: src.foodWeeks, wellWeeks: src.wellWeeks, stressWeeks: src.stressWeeks, bloods: rows, illSamples: ill, ticks: s.lookback?.ticks || [] };
}
function lookBackHTML(s) {
  const guess = LB.onsetFromCounts(s.counts), on = lbOnset(s), month = s.lookback?.month || (guess ? `${new Date(guess).getFullYear()}-${String(new Date(guess).getMonth() + 1).padStart(2, '0')}` : '');
  const r = on ? LB.lookBack(on, lbSources(s)) : null, now = new Date(), max = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return `<section class="hr-lb" id="hrLookBack"><span class="eyebrow">Shedding more than usual?</span>
    <label class="field">When did it start?<input id="hrLbMonth" type="month" max="${max}" value="${on ? esc(s.lookback.month) : ''}"${!on && month ? ` placeholder="${esc(month)}"` : ''}></label>
    ${!on && guess ? `<p class="muted small" style="margin:0" id="hrLbGuess">Your comb counts first rose in ${new Date(guess).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}.</p>` : ''}
    ${r ? `<p class="small" style="margin:0" id="hrLbWindow"><b>${esc(r.fromWords)} to ${esc(r.toWords)}</b> in your log:</p>
      ${r.found.length ? `<ul class="sk-list" id="hrLbFound">${r.found.map(f => `<li class="small" data-lb="${esc(f.id)}">${esc(f.text)}</li>`).join('')}</ul>` : '<p class="small" style="margin:0" id="hrLbNone">Nothing unusual in your records for that window.</p>'}
      ${r.logNote ? `<p class="small" style="margin:0" id="hrLbLog">${esc(r.logNote)}</p>` : ''}
      <span class="small"><b>Did any of these happen then?</b></span><div class="chips-wrap" role="group" aria-label="Did any of these happen then">${LB.EVENTS.map(ev => { const onn = (s.lookback?.ticks || []).includes(ev.id); return `<button type="button" class="mchip${onn ? ' on' : ''}" aria-pressed="${onn}" data-hrlbtick="${ev.id}">${esc(ev.label)}</button>`; }).join('')}</div>
      <p class="small" style="margin:0">${esc(LB.NOT_A_CAUSE)}</p>
      <div class="btn-row"><button type="button" class="ghost" data-hrlbcopy>Copy for my doctor</button><button type="button" class="linkbtn small" data-hrlbclear>Clear</button></div>
      <label class="field" id="hrLbManual" hidden>Select this text and copy it<textarea id="hrLbText" rows="6" readonly></textarea></label>
      ${r.notCovered.length ? `<details class="fold"><summary>What your log does not cover</summary><ul class="sk-list">${r.notCovered.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul></details>` : ''}` : ''}
    <details class="fold"><summary>Why?</summary><p class="small">${esc(LB.INTRO)}</p><p class="muted small" data-srcs>${esc(LB.SOURCE)} The 2 to 4 month window is the app's own choice of days.</p></details></section>`;
}
/** Today's focus (js/beauty/focus.js): what today's own logs change. Unknown inputs make no card. */
function focusHTML(s, kid) {
  let f; try {
    const pl = X.place?.(), bloods = B.latestAll(X.S.longevity?.bloods || [], X.S.profile?.sex);
    let uv = null; try { uv = pl ? UV(pl.lat, pl.lng, new Date()) : null; } catch { uv = null; }
    const has = (q, o) => (Array.isArray(s.profile?.[q]) ? s.profile[q].includes(o) : s.profile?.[q] === o);
    const cyc = X.S.profile?.sex === 'female' && s.useCycle ? (starts ? { day: H.cycleDay(FO_KEY(Date.now()), starts), daysToNext: null } : null) : undefined;
    f = FO.focus('hair', { ...FO.gather(X.S, { N: X.N, uv, bloods }), minor: kid, name: foodWords(X.S, s.profile?.diet), foodLow: foodLow(), losing: has('concerns', 'shedding') || has('concerns', 'thinning'), cycle: cyc });
  } catch { return ''; }
  if (!f.cards.length) return ''; // nothing to say today: say nothing
  return `<div class="stack" id="hrFocus" style="gap:6px"><div class="card-head"><b>Today's focus</b><span class="muted small">from your own logs</span></div>
    ${f.cards.length ? f.cards.map(c => { const [line, rest] = split(c.text); // same shape as the plan cards (QK 10 Dec 2026): one short line, the rest under "More", no evidence-level label
      return `<div class="hr-card" data-focus="${c.id}"><b>${esc(c.title)}</b><span class="small">${esc(line)}</span>
      <details class="small"><summary class="linkbtn small">More</summary>${rest ? `<p style="margin:4px 0">${esc(rest)}</p>` : ''}<p class="muted" style="margin:4px 0">Why: it comes from your own logs today.${c.basis === 'J' ? '<span data-srcs> When to show it is our judgement, not a study.</span>' : ''}</p><p class="muted" data-srcs style="margin:0">Source: ${esc(c.source || 'our judgement')}</p></details></div>`; }).join('')
      : '<p class="muted small" style="margin:0" id="hrFocusNone">Nothing in today\'s logs changes your plan.</p>'}
    ${f.unknown.length ? `<p class="muted small" style="margin:0" id="hrFocusUnknown">Not known today: ${esc(f.unknown.join('; '))}.</p>` : ''}
    <details class="small"><summary data-srcs class="linkbtn small">What studies did not find</summary><ul class="sk-list">${f.honest.map(x => `<li class="small muted">${esc(x)}</li>`).join('')}</ul></details></div>`;
}
const FO_KEY = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const H_scans = () => X.S.beauty?.hair?.scalp?.scans || [];
export async function renderHair() {
  const s = st(), p = s.profile, reg = region(), kid = minor();
  // Pre-fill the water answer for the UAE and the Gulf (they can change it).
  const pre = H.waterPrefill(reg); if (pre && p.water == null) { s.profile = H.answer(p, 'water', pre.value); s.waterPrefilled = true; X.persist(); }
  let said = []; try { said = await X.cycleSaid?.() || []; } catch { said = []; } // PCOS she told Cycle, if Cycle may be read
  const prof = H.withTold(s.profile, X.S, { cycleSaid: said }), todo = [...H.missing(s.profile), ...(s.waterPrefilled ? H.QUESTIONS.filter(q => q.id === 'water') : [])] /* a filled-in guess is asked, not counted as her answer (30 Dec 2026) */, flags = H.redFlags(prof, s.counts);
  if (s.useCycle) { try { starts = await X.periodStarts?.(); } catch { starts = null; } } else starts = null;

  // Doctor card first when a red flag applies.
  $('#hrFlags').hidden = !flags.length;
  $('#hrFlags').innerHTML = flags.length ? `<div class="card-head"><b>Please see a doctor about this</b></div>
    <ul class="sk-list">${flags.map(f => `<li class="small" data-flag="${f}">${esc(H.DOCTOR_LINES[f])}</li>`).join('')}</ul>
    <p class="small" style="margin:0" id="hrFlagWho">${esc(FO.SEE_WHO)}</p>
    <details class="small"><summary data-srcs class="linkbtn small">Where this comes from</summary><ul class="sk-list">${flags.map(f => `<li class="small muted">${esc(srcOf(f))}</li>`).join('')}</ul></details>
    <p class="small" style="margin:0">${kid ? 'Tell a parent or carer, and see a doctor. ' : ''}A dermatologist is usually the right person; a GP can start with blood tests.</p>` : '';

  // Hair opens on "Scan scalp" (QK final brief §5, 19 Dec 2026): the newest comparable result, one button, and the
  // routine and history one tap away. Same short flow as Skin's "Scan face".
  { const on = readProtoFlags().scalpScanner && !kid, sc = H_scans(), el = $('#hrCheck'); el.hidden = !on;
    const now = SC.skinNow(sc), last = now.scan ? `Last scan ${day(now.scan.at)}: ${now.skin ? SC.readout(now.scan.view, null, now.skin, {}).lines.map(l => `${l.label.toLowerCase()} ${l.word.toLowerCase()}`).join(', ') : 'scalp skin not readable in that photo'}.` : (sc.length ? `Last photo ${day(Math.max(...sc.map(x => x.at)))}.` : '');
    el.innerHTML = on ? `${checkHTML({ id: 'hr', eyebrow: 'Hair', title: 'Scan scalp', line: 'Guided photos of your parting, hairline and crown, taken the same way each time.', button: 'Scan scalp', attr: 'data-hrscalp data-scanscalp', last })}
      <div class="btn-row sc-links"><button type="button" class="linkbtn small" data-hrscroll="hrProfile">Hair routine</button><button type="button" class="linkbtn small" data-hrscalp>History</button></div>` : ''; }
  $('#hrMinor').hidden = !kid; $('#hrMinor').innerHTML = kid ? `<p class="small" style="margin:0">${esc(H.MINOR_NOTE)}</p>` : '';

  // One question at a time (QK: few words, few taps; 30 Dec 2026: all 11 stood open at once). "Change answers" still lists them all.
  const left = H.QUESTIONS.filter(q => todo.some(x => (x.id || x) === q.id)), one = editing ? null : H.QUESTIONS.find(q => q.id === hold) || left[0] || null;
  const open = editing || !!one, shown = one ? [one] : H.QUESTIONS;
  $('#hrProfile').innerHTML = `<div class="card-head"><b>Your hair profile</b><span class="muted small">${todo.length ? `${H.QUESTIONS.length - todo.length} of ${H.QUESTIONS.length} answered` : 'done'}</span></div>
    ${open ? shown.map(q => `<div class="hr-q"><span class="small"><b>${esc(q.q)}</b></span><div class="chips-wrap" role="group" aria-label="${esc(q.q)}">${q.options.map(o => { const on = [].concat(prof[q.id] ?? []).includes(o.id); return `<button type="button" class="mchip${on ? ' on' : ''}" aria-pressed="${on}" data-hrq="${q.id}|${o.id}">${esc(o.label)}</button>`; }).join('')}</div>
      ${q.id === 'water' && s.waterPrefilled && pre ? `<p class="muted small" style="margin:0" id="hrWaterWhy">${esc(pre.why)}</p>` : ''}</div>`).join('')
      + (one ? (hold && (one.type === 'many' || back) ? '<button type="button" class="cta" data-hrnext>Next</button>' : '') + (asked.length ? '<button type="button" class="linkbtn" data-hrback>Back</button>' : '') : '<button type="button" class="cta" data-hrdone>Done</button>')
      : `<p class="small" style="margin:0">Answers saved on this phone.</p><button type="button" class="linkbtn" data-hredit>Change answers</button>`}`;

  const cards = todo.length > 4 ? [] : H.plan(prof, { region: reg, minor: kid, lowFood: !!foodLow(), name: foodWords(X.S, prof.diet) });
  $('#hrPlan').innerHTML = `${focusHTML(s, kid)}<div class="card-head"><b>Your hair care plan</b></div>
    ${cards.length ? cards.map(c => { const [line, rest] = split(c.text); return `<div class="hr-card" data-card="${c.id}"><b>${esc(c.title)}</b><span class="small">${esc(line)}</span>
      <details class="small"><summary class="linkbtn small">More</summary>${rest ? `<p style="margin:4px 0">${esc(rest)}</p>` : ''}<p class="muted" style="margin:4px 0">Why: ${esc(c.why)}</p></details></div>`; }).join('')
      : '<p class="muted small" style="margin:0" id="hrPlanNeed">Answer the questions above to see your plan.</p>'}
    ${cards.length && !kid ? '<p class="muted small" style="margin:0">Ingredients, not brands. No paid placements.</p>' : ''}`;

  const hasDish = id => !!X.N?.DISH?.[id], fs = H.foods(prof, hasDish, dishFits(X.S));
  $('#hrFood').innerHTML = `<div class="card-head"><b>Foods with protein, iron or vitamin D</b></div>
    <div class="chips-wrap">${fs.map(f => `<span class="mchip">${esc(f.name)} <span class="muted">${f.why.map(w => ({ iron: 'iron', protein: 'protein', vitD: 'vitamin D' }[w])).join(', ')}</span></span>`).join('')}</div>
    <p class="muted small" style="margin:0">No single food makes the difference.</p>`;

  const tr = H.countTrend(s.counts), pts = H.chart(s.counts, 300, 90), due = H.countDue(s.counts);
  $('#hrComb').innerHTML = `<div class="card-head"><b>60-second comb count</b><span class="muted small">${due ? 'once a week' : 'done this week'}</span></div>
    <p class="small" style="margin:0">Comb for 60 seconds over a pale towel, then count the hairs.</p>
    <details><summary class="linkbtn small">How</summary><ol class="small" style="margin:4px 0 0;padding-left:18px">${H.COMB_HOW.map(x => `<li>${esc(x)}</li>`).join('')}</ol><p class="muted small" style="margin:4px 0 0">${esc(H.COMB_NOTE)}</p></details>
    ${pts.length > 1 ? `<svg viewBox="-6 -6 312 102" class="hr-chart" role="img" aria-label="Your weekly comb counts"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${pts.map(q => `${q.x},${q.y}`).join(' ')}"/>${pts.map(q => `<circle cx="${q.x}" cy="${q.y}" r="3"><title>${day(q.at)}: ${q.n}</title></circle>`).join('')}</svg>` : ''}
    ${s.counts.length ? `<p class="small" style="margin:0" id="hrTrend">Last count ${s.counts[s.counts.length - 1].n} on ${day(s.counts[s.counts.length - 1].at)}.${tr ? ` Your first weeks averaged ${tr.first}; your latest weeks ${tr.last} (${tr.dir === 'up' ? 'higher' : tr.dir === 'down' ? 'lower' : 'about the same'}).` : ''}</p>` : ''}
    <div class="lg-row"><label class="field">Hairs counted<input id="hrCount" type="number" inputmode="numeric" min="0" max="500" step="1"></label><button type="button" class="cta" data-hrcount>Save count</button></div>`;

  const lastPull = s.pulls[s.pulls.length - 1];
  $('#hrPull').innerHTML = `<details><summary><b>Pull check: a rough guide</b></summary>
    <ol class="small" style="margin:6px 0;padding-left:18px">${H.PULL_HOW.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <p class="muted small" style="margin:0">${esc(H.PULL_NOTE)}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-hrpull="few">A few came away</button><button type="button" class="ghost" data-hrpull="many">More than 5 each time</button></div>
    ${lastPull ? `<p class="small" style="margin:0" id="hrPullLast">Last time (${day(lastPull.at)}): ${lastPull.r === 'many' ? 'more than 5 each time. Show your doctor.' : 'a few.'}</p>` : ''}</details>`;

  let blobs = new Map(); if (s.keepPhotos) { try { blobs = await stored(); } catch {} }
  const pr = CMP.hairPair(s.photos, p => blobs.has(p.id)), old = urls; urls = [];
  const url = p => { const u = URL.createObjectURL(blobs.get(p.id)); urls.push(u); return u; }, cap = p => `${day(p.at)} · ${H.viewLabel(p.view)}`;
  const fig = (p, name) => `<figure><img src="${url(p)}" alt="${name}, ${day(p.at)}"><figcaption class="muted small">${esc(cap(p))}</figcaption></figure>`;
  $('#hrPhoto').innerHTML = `<details class="hr-photo"${pr.saved.length || sessionPhoto || X.hairLight || $('#hrPhoto details.hr-photo')?.open ? ' open' : ''}><summary><b>Parting and hairline photo</b></summary><div class="stack" style="margin-top:10px">
    <p class="small" style="margin:0">Same spot, light and parting, once a month.</p>
    <label class="check"><input type="checkbox" data-hrkeep ${s.keepPhotos ? 'checked' : ''}> Keep my photos on this phone to compare side by side</label>
    ${pr.last && !(pr.first && pr.guard.ok) ? `<div class="sk-pair">${fig(pr.last, pr.first ? 'Latest photo' : 'Your saved photo')}</div>` : ''}
    ${pr.first && pr.guard.ok ? `<div class="sk-pair">${fig(pr.first, 'First photo')}${fig(pr.last, 'Latest photo')}</div><p class="small" style="margin:0" id="hrPairOk">Same view, similar light.${pr.guard.note ? ` ${esc(pr.guard.note)}` : ''}${pr.guard.unknown.length ? ` <span class="muted">Not recorded: ${esc(pr.guard.unknown.join(', '))}.</span>` : ''}</p>` : ''}
    ${pr.first && !pr.guard.ok ? `<div id="hrPairNo" role="status"><p class="small" style="margin:0"><b>${esc(CMP.TITLE)}</b></p><ul class="sk-list">${pr.guard.reasons.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${pr.saved.length > 1 ? `<details class="fold" id="hrGallery"><summary>All your saved photos (${pr.saved.length})</summary><div class="hr-gallery">${pr.saved.map(p => fig(p, 'Saved photo')).join('')}</div></details>` : ''}
    ${pr.lost ? `<p class="small" style="margin:0" id="hrLost">${pr.lost === 1 ? 'One saved photo is' : `${pr.lost} saved photos are`} no longer on this phone.${pr.last ? ' The earliest one still here is used instead.' : ''}</p>` : ''}
    ${!s.keepPhotos && sessionPhoto ? `<figure><img src="${sessionPhoto}" alt="The photo you just took"><figcaption class="muted small">Not saved. Turn on "keep my photos" to compare over time.</figcaption></figure>` : ''}
    <p class="small" style="margin:0" id="hrLight">${esc(X.hairLight || (s.keepPhotos ? 'Photos stay on this phone and are not in the backup file.' : 'Off: only the date and the light reading are saved, not the photo.'))}</p>
    <span class="small"><b>What will the photo show?</b></span><div class="chips-wrap" role="group" aria-label="What will the photo show">${H.PHOTO_VIEWS.map(([id, t]) => `<button type="button" class="mchip${s.photoView === id ? ' on' : ''}" aria-pressed="${s.photoView === id}" data-hrview="${id}">${t}</button>`).join('')}</div>
    <label class="cta sk-file">Take a photo<input type="file" id="hrFile" accept="image/*" capture="environment" hidden></label></div></details>`; for (const u of old) URL.revokeObjectURL(u); // the scanner button lives on the Scan scalp card above (one way in, 19 Dec 2026)

  // Patterns: only after enough weeks, always with the number of weeks behind them.
  const pat = s.counts.length >= H.PATTERN_MIN_WEEKS ? H.patterns(s.counts, sources()) : {};
  const line = (name, r, a, b) => r ? `<li class="small"><b>${name}:</b> ${a} your count averaged ${r.inGroup.avg} (${r.inGroup.n} weeks); ${b} ${r.other.avg} (${r.other.n} weeks). Based on ${r.weeks} weeks. ${r.clear ? 'A clear gap in your records.' : 'Not a clear gap: this could be chance.'}</li>` : '';
  const lines = [line('Cycle', pat.cycle, 'in the first week of your cycle', 'in other weeks'), line('Food', pat.food, '6 to 14 weeks after a week of eating well below your targets,', 'otherwise'), line('Sleep and stress', pat.sleepStress, 'in weeks of poor sleep or high stress', 'in other weeks'), line('Body stress', pat.bodyStress, '6 to 14 weeks after a week of high Body stress,', 'otherwise')].filter(Boolean);
  const bl = B.latestAll(X.S.longevity?.bloods || [], X.S.profile?.sex).filter(r => ['ferritin', 'vitd', 'tsh', 'zinc'].includes(r.entry.id));
  const countNear = t => { const c = s.counts.filter(x => Math.abs(x.at - t) <= 14 * DAY).sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t))[0]; return c ? ` Your comb count nearest that date: ${c.n}.` : ''; };
  $('#hrLinks').innerHTML = `<div class="card-head"><b>Your own patterns</b><span class="muted small">${s.counts.length} week${s.counts.length === 1 ? '' : 's'} of counts</span></div>
    ${lines.length ? `<ul class="sk-list">${lines.join('')}</ul><p class="muted small" style="margin:0">${esc(H.PATTERN_NOTE)}</p>`
      : `<p class="muted small" style="margin:0" id="hrPatNeed">Shows after ${H.PATTERN_MIN_WEEKS} weekly counts${s.counts.length < H.PATTERN_MIN_WEEKS ? ` (you have ${s.counts.length})` : ''}.</p>`}
    ${X.S.profile?.sex === 'female' ? `<label class="check"><input type="checkbox" data-hrcycle ${s.useCycle ? 'checked' : ''}> Use my cycle log for these patterns</label>${s.useCycle && !starts ? '<p class="muted small" style="margin:0">Your cycle log isn\'t available: turn on cycle tracking in the Cycle tab first.</p>' : ''}` : ''}
    <span class="eyebrow">Blood results</span>
    ${bl.length ? bl.map(r => `<p class="small" style="margin:0"><b>${esc(r.marker.name)}</b> ${B.show(r.marker, r.entry.unit, r.entry.si)} ${esc(r.entry.unit)} on ${day(r.entry.at)}: ${esc(r.text)}${countNear(r.entry.at)}</p>`).join('')
      : '<p class="muted small" style="margin:0">No ferritin, vitamin D, TSH or zinc results yet. If hair loss worries you, these are tests worth asking your doctor about.</p>'}
    <button type="button" class="linkbtn" data-hrbloods>Add a blood result</button>
    ${lookBackHTML(s)}`;

  // Under 18: tips only (compliance review): no self-checks, photos, patterns or blood results.
  for (const id of ['hrComb', 'hrPull', 'hrPhoto', 'hrLinks']) $('#' + id).hidden = kid;
  $('#hrDoctor').innerHTML = `<details id="hrDoctorFold"><summary><b>When to see a doctor</b></summary><ul class="sk-list">${['patches', 'sudden', 'scalpSore', 'brows', 'hairline', 'hormone', 'long'].map(k => `<li class="small">${esc(H.DOCTOR_LINES[k])}</li>`).join('')}<li class="small">Shedding with tiredness, feeling cold, weight change you did not plan, or after a new medicine.</li></ul>
      <p class="small" style="margin:4px 0">${esc(FO.SEE_WHO)}</p><details class="small"><summary data-srcs class="linkbtn small">Where this comes from</summary><ul class="sk-list">${['patches', 'sudden', 'scalpSore', 'brows', 'hairline', 'hormone', 'long'].map(k => `<li class="small muted">${esc(srcOf(k))}</li>`).join('')}</ul></details></details>
    <p class="muted small" style="margin:0">General guidance, not a diagnosis.</p>`;
}

function onClick(e) {
  const s = st(), q = e.target.closest('[data-hrq]');
  if (q) { const [id, opt] = q.dataset.hrq.split('|'), qq = H.QUESTIONS.find(x => x.id === id);
    s.profile = qq.type === 'many' ? H.toggle(s.profile, id, opt) : H.answer(s.profile, id, opt);
    if (id === 'water') s.waterPrefilled = false;
    if (id === 'concerns' && [].concat(s.profile.concerns ?? []).includes('shedding') && s.profile.howLong === 'no') s.profile = { ...s.profile, howLong: null }; // ticked now: ask how long, wherever she ticked it
    if (!editing) { if (asked[asked.length - 1] !== id) asked.push(id); back = false; hold = qq.type === 'many' ? id : null; // she did not tick "More hair falling out": how long it has been falling is not asked
      const c = [].concat(s.profile.concerns ?? []); if (s.profile.howLong == null && c.length && !c.includes('shedding')) s.profile = H.answer(s.profile, 'howLong', 'no'); }
    X.persist(); return renderHair(); }
  if (e.target.closest('[data-hrnext]')) { if (hold && asked[asked.length - 1] !== hold) asked.push(hold); hold = null; back = false; return renderHair(); }
  if (e.target.closest('[data-hrback]')) { if (hold && asked[asked.length - 1] === hold) asked.pop(); hold = asked.pop() || null; back = !!hold; return renderHair(); } // a wrong tap is one tap to put right
  if (e.target.closest('[data-hredit]')) { hold = null; back = false; asked.length = 0; editing = true; return renderHair(); }
  if (e.target.closest('[data-hrdone]')) { editing = false; renderHair(); return X.toast('Saved. Your plan is below.'); }
  if (e.target.closest('[data-hrcount]')) {
    const next = H.logCount(s.counts, $('#hrCount').value); if (!next) { $('#hrCount').focus(); return X.toast('Type the number of hairs, from 0 to 500.'); }
    s.counts = next; X.persist(); renderHair(); return X.toast('Count saved for this week.');
  }
  const pl = e.target.closest('[data-hrpull]');
  if (pl) { s.pulls.push({ at: Date.now(), r: pl.dataset.hrpull }); if (s.pulls.length > 50) s.pulls.shift(); X.persist(); renderHair(); return X.toast(pl.dataset.hrpull === 'many' ? 'Saved. Please show your doctor rather than repeating the check.' : 'Saved.'); }
  if (e.target.closest('[data-hrbloods]')) return X.go?.('bloods');
  const lt = e.target.closest('[data-hrlbtick]');
  if (lt) { const lb = (s.lookback ||= {}), id = lt.dataset.hrlbtick, ticks = new Set(lb.ticks || []); if (!LB.EVENTS.some(x => x.id === id)) return; ticks.has(id) ? ticks.delete(id) : ticks.add(id); lb.ticks = [...ticks]; X.persist(); return renderHair(); }
  if (e.target.closest('[data-hrlbclear]')) { delete s.lookback; X.persist(); return renderHair(); }
  if (e.target.closest('[data-hrlbcopy]')) return copyForDoctor(s);
  const vw = e.target.closest('[data-hrview]');
  if (vw) { s.photoView = vw.dataset.hrview; X.persist(); return renderHair(); }
  const sc = e.target.closest('[data-hrscroll]'); if (sc) return $('#' + sc.dataset.hrscroll)?.scrollIntoView?.({ block: 'start' });
  if (e.target.closest('[data-scanscalp]')) globalThis.__qkScanIntent = { kind: 'scalp', at: Date.now() }; // Scalp opens the camera on arrival
  if (e.target.closest('[data-hrscalp]')) return X.go?.('scalp');
}
/** "Copied" is said only after the phone has copied it (audit A03, 26 Dec 2026). Otherwise the text is shown to select. */
async function copyForDoctor(s) {
  const on = lbOnset(s), text = LB.doctorText(on ? LB.lookBack(on, lbSources(s)) : null, on);
  if (await H.copyText(text)) { $('#hrLbManual')?.setAttribute('hidden', ''); return X.toast('Copied. Paste it into a note for your doctor.'); }
  const box = $('#hrLbManual'), t = $('#hrLbText'); if (!box || !t) return X.toast('It could not be copied on this phone.');
  t.value = text; box.hidden = false; t.focus(); t.select();
  X.toast('It could not be copied. Select the text and copy it yourself.');
}
async function onChange(e) {
  const s = st();
  if (e.target.id === 'hrLbMonth') { const t = LB.onsetOf(e.target.value); if (!t) return X.toast('Pick a month in the last three years.'); (s.lookback ||= {}).month = e.target.value; X.persist(); return renderHair(); }
  if (e.target.matches('[data-hrkeep]')) {
    if (!e.target.checked && s.photos.some(p => p.kept) && typeof confirm === 'function' && !confirm('Delete your saved hair photos from this phone?')) { e.target.checked = true; return; }
    s.keepPhotos = e.target.checked;
    if (!s.keepPhotos) { try { await clearAll(); } catch { s.keepPhotos = true; X.persist(); renderHair(); return X.toast('Your hair photos could not be deleted. Nothing was removed. Try again.'); } s.photos = s.photos.map(p => ({ id: p.id, at: p.at, light: p.light, ...(p.view ? { view: p.view } : {}) })); }
    X.persist(); return renderHair();
  }
  if (e.target.matches('[data-hrcycle]')) { s.useCycle = e.target.checked; X.persist(); return renderHair(); }
  if (e.target.id === 'hrFile' && e.target.files?.[0]) {
    try {
      const { blob, light, stats } = await shrink(e.target.files[0]), view = s.photoView || null;
      // Compared with the earliest photo of this view that is still on the phone; with saving off, with the first light reading.
      let base = s.photos[0]; if (s.keepPhotos) { let on = new Map(); try { on = await stored(); } catch {} const xs = s.photos.filter(p => on.has(p.id)); base = xs.find(p => view && p.view === view) || xs[0]; }
      const chk = H.lightCheck(stats, base?.light ?? null);
      X.hairLight = chk.text;
      if (chk.id === 'dark' || chk.id === 'bright') { renderHair(); return X.toast('Photo not saved: check the light and try again.'); }
      const id = `h${Date.now()}`;
      if (s.keepPhotos) { await put(id, blob); s.photos.push({ id, at: Date.now(), light: Math.round(light), ...(view ? { view } : {}), kept: true }); }
      else { s.photos.push({ id, at: Date.now(), light: Math.round(light), ...(view ? { view } : {}) }); sessionPhoto = URL.createObjectURL(blob); }
      X.persist(); renderHair(); X.toast(s.keepPhotos ? 'Photo saved on this phone' : 'Light checked. The photo was not saved.');
    } catch { X.toast('Couldn\'t read that photo. Try again.'); }
  }
}
