// Scan-report tick-list rules (QK, 17 Dec 2026: "the app should act as their physio, from the decisions I approve").
//
// The client ticks what their scan report or doctor said. Each tick maps to four decisions: whether the programme may
// start, the highest phase allowed, the exercises it must not give, and for how long. Then the signs that pause it and
// send them to a doctor. Drafted from clinical guidelines and consensus statements by three research passes and one
// independent source check (docs/scan-rules-evidence.html). Every number carries a source or [J] (judgement).
//
// OFF until QK and the physio sign the form (QK's standing rule): the scanRules flag (js/rehab-imaging.js) ships off,
// and SIGNOFF below is empty. Rules only ever make a programme MORE cautious: they hold the phase down, take exercises
// out, or stop the start and send the person to a doctor. They never move anyone on.
//
// Pure: no DOM, storage or clock reads. Tested by tests/rehab-scan-rules.test.mjs.

export const RULES_VERSION = 'scan-rules-draft-1';
/** Filled in only when QK and the physio sign docs/scan-rules-evidence.html. */
export const SIGNOFF = Object.freeze({ qk: null, physio: null, at: null });
export const signedOff = () => !!(SIGNOFF.qk && SIGNOFF.physio && SIGNOFF.at);
/** 21 Dec 2026, QK: "switch on each and every feature… so I can test it" — the rules run FOR REVIEW before the form is
 *  signed. They only ever make a programme more cautious. The screen keeps saying they are a draft, not signed off. */
// 25 Dec 2026 (Injury & Recovery brief, section G, baseline finding "the two switches default on and the sign-off was
// empty"): review mode is OFF again. Unsigned rules cannot steer a live programme, not even in the cautious direction,
// because they also decide when a hold ENDS (time floors, a "mark as read" tick). What they were holding back on that
// day is not released: js/rehab-limits.js migrateScanHolds copies it into the person's own limits, with no end date.
// Was: on: true (QK, 21 Dec 2026, "so I can test it"). The rules and the review form are unchanged and still tested.
export const SCAN_REVIEW = Object.freeze({ on: false, since: '2026-12-21', off: '2026-12-25' });

const WEEK = 7 * 864e5, DAY = 864e5;
// A report over 6 months old counts as no report [J].
export const STALE_DAYS = 183;

/* ---------- Exercise groups (ids from js/rehab.js phase lists) ---------- */
export const GROUPS = Object.freeze({
  running: ['runEasy', 'runSprints', 'aSkip', 'cuttingDrill'],
  jumping: ['hopDrill', 'figure8HopDrill', 'pogoJumps', 'plyoLunge', 'jumpingJacks', 'sideHopDrill', 'jumpSquat', 'heelDropImpact', 'burpee', 'plyoBallWall', 'runSprints', 'cuttingDrill', 'kickProgression'],
  pivoting: ['cuttingDrill', 'sideHopDrill', 'kickProgression', 'starReachDrill', 'lateralLunge'],
  deepKneeLoad: ['squat', 'lunge', 'reverseLunge', 'lateralLunge', 'bulgarian', 'gobletSquat', 'legPress', 'declineSquat', 'spanishSquat', 'wallSit', 'splitSquatSupported', 'stepDown', 'jumpSquat'],
  heavySpineLoad: ['rdl', 'singleLegRdl', 'squat', 'gobletSquat', 'farmerCarry', 'suitcaseCarry', 'backExt', 'burpee'],
  standing: ['walk', 'runEasy', 'runSprints', 'squat', 'lunge', 'reverseLunge', 'lateralLunge', 'bulgarian', 'gobletSquat', 'stepUp', 'stepDown', 'sitToStand', 'wallSit', 'calfRaise', 'singleCalf', 'heelDrop', 'heelDropImpact', 'towelHeelRaise', 'singleLegBalance', 'perturbationBalance', 'bandedWalk', 'starReachDrill', 'spanishSquat', 'declineSquat', 'splitSquatSupported', 'singleLegRdl', 'rdl', 'farmerCarry', 'suitcaseCarry', 'hopDrill', 'sideHopDrill', 'jumpSquat', 'cuttingDrill', 'aSkip', 'burpee', 'terminalKneeExt', 'hipHingeDowel'],
  armWeightBearing: ['pushUp', 'inclinePushUp', 'wallPushUp', 'wallPushWristExt', 'sidePlank', 'sidePlankAbd', 'sidePlankKnee', 'birdDog', 'quadrupedRock', 'burpee', 'diver', 'benchPress'],
  armLoad: ['curl', 'hammerCurl', 'dbRow', 'cableRow', 'benchPress', 'farmerCarry', 'suitcaseCarry', 'press', 'dbShoulderPress', 'pullUp', 'chinUp', 'latPulldown', 'lateralRaise', 'facePull', 'woodChop', 'reverseWristCurl', 'wristCurl'],
  overhead: ['press', 'dbShoulderPress', 'pullUp', 'chinUp', 'latPulldown'],
  tendonStretch: ['calfStretch', 'plantarStretch'],
});
const ALL_IDS = new Set(Object.values(GROUPS).flat());
export const groupIds = names => [...new Set(names.flatMap(n => GROUPS[n] || []))];

