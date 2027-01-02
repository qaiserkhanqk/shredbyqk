// Whose data is on this phone (master brief, 13 Dec 2026, journey 10: two people on one device).
// Signing out of the coach account leaves the history on the phone. Without this check, a second person signing in
// with their own account would have the first person's sessions, food and check-ins sent to their account.
// Rule: the first account that signs in owns the phone's data. Another account is refused while that data is here;
// the way forward is to sign back in as the owner, or to delete the data on this phone first (Settings).
//
// 19 Dec 2026 (follow-up brief, PHASE 1): the check used to look at six hand-picked fields (sessions, check-ins, food
// log, mood log, S.bloods, profile name). A phone holding only a rehab programme, joint history, blood results (kept in
// S.longevity.bloods, not S.bloods), skin or hair records, family history, Apple Health imports, a coach's plan or a
// menu photo waiting to upload counted as empty, so another account could claim it and those records would then sync
// to the wrong person. Now the rule runs the other way round:
//   • every key of S is personal unless it is listed in HARMLESS below (settings, "already shown" markers, caches of
//     public data). A key nobody has classified yet is therefore protected, never leaked; forgetting to list a
//     harmless key can only make the app over-protective (tests/owner-inventory.test.mjs makes a new key fail until
//     someone puts it in HARMLESS or PERSONAL, so the choice is made on purpose);
//   • a personal key counts once it holds something: a word, a number other than 0, a true switch or a list entry.
//     Timestamps and version numbers on their own (keys named in BOOKKEEPING) and the few things the app fills in by
//     itself at first start (BOOT) are not history, so a phone that was only opened stays usable;
//   • records kept outside S (photos and imaging files in IndexedDB, the encrypted Cycle store, the private sign-up
//     draft, Performance Lab tests kept on the phone…) are probed by deviceHeld() without decrypting anything, and an
//     unreadable store counts as holding data (fails closed).
// Async work (sync, message fetch, menus) is tied to the session it started in: pin() wraps the coach-server client so
// that a request is never sent, and an answer never handed back, once the account has signed out, changed, signed
// back in, or the phone's data was deleted (bump()).

/** Keys of S that never hold a person's history. Everything else is personal (see PERSONAL for the inventory). */
export const HARMLESS = {
  ownerUid: 'who owns the data (this check itself)',
  cloud: 'the sign-in session, coach name and upload watermarks; the owner check covers the account',
  calmPrefs: 'Calm sound settings', prefs: 'app settings (prayer-time method and city, things to avoid in plans)',
  chatMicLang: 'microphone language setting', chatSpeak: 'read-replies-aloud setting', chatUnread: 'unread counter (the messages stay on the server)',
  measure: 'usage counters; js/usage.js binds sharing to one account itself', weekTargets: 'weekly target numbers worked out from the plan', compTz: 'the competition time zone of the coach\'s community and when it changed (Asia/Dubai or Asia/Karachi, 20 Dec 2026)',
  remindShown: 'reminders already shown', winsSeen: 'cheers already shown', liftSeen: 'lift notes already shown', walkSeen: 'walks already offered',
  weather: 'cached public forecast', weatherAsk: 'which weather request is newest', privateVisit: 'a draft cleared before every save',
  swapOff: '"not today" switch for the swap card', rescueOff: '"not today" switch for the rescue card', rescueOn: '"add them today" switch for the same card: a date only (23 Dec 2026)', labServer3d: '3D Lab server switch; its yes names the account that gave it (js/server3d.js, 20 Dec 2026)',
  wonSync: 'when prizes were last checked (the prizes themselves are in won)',
};
/** Leaf names that are only bookkeeping (versions and timestamps), never history on their own. */
export const BOOKKEEPING = ['v', 'at', 'since', 'remindSeen', 'shopsIn'];
/** What the app writes by itself on first start, inside personal keys (tests/fixtures/owner/owner-fresh-boot.json). */
export const BOOT = ['food.style', 'opps.revs', 'pmodel.pred', 'pmodel.decisions', 'dayBrain.sync'];
// The blank profile from js/store.js: these values are defaults, not answers.
const BLANK_PROFILE = { name: '', sex: 'male', heightCm: '', weeklyGoal: 4 };

