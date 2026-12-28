// The coach dashboard's food block (moved out of js/coach-page.js on 19 Dec 2026 so it can be unit tested; QK follow-up
// brief Phase 5). Reads the card from js/foodsync.js foodCard: averages and % of target are from complete days only,
// and every partly logged, uncertain or not-synced day is listed with its label and what was logged (never as zero).
import { pctOf } from './fooddays.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf = v => Number.isFinite(v) ? Math.round(v).toLocaleString() : '–';
export function foodHTML(f) {
  if (!f) return '<div class="cd-food"><span class="eyebrow">Food</span><p class="muted small" style="margin:4px 0 0">No food logged yet.</p></div>';
  // A % of target only when both numbers are known (pctOf): an unknown average never reads as "(0%)".
  const t = f.target, pct = (v, g) => { const p = pctOf(v, g); return p == null ? '' : ` (${p}%)`; };
  const kv = (v, unit = '') => v == null ? '–' : `${nf(v)}${unit}`;
  return `<div class="cd-food"><span class="eyebrow">Food · last 7 days</span>
    <div class="cd-kv">
      <span>Days logged</span><span>${nf(f.daysLogged)} of 7</span>
      ${f.coverage ? `<span>Coverage</span><span class="cd-cover">${esc(f.coverage)}</span>` : ''}
      <span>Calories a day</span><span>${kv(f.avgKcal)}${t && f.avgKcal != null ? ` / ${nf(t.kcal)} target${pct(f.avgKcal, t.kcal)}` : ''}</span>
      <span>Protein a day</span><span>${kv(f.avgProtein, ' g')}${t && t.protein != null && f.avgProtein != null ? ` / ${nf(t.protein)} g${pct(f.avgProtein, t.protein)}` : ''}</span>
      ${dayList(f.days)}
      <span>Weight trend</span><span>${f.weightPerWeek == null ? '–' : `${f.weightPerWeek > 0 ? '+' : ''}${f.weightPerWeek} kg / week`}</span>
      ${f.maintenance ? `<span>Real maintenance (logs + scale)</span><span>${nf(f.maintenance)} kcal</span>` : ''}
      <span>Signals</span><span>${f.signals ? esc([f.signals.foodDays14 != null ? `food logged ${f.signals.foodDays14}/14 days` : '', f.signals.daysSinceFood >= 3 ? `quiet ${f.signals.daysSinceFood} days` : '', f.signals.sleepH != null ? `sleep ${f.signals.sleepH} h` : '', f.signals.mornings ? `rough mornings ${f.signals.rough}/${f.signals.mornings}` : '', f.signals.stressed >= 3 ? `stressed ${f.signals.stressed} days` : '', f.signals.strength != null ? `strength ${f.signals.strength > 0 ? '+' : ''}${f.signals.strength}%` : ''].filter(Boolean).join(' · ') || '–') : '–'}</span>
      ${f.phase ? `<span>Phase</span><span>${f.phase.id === 'break' ? `Diet break, day ${nf(f.phase.day)} of ${nf(f.phase.days)} (${nf(f.phase.kcal)} kcal)` : f.phase.id === 'cut' ? `Cutting, week ${nf(f.phase.weeks)} · breaks every ~${nf(f.phase.every)} weeks${f.phase.breaks ? ` · ${nf(f.phase.breaks)} taken` : ''}` : esc(f.phase.label || '')}</span>` : ''}
      ${f.phase?.weekends ? `<span>Weekends</span><span><b>Weekends cancel the deficit</b>: weekdays ~${nf(f.phase.weekends.weekday)} kcal, Fri–Sun ~${nf(f.phase.weekends.weekend)}, week average ~${nf(f.phase.weekends.avg)} vs maintenance ${nf(f.phase.weekends.maintenance)}</span>` : ''}
      <span>Last check-in</span><span>${f.checkin?.last ? `${esc(f.checkin.last.day)}: ${esc({ keep: 'kept the plan', kcal: `calories ${f.checkin.last.delta > 0 ? '+' : ''}${f.checkin.last.delta}`, steps: `steps goal ${(f.checkin.stepGoal || 0).toLocaleString()}`, ok: 'weighed in' }[f.checkin.last.choice] || 'checked in')}${f.checkin.kcalAdjust ? ` · total ${f.checkin.kcalAdjust > 0 ? '+' : ''}${f.checkin.kcalAdjust} kcal` : ''}` : 'None yet'}${f.checkin?.note ? ` · note: ${esc([...(f.checkin.note.labels || []), f.checkin.note.text].filter(Boolean).join(', '))}` : ''}</span>
      <span>Diet plan</span><span>${f.plan ? `${nf(f.plan.kcal)} kcal · ${nf(f.plan.protein)} g protein · ${nf(f.plan.meals)} meals (made ${esc(f.plan.at.slice(0, 10))})` : 'Not made yet'}</span>
      <span>QK suggested</span><span>${f.focus.length ? esc(f.focus.join(' · ')) : '–'}</span>
      ${f.lastDay ? `<span>Latest day (${esc(String(f.lastDay.at).slice(0, 10))})</span><span>${esc((f.lastDay.items || []).slice(0, 4).map(i => i.name).join(', '))}${(f.lastDay.items || []).length > 4 ? '…' : ''}</span>` : ''}
    </div></div>`;
}

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const short = k => { const d = new Date(String(k).slice(0, 10) + 'T12:00:00'); return Number.isFinite(d.getTime()) ? `${WD[d.getDay()]} ${d.getDate()}` : String(k); };
/** Days that are not complete, each with its label and what was logged (a partly logged day keeps its numbers). */
function dayList(days) {
  const rest = (days || []).filter(d => d.status !== 'complete');
  if (!rest.length) return '';
  return `<span>Not counted in averages</span><span class="cd-days">${rest.map(d => `${esc(short(d.at))}: ${esc(d.label)}${d.kcal != null ? ` (${nf(d.kcal)} kcal logged)` : ''}`).join(' · ')}</span>`;
}
