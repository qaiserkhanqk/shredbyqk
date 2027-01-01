// QK Studio: the thirteen routes that had only a summary card (20 Dec 2026, brief §10 surface table and the appendix
// completion checks for calm, cycle, fitage, vitals, bodycomp, gut, skin, skinroutine, skincheck, hair, scalp, senses,
// family). Pure: each reader takes the saved state and returns what the Studio card says. The card sits above the
// classic page; its one action runs a classic control (js/studio-health.js wires it), so consent, camera, safety and
// saving stay the classic ones.
//
// Every line comes from a saved, dated record, or the card says plainly that there is none. Boundaries (§10):
//   • skin, hair, scalp: surface photos only; nothing below the skin; no hair count or density from a photo; a pair of
//     photos taken in different light is said to compare poorly (js/skin.js lightDiffers, the classic rule).
//   • cycle: no ovulation, fertility or pregnancy statement; missing or irregular periods stay "unknown"; the records are
//     encrypted on this phone and this card reads none of them (no sensitive text on screen).
//   • family: read only through the classic tile (js/biology.js tiles); a relative's condition is never the
//     person's own and never listed here.
//   • vitals: a saved reading always says how old it is and "not live".
//   • fitage: with no valid test, or the estimate hidden, no estimate is shown.
//   • bodycomp: measurements grouped by method; never a value from a standard photo.
//   • gut: a shared date never proves a cause.
import { visibleTests, liveFitAge, privateCheckOnly } from './fitnessage.js';
import { lightDiffers } from './skin.js';
import { AREAS as SENSE_AREAS } from './senses.js';
import { tiles as bioTiles } from './biology.js';
import { allWeights } from './adapt.js';