/** Inventory of personal keys by department (documentation; anything not in HARMLESS is personal either way). */
export const PERSONAL = {
  'profile and goals': ['profile', 'goals', 'goalRecords', 'goalNext', 'pendingGoal', 'firstChoices', 'qkToday', 'commit', 'signature', 'contactPrefs', 'membership', 'acq', 'acqShareAt', 'serviceExit', 'feedback', 'senses', 'longevity'],
  'training and classes': ['sessions', 'classes', 'program', 'customPrograms', 'plan', 'workouts', 'workoutNotes', 'workoutContext', 'exNotes', 'labels', 'loads', 'maxLog' /* 2 Jan 2027: lifts typed in by hand for the one-rep max */, 'totals', 'trainPick', 'timeCap', 'todaySwap', 'planChange', 'decision', 'appRank' /* 1 Jan 2027: their place on the app leaderboard, kept for Home */, 'club' /* 25 Dec 2026, community brief 03: which coach responses were used, change reviews, free/protected times */, 'easyMoves', 'hybrid', 'hybridOffer', 'hybridDraft', 'run', 'runs', 'runOffer', 'runRamp', 'trainRx', 'runSegments', 'runRoutes', 'runGear', 'runGearDefault', 'runWeekGoal', 'runPrivacy', 'runSocial', 'hyroxRehearsal', 'walking', 'outside', 'sprints', 'jumps', 'vbt', 'wl', 'fight', 'athlete', 'combine', 'lab', 'perflabCovers', 'muscleFeel', 'feels', 'burns', 'sweat', 'opps', 'oppLog', 'opportunities', 'trainAsk', 'trainLearn', 'experiment', 'prog', 'coachPhoto', 'weakLinks', 'posture', 'pelvicTilt', 'romTyp', 'knees', 'gaits', 'validation', 'deep', 'twin', 'trials'],
  'plans around pregnancy': ['momSince', 'mommyNo'] /* 29 Dec 2026: when such a plan was first started, and offers she said no to (js/mommyplans.js) */,
  'rehabilitation and joints': ['rehab', 'joints', 'jointFlags', 'jointKeep', 'prehab' /* 29 Dec 2026: the Healthy knees plan (js/prehab.js) */, 'rehabReports' /* 25 Dec 2026: the private index of rehab reports made (js/rehab-period.js) */],
  'body measurements and scans': ['scans', 'bioScan', 'fitage', 'vitals', 'healthBody'],
  'nutrition': ['food', 'mine', 'ticks', 'bowls', 'gut', 'gutGuide', 'suppCheck'],
  'mind and wellbeing': ['moodLog', 'moodCare', 'moodSkip', 'mind', 'mindLog', 'mindReply', 'mindShare', 'mindTools', 'mindPending', 'mindAdapt', 'brain', 'brainCheck', 'worry', 'reflect', 'calm', 'calmRemind', 'mindPlus', 'mindLib' /* 23 Dec 2026: library uses and answers, programme place, wake time */, 'help', 'memory', 'remember', 'barrier', 'care', 'reported', 'voiceNotes'], // voiceNotes: voice notes' words and state (js/voice-note.js, 23 Dec 2026); the audio is in IndexedDB shred_voice_notes
  'sleep, recovery and daily check-ins': ['readiness', 'checkins', 'checkin', 'readyOffer', 'illDay', 'checkinLog', 'dayBrain', 'pmodel', 'modelCoverage', 'life', 'acts', 'habits', 'sleepLog'], // sleepLog: nights typed on the Sleep screen (22 Dec 2026)
  // lg: QK Longevity preview inputs (fitness answers, waist/BP/treatment, draw ages, hidden choices), 21 Dec 2026
  'blood biomarkers and longevity': ['bloods', 'bloodPlan', 'hormones', 'hearing', 'lg'],
  'skin, scalp and hair': ['beauty', 'skin', 'skinCheck', 'skinHair'], // skinHair: notes logged without a photo, the cycle-link choice and export times (js/skin-entry.js, 23 Dec 2026)
  'family health': ['family', 'familyUnshare'],
  'menstrual cycle (the records themselves are in the encrypted Cycle store)': ['cycleFlag'],
  'device imports and exports': ['health', 'healthSaved', 'wear'] /* wear: WHOOP, Oura, Garmin sign-in tokens and status, 23 Dec 2026 */,
  'faith practice': ['faith', 'worship', 'khatam', 'ramadanPins', 'reader'],
  'coach communications and assigned plans': ['coachProgram', 'assistSaid', 'aiChat', 'askLog', 'chatOutbox', 'chatDraft'], // 25 Dec 2026: messages not yet sent and the half-typed one (js/chatui.js)
  'travel plans and what the app remembers': ['trips', 'twinMemory'], // 25 Dec 2026: accepted trips (js/trip.js) and dated facts about the member (js/twin-memory.js)
  'scores and board': ['board', 'won', 'scoreCorrections', 'reports'],
};

