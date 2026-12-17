// Face lock for private things on this phone (body photos first; cycle and journal if the person switches it on).
// It uses the phone's own Face ID / fingerprint / passcode through the browser's built-in passkey feature. The phone
// does the check; the app never sees a face, stores no biometric data, and nothing is sent anywhere.
// What it is: a privacy lock against someone else picking up the unlocked phone. What it is not: account security
// checked by a server. That comes with sign-in.
const KEY = 'qk_lock_v1', STAY_MS = 5 * 60 * 1000; // once unlocked, stays open for 5 minutes
let openUntil = 0;
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };

/** Can this phone do it? (Needs a secure page and a phone with Face ID, fingerprint or a screen lock.) */
export async function lockSupported() {
  try { return !!(globalThis.isSecureContext && globalThis.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; }
}
export const lockIsOn = () => !!saved()?.id;
export const lockAreas = () => saved()?.areas || [];
export const isLocked = area => lockIsOn() && lockAreas().includes(area) && Date.now() > openUntil;

/** Switch the lock on for these areas (asks for Face ID once to set it up). Returns true when set. */
export async function lockOn(areas = ['photos'], name = 'Shred') {
  if (!(await lockSupported())) throw new Error('unsupported');
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: rand(32), rp: { name: 'Shred by QK' }, user: { id: rand(16), name, displayName: name },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000, attestation: 'none' } });
  if (!cred) return false;
  localStorage.setItem(KEY, JSON.stringify({ id: b64(cred.rawId), areas: [...new Set(areas)], at: Date.now() }));
  openUntil = Date.now() + STAY_MS;
  return true;
}
/** Ask the phone to check the face. Resolves true when the owner passes; false when cancelled or failed. */
export async function unlock() {
  const s = saved(); if (!s?.id) return true;
  if (Date.now() <= openUntil) return true;
  try {
    const got = await navigator.credentials.get({ publicKey: { challenge: rand(32), allowCredentials: [{ type: 'public-key', id: unb64(s.id), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
    if (got) { openUntil = Date.now() + STAY_MS; return true; }
  } catch { /* cancelled, or the check failed */ }
  return false;
}
/** Change which areas are locked, or switch the lock off (both need the face first). */
export async function setLockAreas(areas) { if (!(await unlock())) return false; const s = saved(); if (!s) return false; localStorage.setItem(KEY, JSON.stringify({ ...s, areas: [...new Set(areas)] })); return true; }
export async function lockOff() { if (!(await unlock())) return false; localStorage.removeItem(KEY); openUntil = 0; return true; }
export const lockNow = () => { openUntil = 0; };
export const LOCK_AREAS = Object.freeze([{ id: 'photos', label: 'Body and skin photos' }, { id: 'journal', label: 'Journal and gratitude' }, { id: 'cycle', label: 'Cycle tracking' }]);
