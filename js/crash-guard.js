/* Crash guard (reliability, 22 Dec 2026: docs/roadmap/reliability.md). A classic script in old JavaScript, loaded before
   the app's modules, so that it still runs when they cannot (a file that failed to download, a mix of old and new
   files, an error while the app starts). It does four things and nothing else:
     1. one handler for uncaught errors and unhandled promise rejections. Each is recorded on this phone only
        (localStorage 'shred_errors_v1', the same list Settings > Diagnostics exports, last 50). The record holds the
        kind, a scrubbed message (quoted text and numbers removed, 200 characters at most), the file, line and column,
        and whether the app had started. No saved data, no screen content, nothing typed. Nothing is uploaded;
     2. the first error of a session that is not an everyday one (no signal, a cancelled request, a refused
        permission) shows one short line with "Reload" and "Close". Never more than once a session; the app stays usable;
     3. when the app itself does not start (its script fails to load, or throws before it finishes), the screen says so
        with "Reload" instead of sitting there dead. After two failed starts in a row the button also clears the
        downloaded copy of the app (the offline cache and the service worker; never saved data) before reloading, so a
        broken or mixed copy cannot keep the app closed;
     4. while the app is still loading after a few seconds it shows a small "Loading" line, so a slow connection is not
        mistaken for a frozen screen.
   js/app.js calls __shredGuard.booted() as its last statement. */
