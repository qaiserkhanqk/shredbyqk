// Settings > Back up my data: the screen side (build 2, backend, 23 Dec 2026). Loaded on first use.
//   • Save: plain file as before, or locked with a password (js/backup-file.js). Photos go only into a locked file.
//   • Restore: the file is opened and checked first; the member sees what it holds and what it replaces, and may save
//     what is on the phone before anything is changed. Nothing is written until "Restore" is pressed.
//   • A backup that belongs to a different account from the data on this phone is refused: the photo stores, the
//     Cycle store and the gene note of the person whose phone this is would otherwise sit under another person's
//     history (js/owner.js: one phone, one owner).
import { carryPause } from './race-gate.js';
import { pack, peek, unpack, summary, passwordProblem, WARNING, MAX_TEXT } from './backup-file.js';
import { dumpPhotos, restorePhotos, photoCount } from './backup-photos.js';
import { keepRemovals } from './lg-history.js'; // 26 Dec 2026: an old file never brings back a deleted or hidden Longevity result
import { settleAge } from './person.js';
import { urgentLost, unnamed, namesHTML } from './blood-guard.js'; // 29 Dec 2026: an urgent blood result the file does not hold is named before it goes
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = ms => { try { return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; } };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function saveText(name, text, doc = document) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = doc.createElement('a'); a.href = url; a.download = name; doc.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
}
const fileName = (locked, now = new Date()) => `shred-backup-${localDay(now)}${locked ? '-locked' : ''}.json`;

let bound = false;
/** Wires the lock box. Safe to call more than once. */
export function init(ctx) {
  const $ = ctx.$; if (bound || !$('#bkLock')) return; bound = true;
  $('#bkWarn').textContent = WARNING;
  const sync = () => { const on = $('#bkLock').checked; $('#bkPwBox').hidden = !on; $('#bkOpen').hidden = on; if (!on) { $('#bkPw').value = ''; $('#bkPw2').value = ''; $('#bkPhotos').checked = false; } say($, ''); };
  $('#bkLock').onchange = sync; sync();
}
const say = ($, msg, bad = false) => { const el = $('#bkMsg'); if (!el) return; el.textContent = msg; el.hidden = !msg; el.classList.toggle('bad', !!bad && !!msg); };

/** "Save backup file". */
export async function save(ctx) {
  const $ = ctx.$; init(ctx);
  const locked = !!$('#bkLock')?.checked;
  const data = ctx.backupData();
  if (!locked) { saveText(fileName(false), await pack(data, { meta: { build: ctx.build } })); say($, 'Saved. This file is not locked: keep it somewhere private.'); return true; }
  const bad = passwordProblem($('#bkPw').value, $('#bkPw2').value);
  if (bad) { say($, bad, true); $('#bkPw').focus(); return false; }
  const btn = $('#backupBtn'); btn.disabled = true; say($, 'Locking the file…');
  try {
    let photos, n = 0;
    if ($('#bkPhotos').checked) { photos = await dumpPhotos(); n = photoCount(photos); }
    const text = await pack(photos ? { ...data, photos } : data, { password: $('#bkPw').value, meta: { build: ctx.build, photos: !!photos } });
    saveText(fileName(true), text);
    $('#bkPw').value = ''; $('#bkPw2').value = '';
    say($, `Saved and locked${$('#bkPhotos').checked ? `, with ${plural(n, 'photo')}` : ''}. Keep the password safe: it cannot be recovered.`);
    return true;
  } catch (e) { say($, e?.code ? e.message : 'The backup could not be made. Nothing was changed.', true); return false; }
  finally { btn.disabled = false; }
}

