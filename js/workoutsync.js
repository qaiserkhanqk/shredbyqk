// One workout recorded on two devices (phone and watch), with nothing lost or counted twice (master brief, 13 Dec
// 2026, section 8, phase 1). Platform-neutral: the phone app, the watchOS app (native/watchos) and the tests all speak
// this contract. Pure functions; the caller stores the log.
//
// Identities never change and never come from the calendar: account, workout, exercise instance, set, operation.
// Every change is an operation { opId, account, workoutId, device, seq, at, type, ... } appended to a log. Applying the
// same operation twice, or in a different order, gives the same workout (replay-safe, order-independent).
// Conflicts: two edits of the same set field → the later Lamport stamp wins, ties broken by device id, and the losing
// value is kept in `conflicts` (never silently dropped). A deletion beats an edit of the same set.
// Two genuine workouts are never merged because they share a day or overlap in time; one workout mirrored from two
// devices is recognised by its workoutId alone.
//
// Op types: start {name, unit}, addExercise {exId, key, name}, swapExercise {exId, key, name}, logSet {exId, setId, kg, reps, type},
//           editSet {setId, field, value}, deleteSet {setId}, rest {deadline}|rest {clear}, pause, resume, finish, owner {device}.

export const KG_PER_LB = 0.45359237;
export const toKg = (v, unit) => (v == null ? null : unit === 'lb' ? Math.round(v * KG_PER_LB * 100) / 100 : v);
export const fromKg = (kg, unit) => (kg == null ? null : unit === 'lb' ? Math.round(kg / KG_PER_LB * 10) / 10 : kg);

const later = (a, b) => (a.seq !== b.seq ? a.seq > b.seq : String(a.device) > String(b.device));

/** A new operation with a fresh id. `clock` is the device's Lamport counter object { seq }. */
export function op(clock, base, fields) {
  clock.seq = (clock.seq || 0) + 1;
  const id = globalThis.crypto?.randomUUID?.() || `${base.device}-${clock.seq}-${Math.random().toString(36).slice(2)}`;
  return { opId: id, seq: clock.seq, at: Date.now(), ...base, ...fields };
}
/** Bring a device clock past everything it has seen (call on receive). */
export const observeClock = (clock, ops) => { for (const o of ops) clock.seq = Math.max(clock.seq || 0, o.seq || 0); return clock; };

/** Merge an incoming batch into a log: drops duplicates (same opId) and anything from another account. */
export function merge(log, incoming, account) {
  const have = new Set(log.map(o => o.opId)), out = [...log], dropped = [];
  for (const o of incoming || []) {
    if (!o?.opId || have.has(o.opId)) continue;
    if (o.account !== account) { dropped.push(o.opId); continue; }
    have.add(o.opId); out.push(o);
  }
  return { log: out, added: out.length - log.length, dropped };
}

