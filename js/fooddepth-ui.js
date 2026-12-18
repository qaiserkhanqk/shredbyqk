// Depth scan TEST screen (QK only, 18 Dec 2026). Reached only from the owner card in Settings (js/ownerpreview.js)
// with the "Depth scan test" switch on, in the iPhone app, on a phone with LiDAR. It is for the weighed-meal check in
// docs/food/depth-scan-validation.md: it shows the scanned volume and height, never calories, and keeps each test row
// on this phone so the results can be copied and sent. The camera runs behind the page (FoodDepthPlugin.swift); the
// page turns see-through inside the camera box, like the ARKit live view (html.ar-live).
import * as D from './fooddepth.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SCANS = 3;

export async function openDepthTest({ doc = document, cap = globalThis.Capacitor, toast = () => {} } = {}) {
  doc.getElementById('dtSheet')?.remove();
  // Styles live in css/move.css, loaded on demand (same marker as move-ui.js ensureCss, so it is never added twice).
  if (!doc.querySelector('link[data-move-css]')) { const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/move.css'; l.dataset.moveCss = '1'; doc.head.appendChild(l); await new Promise(r => { l.onload = l.onerror = r; setTimeout(r, 1500); }); }
  const N = D.native(cap);
  let dev = { native: !!N, lidar: false };
  if (N) { try { const r = await N.supported(); dev = { native: true, lidar: !!(r?.supported && r?.lidar) }; } catch { /* not supported */ } }
  const st = { mode: 'plate', plateMm: 260, empty: null, scans: [], last: null, busy: false, started: false, rows: D.readTestRows() };

  const box = doc.createElement('div');
  box.id = 'dtSheet'; box.className = 'dt-sheet'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'dtTitle');
  doc.body.appendChild(box);

  const can = D.canTestScan(dev);
  const fmt = v => (v == null ? '–' : Math.round(v));
  const scanLine = () => st.scans.map((v, i) => `<li>Scan ${i + 1}: ${v == null ? 'no reading' : fmt(v) + ' ml'}</li>`).join('');
  const sum = () => { const a = D.agree(st.scans); return st.scans.length < SCANS ? '' : a.ml == null ? `<p class="dt-warn">${esc(a.why)}</p>` : `<p class="dt-big">${fmt(a.ml)} ml <span class="muted small">(the three scans differ by ${Math.round(a.spread * 100)}%)</span></p>`; };

  function render() {
    const ready = st.mode === 'plate' || st.empty;
    box.innerHTML = `
      <header class="dt-head"><h2 id="dtTitle">Depth scan test</h2><button type="button" class="ghost" data-dt="close" aria-label="Close the depth scan test">Close</button></header>
      <p class="muted small dt-tag">QK only, this phone only. Not checked yet: these volumes are for the weighed-meal check, not for logging food.</p>
      ${can ? `<div id="dtCam" class="dt-cam" aria-label="Camera view: keep the food inside the circle"><span class="dt-ring" aria-hidden="true"></span></div>` : `<p class="dt-warn">${!dev.native ? 'This test needs the iPhone app.' : 'This phone has no LiDAR depth sensor (iPhone 12 Pro or later Pro models have one).'}</p>`}
      <div class="dt-body">
      <div class="dt-modes" role="group" aria-label="How to measure">
        <button type="button" class="ghost" data-dt="mode" data-m="plate" aria-pressed="${st.mode === 'plate'}">Plate</button>
        <button type="button" class="ghost" data-dt="mode" data-m="diff" aria-pressed="${st.mode === 'diff'}">Before and after</button>
      </div>
      ${st.mode === 'plate'
        ? `<label class="field">Plate width across (mm)<input id="dtPlate" type="number" inputmode="numeric" min="120" max="400" value="${st.plateMm}"></label>
           <p class="muted small">Food on a plate, phone about 30 cm straight above. The whole plate inside the circle.</p>`
        : `<p class="muted small">For a bowl, katori or box: scan it empty first, then put the food in without moving it and scan again. ${st.empty ? '<b>Empty scan saved.</b>' : ''}</p>
           <button type="button" class="ghost full" data-dt="empty" ${can && !st.busy ? '' : 'disabled'}>${st.empty ? 'Scan the empty dish again' : 'Scan the empty dish'}</button>`}
      <button type="button" class="cta dt-wide" data-dt="scan" ${can && ready && !st.busy && st.scans.length < SCANS ? '' : 'disabled'}>${st.busy ? 'Scanning… hold still' : `Scan ${st.mode === 'diff' ? 'with the food ' : ''}(${st.scans.length + 1} of ${SCANS})`}</button>
      <p id="dtMsg" class="dt-msg" role="status">${st.last ? esc(st.last) : ''}</p>
      ${st.scans.length ? `<ul class="dt-scans">${scanLine()}</ul>${sum()}<button type="button" class="ghost" data-dt="redo">Start this food again</button>` : ''}
      ${st.scans.length >= SCANS ? `<label class="field">Dish<input id="dtDish" type="text" maxlength="60" placeholder="e.g. daal, boiled rice"></label>
        <label class="field">Weight on the kitchen scale (g, food only)<input id="dtScale" type="number" inputmode="decimal" min="1" max="3000"></label>
        <button type="button" class="cta dt-wide" data-dt="save">Save this test</button>` : ''}
      <h3 class="dt-h3">Saved tests (${st.rows.length})</h3>
      ${st.rows.length ? `<ul class="dt-rows">${st.rows.slice().reverse().slice(0, 20).map(r => `<li>${esc(r.dish || 'unnamed')}: ${r.scaleG ?? '–'} g, ${r.ml ?? '–'} ml${r.gPerMl ? `, ${r.gPerMl} g per ml` : ''}${r.spread != null ? `, scans differ ${Math.round(r.spread * 100)}%` : ''}</li>`).join('')}</ul>
        <div class="dt-actions"><button type="button" class="ghost" data-dt="copy">Copy results</button><button type="button" class="ghost" data-dt="clear">Delete saved tests</button></div>` : '<p class="muted small">None yet. The check needs 10 dishes, each at 3 portion sizes.</p>'}
      </div>`;
  }

  async function startCam() {
    if (!can || st.started) return;
    const el = doc.getElementById('dtCam'); if (!el) return;
    const r = el.getBoundingClientRect();
    try { doc.documentElement.classList.add('dt-live'); await N.start({ x: r.left, y: r.top, width: r.width, height: r.height }); st.started = true; }
    catch (e) { doc.documentElement.classList.remove('dt-live'); st.last = String(e?.message || e) === 'camera-denied' ? 'Camera access is off. Turn it on in Settings › Shred.' : 'The depth camera could not start.'; render(); }
  }
  async function stopCam() { doc.documentElement.classList.remove('dt-live'); if (st.started) { st.started = false; try { await N.stop(); } catch {} } }
  const grab = () => N.scan({ u: 0.5, v: 0.5, frames: 12 }); // the centre of the circle, as a fraction of the camera box
  async function scan(kind) {
    st.busy = true; st.last = ''; render();
    try {
      const g = await grab();
      if (kind === 'empty') { const bad = D.scanProblem(g); if (bad) st.last = bad; else { st.empty = g; st.scans = []; st.last = 'Empty dish saved. Now add the food without moving the dish.'; } }
      else {
        const res = st.mode === 'plate' ? D.heapVolume(g, { diameterMm: st.plateMm }) : D.diffVolume(st.empty, g);
        st.scans.push(res.ml ?? null);
        st.last = res.ml == null ? res.why : `${Math.round(res.ml)} ml, highest point ${Math.round(res.maxHeightMm)} mm${res.unknowns?.length ? ' (' + res.unknowns.join('; ') + ')' : ''}.`;
      }
    } catch { st.last = 'The scan did not finish. Try again.'; }
    st.busy = false; render();
  }

  async function close() { await stopCam(); box.remove(); }
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-dt]'); if (!b || b.disabled) return;
    const a = b.dataset.dt;
    if (a === 'close') return close();
    if (a === 'mode') { st.mode = b.dataset.m; st.scans = []; st.empty = null; st.last = ''; render(); return; }
    if (a === 'empty') return scan('empty');
    if (a === 'scan') return scan('food');
    if (a === 'redo') { st.scans = []; st.last = ''; render(); return; }
    if (a === 'save') {
      const dish = doc.getElementById('dtDish')?.value || '', scaleG = doc.getElementById('dtScale')?.value;
      if (!dish.trim() || !(Number(scaleG) > 0)) { st.last = 'Add the dish and the scale weight first.'; render(); return; }
      st.rows = D.saveTestRow(D.testRow({ dish, mode: st.mode, scaleG, scans: st.scans }));
      st.scans = []; st.last = 'Saved. Next portion or dish.'; render(); return;
    }
    if (a === 'copy') { try { await navigator.clipboard.writeText(D.testCsv(st.rows)); toast('Results copied.'); } catch { st.last = 'Copying was blocked.'; render(); } return; }
    if (a === 'clear') { if (globalThis.confirm?.('Delete all saved depth tests on this phone?')) { st.rows = D.clearTestRows(); render(); } }
  });
  box.addEventListener('change', e => { if (e.target.id === 'dtPlate') { const v = Number(e.target.value); if (v >= 120 && v <= 400) { st.plateMm = v; st.scans = []; render(); } } });
  doc.addEventListener('keydown', function onKey(e) { if (e.key === 'Escape' && doc.getElementById('dtSheet')) { doc.removeEventListener('keydown', onKey); close(); } });

  render();
  box.querySelector('[data-dt="close"]')?.focus();
  await startCam();
  return { close };
}
