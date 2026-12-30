// The pieces of "one main goal, then what else is true" (js/signup-flow.js), 27 Dec 2026. The same pieces draw the
// short sign-up's screens and the sheets on Training ("+ Add", "Change goal", "Add gym"), so the questions are asked
// one way everywhere. Nothing here decides a plan: js/app.js applies what comes back (A.*).
import * as FL from './signup-flow.js';
import { AREAS } from './rehab.js';
import { RUN_GOALS, HALF_FIRST_LINE } from './run-adapter.js';
import * as PCU from './pain-check-ui.js';

let A = null;
export function initFlow(api) { A = api; }
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = (attr, k, label, on) => `<button type="button" class="${on ? 'on' : ''}" data-${attr}="${esc(k)}" aria-pressed="${!!on}"><b>${esc(label)}</b></button>`;
const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
const flip = (list, x) => (list.includes(x) ? list.filter(y => y !== x) : [...list, x]);

/* ---------- Main goal ---------- */
export const mainHtml = () => `<div class="ob-pick">${FL.MAIN.map(g => pick('main', g.id, g.label)).join('')}</div><details class="ob-know"><summary>More</summary><div class="ob-pick">${FL.MORE.map(g => pick('main', g.id, g.label)).join('')}</div></details>`;
export const sportHtml = f => `<div class="ob-pick">${FL.SPORT_PICK.map(s => pick('fsport', s.id, s.label, f.sport === s.id)).join('')}</div>`;

/* ---------- A race: which one, when, how ---------- */
const RUN_LIST = [['general', 'Just build a base'], ...RUN_GOALS.filter(g => !['general', 'hyrox'].includes(g.id)).map(g => [g.id, g.name])];
export function raceHtml(f) {
  const wait = A.raceWait?.() || ''; // new race plans are paused for them (js/race-gate.js): only easy running is offered
  if (wait) return `<p id="fwRaceWait" role="status" style="margin:0">${esc(wait)}</p>`;
  const hy = f.sport === 'hyrox', half = !hy && !!A.halfFirst?.(f.runGoal), dated = !half && (hy || ['k5', 'k10', 'half', 'marathon'].includes(f.runGoal)); // half first: the marathon's date is not this plan's date
  return `${hy ? '' : `<div class="about-q"><b>Running goal</b><div class="ob-pick">${RUN_LIST.map(([k, l]) => pick('frun', k, l, (f.runGoal || 'general') === k)).join('')}</div></div>`}
    ${half ? `<p class="small" data-halffirst style="margin:0">${esc(HALF_FIRST_LINE)}</p>` : ''}
    ${dated ? `<div class="about-q"><b>Got a race date?</b><div class="ob-pick ob-row4">${pick('fdate', 'yes', 'Pick a date', !!f.raceAsk)}${pick('fdate', 'no', 'Not yet', !f.raceAsk)}</div>${f.raceAsk ? `<label class="field">Race date<input type="date" data-fdatein min="${esc(A.today())}" value="${esc(f.raceDate || '')}"></label>` : ''}</div>` : ''}
    ${hy ? `<div class="about-q"><b>How are you racing?</b><div class="ob-pick ob-row4">${FL.DIVISIONS.map(([k, l]) => pick('fdiv', k, l, (f.division || 'unsure') === k)).join('')}</div></div>` : ''}`;
}
export function raceTap(f, e) {
  const r = e.target.closest('[data-frun]'), d = e.target.closest('[data-fdate]'), v = e.target.closest('[data-fdiv]');
  if (r) { f.runGoal = r.dataset.frun; if (!['k5', 'k10', 'half', 'marathon'].includes(f.runGoal)) { delete f.raceAsk; delete f.raceDate; } }
  else if (d) { f.raceAsk = d.dataset.fdate === 'yes'; if (!f.raceAsk) delete f.raceDate; }
  else if (v) f.division = v.dataset.fdiv; else return false;
  return true;
}
/** A date typed in the race box: kept only when it is today or later. */
export function raceDateIn(f, e) { const i = e.target.closest?.('[data-fdatein]'); if (!i) return false; if (i.value && i.value >= A.today()) f.raceDate = i.value; else delete f.raceDate; return true; }