// Is this value something a person entered or that was recorded about them?
const holds = (v, path = '') => {
  if (v == null || v === '' || v === false || v === 0 || BOOT.includes(path)) return false;
  if (typeof v === 'string') return v.trim() !== '';
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v !== 'object') return true;
  if (Array.isArray(v)) return v.length > 0;
  return Object.entries(v).some(([k, x]) => !BOOKKEEPING.includes(k) && holds(x, path ? `${path}.${k}` : k));
};
const profileHolds = p => !!p && typeof p === 'object' && Object.entries(p).some(([k, v]) => !BOOKKEEPING.includes(k) && !(k in BLANK_PROFILE && v === BLANK_PROFILE[k]) && holds(v, `profile.${k}`));

/** The keys of S that hold this person's records (for tests and diagnostics; never shown to another person). */
export const personalKeys = S => (S && typeof S === 'object' ? Object.keys(S).filter(k => !(k in HARMLESS) && (k === 'profile' ? profileHolds(S[k]) : holds(S[k], k))) : []);

/** Is there personal history on the phone?
 *  `vault`: an encrypted Cycle record is on the phone (js/cycle/store.js hasCycleRecord), which S alone cannot show.
 *  `held`: names of other stores holding records (deviceHeld below). */
export const hasData = (S, { vault = false, held = [] } = {}) => !!(vault || held?.length || personalKeys(S).length);

/* ---------- 26 Dec 2026 (audit E09): entries made before anyone signed in ----------
 * A guest can log food, training or health for days without an account. The first account to sign in used to take all of
 * it, and with a coach connected it was sent under that account, whoever they were. Now a first sign-in takes the
 * phone's entries by itself only when they were all made in this same visit (she looked round, then signed up). Anything
 * from before this visit is asked about (js/app.js, clVerify): until she says the entries are hers nobody is signed in,
 * so nothing can be sent. "No" puts them aside (setAside below), apart from her account.
 * A visit starts when the app is opened, or comes back after VISIT_GAP_MS out of sight. [J] our line, not a finding. */
export const VISIT_GAP_MS = 30 * 60e3;
let VISIT = null, visitSeq = 0;
/** The app was opened (or came back after a long gap). probe: () => Promise<{ held }>, what is kept outside S. */
export async function openVisit(S, probe = null, now = Date.now()) {
  const v = VISIT = { n: ++visitSeq, at: now, earlier: !S?.ownerUid && hasData(S) };
  if (!v.earlier && !S?.ownerUid && probe) { try { if (hasData({}, await probe())) v.earlier = true; } catch { v.earlier = true; } }
  return v.earlier;
}
export const _resetVisit = () => { VISIT = null; };
// Without a visit on record (never in the app, which opens one at start): the oldest dated entry decides, and entries
// with no date at all are asked about. [J]
const UNDATED_VISIT_MS = 6 * 3600e3;
const oldestAt = (v, d = 0) => { let m = Infinity; if (!v || typeof v !== 'object' || d > 6) return m;
  for (const [k, x] of Object.entries(v)) { if (typeof x === 'number' && x > 1e12 && /^at$|At$|^(arrived|since)$/.test(k)) m = Math.min(m, x); else if (x && typeof x === 'object') m = Math.min(m, oldestAt(x, d + 1)); }
  return m; };
/** Are there entries here from before this visit that no account owns? */
export function earlierEntries(S, { now = Date.now(), ...o } = {}) {
  if (ownerGone(S)) return hasData(S, o);
  if (S?.ownerUid || !hasData(S, o)) return false;
  if (VISIT) return VISIT.earlier;
  const at = Math.min(...personalKeys(S).map(k => oldestAt(S[k])), Infinity);
  return !Number.isFinite(at) || now - at > UNDATED_VISIT_MS;
}

/** The account that owns this phone was deleted by its owner (29 Dec 2026). That account can never come back, so refusing
 *  every other one locked the member herself out. Her entries are asked about, like a guest's. The exit names the deleted
 *  account, so it opens the phone for that account's entries only, never for the next owner's. An exit from before it
 *  carried a name holds until somebody has signed in. */