/** Rebuild every workout from the log. Deterministic for any order of the same operations. */
export function replay(log) {
  const ops = [...log].sort((a, b) => (a.seq - b.seq) || String(a.device).localeCompare(String(b.device)) || String(a.opId).localeCompare(String(b.opId)));
  const W = {};
  const get = o => (W[o.workoutId] ||= { workoutId: o.workoutId, account: o.account, name: null, unit: 'kg', exercises: {}, sets: {}, deleted: {}, conflicts: [], status: 'active', rest: null, owner: null, devices: new Set(), start: null, end: null, fieldStamp: {}, logStamp: {} });
  for (const o of ops) {
    const w = get(o); w.devices.add(o.device);
    switch (o.type) {
      case 'start': w.name = o.name ?? w.name; w.unit = o.unit || w.unit; w.start = w.start == null ? o.at : Math.min(w.start, o.at); w.owner ||= o.device; break;
      case 'addExercise': w.exercises[o.exId] ||= { exId: o.exId, key: o.key, name: o.name, swappedFrom: null }; break;
      case 'swapExercise': { const e = w.exercises[o.exId]; if (e) { e.swappedFrom ||= e.key; e.key = o.key; e.name = o.name; } break; }
      case 'logSet':
        if (w.deleted[o.setId]) break;
        if (!w.sets[o.setId]) {
          w.sets[o.setId] = { setId: o.setId, exId: o.exId, kg: o.kg ?? null, reps: o.reps ?? null, type: o.type2 || o.setType || '', at: o.at, device: o.device };
          for (const f of ['kg', 'reps']) w.logStamp[`${o.setId}:${f}`] = { seq: o.seq, device: o.device, value: o[f] ?? null };
        } else {
          // A second record of the same set (15 Dec 2026 audit: 20 kg then 40 kg kept 20 kg with no conflict). An
          // identical repeat changes nothing; different values are settled like an edit (later stamp wins) and the
          // losing value is kept in conflicts, never silently dropped.
          const s = w.sets[o.setId];
          for (const f of ['kg', 'reps']) {
            const v = o[f] ?? null, k = `${o.setId}:${f}`, prev = w.logStamp[k];
            if (!prev || v === prev.value) continue;
            if (later(o, prev)) { w.conflicts.push({ setId: o.setId, field: f, kept: v, lost: prev.value, from: prev.device }); w.logStamp[k] = { seq: o.seq, device: o.device, value: v }; if (!w.fieldStamp[k]) s[f] = v; }
            else w.conflicts.push({ setId: o.setId, field: f, kept: prev.value, lost: v, from: o.device });
          }
        }
        break;
      case 'editSet': {
        const s = w.sets[o.setId]; if (!s || w.deleted[o.setId]) break;
        const k = `${o.setId}:${o.field}`, prev = w.fieldStamp[k];
        if (!prev || later(o, prev)) { if (prev && prev.value !== o.value) w.conflicts.push({ setId: o.setId, field: o.field, kept: o.value, lost: prev.value, from: prev.device }); s[o.field] = o.value; w.fieldStamp[k] = { seq: o.seq, device: o.device, value: o.value }; }
        else if (prev.value !== o.value) w.conflicts.push({ setId: o.setId, field: o.field, kept: prev.value, lost: o.value, from: o.device });
        break;
      }
      case 'deleteSet': w.deleted[o.setId] = true; delete w.sets[o.setId]; break;
      // A finished workout stays finished: a rest timer, pause or resume that arrives late can't restart it (15 Dec 2026
      // audit). Late sets and edits still count (they are real data); only the clock-like operations are ignored.
      case 'rest': if (w.status !== 'finished') w.rest = o.clear ? null : { deadline: o.deadline }; break;
      case 'pause': if (w.status === 'active') w.status = 'paused'; break;
      case 'resume': if (w.status === 'paused') w.status = 'active'; break;
      case 'finish': w.status = 'finished'; w.end = Math.max(w.end || 0, o.at); w.rest = null; break;
      case 'owner': w.owner = o.device; break;
      default: break;
    }
  }
  for (const w of Object.values(W)) w.devices = [...w.devices].sort();
  return W;
}

/** Sets of one workout in order, with weights shown in the workout's unit. */
export function setsOf(w) {
  return Object.values(w.sets).sort((a, b) => a.at - b.at || a.setId.localeCompare(b.setId)).map(s => ({ ...s, shown: fromKg(s.kg, w.unit) }));
}

/** Rest timer that survives an app restart: the deadline is stored, the remaining time is worked out from it. */
export const restLeft = (w, now = Date.now()) => (w?.rest?.deadline ? Math.max(0, Math.round((w.rest.deadline - now) / 1000)) : 0);

/**
 * The finished workouts to put in history, from the replayed log plus anything Apple Health / Health Connect imported.
 * An imported record carrying our workoutId (we exported it) is the same workout and is not added again.
 * Two genuine workouts on the same day, even overlapping, stay two.
 */
export function history(W, imported = []) {
  const ours = Object.values(W).filter(w => w.status === 'finished');
  const ids = new Set(ours.map(w => w.workoutId));
  const extra = imported.filter(x => !(x.meta?.workoutId && ids.has(x.meta.workoutId)));
  return [...ours.map(w => ({ workoutId: w.workoutId, start: w.start, end: w.end, sets: setsOf(w).length, devices: w.devices, source: 'shred' })),
    ...extra.map(x => ({ workoutId: x.meta?.workoutId || null, start: x.start, end: x.end, sets: null, devices: [x.sourceName || 'health'], source: 'import' }))];
}

/** Revoked or signed out: keep confirmed (already acknowledged) history, drop pending private changes not yet sent. */
export function revoke(log, acked = new Set()) { return log.filter(o => acked.has(o.opId)); }

/** What a person sees about a connected device: what it really does, when it last synced, how to disconnect. */
export function deviceStatus(d) {
  if (!d) return { connected: false, text: 'No watch connected. Everything works on the phone.' };
  const can = { read: 'reads your workouts and heart rate from Apple Health', live: 'logs sets on your wrist during a workout', offline: 'keeps a workout going with the phone away and syncs later' };
  const does = (d.capabilities || []).map(c => can[c]).filter(Boolean);
  return { connected: true, text: `${d.name}: ${does.length ? does.join('; ') : 'connected, nothing in use yet'}.`, lastSync: d.lastSync || null, disconnect: 'Settings › Connected devices › Disconnect' };
}
