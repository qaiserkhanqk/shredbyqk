// Which blood tests to ask for, and how to get ready (QK, 2026-12-10). [J] needs QK sign-off.
// Used by the weekly reminder (js/bloodsplan.js), the sign-up bloods step (js/bloods-signup.js) and the Bloods page
// "What should I test?" (js/bloods-ui.js), including the "Tests to request" card she can show at the lab or send on
// WhatsApp. Names are the ones lab forms in Pakistan and the UAE print, with a plain name in brackets.
// The card is not a prescription: no Rx symbol, no doctor-style header, and nothing about her except her first name.
// Pure apart from cardPNG (canvas). Tested by tests/bloods-tests.test.mjs.

export const TESTS = Object.freeze({
  cbc: { lab: 'CBC', plain: 'complete blood count' },
  ferritin: { lab: 'Serum Ferritin', plain: 'iron stores' },
  vitd: { lab: '25-OH Vitamin D', plain: '' },
  b12: { lab: 'Vitamin B12', plain: '' },
  hba1c: { lab: 'HbA1c', plain: '3-month blood sugar' },
  lipid: { lab: 'Lipid Profile', plain: 'cholesterol', fasting: true },
  lft: { lab: 'LFT', plain: 'liver' },
  rft: { lab: 'RFT / Creatinine', plain: 'kidney' },
  tsh: { lab: 'TSH', plain: 'thyroid' },
  ft4: { lab: 'Free T4', plain: 'thyroid' },
  testo: { lab: 'Total Testosterone', plain: '', morning: true },
  shbg: { lab: 'SHBG', plain: 'sex hormone binding globulin' },
  prolactin: { lab: 'Prolactin', plain: '' },
  progesterone: { lab: 'Progesterone', plain: 'timed, about 7 days before your period' },
  insulin: { lab: 'Fasting Insulin', plain: '', fasting: true },
  glucose: { lab: 'Fasting Blood Glucose', plain: 'FBS', fasting: true },
  hscrp: { lab: 'hs-CRP', plain: 'inflammation' },
  omega3: { lab: 'Omega-3 Index', plain: '' },
});
export const label = id => { const t = TESTS[id]; return t ? (t.plain ? `${t.lab} (${t.plain})` : t.lab) : id; };
// Marker ids in the blood log (js/bloods.js) → the test that measures them.
const FROM_MARKER = { hb: 'cbc', wbc: 'cbc', plt: 'cbc', ferritin: 'ferritin', vitd: 'vitd', b12: 'b12', hba1c: 'hba1c', chol: 'lipid', ldl: 'lipid', hdl: 'lipid', tg: 'lipid',
  alt: 'lft', ast: 'lft', ggt: 'lft', creat: 'rft', egfr: 'rft', tsh: 'tsh', ft4: 'ft4', testo: 'testo', shbg: 'shbg', prolactin: 'prolactin', progesterone: 'progesterone',
  insulin: 'insulin', glucose: 'glucose', hscrp: 'hscrp', crp: 'hscrp', omega3: 'omega3' };
const CORE = ['cbc', 'ferritin', 'vitd', 'b12', 'hba1c', 'lipid', 'lft', 'rft', 'tsh'];
const DAY = 864e5;

/**
 * The suggested progesterone date: about 7 days before the next expected period, from her logged starts.
 * @returns 'YYYY-MM-DD' or null (fewer than 2 starts, or cycles too uneven to time it)
 */
export function progesteroneDate(starts = [], today = new Date().toISOString().slice(0, 10)) {
  const xs = [...new Set(starts)].sort().map(d => Date.parse(d + 'T00:00:00Z')).filter(Number.isFinite);
  if (xs.length < 2) return null;
  const gaps = xs.slice(1).map((x, i) => (x - xs[i]) / DAY).filter(g => g >= 21 && g <= 45).slice(-6);
  if (!gaps.length || Math.max(...gaps) - Math.min(...gaps) > 9) return null;
  const len = Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length), t = Date.parse(today + 'T00:00:00Z');
  let next = xs.at(-1) + len * DAY;
  while (next - 7 * DAY < t) next += len * DAY;
  return new Date(next - 7 * DAY).toISOString().slice(0, 10);
}

/**
 * The personal list, repeat-due tests first.
 * @param c { sex, age, goal, cycle: { status, starts, today }, conditions: string[] (flags: pcos, thyroid…),
 *            outOfRange: marker ids last outside the range, retestDue: marker ids whose retest date is here }
 * @returns { main: [{ id, label, why? }], optional: [{ id, label, note? }], timed: { id, label, date, note } | null, fasting: boolean }
 */
