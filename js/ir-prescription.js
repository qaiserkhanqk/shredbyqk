// Injury & Recovery brief, section 05 step 8 (camera helper, 25 Dec 2026): one resolved prescription.
//
// Reproduced before this file: the knee programme prescribes "Wall Sit, 5×30 s at a pain-free depth", and the range
// rules add "sit higher, with the knee less bent". Tapping that row opened the general library entry instead: a
// 45-second timer and the spoken cue "thighs parallel to the floor". The list said one thing and the timer another.
//
// resolveRows turns the plan's own rows (after range, scan and flare rules) into prescriptions with an id that never
// changes between the list, the timer, the spoken cue and the log. A row is never resolved by exercise id alone.
// It adds no dose of its own: seconds, sets and words are read from the programme row. When the row's seconds cannot be
// read, the timer keeps the library's and the screen still shows the row's words.
// Pure. Tested by tests/ir-prescription.test.mjs.

const num = s => +String(s).replace(',', '.');
/** "5×30 s shallow" → { sets: 5, holdSecs: 30, extra: 'shallow' }. "3×12" → { sets: 3, reps: 12 }. Unknown → {}. */
export function readDose(text = '') {
  const t = String(text), m = t.match(/^\s*(\d+)\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*(s|sec|secs|seconds|min|mins|minutes)?\b\s*(.*)$/i);
  if (!m) return { extra: '' };
  const n = num(m[2]), unit = (m[3] || '').toLowerCase(), extra = m[4].replace(/^[,;:\s]+/, '').trim();
  if (!unit) return { sets: +m[1], reps: n, extra };
  return { sets: +m[1], holdSecs: Math.round(unit.startsWith('min') ? n * 60 : n), extra };
}

/** Does the library cue describe a depth or range that the prescription changes? Then the cue is not used. */
const VARIANT = /depth|shallow|higher|less bent|part range|small range|only as|comfortable|pain-free|low step|short step|stop (short|before|well)|to .*° only/i;

/**
 * rows: [[exerciseId, doseText], ...] exactly as shown. changes: js/rehab-range.js adaptExercises changes.
 * lib: the exercise library. Returns one prescription per row.
 */
export function resolveRows(rows = [], { cond = '', phaseIndex = 0, doseText = d => d, changes = [], lib = {} } = {}) {
  return rows.map(([id, d], i) => {
    const shown = doseText(d), dose = readDose(shown), item = lib[id] || {};
    const ch = changes.find(c => (c.kind === 'swap' && c.to === id) || (c.kind === 'note' && c.from === id)) || null;
    const variant = !!ch || VARIANT.test(shown);
    const timed = item.hold != null;
    return Object.freeze({
      prescriptionId: `${cond}:p${phaseIndex}:${i}:${id}:${shown}`, id, name: item.name || id, phaseIndex, dose: shown,
      sets: dose.sets ?? null, reps: dose.reps ?? null,
      // Only a timed (hold) exercise takes its seconds from the row; a missing number keeps the library's.
      holdSecs: timed ? (dose.holdSecs ?? item.hold) : null, holdFromPlan: timed && dose.holdSecs != null,
      variant, note: dose.extra || '',
      // The cue: the library's only when the row does not change the movement. Otherwise the plan's own words.
      guide: variant ? `Your plan: ${shown}.` : (item.guide || ''),
    });
  });
}

/** The library item as this prescription runs it: the same seconds and cue everywhere. */
export function asItem(item, rx) {
  if (!item || !rx) return item;
  return { ...item, ...(rx.holdSecs != null ? { hold: rx.holdSecs } : {}), guide: rx.guide || item.guide, rx: rx.prescriptionId, rxDose: rx.dose };
}