/* ---------- The tick-list ---------- */
// Each row: id, label (client words), ask (details), rule(detail, ctx) → parts. ctx = { scanAt, now }.
// A part: { stop: { level, why } } | { cap: phaseIndex, until, why } | { block: [groups], until, why } | { refer: [signs] }
//         | { note } — plus src (sources) and j (judgement) for the review form.
// until: a time, 'cleared' (until a clinician marks the report read and lifts it), 'phase2' (until phase 3 is reached),
// or 'order' (no end date: until a verified order replaces it; 25 Dec 2026).
const until = (at, weeks) => at + weeks * WEEK;
export const COMMON_REFER = ['Calf pain, swelling or warmth, chest pain or breathlessness: get help now.', 'Fever, or redness and heat around the area or a scar.', 'New numbness, pins and needles, or weakness.', 'Pain at night or at rest that is getting worse.', 'A new injury or fall.'];

export const ROWS = Object.freeze([
  { id: 'fractureHealing', label: 'Broken bone, still healing', ask: { bone: [['arm', 'Arm, wrist or hand'], ['leg', 'Leg, ankle or foot'], ['central', 'Spine, pelvis, hip, ribs or skull'], ['complex', 'Open wound, or nerve or blood-vessel damage']] },
    rule: (d, c) => (['central', 'complex'].includes(d.bone) || !d.bone
      ? [{ stop: { level: 'assess', why: 'A break in this place needs a plan from your doctor before any exercise programme.' }, src: ['NHS broken arm/leg pages'], j: true }]
      : [{ cap: 0, until: 'cleared', why: 'Your bone is still healing: you stay in phase 1 until a doctor or physio says it has joined.', src: ['NHS: 6 to 12 weeks to heal'] },
        { cap: 0, until: until(c.scanAt, 6), why: 'Not before 6 weeks from the break.', j: true },
        { block: d.bone === 'arm' ? ['armWeightBearing', 'armLoad', 'overhead'] : ['jumping', 'running'], until: 'cleared', why: 'Nothing loads the broken bone until the doctor says it has joined.', src: ['NHS broken arm/leg pages'] },
        ...(d.bone === 'leg' ? [{ block: ['jumping', 'running'], until: until(c.scanAt, 12), why: 'No impact on a healing leg bone before 12 weeks.', j: true }] : []),
        { refer: ['Pain, swelling or numbness getting worse in a cast or splint, or fingers or toes turning blue, pale or cold.', 'The bone or metalwork feels like it has moved.'], src: ['NHS broken arm/wrist and broken leg pages'] }]) },
  { id: 'fractureHealed', label: 'Broken bone, now healed (doctor discharged me)',
    rule: (d, c) => [
      { block: ['jumping'], until: until(c.scanAt, 10), why: 'Jumping and sprinting wait until at least 10 weeks after the break, and until you pass your strength checks.', j: true },
      { note: 'Contact sport only when your doctor says so.', src: ['NHS broken leg page'] },
      { refer: ['New pain on the old break that gets worse with load or lasts to the next day.', 'A limp comes back.'], j: true }] },
  { id: 'stressFracture', label: 'Stress fracture or bone stress', ask: { site: [['low', 'Inner edge of the shin, outer shin bone, middle of the foot, heel, rib or arm'], ['high', 'Hip or upper thigh, front of the shin, top of the foot (navicular), base of the 5th toe bone, kneecap, lower back'], ['unknown', 'Not sure']] },
    rule: d => (d.site !== 'low'
      ? [{ stop: { level: d.site === 'high' ? 'urgent' : 'assess', why: 'Bone stress in this spot can heal slowly or break fully, so a sports doctor sets the plan before any load. Deep groin pain when standing: see a doctor today.' }, src: ['Hoenig 2022 Nat Rev Dis Primers', 'Hoenig 2023 BJSM meta-analysis'] }]
      : [{ block: ['running', 'jumping'], until: 'cleared', why: 'No running or jumping until everyday life has been pain-free for 5 days in a row and your physio clears it.', src: ['Warden 2021 JOSPT return-to-run'] },
        { cap: 1, until: 'cleared', why: 'Phase 3 waits until the physio clears your return to running.', j: true },
        { refer: ['Pain at rest or at night, or a limp.', 'Periods stopped or irregular, or eating less than you burn: see a sports doctor before running again.'], src: ['IOC REDs consensus 2023', 'Warden 2021'] }]) },
  { id: 'weightBearing', label: 'My doctor told me how much weight I can put through it', ask: { status: [['nwb', 'No weight at all'], ['ttwb', 'Toe-touch only'], ['pwb', 'Partial weight'], ['wbat', 'As much as is comfortable'], ['fwb', 'Full weight']], limb: [['leg', 'Leg'], ['arm', 'Arm']] },
    rule: d => {
      const st = d.status || 'nwb', arm = d.limb === 'arm', light = ['nwb', 'ttwb', 'pwb'].includes(st); // not entered = no weight [J]
      const groups = arm ? (light ? ['armWeightBearing', 'armLoad', 'overhead'] : ['armWeightBearing', 'overhead'])
        : (light ? ['standing'] : st === 'wbat' ? ['running', 'jumping', 'deepKneeLoad'] : ['jumping']);
      return [{ block: groups, until: 'cleared', why: 'Only exercises within your doctor\'s weight instruction. Full weight is not the same as clearance for jumping or running.', src: ['Thompson 2018 (weight-bearing terms read differently)', 'Kunz 2026 (partial weight hard to keep)'], j: true },
        { cap: light ? 0 : 1, until: 'cleared', why: 'Your phase is held until the doctor or physio changes the instruction.', j: true },
        { refer: ['You can\'t keep to the instruction, or you fall or nearly fall.'], j: true }];
    } },
  { id: 'ligamentPartial', label: 'Ligament sprain or partial tear', ask: { grade: [['1', 'Mild (grade 1)'], ['2', 'Moderate (grade 2)'], ['?', 'Not sure']], where: [['ankle', 'Ankle'], ['highAnkle', 'High ankle (between the shin bones)'], ['knee', 'Knee (inner side)'], ['other', 'Somewhere else']] },
    rule: (d, c) => (d.where === 'highAnkle'
      ? [{ stop: { level: 'assess', why: 'A high ankle sprain takes longer and sometimes needs a specialist: see a sports doctor or physio first.' }, src: ['Salameh 2022'] }]
      : [...(d.grade !== '1' ? [{ cap: 0, until: until(c.scanAt, 1), why: 'At least a week in phase 1 for a moderate sprain.', j: true }] : []),
        { block: ['jumping', 'pivoting'], until: 'phase2', why: 'Hops and cutting only once you reach phase 3 and pass its checks.', src: ['JOSPT ankle sprain CPG 2021 (PMID 33789434)', 'PAASS 2021'] },
        { refer: ['The joint gives way, or you can\'t take 4 steps on it.'], src: ['Ottawa ankle rules (Stiell 1992)'] }]) },
  { id: 'ligamentFull', label: 'Ligament fully torn, no surgery', ask: { which: [['acl', 'ACL (knee)'], ['ankle', 'Ankle (grade 3)'], ['mcl', 'MCL (inner knee), on its own'], ['multi', 'More than one ligament'], ['other', 'Another ligament']] },
    rule: (d, c) => ({
      acl: [{ block: ['pivoting', 'jumping'], until: 'cleared', why: 'No cutting, pivoting or jumping until a physio or surgeon clears you.', src: ['Panther Symposium 2020', 'KANON 2013 (Frobell)'] },
        { refer: ['The knee gives way: stop and see a knee specialist.'], src: ['Panther Symposium 2020'] }],
      ankle: [{ cap: 0, until: until(c.scanAt, 2), why: 'Phase 1 while the ankle is protected (a brace or boot for up to about 10 days is common).', src: ['CAST trial, Lancet 2009'], j: true },
        { block: ['jumping', 'pivoting'], until: 'phase2', why: 'Hops and cutting only in phase 3.', src: ['JOSPT ankle sprain CPG 2021'] }],
      mcl: [{ cap: 0, until: until(c.scanAt, 3), why: 'Phase 1 for at least 3 weeks.', j: true },
        { cap: 1, until: until(c.scanAt, 6), why: 'Phase 3 not before 6 weeks.', j: true },
        { block: ['jumping', 'pivoting'], until: until(c.scanAt, 6), why: 'No agility or pivoting for at least 6 weeks after a full MCL tear.', j: true }],
    }[d.which] || [{ stop: { level: 'assess', why: 'This injury needs a specialist to see it before a programme starts.' }, src: ['Edson 2006'] }]) },
  { id: 'surgery', label: 'I had surgery', ask: { op: [['aclr', 'ACL reconstruction'], ['meniscusRepair', 'Meniscus repair'], ['meniscectomy', 'Meniscus trim (partial meniscectomy)'], ['cuffRepair', 'Rotator cuff repair'], ['ankleRepair', 'Ankle ligament repair'], ['other', 'Another operation']], opDate: 'date' },
    rule: (d, c) => {
      const at = d.opDate ? new Date(d.opDate + 'T12:00').getTime() : c.now; // no date = counted from today (most protected) [J]
      const op = {
        aclr: [{ block: ['running'], until: until(at, 12), why: 'No running before 12 weeks after ACL surgery.', src: ['Aspetar return-to-sport consensus 2023'] },
          { block: ['jumping', 'pivoting'], until: until(at, 39), why: 'No sport, cutting or jumping drills before 9 months, and only with strength at 90% of the other leg.', src: ['Grindem 2016 BJSM'] }],
        meniscusRepair: [{ block: ['deepKneeLoad', 'running'], until: until(at, 12), why: 'No deep squats or running for 12 weeks after a meniscus repair.', src: ['HSS meniscus repair protocol'] },
          { block: ['jumping'], until: until(at, 21), why: 'No hopping before week 21.', src: ['HSS meniscus repair protocol'] }],
        meniscectomy: [{ block: ['running', 'jumping', 'pivoting'], until: until(at, 7), why: 'Running and sport usually return around 7 to 9 weeks after a meniscus trim.', src: ['Lee 2019'], j: true }],
        cuffRepair: [{ block: ['armLoad', 'overhead', 'armWeightBearing'], until: until(at, 12), why: 'No strengthening or weight through the arm before 12 weeks after a cuff repair, unless your surgeon says otherwise.', src: ['ASSET 2016 (UK)', 'AAOS 2025 allows earlier'] }],
        ankleRepair: [{ block: ['running', 'jumping', 'pivoting'], until: until(at, 13), why: 'Running and sport usually return 13 to 17 weeks after an ankle ligament repair.', src: ['Goru 2022', 'Kulwin 2021'] }],
      }[d.op];
      if (!op) return [{ stop: { level: 'assess', why: 'Follow your surgeon\'s plan first. A physio can set this programme up with you in clinician mode.' }, src: ['app rule: surgeon-led programmes (js/rehab.js advanceBlock)'] }];
      return [{ cap: 0, until: 'cleared', why: 'Your surgeon\'s plan comes first: phase 1 until your surgeon or physio reads your report and clears you.', src: ['app rule: surgeon-led programmes (js/rehab.js advanceBlock)'] },
        ...op, { refer: ['The wound is red, hot, weeping or opening.', 'Pain is getting worse instead of better.'], src: ['NHS after-surgery advice'] }];
    } },
  { id: 'meniscus', label: 'Meniscus or cartilage tear', ask: { kind: [['wear', 'Wear-related (no clear injury)'], ['injury', 'From an injury (twist, fall)']], locking: [['no', 'The knee straightens fully'], ['yes', 'It locks or won\'t straighten']] },
    rule: d => (d.locking === 'yes' ? [{ stop: { level: 'urgent', why: 'A knee that locks or won\'t straighten needs to be seen by a knee specialist soon.' }, src: ['BMJ Rapid Recommendation 2017 (Siemieniuk)'] }]
      : d.kind === 'injury' ? [{ stop: { level: 'assess', why: 'A meniscus tear from an injury is sometimes best repaired early: see a knee specialist before starting.' }, src: ['ESSKA meniscus consensus 2019'] }]
      : [{ note: 'Exercise first, for at least 3 months, is the advised start for a wear-related tear.', src: ['ESSKA degenerative meniscus consensus 2016', 'Kise 2016 BMJ'] },
        { block: ['jumping', 'pivoting'], until: 'phase2', why: 'Hops and cutting only in phase 3.', j: true }]) },
  { id: 'tendon', label: 'Tendon problem', ask: { kind: [['tendinopathy', 'Tendinopathy (tendon pain or thickening)'], ['partial', 'Partial tear'], ['full', 'Full tear or rupture']] },
    rule: (d, c) => (d.kind === 'full' ? [{ stop: { level: 'urgent', why: 'A fully torn tendon needs a doctor, often the same day for the Achilles or knee tendons.' }, src: ['ICON 2019 tendinopathy consensus (BJSM)'] }]
      : [{ cap: 0, until: until(c.scanAt, d.kind === 'partial' ? 4 : 2), why: `Phase 1 for at least ${d.kind === 'partial' ? 4 : 2} weeks.`, j: true },
        { block: ['jumping', 'running'], until: until(c.scanAt, 12), why: 'Jumping and sprinting wait at least 12 weeks.', j: true },
        { block: ['tendonStretch'], until: 'cleared', why: 'No strong stretching of the painful tendon.', src: ['JOSPT Achilles guideline, 2024 revision (PMID 39611662)'] },
        ...(d.kind === 'partial' ? [{ cap: 1, until: 'cleared', why: 'Heavy and fast loading waits for a physio or doctor.', j: true }] : [])]) },
  { id: 'disc', label: 'Disc bulge or slipped disc', ask: { limb: [['no', 'No pain down the arm or leg'], ['yes', 'Pain, numbness or tingling down an arm or leg']], cord: [['no', 'The report doesn\'t mention the spinal cord'], ['yes', 'The report mentions the spinal cord, myelopathy, cauda equina or severe narrowing']] },
    rule: (d, c) => (d.cord === 'yes' ? [{ stop: { level: 'urgent', why: 'Your report mentions pressure on the spinal cord or nerves: see a doctor before any exercise programme.' }, src: ['GIRFT cauda equina pathway 2023', 'AO Spine myelopathy guideline'] }]
      : [{ note: 'Disc bulges are common in people with no pain at all (about 30% at 20, 84% at 80), and most large ones shrink by themselves. They don\'t stop you exercising.', src: ['Brinjikji 2015 AJNR', 'Chiu 2015 Clin Rehabil'] },
        ...(d.limb === 'yes' ? [{ block: ['heavySpineLoad'], until: until(c.scanAt, 6), why: 'No heavy loaded bending or lifting while arm or leg symptoms last, and not before 6 weeks.', j: true },
          { refer: ['No better after 6 weeks.', 'Numbness around the bottom or genitals, or new bladder or bowel trouble: go to A&E now.', 'Weakness getting worse, or clumsy hands or unsteady walking.'], src: ['NICE NG59', 'existing app red flags'] }] : [])]) },
  { id: 'arthritis', label: 'Arthritis or "wear and tear"', ask: { kind: [['oa', 'Osteoarthritis / wear and tear'], ['inflam', 'Rheumatoid or another inflammatory arthritis']] },
    rule: d => (d.kind === 'inflam' ? [{ stop: { level: 'assess', why: 'Inflammatory arthritis needs your rheumatology team\'s plan: the app has separate programmes for it once you have that diagnosis.' }, src: ['NICE NG100'] }]
      : [{ note: 'How bad the scan looks, even "bone on bone", does not change where you start: exercise is the main approach.', src: ['NICE NG226 (2022)', 'OARSI 2019', 'Culvenor 2019 BJSM'] },
        { block: ['jumping'], until: 'phase2', why: 'Impact exercise only in phase 3.', j: true },
        { refer: ['A hot, swollen joint, or several swollen joints.', 'The joint locks, or it gets worse quickly.', 'Morning stiffness lasting over 30 minutes.'], src: ['NICE NG226', 'NICE NG100'] }]) },
  { id: 'noRunning', label: 'My doctor said no running or sport for a set time', ask: { weeks: 'number' },
    // 25 Dec 2026 (Injury & Recovery brief, section G): a blank or unreadable number of weeks used to become 6 weeks
    // (`+d.weeks || 6`), an end date the doctor never gave. Now an unknown time is a hold with NO end date ('order':
    // it stays until a verified order replaces it; nothing in the app lifts it). A stated time is kept, 1 to 52 weeks.
    rule: (d, c) => { const n = Number(d.weeks), known = d.weeks !== '' && d.weeks != null && Number.isFinite(n), w = known ? Math.max(1, Math.min(52, n)) : null, end = known ? until(c.scanAt, w) : 'order'; return [
      { block: ['running', 'jumping', 'pivoting'], until: end, why: known ? `No running or sport for ${w} weeks, as your doctor said. The app never shortens this.` : 'No running or sport, as your doctor said. No end date was given, so this stays until a doctor or physio confirms.', src: ['doctor\'s instruction'] },
      { cap: 1, until: end, why: known ? 'Phase 3 waits until the time is up.' : 'Phase 3 waits until a doctor or physio confirms.', src: ['doctor\'s instruction'] }]; } },
  { id: 'other', label: 'Something else, or I don\'t understand my report',
    rule: () => [{ stop: { level: 'assess', why: 'Ask a doctor or physio to explain your report first. Then add it again with what they said.' }, j: true }] },
]);
export const ROW = Object.fromEntries(ROWS.map(r => [r.id, r]));