export function testList(c = {}) {
  const male = c.sex === 'male', female = c.sex === 'female', st = c.cycle?.status || null, cond = new Set(c.conditions || []);
  const pmos = st === 'pmos' || cond.has('pcos') || cond.has('pmos'), thyroid = st === 'thyroid' || cond.has('thyroid'), pregnant = ['pregnant', 'postpartum'].includes(st) || cond.has('pregnant');
  const ids = [...CORE];
  if (male) ids.push('testo', 'shbg');
  if (female) ids.push('prolactin');
  if (female && pmos) ids.push('testo', 'shbg', 'insulin');
  if (thyroid) ids.push('ft4');
  if (['lose', 'recomp'].includes(c.goal) && !ids.includes('insulin') && c.age >= 35) ids.push('insulin');
  const repeat = [...new Set([...(c.retestDue || []), ...(c.outOfRange || [])].map(m => FROM_MARKER[m]).filter(Boolean))];
  const order = [...repeat, ...ids.filter(x => !repeat.includes(x))].filter((x, i, a) => a.indexOf(x) === i && !(pregnant && ['testo', 'shbg'].includes(x)));
  const main = order.map(id => ({ id, label: label(id), ...(repeat.includes(id) ? { why: 'repeat' } : {}) }));
  const optional = ['insulin', 'hscrp', 'omega3'].filter(id => !order.includes(id)).map(id => ({ id, label: label(id) }));
  let timed = null;
  if (female && !pregnant && st !== 'hormonal') {
    const date = progesteroneDate(c.cycle?.starts || [], c.cycle?.today);
    timed = { id: 'progesterone', label: label('progesterone'), date, note: date ? `Suggested date: ${date}, about 7 days before your next expected period.` : 'Time it about 7 days before your expected period. Log a few periods and the app will work out the date.' };
  }
  return { main, optional, timed, fasting: main.some(x => TESTS[x.id]?.fasting) };
}

/**
 * How to get ready, as short lines. Only what applies to this list.
 * @param list testList() result  @param o { female, cycleOn }
 */
export function prepChecklist(list, o = {}) {
  const ids = new Set((list?.main || []).map(x => x.id)), out = [];
  if (list?.fasting || ids.has('insulin') || ids.has('glucose') || ids.has('lipid')) out.push({ id: 'fast', text: 'Fast for 10–12 hours before (water is fine). Your list includes a fasting test.' });
  out.push({ id: 'morning', text: `Go in the morning, ideally before 10 am.${ids.has('testo') ? ' Testosterone and cortisol are highest in the morning.' : ''}` });
  out.push({ id: 'training', text: 'No hard training for 24–48 hours before. It can raise liver enzymes and some other markers.' });
  if (ids.has('tsh') || ids.has('ft4')) out.push({ id: 'biotin', text: 'Stop biotin (often in hair and skin supplements) for 2–3 days before: it can make thyroid results wrong. Check with your doctor before stopping any prescribed medicine.' });
  out.push({ id: 'water', text: 'Drink water as normal.' });
  if (o.female) out.push({ id: 'cycle', text: o.cycleOn ? 'Your cycle day is noted automatically from your cycle tracking.' : 'Note which day of your cycle it is (day 1 is the first day of your period).' });
  out.push({ id: 'unwell', text: 'If you have a fever or feel ill, test 1–2 weeks after you recover instead.' });
  return out;
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const firstName = n => String(n || '').trim().split(/\s+/)[0].slice(0, 30);
/** Plain text for WhatsApp or the share sheet. */
export function cardText(list, name) {
  const who = firstName(name);
  return [`Tests to request${who ? ` for ${who}` : ''}`, ...list.main.map(x => `- ${x.label}`), ...(list.timed ? [`- ${list.timed.label}${list.timed.date ? `: ${list.timed.date}` : ''} (optional)`] : []),
    '', 'The lab or your doctor can advise on these.'].join('\n');
}
/** The "show at the lab" card. Not a prescription: no Rx, no doctor header, only her first name. */
export function cardHTML(list, name) {
  const who = firstName(name);
  return `<div class="card stack bd-labcard" id="bdLabCard" style="gap:6px"><b style="font-size:1.15em">Tests to request</b>${who ? `<span class="small" id="bdLabName">For ${esc(who)}</span>` : ''}
    <ul class="small" style="margin:0;padding-left:18px">${list.main.map(x => `<li>${esc(x.label)}</li>`).join('')}${list.timed ? `<li>${esc(list.timed.label)}${list.timed.date ? `: ${esc(list.timed.date)}` : ''} (optional)</li>` : ''}</ul>
    <p class="muted small" style="margin:0">The lab or your doctor can advise on these.</p>
    <div class="btn-row"><button type="button" class="ghost" data-bdcard="share">Share or WhatsApp</button><button type="button" class="ghost" data-bdcard="image">Save as image</button></div></div>`;
}
/** A clean PNG of the card (browser canvas). Returns a Blob, or null. */
export async function cardPNG(list, name) {
  if (typeof document === 'undefined') return null;
  const lines = cardText(list, name).split('\n'), w = 720, lh = 34, h = 60 + lines.length * lh, cv = document.createElement('canvas');
  cv.width = w; cv.height = h; const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#111111';
  lines.forEach((t, i) => { g.font = i === 0 ? 'bold 30px system-ui, sans-serif' : '24px system-ui, sans-serif'; g.fillText(t, 32, 52 + i * lh); });
  return new Promise(r => cv.toBlob(b => r(b), 'image/png'));
}