export const ownerGone = S => { const x = S?.serviceExit; return !!S?.ownerUid && Number.isFinite(x?.at) && (x.uid ? x.uid === S.ownerUid : !(x.returnedAt >= x.at)); };
const nameExit = S => { if (ownerGone(S)) S.serviceExit.uid ||= S.ownerUid; };
/** A backup of the same account from before it was deleted: the deletion goes with it, or the phone would lock again. */
export function keepExit(S, file) { const x = S?.serviceExit; if (x?.uid && file?.ownerUid === x.uid) file.serviceExit = { ...x }; }
// What the app was asked to remember is filed under the account (js/remember.js): it moves with the phone's entries.
const moveMemory = (S, from, to) => { for (const r of Array.isArray(S.remember?.records) ? S.remember.records : []) if (r?.account === from) r.account = to; };

/** 'ok' (same person, or nothing to protect) | 'other' (someone else's data is here) | 'ask' (entries from before this
 *  visit that no account owns: she has to say whether they are hers; { mine: true } is that answer). Only 'ok' may sync. */
export function check(S, uid, o = {}) {
  if (!uid || S?.ownerUid === uid) return 'ok';
  if (!S?.ownerUid || ownerGone(S)) return !o.mine && earlierEntries(S, o) ? 'ask' : 'ok';
  return hasData(S, o) ? 'other' : 'ok';
}

/** After a sign-in: stamps the owner when allowed; returns the check result. */
export function claim(S, uid, o = {}) {
  const r = check(S, uid, o);
  if (r === 'ok' && uid && S.ownerUid !== uid) { if (ownerGone(S)) { nameExit(S); S.serviceExit.returnedAt = Math.max(Date.now(), S.serviceExit.at); if (S.food) delete S.food.sentDays; /* sent to the deleted account, not to this one */ } moveMemory(S, S.ownerUid || 'local', uid); S.ownerUid = uid; }
  return r;
}

// Never names, describes or hints at whose data it is (19 Dec 2026 brief: "non-identifying explanation").
export const OTHER_TEXT = 'This phone holds another person\'s training and health history, so your account was not connected here. Sign in as that person, or delete the data on this phone first (Settings › Delete all my data).';

export const ASK_TEXT = Object.freeze({
  title: 'Are the entries already on this phone yours?',
  body: 'This phone holds entries from before today\'s visit, such as food, training or health. No account is linked to them, and someone else may have made them.',
  yes: 'Yes, they are mine', no: 'No, keep them separate', later: 'Not now',
  note: 'Yes: they join your account, and your coach sees what you share once you connect. No: they stay on this phone, apart from your account, and are never sent. You are not signed in until you choose.',
  cannot: 'This phone also holds photos or private records from before that the app cannot keep separate from your account. Nothing was changed and you are not signed in. Use your own phone, or delete the data on this phone first (Settings › Delete all my data).',
  full: 'There is no room on this phone to keep the earlier entries separate. Nothing was changed and you are not signed in.',
});
/* ---------- Entries set aside: "No, they are not mine" ---------- */
const ASIDE = 'shred_qk_guest_v1';
/** The stores the app cannot set aside (photos, the encrypted Cycle record, or a store it could not read). */
export const cannotSetAside = (held = []) => (held || []).filter(k => !STORES.personal.includes(k));
const asideList = ls => { try { const o = JSON.parse(ls.getItem(ASIDE) || 'null'); return Array.isArray(o?.list) ? o.list : []; } catch { return []; } };
export const asideCount = (ls = globalThis.localStorage) => asideList(ls).length;
/** Move everything of S, and the typed drafts kept beside it, into its own place on this phone and leave S empty but for
 *  the sign-in session. Returns false, with nothing changed, when the phone would not store it. */