(function () {
  var w = window, d = w.document, LOG = 'shred_errors_v1', SEEN = 'shred_guard_shown', FAILS = 'shred_guard_boot_fails';
  var booted = false, bootFailed = false, bar = null, loading = null, t0 = Date.now();
  function ss(k, v) { try { if (v === undefined) return w.sessionStorage.getItem(k); if (v === null) w.sessionStorage.removeItem(k); else w.sessionStorage.setItem(k, v); } catch (e) {} return null; }
  /** Keeps what a developer needs (what kind of failure, where) and drops anything that could be a person's data. */
  function scrub(m) {
    m = String(m == null ? '' : m);
    m = m.replace(/"[^"]*"|'[^']*'|`[^`]*`/g, '"…"').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '…').replace(/\d{3,}/g, '#');
    return m.length > 200 ? m.slice(0, 200) + '…' : m;
  }
  function where(f, l, c) { f = String(f || '').replace(/^https?:\/\/[^/]+\//, '').replace(/[?#].*$/, ''); return f ? f + ':' + (l || 0) + ':' + (c || 0) : ''; }
  function record(entry) {
    try {
      var log = []; try { log = JSON.parse(w.localStorage.getItem(LOG) || '[]'); } catch (e) {}
      if (!log || typeof log.push !== 'function') log = [];
      entry.at = new Date().toISOString(); entry.started = booted;
      try { var b = w.localStorage.getItem('shred_build_v1'); if (b) entry.build = String(b).slice(0, 40); } catch (e) {}
      log.push(entry); w.localStorage.setItem(LOG, JSON.stringify(log.slice(-50)));
    } catch (e) { /* storage full or blocked: recording must never break the app */ }
  }
  // Everyday failures the app already handles or that mean "no signal": recorded, never shown.
  var QUIET = /Failed to fetch|Load failed|NetworkError|network|AbortError|aborted|NotAllowedError|not allowed by the user agent|play\(\) request|ResizeObserver loop|StaleSessionError|account changed while|timed out|timeout|dynamically imported module|Importing a module script failed|Script error\.?$|QuotaExceeded|quota/i;
  function el(tag, text, css) { var x = d.createElement(tag); if (text) x.textContent = text; if (css) x.style.cssText = css; return x; }
  /** One notice at the top of the screen. buttons: [{ label, fn, id, plain }]; a button closes the notice unless keep. */
  function show(msg, buttons) {
    if (!d.body) return;
    if (bar) { try { bar.remove(); } catch (e) {} }
    bar = el('div', '', 'position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top,0px));z-index:2147483000;padding:12px 14px;border-radius:12px;' +
      'background:#1D2024;color:#E9EAEC;border:1px solid #4B5159;font:500 15px/1.4 Figtree,system-ui,-apple-system,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.5)');
    bar.id = 'crashNote'; bar.setAttribute('role', 'alert');
    bar.appendChild(el('span', msg));
    var row = el('div', '', 'display:flex;flex-wrap:wrap;gap:10px;margin-top:10px'), mine = bar;
    var btnCss = 'min-height:44px;padding:0 16px;border-radius:10px;font:600 15px Figtree,system-ui,sans-serif;cursor:pointer;';
    (buttons || []).forEach(function (o) {
      var x = el('button', o.label, btnCss + (o.plain ? 'background:transparent;color:#E9EAEC;border:1px solid #4B5159' : 'background:#ECEBE7;color:#121009;border:0'));
      x.type = 'button'; if (o.id) x.id = o.id;
      x.onclick = function () { if (!o.keep) { try { mine.remove(); } catch (e) {} if (bar === mine) bar = null; } else x.disabled = true; if (o.fn) o.fn(); };
      row.appendChild(x);
    });
    bar.appendChild(row); d.body.appendChild(bar);
  }
  function reload() { w.location.reload(); }
  var RELOAD = { label: 'Reload', id: 'crashReload', fn: reload, keep: true }, CLOSE = { label: 'Close', id: 'crashClose', plain: true };
  /** Removes the downloaded copy of the app (never saved data: localStorage and IndexedDB are not touched), then reloads. */
  function freshCopy() {
    var go = function () { w.location.reload(); }, left = 2, one = function () { if (--left <= 0) go(); };
    setTimeout(go, 4000); // whatever happens, reload
    try {
      if (w.caches && w.caches.keys) w.caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return /^shred-qk-v/.test(k); }).map(function (k) { return w.caches.delete(k); })); }).then(one, one); else one();
      if (w.navigator.serviceWorker && w.navigator.serviceWorker.getRegistrations) w.navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (x) { return x.unregister(); })); }).then(one, one); else one();
    } catch (e) { go(); }
  }
  function bootFailure(why) {
    if (booted || bootFailed) return; bootFailed = true;
    if (loading) { try { loading.remove(); } catch (e) {} loading = null; }
    var n = (parseInt(ss(FAILS), 10) || 0) + 1; ss(FAILS, String(n));
    record({ type: 'start', message: scrub(why), fails: n });
    var online = w.navigator.onLine !== false;
    show(n >= 2
      ? 'The app still could not start. Reload gets a fresh copy of the app first. What you saved stays on this phone.'
      : (online ? 'The app could not start. What you saved is still on this phone.' : 'The app could not start and there is no connection. Reload when you have signal. What you saved is still on this phone.'),
      [{ label: 'Reload', id: 'crashReload', keep: true, fn: n >= 2 && online ? freshCopy : reload }]);
  }
  function onError(type, message, file, line, col) {
    var m = scrub(message);
    record({ type: type, message: m, where: where(file, line, col) });
    if (!booted) { if (type === 'error') bootFailure(m); return; } // a rejection before start is not always fatal: the timer decides
    if (QUIET.test(String(message))) return;
    if (ss(SEEN)) return; ss(SEEN, '1');
    show('Something went wrong on this screen. What you saved before is still on this phone.', [RELOAD, CLOSE]);
  }
  w.addEventListener('error', function (e) {
    var t = e && e.target;
    // A file that could not be loaded (the event does not bubble: this listener is on the capture phase).
    if (t && t !== w && t.tagName === 'SCRIPT') { if (/js\/app\.js/.test(t.src || '')) { record({ type: 'load', message: 'app script did not load', where: where(t.src) }); bootFailure('app script did not load'); } return; }
    if (t && t !== w) return; // images, styles, media: the app shows its own fallbacks
    onError('error', e.message || (e.error && e.error.message) || 'error', e.filename, e.lineno, e.colno);
  }, true);
  w.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason, m = r && (r.name && r.message ? r.name + ': ' + r.message : r.message) || r;
    onError('promise', m == null ? 'rejected' : m);
  });
  // Still loading: a small line after 4 s, so a slow connection does not look like a frozen screen.
  setTimeout(function () {
    if (booted || bootFailed || !d.body) return;
    loading = el('div', 'Loading… a slow connection can take a little longer.', 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(24px + env(safe-area-inset-bottom,0px));z-index:2147482000;' +
      'padding:10px 14px;border-radius:999px;background:#1D2024;color:#B6BBC2;border:1px solid #2B2F35;font:500 14px Figtree,system-ui,sans-serif;white-space:nowrap;max-width:calc(100vw - 24px);overflow:hidden;text-overflow:ellipsis');
    loading.id = 'bootLoading'; loading.setAttribute('role', 'status'); d.body.appendChild(loading);
  }, 4000);
  w.__shredGuard = {
    booted: function () {
      booted = true; ss(FAILS, null);
      if (bootFailed) { bootFailed = false; if (bar) { try { bar.remove(); } catch (e) {} bar = null; } } // it started after all
      if (loading) { try { loading.remove(); } catch (e) {} loading = null; }
      this.bootMs = Date.now() - t0;
    },
    isBooted: function () { return booted; }, scrub: scrub,
    /** A notice that stays until answered, for the app's own rare "you need to know this" messages (js/reliability.js). */
    note: function (msg, buttons) { show(msg, (buttons || []).concat([CLOSE])); },
  };
})();
