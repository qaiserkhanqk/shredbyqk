// Daily activity: step counts read automatically from the phone's health store. Never typed in (product owner,
// 2026-11-29: "I don't want people to write how many steps they have done").
//   iPhone: Apple Health (HealthKit), through native/ios/StepsPlugin.swift.
//   Android: Google Health Connect, through native/android/StepsPlugin.kt. Health Connect is where Google Fit,
//   Samsung Health, Fitbit and most watches put their steps on Android.
// Any watch that syncs into Apple Health or Health Connect comes along with no extra work.
// The plugins exist only inside the store app (Capacitor). A website cannot read either health store, so on the
// website the steps card says so and the scores that need steps wait.
// Used by: the Activity score, QK's weekly report (walk suggestion, "How active" check), the food target.
const DAY = 864e5;
const nativeSteps = () => globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.Steps;
export const canSyncSteps = () => !!nativeSteps();
/** 'ios' | 'android' | null (website) */
export const healthStore = () => (canSyncSteps() ? (globalThis.Capacitor.getPlatform?.() === 'android' ? 'android' : 'ios') : null);
export const storeName = () => (healthStore() === 'android' ? 'Health Connect' : 'Apple Health');

/**
 * Pull the last `days` of steps into store ({ "2026-11-20": 8421 }). Never lowers a day already stored (counts only
 * grow during a day; a lower one is a partial sync). Returns { n, status } where status is
 *   'ok' | 'empty' (every day 0: on iPhone this usually means reading was not allowed, which Apple does not report) |
 *   'permission' (Android: not allowed yet) | 'unavailable' (no health store on this phone) | 'web' | 'error'.
 */
export async function syncSteps(store, days = 14) {
  const P = nativeSteps(); if (!P) return { n: 0, status: 'web' };
  let r;
  try { r = await P.dailySteps({ days }); }
  catch (e) { const m = String(e?.message || e); return { n: 0, status: /permission/i.test(m) ? 'permission' : /unavailable/i.test(m) ? 'unavailable' : 'error' }; }
  const list = (r?.days || []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d.date) && d.steps >= 0 && d.steps < 200000);
  for (const d of list) store[d.date] = Math.max(store[d.date] || 0, Math.round(d.steps));
  return { n: list.length, status: !list.length ? 'error' : list.every(d => !d.steps) ? 'empty' : 'ok' };
}
/** Ask Android for permission (shows the Health Connect screen). iPhone asks inside dailySteps. */
export async function askPermission() { const P = nativeSteps(); if (!P?.requestPermission) return false; try { return !!(await P.requestPermission())?.granted; } catch { return false; } }
/** Sync now if the last sync is older than minMs (default 10 minutes). info: { at, status } kept by the caller. */
export const syncDue = (info = {}, now = Date.now(), minMs = 10 * 60e3) => canSyncSteps() && !(info.at && now - info.at < minMs && info.status === 'ok');

/** What to tell the person, for the status. */
export function stepsHelp(status) {
  if (status === 'web') return 'Steps come in by themselves in the Shred app for iPhone and Android, from Apple Health or Health Connect. A website can\'t read them.';
  if (status === 'empty') return healthStore() === 'android' ? 'No steps found yet. Open Health Connect and check your phone or watch app is sharing steps with it. Galaxy Watch or Galaxy Ring: open Samsung Health → Settings → Health Connect and allow it to share steps.' : 'No steps found. If you turned it off, allow it again: Settings → Health → Data Access & Devices → Shred → Steps.';
  if (status === 'permission') return 'Allow Shred to read your steps in Health Connect. On a Samsung phone, also turn on sharing in Samsung Health → Settings → Health Connect.';
  if (status === 'unavailable') return healthStore() === 'android' ? 'This phone needs the Health Connect app (from the Play Store) to share steps.' : 'Apple Health isn\'t available on this device.';
  if (status === 'error') return 'Couldn\'t read your steps just now. It will try again next time you open the app.';
  return '';
}

/** Average steps over the given day keys that have a count, or null. */
export function avgSteps(store, keys) {
  const v = keys.map(k => store?.[k]).filter(n => n > 0);
  return v.length >= 3 ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

/**
 * Activity level from steps plus training days (Tudor-Locke step bands: <5,000 sedentary, 7,500–10,000
 * somewhat active to active, >10,000 active). Training 4+ days moves you up a level.
 */
export function activityFromSteps(avg, trainingDays = 0) {
  if (avg == null) return null;
  let lvl = avg < 5000 ? 0 : avg < 10000 ? 1 : 2;
  if (trainingDays >= 4) lvl = Math.min(2, lvl + 1);
  return ['low', 'mid', 'high'][lvl];
}