export function setAside(S, { ls = globalThis.localStorage, held = [], now = Date.now() } = {}) {
  if (!S || (S.ownerUid && !ownerGone(S)) || cannotSetAside(held).length) return false;
  nameExit(S);
  const { cloud, ...state } = S, outside = exportOutside(ls), before = (() => { try { return ls.getItem(ASIDE); } catch { return null; } })();
  const text = JSON.stringify({ v: 1, list: [...asideList(ls), { at: now, state, outside }] });
  try { ls.setItem(ASIDE, text); if (ls.getItem(ASIDE) !== text) throw new Error('not stored'); }
  catch { try { before == null ? ls.removeItem(ASIDE) : ls.setItem(ASIDE, before); } catch {} return false; }
  for (const k of Object.keys(outside || {})) { try { ls.removeItem(k); } catch {} }
  for (const k of Object.keys(S)) delete S[k];
  S.cloud = { session: cloud?.session || null };
  VISIT = { n: ++visitSeq, at: now, earlier: false };
  return true;
}
/** "They were mine after all": joined to the account now on the phone. merge: js/store.js merge3; base: its blank(). */
export function bringBack(S, { merge, base, ls = globalThis.localStorage, dry = false } = {}) { // dry: only work out the result, write nothing
  const list = asideList(ls); if (!list.length || !S?.ownerUid || !merge) return null;
  const keep = { ownerUid: S.ownerUid, cloud: S.cloud }; let out = { ...base, ...S, profile: { ...(base?.profile || {}), ...(S.profile || {}) } };
  for (const x of list) { out = merge(base, out, { ...base, ...x.state }); if (!dry) for (const [k, v] of Object.entries(x.outside || {})) if (STORES.personal.includes(k) && typeof v === 'string' && ls.getItem(k) == null) ls.setItem(k, v); }
  if (out.remember) out.remember = structuredClone(out.remember); // the merge can hand back the phone's own records
  for (const x of list) moveMemory(out, x.state?.ownerUid || 'local', S.ownerUid);
  if (Number.isFinite(out.serviceExit?.at)) out.serviceExit = { ...out.serviceExit, returnedAt: Math.max(Date.now(), out.serviceExit.at) };
  return { ...out, ...keep };
}
export const deleteAside = (ls = globalThis.localStorage) => { try { ls.removeItem(ASIDE); return ls.getItem(ASIDE) == null; } catch { return false; } };

/* ---------- Records kept outside S ---------- */
/** Every app storage name, classified. 'personal' localStorage keys count when they hold something; 'personal-db'
 *  IndexedDB databases count when any store has a record; the rest are settings, caches, coach-dashboard demo data on
 *  the same device, or names that are not storage at all (Cache Storage, channels, file names).
 *  tests/owner-inventory.test.mjs fails when the code uses a storage name that is not listed here. */