/** "Restore from file": opens and checks the file, then asks. */
export async function restore(file, ctx) {
  const $ = ctx.$; init(ctx);
  const box = $('#bkRestore'); box.hidden = true; box.innerHTML = ''; say($, '');
  let text;
  try { if (file.size > MAX_TEXT) throw Object.assign(new Error('That file is too large to be a Shred backup.'), { code: 'too-big' }); text = await file.text(); }
  catch (e) { say($, typeof e?.code === 'string' ? e.message : 'That file could not be read.', true); return; }
  let info;
  try { info = peek(text); } catch (e) { say($, e?.code ? e.message : 'That file is not a Shred backup.', true); ctx.toast?.('That file isn\'t a Shred backup.'); return; }
  const open = async password => {
    try { return await unpack(text, { password }); }
    catch (e) { return { error: e?.code ? e.message : 'That file is not a Shred backup.' }; }
  };
  const confirm = got => {
    const S = ctx.state(), mine = summary(S), theirs = summary(got.data.state);
    const fileOwner = got.data.state.ownerUid || null, phoneOwner = S.ownerUid || null;
    if (fileOwner && phoneOwner && fileOwner !== phoneOwner) {
      box.innerHTML = `<p class="small" style="margin:0"><b>This backup belongs to a different account from the data on this phone.</b> Delete the data on this phone first (Delete all data on this phone, below), then restore.</p><div class="btn-row"><button class="ghost" type="button" id="bkCancel">Close</button></div>`;
      box.hidden = false; $('#bkCancel').onclick = () => { box.hidden = true; box.innerHTML = ''; }; return;
    }
    const flags = got.data.state.profile?.healthFlags; let lost;
    try { if (flags != null && !Array.isArray(flags)) throw new Error('health flags'); lost = urgentLost(S, got.data.state); }
    catch (e) { console.warn('restore: damaged file', e); return say($, 'That file is damaged. Nothing was changed.', true); } // what it would do to her warnings cannot be known
    const n = photoCount(got.data.photos);
    box.innerHTML = `<p class="small" style="margin:0"><b>This backup${got.meta.at ? ` is from ${esc(day(got.meta.at))}` : ''}:</b> ${esc(plural(theirs.sets, 'set'))}, ${esc(plural(theirs.meals, 'meal'))}${n ? `, ${esc(plural(n, 'photo'))}` : ''}${theirs.last ? `. Last workout ${esc(day(theirs.last))}` : ''}.</p>
      <p class="small" style="margin:0">Restoring replaces what Shred has on this phone now (${esc(plural(mine.sets, 'set'))}, ${esc(plural(mine.meals, 'meal'))}). It cannot be undone.</p>${lost.length ? `
      <div class="stack" id="bkUrgent" role="alert"><b>${lost.length === 1 ? 'This urgent result would go' : 'These urgent results would go'}</b>${namesHTML(lost)}</div>` : ''}
      <div class="btn-row"><button class="ghost" type="button" id="bkCancel">Cancel</button><button class="${lost.length ? 'cta' : 'ghost'}" type="button" id="bkKeep">Save what is here first</button><button class="ghost danger" type="button" id="bkDoRestore">Restore</button></div>`;
    box.hidden = false;
    $('#bkCancel').onclick = () => { box.hidden = true; box.innerHTML = ''; };
    $('#bkKeep').onclick = async () => { saveText(`shred-backup-${localDay()}-before-restore.json`, await pack(ctx.backupData(), { meta: { build: ctx.build } })); };
    $('#bkDoRestore').onclick = async () => {
      if (unnamed(lost, urgentLost(ctx.state(), got.data.state)).length) return confirm(got); // came in while the box was open: named first
      const busy = on => { for (const id of ['#bkDoRestore', '#bkCancel', '#bkKeep']) $(id).disabled = on; $('#bkDoRestore').textContent = on ? 'Restoring…' : 'Restore'; }; busy(true);
      ctx.owner.keepExit(ctx.state(), got.data.state);
      try { keepRemovals(ctx.state(), got.data.state); } catch (e) { console.warn('restore: removals', e); }
      try { carryPause(ctx.state(), got.data.state); } catch (e) { console.warn('restore: race pause', e); }
      settleAge(got.data.state.profile, { restored: true }); // 26 Dec 2026 (audit A01): an age with a decimal is not restored; the app asks for it
      if (!ctx.store.save(got.data.state, { replace: true })) { say($, 'Couldn\'t restore: this phone\'s storage may be full. Nothing was changed.', true); ctx.toast?.('Couldn\'t restore: this phone\'s storage may be full. Nothing was changed.'); busy(false); return; }
      // From here nothing may write the old in-memory data back over the backup (same lock as "Delete all my data").
      ctx.lock();
      ctx.owner.restoreOutside(localStorage, got.data.other);
      let photoNote = '';
      if (got.data.photos) { try { await restorePhotos(got.data.photos); } catch { photoNote = ' The photos could not be restored.'; } }
      ctx.toast?.(`Restored.${photoNote} Reloading…`); setTimeout(() => location.reload(), photoNote ? 2500 : 800);
    };
  };
  if (!info.locked) { const got = await open(null); if (got.error) { say($, got.error, true); ctx.toast?.('That file isn\'t a Shred backup.'); return; } return confirm(got); }
  box.innerHTML = `<p class="small" style="margin:0"><b>This backup is locked.</b>${info.meta.at ? ` It is from ${esc(day(info.meta.at))}.` : ''}</p>
    <label class="field">Password<input id="bkOpenPw" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <div class="btn-row"><button class="ghost" type="button" id="bkCancel">Cancel</button><button class="ghost" type="button" id="bkUnlock">Open</button></div>`;
  box.hidden = false; $('#bkOpenPw').focus();
  $('#bkCancel').onclick = () => { box.hidden = true; box.innerHTML = ''; };
  const go = async () => {
    $('#bkUnlock').disabled = true; say($, 'Opening…');
    const got = await open($('#bkOpenPw').value);
    if (got.error) { say($, got.error, true); const b = $('#bkUnlock'); if (b) b.disabled = false; return; }
    say($, ''); confirm(got);
  };
  $('#bkUnlock').onclick = go; $('#bkOpenPw').onkeydown = e => { if (e.key === 'Enter') go(); };
}
