// Android store app only: fills in four web features that the iPhone's web view has and Android's WebView lacks, so the
// rest of the app works unchanged on Android (Samsung and every other phone):
//   navigator.share      → Android's share sheet
//   Notification         → Android notifications (the app shows them while it is open, as on the website)
//   navigator.wakeLock   → keeps the screen on (form check, breathing, timers)
//   speechSynthesis      → the phone's own speech engine (Google's or Samsung's), for Muhammad's voice and read-aloud
//   screen-edge insets   → the CSS variables --sat / --sab (Android 15 draws under the gesture bar but tells the page 0)
//   <video> poster       → none (Android draws a grey play button on the camera view until the first frame)
// The native side is native/android/AndroidExtrasPlugin.kt. On the website and on iPhone this file does nothing.
// A classic script, loaded before js/app.js, so everything that checks `'speechSynthesis' in window` sees it.
(function () {
  const C = globalThis.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform() || C.getPlatform() !== 'android') return;
  const X = C.Plugins && C.Plugins.AndroidExtras;
  if (!X) return;

  /* ---------- Screen edges ---------- */
  const setInsets = i => {
    if (!i || !document.documentElement) return;
    const s = document.documentElement.style;
    s.setProperty('--sat', Math.max(0, Math.round(i.top || 0)) + 'px');
    s.setProperty('--sab', Math.max(0, Math.round(i.bottom || 0)) + 'px');
  };
  if (X.insets) { X.insets().then(setInsets).catch(() => {}); X.addListener('insets', setInsets); }

  /* ---------- Camera view: no grey play button ---------- */
  // Android's WebView paints a grey play-button picture on a <video> with no poster until its first frame, so the form
  // check showed it for a second or two while the camera started. A see-through poster shows nothing, as on iPhone.
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
  const blank = v => { if (!v.getAttribute('poster')) v.setAttribute('poster', BLANK); };
  const scan = n => { if (n.tagName === 'VIDEO') blank(n); else if (n.querySelectorAll) n.querySelectorAll('video').forEach(blank); };
  if (typeof MutationObserver === 'function' && document.documentElement) {
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(scan))).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => scan(document.documentElement));
  }

  /* ---------- Share ---------- */
  if (!navigator.share) {
    navigator.share = data => X.share({ text: [data && data.text, data && data.url].filter(Boolean).join('\n'), title: (data && data.title) || '' });
    navigator.canShare = () => true;
  }

  /* ---------- Notifications ---------- */
  if (typeof globalThis.Notification === 'undefined') {
    let permission = 'default';
    X.notifyState().then(r => { permission = r.granted ? 'granted' : 'default'; }).catch(() => {});
    class AndroidNotification {
      constructor(title, opts) { opts = opts || {}; this.title = title; this.body = opts.body || ''; this.tag = opts.tag || ''; X.notify({ title, body: this.body, tag: this.tag }).catch(() => {}); }
      close() {}
      static get permission() { return permission; }
      static requestPermission(cb) {
        return X.notifyPermission().then(r => { permission = r.granted ? 'granted' : 'denied'; cb && cb(permission); return permission; })
          .catch(() => { permission = 'denied'; cb && cb(permission); return permission; });
      }
    }
    globalThis.Notification = AndroidNotification;
  }

  /* ---------- Keep the screen on ---------- */
  // Always the native one: WebView's own wake lock is missing or silently refused on some phones.
  let locks = 0;
  const lockApi = {
    request: () => {
      locks++; X.keepAwake({ on: true }).catch(() => {});
      const sentinel = { released: false, type: 'screen', onrelease: null,
        release() { if (this.released) return Promise.resolve(); this.released = true; locks = Math.max(0, locks - 1); if (!locks) X.keepAwake({ on: false }).catch(() => {}); try { this.onrelease && this.onrelease(); } catch (e) {} return Promise.resolve(); },
        addEventListener(ev, fn) { if (ev === 'release') this.onrelease = fn; }, removeEventListener() {} };
      return Promise.resolve(sentinel);
    },
  };
  try { Object.defineProperty(navigator, 'wakeLock', { value: lockApi, configurable: true }); } catch (e) {}
  // The web releases a wake lock when the page is hidden; match that so the screen isn't held on in the background.
  document.addEventListener('visibilitychange', () => { if (document.hidden && locks) { locks = 0; X.keepAwake({ on: false }).catch(() => {}); } });

  /* ---------- Speech (read aloud) ---------- */
  if (!('speechSynthesis' in globalThis)) {
    let voices = [], queue = 0, seq = 0;
    const live = new Map(); // id → utterance
    const listeners = { voiceschanged: [] };
    const synth = {
      speaking: false, pending: false, paused: false, onvoiceschanged: null,
      getVoices: () => voices,
      speak(u) {
        const id = 'u' + (++seq); live.set(id, u); queue++; synth.pending = true;
        X.speak({ id, text: String(u.text || ''), lang: u.lang || (u.voice && u.voice.lang) || '', voice: u.voice ? u.voice.name : '', rate: u.rate || 1, pitch: u.pitch || 1 })
          .catch(() => fire(id, 'error'));
      },
      cancel() { X.stopSpeaking().catch(() => {}); for (const id of [...live.keys()]) fire(id, 'end'); },
      pause() {}, resume() {},
      addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
      removeEventListener(ev, fn) { listeners[ev] = (listeners[ev] || []).filter(f => f !== fn); },
    };
    function fire(id, event) {
      const u = live.get(id); if (!u) return;
      const e = { type: event, utterance: u, charIndex: 0, elapsedTime: 0, error: event === 'error' ? 'synthesis-failed' : undefined };
      if (event === 'start') { synth.speaking = true; try { u.onstart && u.onstart(e); } catch (x) {} (u._l.start || []).forEach(f => f(e)); return; }
      live.delete(id); queue = Math.max(0, queue - 1); synth.pending = queue > 1; synth.speaking = queue > 0;
      const h = event === 'error' ? u.onerror : u.onend;
      try { h && h(e); } catch (x) {}
      (u._l[event] || []).forEach(f => f(e));
    }
    X.addListener('tts', d => fire(d.id, d.event));
    const loadVoices = () => X.voices().then(r => {
      if (!r.voices || !r.voices.length) return;
      voices = r.voices.map((v, i) => ({ name: v.name, lang: v.lang, voiceURI: v.name, localService: true, default: i === 0 }));
      const e = { type: 'voiceschanged' };
      try { synth.onvoiceschanged && synth.onvoiceschanged(e); } catch (x) {}
      (listeners.voiceschanged || []).forEach(f => f(e));
    }).catch(() => {});
    X.addListener('voices', loadVoices); loadVoices();
    class Utterance {
      constructor(text) { this.text = text || ''; this.lang = ''; this.voice = null; this.rate = 1; this.pitch = 1; this.volume = 1; this.onstart = this.onend = this.onerror = null; this._l = {}; }
      addEventListener(ev, fn) { (this._l[ev] = this._l[ev] || []).push(fn); }
      removeEventListener(ev, fn) { this._l[ev] = (this._l[ev] || []).filter(f => f !== fn); }
    }
    globalThis.speechSynthesis = synth;
    globalThis.SpeechSynthesisUtterance = Utterance;
  }
})();
