// Coach dashboard (MacBook): the squad assessment queue from the movement brief (P05), behind the pairCapture switch
// (ships off). When the switch is off this module does nothing and the screen code is never downloaded. When on, it
// lists every Performance Lab test with status, data quality and retest date in words, and opens a workspace for a
// test: findings with their time, measures withheld and what the test cannot tell us. The existing "Club tests"
// review (js/coach-perflab.js) stays the place to approve and send.
import { moveFlag } from './move-contract.js';
import * as P from './perflab.js';

const day = t => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');

/** Map Performance Lab tests to queue rows (pure, for tests). */
export function queueRows(db, now = Date.now()) {
  if (!db?.tests) return [];
  const ath = id => db.athletes.find(a => a.id === id) || {};
  return db.tests.slice().sort((a, b) => b.at - a.at).map(t => {
    const a = ath(t.athleteId), nums = (t.keyNumbers || []).length;
    const status = t.status === 'released' ? 'delivered' : t.draft?.retake ? 'needs-retake' : 'ready-for-review';
    const retest = t.draft?.retestAt || null;
    return { id: t.id, athlete: a.name || 'Athlete', team: a.team || '–', position: a.position || '–', test: P.PRESETS[t.preset] || t.preset, date: day(t.at),
      status, quality: nums >= 2 ? 'complete' : nums ? 'partial' : 'missing', retestDue: retest ? (retest <= now ? `${day(retest)} (due)` : day(retest)) : '' };
  });
}

export async function mountCoachMove(doc = document, { storage = globalThis.localStorage } = {}) {
  if (!moveFlag('pairCapture', storage)) return false;
  const sec = doc.getElementById('cdMoveQueue'); if (!sec) return false;
  const ui = await import('./move-ui.js');
  ui.ensureCss(doc);
  const db = P.loadDb(storage) || P.demoDb();
  const root = sec.querySelector('#mqRoot'), work = sec.querySelector('#mqWork');
  root.innerHTML = ui.coachQueueTable(queueRows(db));
  sec.hidden = false;
  root.addEventListener('click', e => {
    const id = e.target.closest('[data-next]')?.dataset.next; if (!id) return;
    const t = db.tests.find(x => x.id === id), a = db.athletes.find(x => x.id === t?.athleteId) || {};
    if (!t) return;
    const findings = (t.draft?.findings || []).map(f => ({ text: f.text, t: Number.isFinite(f.atMs) ? f.atMs : 0, quality: t.sample ? 'sample data' : 'one camera' }));
    work.innerHTML = ui.coachWorkspace({ athlete: a.name || 'Athlete', test: P.PRESETS[t.preset] || t.preset, findings,
      gates: (t.draft?.unusable || []).map(u => ({ key: u.label || u, reason: 'not usable in this recording' })),
      cannot: ['Whether anything is injured.', 'Forces through the joints: there is no force plate.', 'Rotation around the body’s long axis from one camera.'] })
      + `<p class="muted small">Approve and send from Club tests below.</p>`;
    work.querySelector('[data-coach]')?.focus();
  });
  return true;
}

if (typeof document !== 'undefined') mountCoachMove(document).catch(e => console.warn('move queue:', e.message));