export const STORES = {
  // shred_qk_v1_unreadable (22 Dec 2026, js/store.js): the kept copy of saved data that could not be read at start.
  // It is that person's history, unparsed, so it keeps the phone with its owner (an unreadable value counts as held).
  // shred_drafts_v1 (22 Dec 2026, js/drafts.js): notes and messages typed but not yet saved.
  // shred_ig_local_user_v1 (25 Dec 2026, QK brief 02, js/app.js): the made-up account name the local test server signs
  // in as. Read on localhost only. It names an account, so it is treated as personal and goes when the phone changes hands.
  personal: ['shred_ig_local_user_v1', 'shred_qk_v1_unreadable', 'shred_drafts_v1', 'shred_signup_draft', 'shred_perflab_v1', 'pulseLogs', 'pulseLog', 'qk_trackcompare_log', 'qk_trackertest', 'shred_food_photo_v1', 'qk_demo_chat', 'shred_onboard_intent', 'shred_cycle_setup_pending', 'shred_energy_lighter', 'shred_cycle_offer_done', 'shred_rest_ok', 'shred_qk_v1_real'], // shred_cycle_offer_done, shred_rest_ok: a date each (js/cycle-care.js, js/reward-loop.js, 23 Dec 2026)
  // shred_genes (23 Dec 2026, js/genes.js): the member's own encrypted gene note and its key. Never in S, sync or backups.
  'personal-db': ['shred_photos', 'shred_skin', 'shred_hair', 'shred_scalp', 'shred_rehab_imaging', 'shred_genes', 'shred_voice_notes', 'shred-twin', 'shred_learn'], // shred-twin: the face on the Home twin (js/twin-store.js, 27 Dec 2026), one record per account. // shred_voice_notes: voice-note recordings (js/voice-note-ui.js, 23 Dec 2026)
  // Entries from before a sign-in that the account said are not theirs (setAside, 26 Dec 2026). Not this account's
  // history: never in its record, sync, backup or exports. "Delete all my data" removes them with everything else.
  'set aside': ['shred_qk_guest_v1'],
  // The encrypted Cycle store (IndexedDB shred_cycle_keys, plus older 'shred_cycle_v1:' copies): presence is read by
  // js/cycle/store.js hasCycleRecord, which fails closed.
  cycle: ['shred_cycle_keys', 'shred_cycle_v1:', 'shred_cycle_gen:', 'shred_cycle_food_hold' /* js/cycle-care-ui.js, 29 Dec 2026: a date and whose it is; not in 'personal', which goes into backups */],
  // shred_phone_mark_v1 (23 Dec 2026, js/scalp-ui.js): a random mark for this phone, so scalp photos from two phones are not compared. No personal data.
  harmless: ['shred_phone_mark_v1', 'shred_qk_v1', 'shred_build_v1', 'shred_cycle_uid', 'shred_flags_v1', 'shred_flags_v2', 'shred_launch_flags_v1', 'shred_club_flags_v1' /* community pilot switches for this device (brief 03): no personal data */, 'shred_proto_flags_v1', 'shred_move_flags_v1', 'shred_joint_flags_v1', 'shred_imaging_flags_v1',
    'shred_skeleton_lod_v1', 'shred_barcodes_v1', 'shred_errors_v1', 'shred_cut_off_v1', 'shred_deep_key', 'shred-mind-view', 'shred_scenario', 'shred_scenario_cycle', 'shred_scenarios_owner', 'shred_owner_preview', 'shred_owner_preview_on',
    'shred_cycle_keys_scenario', 'shred-studio', 'qk_lock_v1', 'qk_precision', 'qk_learn_on', 'qk_learn_fair', 'qk_voice', 'qk_voice_bad', 'qk_studio', 'qk_unfold', 'qk_openfolds', 'qk_meopen', 'qk_wlopen', 'qk_doneall', 'qk_meflat', 'qk_muted', 'qk_dict_lang', 'qk_angles', 'qk_trackcompare', 'qk_atlas',
    'qk_cycle_home_discreet', 'qk_heard', 'qk_ws_reword',
    // 23 Dec 2026 (js/morning-flow.js): the date she tapped "Not now" on Home's extra morning rows. A date; no health data
    'shred_morning_flow_day',
    // QK Longevity preview switches only (js/lg-flags.js): on/off choices, no health data
    'shred_lg_flags_v1',
    // The live skeleton's on/off switches, chosen layer and frame-rate counts (js/live-skeleton-*.js): no health data (27 Dec 2026)
    'shred_live_skeleton_v1', 'shred_live_layer', 'shred_live_layer_stats',
    // 25 Dec 2026 (QK brief 02): test switches for the week of meals and "From Instagram" (js/weekplan.js,
    // js/ig-flags.js), and the address of the local test server (js/app.js, read on localhost only). On/off choices and a
    // localhost address; no health data. The shares themselves live in the member's record (S.food.ig), per account.
    'shred_week_flags_v1', 'shred_ig_flags_v1', 'shred_ig_local_v1',
    // js/crash-guard.js (22 Dec 2026), sessionStorage only: "the error notice was shown this session" and a count of failed starts
    'shred_guard_shown', 'shred_guard_boot_fails',
    // 26 Dec 2026 (js/twin-home.js): a joined-up planning choice taken back that could not be stored yet: category names, a time and the account it belongs to. Holds no health data and only ever turns things off
    'shred_twin_off_v1',
    // food AI consent: kept per account inside the record (js/owner.js consentOf, 20 Dec 2026), so it is not one
    // person's history and a second account never inherits it
    'shred_food_cloud_v1', 'shred_ai_food_ok_v1',
    // the coach dashboard's demo and sign-in on the same device (coach.html), never a client's history
    'qk_demo', 'qk_demo_inbox', 'qk_demo_plan', 'qk_demo_prizes', 'qk_demo_prizes:', 'qk_demo_rewards', 'qk_demo_shared', 'qk_demo_menu_status', 'qk_demo_habits', 'qk_demo_assistant', 'qk_demo_assistant_off', 'qk_demo_program',
    'qk_coach_session', 'qk_coach_brain', 'qk_coach_correctives', 'qk_coach_bloodplan', 'qk_coach_programs', 'qk_coach_habits',
    'qk_coach_desk'], // 22 Dec 2026: the coach's own private notes, tags, templates and review marks (js/coach-notes.js); coach-side, this browser only, never a client's history
  // Cache Storage, a BroadcastChannel and the start of file names the person saves (backup, exports)
  'not storage': ['shred-performance-results-' /* a CSV file name (js/perflab-export.js) */, 'shred-qk-vNNN', 'shred-quran-audio', 'shred-voice-1', 'shred-realspeed-', 'shred-cycle', 'shred-cycle-export', 'shred-pairing',
    'shred-tracker-compare-', 'shred-session-', 'shred-backup-', 'shred-errors-', 'shred-unreadable-', 'shred-updated', 'shred-refused' /* messages from the service worker (js/reliability.js) */, 'shred-accuracy-pairs-', 'shred-voice-', 'shred-cycle-', 'shred-cycle-export-', 'shred-diary-', 'shred-rehab-', 'shred-camera-vs-strap-', 'shred-coach-desk', 'shred-coach-desk-'],
};
/* ---------- The backup file: personal records kept outside S (22 Dec 2026, privacy build-out) ---------- */
// 'shred_qk_v1_real' is the app state again (kept aside while an owner preview scenario is shown), so it is not exported.
const EXPORT_KEYS = STORES.personal.filter(k => k !== 'shred_qk_v1_real');
/** { key: text } for every personal localStorage key that holds something; undefined when there is none. */
export function exportOutside(ls = globalThis.localStorage) {
  const out = {};
  for (const k of EXPORT_KEYS) { let v = null; try { v = ls.getItem(k); } catch {} if (v != null && v !== '') out[k] = v; }
  return Object.keys(out).length ? out : undefined;
}
/** Writes them back from a restored backup file. Only the inventory's keys and only text: a crafted file cannot set a
 *  switch, the app lock or any other key this way. Returns how many were written. */