const LEVEL_RANK = { emergency: 3, urgent: 2, assess: 1 };

/** Is this report too old to use? */
export const isStale = (item, now) => !!item?.takenOn && now - new Date(item.takenOn + 'T12:00').getTime() > STALE_DAYS * DAY;

/**
 * Combine every ticked row across the person's reports. Strictest wins on every field: the most urgent stop, the lowest
 * phase cap, every blocked exercise. Returns null when no report has ticks.
 * A clinician who marks a report read with "lift the restrictions that wait for me" (review.clears) lifts only the
 * 'cleared' parts; time floors and the doctor's own instructions stay.
 */
// 27 Dec 2026 (safety brief, QA-021): an old report used to be dropped whole, so a surgeon's "no weight on it" ended on day
// 184 with nobody lifting it. What an old report SAW is out of date (its stops, notes and advice go); what it HELD ends only
// by its own date, its phase, or a clinician. oldStops: keep its stop too (js/rehab-limits.js, when holds are carried over).
export function decide(items, { now = Date.now(), phase = 0, oldStops = false } = {}) {
  const out = { stop: null, cap: null, capWhy: '', block: new Set(), blockWhy: [], refer: new Set(), notes: [], rows: [], stale: [] };
  let any = false;
  for (const it of items || []) {
    if (!it?.ticks || !Object.keys(it.ticks).length) continue;
    const old = isStale(it, now); if (old) out.stale.push(it.id);
    const scanAt = it.takenOn ? new Date(it.takenOn + 'T12:00').getTime() : it.at; // no scan date = from when it was added
    const cleared = !!it.review?.clears;
    const live = u => (u === 'order' ? true : u === 'cleared' ? !cleared : u === 'phase2' ? phase < 2 : typeof u === 'number' ? now < u : false); // 'order': no end date
    for (const [id, det] of Object.entries(it.ticks)) {
      const row = ROW[id]; if (!row) continue;
      if (!old) { any = true; out.rows.push(id); }
      for (const pt of row.rule(det || {}, { scanAt, now })) {
        if (old && ((oldStops && pt.stop) || ((pt.cap != null || pt.block) && live(pt.until)))) any = true;
        if (pt.stop && (!old || oldStops) && (!out.stop || LEVEL_RANK[pt.stop.level] > LEVEL_RANK[out.stop.level])) out.stop = { ...pt.stop, row: id };
        if (pt.cap != null && live(pt.until) && (out.cap == null || pt.cap < out.cap)) { out.cap = pt.cap; out.capWhy = pt.why; }
        if (pt.block && live(pt.until)) { groupIds(pt.block).forEach(x => out.block.add(x)); out.blockWhy.push(pt.why); }
        if (old) continue;
        (pt.refer || []).forEach(x => out.refer.add(x));
        if (pt.note) out.notes.push(pt.note);
      }
    }
  }
  if (!any) return null;
  COMMON_REFER.forEach(x => out.refer.add(x));
  return { ...out, block: [...out.block], refer: [...out.refer], blockWhy: [...new Set(out.blockWhy)] };
}

