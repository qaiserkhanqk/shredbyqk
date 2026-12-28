// What was open when the app was cut off (27 Dec 2026). iOS can end the app's web page, for example when memory is short.
// The page then starts again by itself, which looks like a crash and leaves no report. So a check writes a mark when it
// starts and takes it away when it ends, and the iPhone part (MainViewController.swift) notes the time a page is ended.
// At the next start both are put into the error list (js/diagnostics.js). Kept: a time, the screen and the build. Never a
// pulse, a reading or anything typed. Stays on the phone.
const KEY = 'shred_cut_off_v1', PRIVATE = /cycle|preg|meno/i;
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* full or blocked: never stop the app */ } };
let was = read(); // read as the file loads, before this start opens a screen of its own

export const checkStarted = (screen, build, at = Date.now()) => write({ ...read(), check: { screen, build, at } });
export const checkEnded = () => { const { check, ...rest } = read(); if (check) write(rest); };
export const notePlace = id => { const v = read(), place = PRIVATE.test(id) ? 'private' : String(id).slice(0, 30); if (v.place !== place) write({ ...v, place }); };

/** Once per start. ends(): the times [{ at }] at which the iPhone part saw the page end. add(): puts an entry in the error list. */
export async function reportCutOffs({ ends, add }) {
  const { check, place = '' } = was; was = {};
  if (check && read().check?.at === check.at) checkEnded();
  let list = []; try { list = (await ends?.()) || []; } catch { /* an older iPhone part, or the website */ }
  const iso = t => new Date(t).toISOString(); let told = false;
  list.filter(e => Number.isFinite(e?.at)).forEach((e, i, all) => {
    const during = !!check && !told && e.at >= check.at; if (during) told = true;
    // Only the last page end can belong to the last screen known.
    add({ at: iso(e.at), type: 'page-ended', message: 'The page was ended by the phone', during, screen: during ? check.screen : !check && i === all.length - 1 ? place : '', ...(during && { build: check.build }) });
  });
  if (check && !told && Number.isFinite(check.at)) add({ at: iso(check.at), type: 'check-cut-off', message: 'A check started and never ended', during: true, screen: check.screen, build: check.build });
}