export function restoreOutside(ls = globalThis.localStorage, rec) {
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return 0;
  let n = 0;
  for (const k of EXPORT_KEYS) if (Object.prototype.hasOwnProperty.call(rec, k) && typeof rec[k] === 'string') { try { ls.setItem(k, rec[k]); n++; } catch {} }
  return n;
}
// A JSON store that parses to something empty ({}, [], { athletes: [] }) holds nothing.
const lsHolds = raw => { if (raw == null || raw === '') return false; try { return holds(JSON.parse(raw)); } catch { return true; } };

/** The browser's IndexedDB as { names, count } (count = records across every store; never creates a database). */
export const browserIdb = (idb = globalThis.indexedDB) => ({
  async names() { if (!idb?.databases) throw new Error('indexedDB.databases unavailable'); return (await idb.databases()).map(d => d.name).filter(Boolean); },
  count: name => new Promise((res, rej) => {
    const r = idb.open(name); // no version: opens what is there, never upgrades
    r.onupgradeneeded = () => { try { r.transaction.abort(); } catch {} res(0); }; // did not exist after all: nothing kept
    r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
    r.onsuccess = () => {
      const db = r.result, names = [...db.objectStoreNames];
      if (!names.length) { db.close(); return res(0); }
      const tx = db.transaction(names, 'readonly'); let n = 0;
      for (const s of names) { const q = tx.objectStore(s).count(); q.onsuccess = () => { n += q.result; }; }
      tx.oncomplete = () => { db.close(); res(n); }; tx.onerror = tx.onabort = () => { db.close(); rej(tx.error || new Error('aborted')); };
    };
  }),
});

/** Names of stores outside S that hold this person's records. Fails closed: a store that cannot be read is listed. */
export async function deviceHeld({ ls = globalThis.localStorage, idb = browserIdb(), cycle = null } = {}) {
  const out = [];
  try { for (const k of STORES.personal) if (lsHolds(ls?.getItem(k))) out.push(k); } catch { out.push('localStorage'); }
  try {
    const have = new Set(await idb.names());
    for (const n of STORES['personal-db']) {
      if (!have.has(n)) continue;
      try { if ((await idb.count(n)) > 0) out.push(n); } catch { out.push(n); }
    }
  } catch { out.push('indexedDB'); }
  try { if (await (cycle || (async () => (await import('./cycle/store.js')).hasCycleRecord({ ls })))()) out.push('cycle'); } catch { out.push('cycle'); }
  return out;
}

/* ---------- Async work belongs to the session it started in ---------- */
let EPOCH = 0, lastUid;
/** The phone's data or account changed (sign-out, sign-in, local deletion): work started before this is obsolete. */
export const bump = () => ++EPOCH;
/** For Cloud's onSession: a new account or a sign-out ends the session; a token refresh for the same account does not. */
export function bumpIfChanged(session) {
  const uid = session?.user?.id || null;
  if (lastUid === undefined) lastUid = uid; // first look (app start): nothing was running for another account yet
  else if (uid !== lastUid || !uid) { lastUid = uid; bump(); }
  return EPOCH;
}
export const epochNow = () => EPOCH;
const staleError = () => Object.assign(new Error('The account changed while this was running, so its result was not used.'), { name: 'StaleSessionError', stale: true });
export const isStale = e => !!(e && e.stale === true);

/**
 * Ties work to the account that is signed in now. Returns { uid, epoch, live(), guard(), cloud, fetch } where `cloud` is
 * the same client, except that every request checks the session before it is sent and again before its answer is
 * returned, and throws a stale error (isStale) instead. `also`: an extra condition, e.g. () => S === S0.
 * `anon: true` (19 Dec 2026, fu-pin): work that may also run while nobody is signed in (Performance Lab on the phone,
 * the 3D Lab server): it stays live until someone signs in or out, the account changes, or the data is deleted.
 * `fetch(f)`: a fetch for other servers (3D analysis, deep analysis) with the same two checks around every request.
 */