/** Take blocked exercises out of a phase's list (all of them when a stop applies). Never adds anything. */
export const filterExercises = (list, dec) => (dec?.stop ? [] : dec?.block?.length ? list.filter(([id]) => !dec.block.includes(id)) : list);

/** May the programme move up from this phase? False when a hold caps it here, or a stop applies. */
export const phaseAllowed = (dec, nextPhase) => !dec || (!dec.stop && (dec.cap == null || nextPhase <= dec.cap));

/** Every exercise id named in a group (the test checks each exists in the rehab library). */
export const groupedIds = () => [...ALL_IDS];

/** Every row with its parts, for the review form (docs/scan-rules-evidence.html). Uses sample details. */
export function formRows(now = Date.now()) {
  const opts = r => (r.ask ? Object.entries(r.ask).map(([k, v]) => [k, Array.isArray(v) ? v.map(x => x[0]) : [v === 'date' ? '' : v === 'number' ? 6 : '']]) : []);
  return ROWS.map(r => {
    const combos = [{}];
    for (const [k, vals] of opts(r)) { const next = []; for (const c of combos) for (const v of vals) next.push({ ...c, [k]: v }); combos.splice(0, combos.length, ...next); }
    return { id: r.id, label: r.label, ask: r.ask || null, cases: combos.map(d => ({ detail: d, parts: r.rule(d, { scanAt: now, now }) })) };
  });
}
