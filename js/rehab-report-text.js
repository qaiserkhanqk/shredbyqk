// Injury & Recovery brief, section G (camera helper, 25 Dec 2026): reading the words of a report. ADAPTER ONLY.
//
// The app does not read scans or reports. This file is the place a text reader would plug in later, behind the switch
// irReportText (js/launch-flags.js, default OFF). No reader is built in, no file leaves the phone, and nothing here
// can lift or add a limit: its output is "words for the person and their clinician to check", never a decision.
// Turning the switch on without a registered reader still reads nothing.
// Pure. Tested by tests/rehab-report-text.test.mjs with made-up text only.

let reader = null;
/** Register a reader: async (file) => { text }. For a later, separately reviewed build. Tests use a made-up one. */
export function setReportReader(fn) { reader = typeof fn === 'function' ? fn : null; }

/**
 * Ask for the words in a file. Returns { state: 'off' | 'no-reader' | 'failed' | 'text', text, affectsPlan: false }.
 * affectsPlan is always false: js/rehab-report-policy.js restrict() ignores any text, date or "cleared" flag.
 */
export async function readReportText(file, { on = false } = {}) {
  const out = (state, text = '') => ({ state, text, affectsPlan: false, checked: false });
  if (!on) return out('off');
  if (!reader) return out('no-reader');
  try { const r = await reader(file); const text = typeof r?.text === 'string' ? r.text.slice(0, 4000) : ''; return text ? out('text', text) : out('failed'); }
  catch { return out('failed'); }
}