export function pin(cloud, { also = null, anon = false } = {}) {
  const uid = cloud?.uid || null, epoch = EPOCH;
  const live = () => (anon || !!uid) && EPOCH === epoch && (cloud?.uid || null) === uid && (!also || !!also());
  const guard = () => { if (!live()) throw staleError(); };
  const wrapped = cloud && typeof cloud === 'object' ? new Proxy(cloud, {
    get(t, k, r) { if (k === 'req') return async (...a) => { guard(); const out = await t.req(...a); guard(); return out; }; return Reflect.get(t, k, r); },
    set(t, k, v) { return Reflect.set(t, k, v); },
  }) : cloud;
  const fetch = f => async (...a) => { guard(); const out = await (f ? f(...a) : globalThis.fetch(...a)); guard(); return out; };
  return { uid, epoch, live, guard, cloud: wrapped, fetch };
}
/**
 * Runs fn(pinnedCloud, pin) for the account signed in now and resolves to its answer, or to `undefined` when the
 * session changed (sign-out, another account, "Delete all my data") before the answer came back, or nobody is signed
 * in: callers treat that as "nothing new" and keep what is on the phone. Other errors are passed on.
 */
export async function during(cloud, fn, opts) {
  const p = pin(cloud, opts);
  if (!p.live()) return undefined;
  try { const out = await fn(p.cloud, p); return p.live() ? out : undefined; }
  catch (e) { if (isStale(e) || !p.live()) return undefined; throw e; }
}

/* ---------- Consent belongs to the account, not the phone (pre-launch brief §5, 20 Dec 2026) ---------- */
// A yes to sending photos or words to an AI service, to previews on the lock screen, or to another optional upload is
// that person's choice. It used to sit in device storage (shred_food_cloud_v1, shred_ai_food_ok_v1, S.labServer3d)
// and carried over to whoever signed in next on the same phone. Now every such choice is written for
// one account ('none' while nobody is signed in):
//   • a yes counts only for the account that gave it; any other account (or signed out) is "unconfirmed" and is asked;
//   • a yes stored before this change has no account on it, so nobody can tell whose it was: "unconfirmed" (ask again);
//   • an explicit "no" or switch-off stored before this change is kept for everyone (never turned back into a yes);
//   • a "no" given by one account under the new format stays with that account; another account starts unconfirmed.
// Device permissions (camera, microphone, notifications) are the phone's and are never stored here.
export const NO_ACCOUNT = 'none';
export const accountKey = uid => (uid ? String(uid) : NO_ACCOUNT);
/** 'yes' | 'no' | 'unconfirmed' for this account. rec: { v: 2, by: { [account]: { at, off } }, legacyOff } or an older
 *  record without accounts ({ consentAt, off } / { on, consentAt } / a bare '1'). */
export function consentOf(rec, uid) {
  if (rec == null || rec === '') return 'unconfirmed';
  if (typeof rec !== 'object') return 'unconfirmed'; // a bare legacy yes ('1', true): whose it was is unknown
  if (rec.by && typeof rec.by === 'object') {
    const e = rec.by[accountKey(uid)];
    if (e && typeof e === 'object') return e.off ? 'no' : e.at > 0 ? 'yes' : 'unconfirmed';
    return rec.legacyOff ? 'no' : 'unconfirmed';
  }
  return rec.off === true || rec.on === false ? 'no' : 'unconfirmed'; // legacy single record: keep a withdrawal only
}
/** The record after this account says yes (true) or no (false). Other accounts' answers and a legacy "no" are kept. */
export function consentSet(rec, uid, yes, now = Date.now()) {
  const base = rec && typeof rec === 'object' && rec.by && typeof rec.by === 'object' ? rec
    : { v: 2, by: {}, legacyOff: !!(rec && typeof rec === 'object' && (rec.off === true || rec.on === false)) };
  return { ...base, v: 2, by: { ...base.by, [accountKey(uid)]: yes ? { at: now } : { at: now, off: true } } };
}
/** For a single setting kept in S (one account at a time): stamp it with the account; read it back only for that account. */
export const stampFor = (setting, uid) => (setting && typeof setting === 'object' ? { ...setting, account: accountKey(uid) } : setting);
export const stampedFor = (setting, uid) => !!setting && typeof setting === 'object' && setting.account === accountKey(uid);
