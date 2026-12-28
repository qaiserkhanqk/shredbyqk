// Notifications that reach the phone while the app is closed (Web Push). The phone gives us a push address,
// which is saved on the coach server; a daily job sends check-in reminders and "QK updated your plan".
// Works on Android (Chrome, Edge, Samsung) and on iPhone when the app is added to the Home Screen (iOS 16.4+).
// A namespace import, so an older cloud-config.js without PUSH still loads (push just stays off).
import * as CFG from './cloud-config.js';
const PUSH = CFG.PUSH || {};

export const pushSupported = () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof window !== 'undefined' && 'PushManager' in window && !!PUSH.vapidPublicKey;
const key = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

/** Ask once, subscribe, and save the address. Returns true when the phone will get pushes. */
export async function enablePush(cloud) {
  if (!pushSupported() || !cloud?.signedIn) return false;
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(PUSH.vapidPublicKey) }));
  await cloud.savePush(sub);
  return true;
}

/**
 * Sign-out (pre-launch brief §5 and decision H, 20 Dec 2026). The push address used to stay saved for the account that
 * signed out, so its coach replies, broadcasts and check-in reminders kept arriving on this phone's lock screen after
 * someone else signed in. Now, before the session ends: the address is removed from the server for that account (best
 * effort, while its sign-in still works) and the phone's own subscription is cancelled, which kills the address for
 * good even when the server could not be reached (the sender gets 404/410 and deletes it). Never throws.
 */
export async function dropPush(cloud, { sw = globalThis.navigator?.serviceWorker } = {}) {
  try {
    const reg = await sw?.getRegistration?.(); const sub = await reg?.pushManager?.getSubscription?.();
    if (!sub) return false;
    if (cloud?.signedIn && typeof cloud.dropPush === 'function') { try { await cloud.dropPush(sub.endpoint); } catch { /* offline: the unsubscribe below still ends it */ } }
    await sub.unsubscribe();
    return true;
  } catch { return false; }
}