/* ---------- Anything else? ---------- */
export const addsHtml = f => `<div class="ob-pick">${FL.addsFor(f).map(([k, l]) => pick('fadd', k, l, (f.adds || []).includes(k))).join('')}</div><button type="button" class="cta" data-faddgo>${FL.addsFor(f).some(([k]) => (f.adds || []).includes(k)) ? 'Next' : 'No, that\'s all'}</button>`;
export function addsTap(f, e) { const b = e.target.closest('[data-fadd]'); if (!b) return false; f.adds = flip(f.adds || [], b.dataset.fadd); return true; }

/* ---------- Which sport, which days ---------- */
export function playHtml(f) {
  const L = f.other?.length ? f.other : (f.other = [{ sport: null, days: [] }]);
  return L.map((o, i) => `<div class="about-q"><b>${L.length > 1 ? `Sport ${i + 1}` : 'Which sport?'}</b><div class="chips-wrap" role="group" aria-label="Which sport?">${A.sports().filter(s => !L.some((x, j) => j !== i && x.sport === s.id)).map(s => `<button type="button" class="mchip ${o.sport === s.id ? 'on' : ''}" data-fos="${i}:${s.id}" aria-pressed="${o.sport === s.id}">${esc(s.name)}</button>`).join('')}</div></div>
    ${o.sport ? `<div class="about-q"><b>Which days do you play?</b><div class="days" role="group" aria-label="Which days do you play?">${DAYS.map(([d, l]) => `<button type="button" class="day ${o.days.includes(d) ? 'on' : ''}" data-fod="${i}:${d}" aria-pressed="${o.days.includes(d)}">${l}</button>`).join('')}</div></div>` : ''}`).join('')
    + `${L.length < FL.MAX_OTHER_SPORTS && playReady(f) ? '<button type="button" class="linkbtn" data-fomore>Add another sport</button>' : ''}<button type="button" class="cta" data-fogo ${playReady(f) ? '' : 'disabled'}>Next</button>`;
}
export const playReady = f => (f.other || []).length > 0 && f.other.every(o => o.sport && o.days.length);
export function playTap(f, e) {
  const s = e.target.closest('[data-fos]'), d = e.target.closest('[data-fod]');
  if (s) { const [i, id] = s.dataset.fos.split(':'); f.other[+i].sport = id; }
  else if (d) { const [i, n] = d.dataset.fod.split(':').map(Number); f.other[i].days = flip(f.other[i].days, n); }
  else if (e.target.closest('[data-fomore]')) f.other.push({ sport: null, days: [] }); else return false;
  return true;
}