const DAY = 864e5;
export const fmtDate = at => (Number.isFinite(at) ? new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
/** "today", "yesterday", "N days ago" (local calendar days). */
export function ago(at, now) {
  if (!Number.isFinite(at)) return '';
  const a = new Date(at), b = new Date(now); a.setHours(12, 0, 0, 0); b.setHours(12, 0, 0, 0);
  const d = Math.round((b - a) / DAY);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
}
const latest = list => (list || []).filter(x => x && Number.isFinite(x.at)).reduce((m, x) => (!m || x.at > m.at ? x : m), null);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

const CARDS = {
  calm(S, now) {
    const done = (S.calm || []).filter(c => Number.isFinite(c?.at) && !c.aborted), l = latest(done);
    return { eyebrow: 'Quiet exercise', title: l ? `Last quiet session ${ago(l.at, now)}` : 'No quiet session yet',
      lines: l ? [`${plural(done.length, 'session')} saved · last ${fmtDate(l.at)}${l.minutes ? ` · ${Math.round(l.minutes)} min` : ''}`] : ['Optional. One slow-breathing exercise, about a minute. Pause or stop at any time.'],
      empty: !l, act: { label: 'Calm now', sel: '#calmNow', click: true },
      note: 'Works with animation and sound off: the breathing words are on the screen, and with reduced motion the circle only fades.' };
  },
  cycle() {
    // The records are encrypted on this phone (js/cycle/store.js) and are read only by the Cycle screen itself.
    return { eyebrow: 'Private log', title: 'Your dates and symptoms, on this phone',
      lines: ['Log a period start or end, and how you feel. Trends appear on request, once there are enough dates.'],
      empty: false, quiet: true, act: { label: 'Open your log', sel: '#cycleRoot' }, /* quiet: the log itself is right below */ // 22 Dec 2026: no longer also presses the Today button, which saves a period start or end (docs/roadmap/design.md)
      note: '' }; // the orange line right under it carries the warning (js/cycle/ui.js banner)
  },
  fitage(S, now) {
    const hidden = !!S.prefs?.hideFitnessAge, live = hidden ? null : liveFitAge(visibleTests(S, now), S.sessions || [], now), kept = !hidden && !live && privateCheckOnly(S, now); // 26 Dec 2026: a check made on Longevity
    const src = { camera: 'camera reading', taps: 'tapped pulse', manual: 'typed in', wearable: 'a wearable', health: 'Apple Health', unknown: 'source not saved' };
    return { eyebrow: 'Aerobic fitness', title: hidden ? 'Estimate hidden' : live ? `Estimate from ${fmtDate(live.at)}` : kept ? 'Your check is below' : 'No estimate yet',
      lines: hidden ? ['You chose to hide it. Nothing is calculated or shown until you switch it back on below.']
        : live ? [`Resting heart rate: ${src[live.rhrSource] || src.unknown}.`, live.needsUpdate ? 'Older than the recheck time: worth answering again.' : ''].filter(Boolean)
        : kept ? ['It was made on the private Longevity screen, so it is not repeated here.'] : ['Answer a few questions (waist, resting heart rate, activity) to see an estimate. With too little information none is shown.'],
      empty: !live, act: hidden ? null : { label: live || kept ? 'Update my answers' : 'Answer the questions', sel: '#faWaist' },
      note: 'An estimate compared with age-group averages. It cannot measure biological age.' };
  },
  vitals(S, now) {
    const hr = latest((S.vitals || []).filter(v => v.kind === 'hr' || (v.kind == null && Number.isFinite(v.bpm)))), all = latest(S.vitals);
    const how = v => (v.source === 'taps' ? 'tapped' : v.source === 'manual' ? 'typed in' : 'fingertip camera');
    return { eyebrow: 'Body check', title: hr ? `${Math.round(hr.bpm)} beats a minute · ${ago(hr.at, now)}` : all ? `Last check ${ago(all.at, now)}` : 'No reading saved yet',
      lines: hr ? [`Saved ${fmtDate(hr.at)}, ${how(hr)}. A saved reading, not live.`] : all ? ['A saved reading, not live.'] : ['A check takes 30 seconds with a fingertip on the camera.'],
      empty: !all, act: { label: 'Measure heart rate', sel: '#vHr' },
      note: 'Each reading is an estimate, dated, and compared only with your own earlier readings.' };
  },
  bodycomp(S, now) {
    const scans = (S.scans || []).filter(s => Number.isFinite(s?.at));
    const weights = allWeights(S).filter(w => Number.isFinite(w?.at) && w.kg > 0);
    const groups = [['Tape measure', scans.filter(s => s.bfFrom === 'tape' || (!s.bfFrom && s.waistCm))], ['Scale or scan report', scans.filter(s => s.bfFrom === 'device')], ['Weigh-ins', weights]];
    const lines = groups.filter(([, l]) => l.length).map(([name, l]) => `${name}: ${plural(l.length, 'entry', 'entries')}, last ${ago(latest(l).at, now)}`);
    return { eyebrow: 'Measurements by method', title: lines.length ? 'Your measurements' : 'No measurements yet', lines: lines.length ? lines : ['Add a tape measurement, a scale or scan reading, or a weigh-in. Each method stays in its own group.'],
      empty: !lines.length, act: { label: 'Add a measurement', sel: '#bcRoot', click: '#bcMeasure' },
      note: 'Photos are never used to estimate body fat or muscle. Methods are not mixed in one figure.' };
  },
  gut(S, now) {
    const log = (S.gut?.log || []).filter(g => Number.isFinite(g?.at)), l = latest(log);
    const days = new Set(log.filter(g => now - g.at < 14 * DAY).map(g => new Date(g.at).toDateString())).size;
    return { eyebrow: 'Private timeline', title: l ? `Notes on ${days} of the last 14 days` : 'No notes yet',
      lines: l ? [`Last note ${ago(l.at, now)} (${fmtDate(l.at)}).`] : ['A note takes a few taps: comfort, bloating and, if you like, what you ate.'],
      empty: !l, act: { label: 'Log today', sel: '#gutCheck' },
      note: 'Two things on the same day do not prove one caused the other.' };
  },
  skin(S, now) {
    const ph = (S.skin?.photos || []).filter(p => Number.isFinite(p?.at)).sort((a, b) => a.at - b.at), first = ph[0], last = ph[ph.length - 1];
    const lines = ph.length ? [`${plural(ph.length, 'weekly photo')} · last ${ago(last.at, now)}`] : ['Same spot and light, once a week. Photos stay on this phone.'];
    let unmatched = false;
    if (ph.length >= 2) { unmatched = Number.isFinite(first.light) && Number.isFinite(last.light) && lightDiffers(last.light, first.light);
      if (!unmatched) lines.push(`Your first (${fmtDate(first.at)}) and latest photos were taken in similar light.`); }
    return { eyebrow: 'Skin, week by week', title: ph.length ? 'Your photos by date' : 'No photos yet', lines, empty: !ph.length, unmatched,
      warn: unmatched ? `The light in your ${fmtDate(last.at)} photo differs from your first (${fmtDate(first.at)}), so the two may not compare well.` : null,
      act: { label: 'Take this week\'s photo', sel: '#skPhotos', click: '#skFile' }, // the classic photo picker
      note: 'What the camera sees on the surface only. A phone cannot see below the skin.' };
  },
  skinroutine(S, now) {
    const r = S.beauty?.skin?.routine, ready = !!r?.answers?.type, done = S.skin?.done?.[localKey(now)];
    const ticked = done ? (done.am || []).length + (done.pm || []).length : 0;
    return { eyebrow: 'One agreed routine', title: ready ? `${plural(ticked, 'step')} ticked today` : 'No routine yet',
      lines: ready ? [`Answers saved ${fmtDate(r.answers.at)}. Edit any step, add your own products.`] : ['Five quick questions build a simple morning and evening checklist you can edit.'],
      empty: !ready, act: { label: ready ? 'Edit your routine' : 'Answer 5 questions', sel: ready ? '#srMine' : '#srQs' },
      note: 'A checklist you control. It never names a skin condition or blames a product.' };
  },
  skincheck(S, now) {
    const l = latest(S.skinCheck?.checks);
    return { eyebrow: 'Face scan', title: l ? `Last scan ${ago(l.at, now)}` : 'No saved scans yet',
      lines: l ? [`Saved ${fmtDate(l.at)}, privately on this phone.`] : ['The camera asks first. You can say no and answer the questions instead.'],
      empty: !l, act: { label: 'Start the face scan', sel: '#scIntro', click: '#scStart' },
      note: 'If you say no to the camera you can still leave or answer the questions. Every way out stops the camera. Surface only.' };
  },
  hair(S, now) {
    const h = S.beauty?.hair || {}, counts = (h.counts || []).filter(c => Number.isFinite(c?.at)), photos = (h.photos || []).filter(p => Number.isFinite(p?.at)), l = latest([...counts, ...photos]);
    const lines = [counts.length ? `Comb counts you typed: ${counts.length}, last ${ago(latest(counts).at, now)}` : '', photos.length ? `Photos: ${photos.length}, last ${ago(latest(photos).at, now)}` : ''].filter(Boolean);
    return { eyebrow: 'Hair, by month', title: l ? 'Your hair log' : 'Nothing logged yet', lines: lines.length ? lines : ['Same view, same light, once a month. A few questions first.'],
      empty: !l, act: { label: l ? 'Open your hair log' : 'Start with a few questions', sel: '#hrProfile' },
      note: 'No hair count or density figure is made from a photo.' };
  },
  scalp(S, now) {
    const sc = (S.beauty?.hair?.scalp?.scans || []).filter(s => Number.isFinite(s?.at)), l = latest(sc);
    return { eyebrow: 'Scalp photos', title: l ? `Last photos ${ago(l.at, now)}` : 'No scalp photos yet',
      lines: l ? [`${plural(sc.length, 'photo')} saved. Retake any one, or delete the raw photos.`] : ['Guided parting, light and the same angle each time. Retake is one tap.'],
      empty: !l, act: { label: 'Take scalp photos', sel: '#spMain', click: '#spStart' },
      note: 'Photos are compared side by side only. Nothing here measures hair density.' };
  },
  senses(S) {
    const a = S.senses?.answers || {}, at = S.senses?.answeredAt ?? S.senses?.at;
    const area = id => { const qs = SENSE_AREAS.find(x => x.id === id)?.qs || []; const ans = qs.filter(q => typeof a[q.id] === 'boolean'); return { answered: ans.length, total: qs.length, yes: ans.filter(q => !q.good && a[q.id] === true).length }; };
    const eyes = area('eyes'), ears = area('ears'), any = eyes.answered + ears.answered > 0;
    const line = (name, x) => `${name}: ${x.answered ? `${x.answered} of ${x.total} answered, ${plural(x.yes, 'concern')} you said yes to` : 'not answered yet'}`;
    return { eyebrow: 'Eyes and ears, kept separate', title: any ? `Answered ${fmtDate(at) || 'earlier'}` : 'Not answered yet',
      lines: [line('Eyes', eyes), line('Ears and hearing', ears)], empty: !any, act: { label: any ? 'Change my answers' : 'Answer the questions', sel: '#seCheck' },
      note: 'A symptom check, not an eye or hearing test. Sudden changes go straight to urgent advice.' };
  },
  family(S) {
    const t = bioTiles(S, { genes: false }).find(x => x.id === 'family');
    if (!t) return { eyebrow: 'Family history', title: 'For adults only', lines: ['Family history is kept for people aged 18 and over.'], empty: true, act: null, note: 'A relative\'s condition is never counted as yours.' };
    const reported = t.value && t.value !== 'Answered';
    return { eyebrow: 'Family history, private', title: reported ? `${t.value} ${t.unit}` : t.value === 'Answered' ? (t.sub || 'Answered') : 'Not answered yet',
      lines: [reported ? 'Each entry is about a relative, kept on this phone.' : 'Who in your close family, and what, if you know. "I don\'t know" is a fine answer.'],
      empty: !reported, act: { label: reported ? 'Add or change' : 'Answer', sel: '#famRoot' },
      note: 'A relative\'s condition is never counted as yours. It only shapes general tips if you switch that on.' };
  },
  hearing() {
    return { eyebrow: 'Practice only', title: 'Listening practice', lines: [], empty: false, quiet: true, act: { label: 'Open practice', sel: '#hrnMain' }, note: 'Listening practice only. It is not a hearing test.' };
  },
};
function localKey(now) { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

export const GAP_ROUTES = Object.freeze(Object.keys(CARDS));
/** The Studio card for a route, or null. */
export function routeCard(id, S = {}, now = Date.now()) { const f = CARDS[id]; return f ? f(S || {}, now) : null; }
