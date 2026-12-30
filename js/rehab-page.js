// The rehab page, short (QK, 28 Dec 2026: "check Hinge Health in detail, then build it"). The best rehab app opens on the
// week and one session card; everything else is a page of its own. So here: notices first (as before), the week, today's
// session with Start, the check-in, Stop, and then named pages that open and close (js/pages.js).
// Display only. It runs after the dashboard, js/rehab-now-ui.js and js/ir-daily-ui.js have drawn and wired their cards, and
// moves those same elements. No rule, wording, hold or answer changes, and no notice is ever moved into a page.
import { rehabDoneDays, keyOf } from './evidence.js';
import { openTo } from './pages.js';
import { testOpen } from './ux-fold.js';

const html = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'], NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** This week, Monday to Sunday: which days have a finished session. done: day keys (js/evidence.js rehabWeekDays, the same
 *  list "x of y this week" counts), or a programme's check-ins. */
export function weekDays(done = [], now = Date.now()) {
  const keys = new Set(done.every(x => typeof x === 'string') ? done : rehabDoneDays({}, { checkins: done }, { now })), today = keyOf(now), mon = new Date(now);
  mon.setHours(12, 0, 0, 0); mon.setDate(mon.getDate() - (mon.getDay() + 6) % 7);
  return DAYS.map((letter, i) => { const d = new Date(mon); d.setDate(d.getDate() + i); const k = keyOf(d); return { letter, name: NAMES[i], today: k === today, done: k <= today && keys.has(k) }; });
}
const stripHtml = (days, week) => `<div class="rp-week" id="rpWeek"><ul aria-label="Sessions this week">${days.map(d => `<li class="${d.done ? 'done' : ''}${d.today ? ' today' : ''}"${d.today ? ' aria-current="date"' : ''}><span aria-hidden="true">${d.letter}</span><i aria-hidden="true">${d.done ? '✓' : ''}</i><span class="sr-only">${d.name}: ${d.done ? 'done' : 'no session'}</span></li>`).join('')}</ul>
  <b id="rpCount">${Math.min(week.done, 7)} of ${week.want}</b></div>`;

/** ctx: { plan, week: { done, want, days }, now, met, total (checks for the next phase) } */
export function mountRehabPages(root, ctx) {
  const q = s => root.querySelector(s), p = ctx.plan; if (!root || !p) return;
  const page = (id, label, note, els) => {
    const have = els.filter(Boolean); if (!have.length) return null;
    const d = html(`<details class="card fold-more" id="${id}"${testOpen() ? ' open' : ''}><summary><span>${label}</span><span class="muted small fold-n">${note || ''}</span></summary><div class="stack fold-body"></div></details>`);
    d.lastElementChild.append(...have); return d;
  };
  const card = q('.ir-daily') || q('#rehabSession'), list = q('#rehabExList'), file = q('.patient-file');
  const cardOf = s => q(s)?.closest('.card');

  // The week is the first line of the session card. Its count is the card's own "x of y this week", shown once.
  if (card) card.prepend(html(stripHtml(weekDays(ctx.week.days || p.checkins, ctx.now), ctx.week)));
  q('#rsWeek')?.classList.add('sr-only');
  if (q('#rsList')) q('#rsList').hidden = true; // the Exercises page is the next thing down

  // Stop, the check-in and the last light stay on the page itself, right under the session.
  const acts = html('<div class="stack rp-acts" id="rpActs"></div>'), stop = q('#sessionStop'), check = q('#checkinRehab'), light = list?.querySelector('.light')?.closest('p');
  if (check) { check.classList.remove('cta'); check.classList.add('ghost'); if (q('#rsCheckin')) check.hidden = true; }
  acts.append(...[light, check, stop].filter(Boolean));
  const next = q('#nextPhase'), end = q('#dischargeBtn')?.closest('.alert'), guard = q('#rhGuardHold');
  acts.prepend(...[guard, next, end].filter(Boolean)); // ready to move on, or held back: said on the page, never inside one
  if (card) card.after(acts); else root.append(acts);

  const criteria = [...root.querySelectorAll(':scope > .card')].find(x => x.querySelector('.crit') && x.querySelector('.eyebrow')?.textContent === 'To move to the next phase');
  const clin = [...root.querySelectorAll(':scope > .card')].find(x => x !== criteria && x.querySelector('.crit'));
  const more = q('#rehabMore'), about = [...root.querySelectorAll(':scope > details.card')].filter(d => /^(Programme log|About |Sources)/.test(d.querySelector('summary')?.textContent.trim() || ''));
  if (more) { more.className = 'card fold-more'; more.open = testOpen(); } // a page never opens by itself
  const see = q('#rhSeePhysio'); if (see) see.className = 'card fold-more';
  const trend = q('#rhTrend');
  const small = root.querySelector(':scope > p.muted.small:last-of-type');
  // Your own numbers sit together under Progress: overall, daily activities and the pain line. The tests keep their page,
  // as a list of names.
  const own = [cardOf('#rateOverall'), cardOf('#rerate')].filter(Boolean);
  if (more) {
    const box = html('<div class="stack fold-body"></div>'); box.append(...[...more.children].filter(x => x.tagName !== 'SUMMARY' && !own.includes(x))); more.append(box);
    for (const c of [...box.children].filter(x => x.matches('div.card'))) { const name = c.querySelector('.eyebrow')?.textContent; if (!name) continue; const d = page(`rpT-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`, name, '', [html('<i hidden></i>')]); c.replaceWith(d); d.lastElementChild.replaceChildren(c); }
  }
  // The list ends with the same Start as the session card.
  const start = q('#rsStart'); if (start && list && !start.disabled) { const b = html('<button type="button" class="cta" id="rpBegin"></button>'); b.textContent = start.textContent; if (start.dataset.noUr != null) b.dataset.noUr = ''; b.onclick = () => q('#rsStart')?.click(); list.append(b); }
  const pages = [
    page('rpExercises', 'Exercises', String(root.querySelectorAll('#rehabExList .ex-row').length || ''), [list]),
    page('rpNext', 'Next phase', ctx.total ? `${ctx.met} of ${ctx.total}` : '', [q('#selfChecks'), criteria, clin]),
    page('rpProgress', 'Progress', '', [q('#rhAdherence'), ...own, trend]),
    more, see,
    page('rpPlan', 'Your programme', `Phase ${p.phase + 1}`, [file, q('#progCards'), q('#remindCard'), q('#shareCard'), q('#imagingCard'), ...about, q('#endPlan')?.closest('.btn-row')]),
  ].filter(Boolean);
  const at = html('<div class="stack rp-pages" id="rpPages"></div>'); at.append(...pages); root.append(at); if (small) root.append(small);

  // Buttons on the page that point at something now inside one open that page.
  const lead = (sel, to) => { const b = q(sel); if (b) b.addEventListener('click', () => { const t = root.querySelector(to); openTo(t); requestAnimationFrame(() => t?.scrollIntoView({ block: 'center' })); }); };
  lead('#measureWait', '#rpNext .crit:not(.met)'); lead('#irMain[data-kind="progress"]', '#rhAdherence');
}
