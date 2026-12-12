// Deep analysis switch and server address (see js/deep.js). No imports, so the app can read it at start-up cheaply.
export const DEEP_CONFIG = {
  feature: true,           // master switch (QK approved going live, 12 Dec 2026)
  endpoint: 'https://qaiserkhanqk525--shred-deep.us-east.modal.run', // Modal app shred-deep. Empty = off.
  keyStorage: 'shred_deep_key', // test mode: the access key lives on this phone only (never in the code)
  pollMs: 5000,
  timeoutMs: 20 * 60e3,
  maxSeconds: 20,
};

/** Settings → Deep analysis key: shown only when the feature is switched on. Stores the key on this phone only. */
export function wireDeepKeySetting(doc = document, storage = globalThis.localStorage, config = DEEP_CONFIG) {
  const card = doc.getElementById('deepKeyCard'), input = doc.getElementById('deepKey');
  if (!card || !input) return;
  card.hidden = !(config.feature && config.endpoint);
  if (card.hidden) return;
  try { input.value = storage.getItem(config.keyStorage) || ''; } catch {}
  input.onchange = () => { try { const v = input.value.trim(); if (v) storage.setItem(config.keyStorage, v); else storage.removeItem(config.keyStorage); } catch {} };
}