/* ---------- Something hurts: where, the safety questions, then what training does ---------- */
/** Draws itself into `box` and calls done({ area, clear, rehabOnly }) once. onlyRehab: the person came for rehab. */
export function hurtSteps(box, { onlyRehab = false, done }) {
  const where = () => {
    box.innerHTML = `<h2 class="display h2">Where does it hurt?</h2><div class="ob-pick">${AREAS.map(a => pick('fhurt', a, a)).join('')}</div>`;
    box.onclick = e => { const b = e.target.closest('[data-fhurt]'); if (b) ask(b.dataset.fhurt); };
  };
  const ask = area => {
    A.pain(area);
    if (onlyRehab) return done({ area, clear: null, rehabOnly: true }); // Rehab opens next and asks these same questions, so they are not asked twice
    box.innerHTML = `<h2 class="display h2">Any of these right now?</h2><p class="muted small" style="margin:0">${esc(area)}</p>${PCU.questionsHtml(area)}`; box.closest('#welcome')?.scrollTo?.(0, 0);
    box.onclick = e => { const r = PCU.questionsTap(box, area, e); if (!r || r.unanswered) return; PCU.save(area, r); r.ok ? clear(area) : stop(area, r); };
  };
  const clear = area => {
    box.innerHTML = `<h2 class="display h2">You can still train.</h2><p style="margin:0">${esc(FL.clearLine(area))}</p><button type="button" class="cta" data-fkeep>Keep training</button><button type="button" class="ghost full" data-frehab>Rehab only for now</button>`;
    box.onclick = e => { if (e.target.closest('[data-fkeep]')) done({ area, clear: true, rehabOnly: false }); else if (e.target.closest('[data-frehab]')) done({ area, clear: true, rehabOnly: true }); };
  };
  const stop = (area, r) => {
    box.innerHTML = `${A.stopHtml(r.level, r.hits)}<p style="margin:0">Training waits until this has been checked. Your goal is saved.</p><button type="button" class="cta" data-fgo>OK</button>`; box.closest('#welcome')?.scrollTo?.(0, 0);
    box.onclick = e => { if (e.target.closest('[data-fgo]')) done({ area, clear: false, rehabOnly: false, level: r.level }); };
  };
  where();
}

/* ---------- Training: "+ Add", "Change goal", "Add gym" ---------- */
const sheet = (title, body, eyebrow = '') => { A.openSheet(`<div>${eyebrow ? `<span class="eyebrow">${esc(eyebrow)}</span>` : ''}<h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(title)}</h2></div><div id="fwBox" class="stack">${body}</div>`); return $('#fwBox'); };

export function openAdd() {
  const f = A.current(), L = FL.addsFor(f), box = sheet('What\'s changed?', `<div class="ob-pick">${L.map(([k, l]) => pick('fadd', k, { hurts: 'Something hurts', play: 'I play a sport', fat: 'I want to lose fat', gym: 'I want more gym' }[k] || l)).join('')}</div>`);
  box.onclick = e => {
    const k = e.target.closest('[data-fadd]')?.dataset.fadd; if (!k) return;
    if (k === 'hurts') return openHurt();
    f.adds = [...new Set([...(f.adds || []), k])];
    if (k !== 'play') return review(f);
    const b = sheet('Your other sport', playHtml(f));
    b.onclick = ev => { if (ev.target.closest('[data-fogo]')) return playReady(f) && review(f); if (playTap(f, ev)) b.innerHTML = playHtml(f); };
  };
}
export function openHurt() { hurtSteps(sheet('Something hurts', ''), { done: r => { A.closeSheet(); A.hurt(r); } }); const h = $('#rsheetTitle'); if (h) h.parentElement.hidden = true; }

/** The new week, before anything changes. Nothing is deleted; "Keep my plan" leaves it all as it was. */
function review(f, { goal = false } = {}) {
  const p = A.preview(f), old = A.week(), moved = p.week.filter((d, i) => d.what !== old[i]?.what).length;
  if (p.tooMuch) { const b = sheet('Too much for one week', `<button type="button" class="cta" data-fdrop>Drop to ${p.fits} training days</button><button type="button" class="ghost full" data-fkeepplan>Keep my plan</button>`);
    b.onclick = e => { if (e.target.closest('[data-fdrop]')) { f.days = p.fits; review(f, { goal }); } else if (e.target.closest('[data-fkeepplan]')) A.closeSheet(); }; return; }
  const title = goal ? `Switch to ${p.name}?` : 'Your new week';
  const box = sheet(title, `<div class="ob-week">${p.week.map(d => `<div class="ob-week-row"><span>${esc(d.day)}</span><b>${esc(d.what)}</b></div>`).join('')}</div>
    <p class="muted small" style="margin:0">${esc([goal ? 'Your new week starts tomorrow.' : moved ? `${moved} day${moved === 1 ? '' : 's'} changed.` : 'Same days as now.', p.line, 'Your history stays.'].filter(Boolean).join(' '))}</p>
    <button type="button" class="cta" data-fyes>${goal ? 'Switch' : 'Use this week'}</button><button type="button" class="ghost full" data-fkeepplan>Keep my plan</button>`);
  box.onclick = e => { if (e.target.closest('[data-fyes]')) { A.closeSheet(); A.apply(f, { goal }); } else if (e.target.closest('[data-fkeepplan]')) A.closeSheet(); };
}

/** f: start part-way in, e.g. HYROX from one of the older doors. */
export function openGoal(start = null) {
  const cur = A.current(), f = { main: null, adds: (cur.adds || []).filter(k => k === 'play'), other: cur.other, days: cur.days, place: cur.place };
  const main = () => { const b = sheet('What\'s your main goal?', mainHtml()); b.onclick = e => { const m = e.target.closest('[data-main]')?.dataset.main; if (!m) return; f.main = m;
    if (m === 'sport') return sport(); if (m === 'rehab') { A.closeSheet(); return A.go('rehab'); } if (m === 'well') return A.well(); week(); }; };
  const sport = () => { const b = sheet('Which one?', sportHtml(f)); b.onclick = e => { const s = e.target.closest('[data-fsport]')?.dataset.fsport; if (!s) return; if (s === 'football' || s === 'more') { A.closeSheet(); return A.athlete(s === 'football' ? 'football' : null); } f.sport = s; race(); }; };
  const race = () => { const b = sheet(f.sport === 'hyrox' && !A.raceWait?.() ? 'HYROX' : 'Running', ''); const draw = () => { b.innerHTML = `${raceHtml(f)}<button type="button" class="cta" data-fnext>Next</button>`; }; draw();
    b.onclick = e => { if (e.target.closest('[data-fnext]')) return week(); if (raceTap(f, e)) draw(); }; b.onchange = e => raceDateIn(f, e); };
  const week = () => { const b = sheet('Your week', ''); const draw = () => { b.innerHTML = weekHtml(f) + '<button type="button" class="cta" data-fnext>Next</button>'; }; draw();
    b.onclick = e => { if (e.target.closest('[data-fnext]')) return review(f, { goal: true }); if (weekTap(f, e)) draw(); }; };
  if (start) { Object.assign(f, start); if (f.sport) return race(); return week(); }
  main();
}
const weekHtml = f => `${FL.isRace(f) ? '' : `<div class="about-q"><b>Where?</b><div class="ob-pick ob-row4">${pick('fplace', 'gym', 'Gym', (f.place || 'gym') === 'gym')}${pick('fplace', 'home', 'Home', (f.place || 'gym') !== 'gym')}</div></div>`}
  <div class="about-q"><b>How many days a week?</b><div class="ob-scale">${[3, 4, 5, 6].map(n => `<button type="button" class="${(f.days || 3) === n ? 'on' : ''}" data-fdays="${n}" aria-pressed="${(f.days || 3) === n}">${n}</button>`).join('')}</div></div>`;
function weekTap(f, e) { const p = e.target.closest('[data-fplace]'), d = e.target.closest('[data-fdays]'); if (p) f.place = p.dataset.fplace === 'gym' ? 'gym' : ['none', 'dumbbells', 'bands'].includes(f.place) ? f.place : 'none'; else if (d) f.days = +d.dataset.fdays; else return false; return true; }

/** Rehab only, and ready for the gym: the goal (the one saved at sign-up, if any), where and how often. */
export function openAddGym() {
  const saved = A.laterGoal(), gym = ['lose', 'muscle', 'strength', 'recomp'];
  if (gym.includes(saved)) return openGoal({ main: saved });
  const b = sheet('What\'s your main goal?', `<div class="ob-pick">${FL.MAIN.filter(g => gym.includes(g.id)).map(g => pick('main', g.id, g.label)).join('')}</div>`, 'Add gym');
  b.onclick = e => { const m = e.target.closest('[data-main]')?.dataset.main; if (m) openGoal({ main: m }); };
}
