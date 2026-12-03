// Muhammad's knowledge base: every rule the app uses, in plain words, each with the source the code itself cites.
// Asked "why?" or "what's the evidence?", Muhammad answers from here: 1–3 short sentences and "Source: …".
//
// Where entries come from (so they stay in sync with the app):
//   - generated from the modules' own data: rehab programmes (CONDITIONS[].about/evidence), athlete blocks
//     (periodise BLOCKS/DELOAD), longevity tests, blood markers, brain lab claims, supplement doses (supplements.guide)
//   - written here for rules whose sources live only in code comments (nutrition, check-ins, cardio, cycle, posture,
//     camera accuracy). tests/knowledge.test.mjs checks the numbers in these against the code, so a change in the code
//     that isn't made here fails the tests.
// Rules: never a diagnosis or a treatment claim (UAE health-claim rules); "no evidence on file" when there is none;
// never a made-up study. Red-flag symptoms point to a doctor. Pure; no network.
import { CONDITIONS } from './rehab.js';
import { BLOCKS, DELOAD } from './periodise.js';
import { TESTS as LONGEVITY_TESTS } from './longevity.js';
import { MARKERS } from './bloods.js';
import { LAB } from './brain.js';
import { guide } from './supplements.js';

const first = (s, n = 1) => (String(s || '').match(/[^.!?]+[.!?]+/g) || [String(s || '')]).slice(0, n).map(x => x.trim()).join(' ');
const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9؀-ۿ% -]/g, ' ').split(/\s+/).filter(Boolean);

/* ---------- Written entries ----------
   id, topic, keys (phrases that mean this question), a (the answer), src (the source as the code cites it), from (file).
   strength: how good the evidence is, in Muhammad's words: strong | moderate | limited | none (a coaching default). */
const WRITTEN = [
  // ---------- Nutrition ----------
  { id: 'tdee', topic: 'nutrition', keys: ['tdee', 'maintenance calories', 'calorie target', 'how are my calories', 'calories calculated', 'how many calories', 'bmr', 'mifflin', 'calorie formula', 'daily calories', 'calories worked out'],
    a: 'Your calories start from your resting burn (the Mifflin-St Jeor equation), times your daily movement (steps or job), plus about 4 kcal per kg for each training session. Fat loss takes about 20% off that; muscle gain adds about 10%.',
    src: 'Frankenfield 2005 (Mifflin-St Jeor is the most accurate common equation for non-obese adults)', from: 'js/nutrition.js', strength: 'strong' },
  { id: 'adaptive', topic: 'nutrition', keys: ['recently dieted', 'dieting before', 'adaptive thermogenesis', 'metabolic adaptation', 'metabolism slow', 'slow metabolism', 'been on a diet', 'dieted', 'diet history', 'starvation mode'],
    a: 'If you have been dieting recently, your body burns a little less than the formula predicts, so the app starts you 5% lower (8% after a long diet). Your check-ins then correct it from your real weight trend.',
    src: 'Rosenbaum & Leibel 2010 (adaptive thermogenesis after weight loss)', from: 'js/nutrition.js', strength: 'moderate' },
  { id: 'protein', topic: 'nutrition', keys: ['protein target', 'how much protein', 'protein per kg', 'why so much protein', 'protein grams', 'g/kg', 'protein high'],
    a: 'Protein is set at 1.8 g per kg (2.0 when cutting or recomposing), capped at 35% of calories. Above BMI 30 it uses a reference weight, so it isn\'t inflated; with kidney disease it drops to 0.8 g/kg.',
    src: 'Morton 2018 meta-analysis; ISSN position stand (Jäger 2017); Barakat 2020 (recomposition)', from: 'js/nutrition.js', strength: 'strong' },
  { id: 'floor', topic: 'nutrition', keys: ['minimum calories', 'calorie floor', 'lowest calories', 'too low calories', 'deficit safe', 'safe deficit', 'deficit safety', 'how low', '1200', '1500', 'starving'],
    a: 'Calories never go below 90% of your resting burn, and never under 1,500 (men) or 1,200 (women). Weight loss is capped at 1% of body weight a week.',
    src: 'Shred safety rule (accuracy audit, 3 Dec 2026); pace limit in js/goalweight.js', from: 'js/nutrition.js', strength: 'none' },
  { id: 'noDeficit', topic: 'nutrition', keys: ['no deficit', 'why maintenance', 'why won\'t it let me cut', 'under 18', 'teenager diet', 'underweight', 'cut held', 'pregnant diet', 'breastfeeding diet'],
    a: 'Under 18s, anyone under BMI 18.5, and pregnancy or breastfeeding never get a calorie cut: they eat at maintenance. Growing bodies and pregnancy need a doctor\'s plan, not a deficit.',
    src: 'Lloyd 2014 (youth); WHO BMI bands; Shred accuracy audit, 3 Dec 2026', from: 'js/nutrition.js', strength: 'moderate' },
  { id: 'caldrop', topic: 'nutrition', keys: ['calories drop', 'calories dropped', 'calories went down', 'calories lower', 'target changed', 'calories changed', 'why less calories', 'reduced my calories', 'kam calories', 'calories kam'],
    a: 'Targets move every 14 days with your weigh-in trend: if weight held while cutting, you were offered 100–150 kcal less or more steps. As you get lighter you also burn less, so maintenance falls. Changes are small and never go below the safety floor.',
    src: 'Two-weekly check-in rules (js/adapt.js); Rosenbaum & Leibel 2010', from: 'js/adapt.js', strength: 'moderate' },
  { id: 'checkin', topic: 'nutrition', keys: ['check-in', 'checkin', 'every two weeks', '14 days', 'weigh-in', 'weigh in', 'weekly weight'],
    a: 'Every 14 days a morning weigh-in sets the next step. Losing over 1% of body weight a week means eat a little more to keep muscle; a stall means more steps first, then a small cut.',
    src: 'Two-weekly check-in rules (js/adapt.js)', from: 'js/adapt.js', strength: 'none' },
  { id: 'dietbreak', topic: 'nutrition', keys: ['diet break', 'break from diet', 'refeed', 'maintenance break', 'two weeks maintenance', '12 weeks dieting'],
    a: 'After 12 weeks of dieting the app offers 2 weeks at maintenance. Trials disagree on whether breaks speed up fat loss, so the app only says it makes a long diet easier to keep.',
    src: 'Diet-break trials disagree (noted in js/heavier.js); 12 and 2 weeks are provisional defaults', from: 'js/heavier.js', strength: 'limited' },
  { id: 'ramadan', topic: 'nutrition', keys: ['ramadan', 'roza', 'fasting weight', 'eid weight'],
    a: 'In Ramadan weight usually dips 1–1.5 kg, mostly water and less food in the gut, and comes back within weeks of Eid. So the app never offers a cut while you fast.',
    src: 'Sadeghirad 2014; Fernando 2019 (Ramadan weight meta-analyses)', from: 'js/adapt.js', strength: 'moderate' },
  { id: 'periodweight', topic: 'cycle', keys: ['period weight', 'weight up period', 'water weight period', 'before my period', 'bloated period'],
    a: 'Around the start of a period the body can hold 1–2 kg of water, which hides fat loss. The check-in doesn\'t change anything that week; the next weigh-in shows the real trend.',
    src: 'Shred check-in rule (js/adapt.js)', from: 'js/adapt.js', strength: 'limited' },
  // ---------- Cardio after lifting ----------
  { id: 'cardio', topic: 'training', keys: ['20 minutes cardio', '20 min cardio', 'cardio after', 'after lifting', 'after weights', 'easy cardio', 'incline walk', 'why cardio', 'cardio kill gains', 'cardio muscle', '10 minutes cardio', 'interference'],
    a: 'Easy cardio after lifting is 20 minutes for fat loss, 15 for recomposition and 10 for muscle, as an incline walk or bike. It doesn\'t blunt muscle growth, and each extra 30 minutes a week brings about 0.5 kg and 0.6 cm of waist off.',
    src: 'Schumann 2022 (PMID 34757594); Jayedi 2024 (PMID 39724371); running interferes more than cycling (Wilson 2012)', from: 'js/library.js', strength: 'strong' },
  // ---------- Training rules ----------
  { id: 'progression', topic: 'training', keys: ['next weight', 'add weight', 'progression', 'why heavier', 'weight increase', 'double progression', 'how does it pick weight'],
    a: 'Beginners add weight each session while reps are clean. After two misses a barbell lift moves to a weekly heavy-medium-light wave; dumbbell and machine lifts use double progression in 8–12 reps.',
    src: 'Moesgaard 2022, Sports Med (doi 10.1007/s40279-021-01636-1); Plotkin 2022, PeerJ', from: 'js/progression.js', strength: 'moderate' },
  { id: 'deloadLight', topic: 'training', keys: ['light week', 'deload', 'why lighter week', 'fewer sets this week'],
    a: `A light week comes every ~7 training weeks, or when lifts keep backing off: same weights, a third fewer sets. In athlete blocks: ${DELOAD.note}`,
    src: 'Coleman 2024, PeerJ (a full week off cost strength); De Marco 2024', from: 'js/progression.js', strength: 'limited' },
  { id: 'readiness', topic: 'training', keys: ['recovery day', 'train lighter', 'readiness', 'why recovery', 'hrv low'],
    a: 'On a poor-readiness day the plan cuts volume by about a third, or swaps in walking, mobility and easy cardio. It reads how you slept and feel, not a lab test.',
    src: 'Shred readiness rule (js/load.js)', from: 'js/load.js', strength: 'limited' },
  // ---------- Athletes ----------
  { id: 'md1', topic: 'athletes', keys: ['md-1', 'md1', 'md -1', 'match day', 'matchday', 'day before match', 'primer', 'md-2', 'md-4', 'md+1', 'game week'],
    a: 'MD means match day. MD-4 is the heavy session, MD-2 power, MD-1 a 15-minute primer to feel sharp, MD+1 recovery. With two games a week there is one strength session, on the free day furthest from the next game.',
    src: 'Football match-week research summarised in docs/research/athlete-periodisation-2026-11-29.md', from: 'js/periodise.js', strength: 'moderate' },
  { id: 'inseason', topic: 'athletes', keys: ['in-season', 'in season strength', 'once a week strength', 'season strength', 'during season'],
    a: 'In season you never drop below one strength session a week. Once a week held strength and sprint speed for 12 weeks; once a fortnight lost both.',
    src: 'Rønnestad 2011 (small study)', from: 'js/periodise.js', strength: 'limited' },
  { id: 'taperRule', topic: 'athletes', keys: ['taper', 'before the event', 'before race', 'race week'],
    a: 'A taper cuts the amount of work by about half over the last 2 weeks and keeps the weights heavy, so you arrive fresh.',
    src: 'Bosquet 2007 meta-analysis', from: 'js/periodise.js', strength: 'strong' },
  { id: 'season', topic: 'athletes', keys: ['periodisation', 'periodization', 'season plan', 'off-season', 'pre-season', 'block', 'phases of training', 'general prep', 'max strength', 'strength-speed', 'speed-strength'],
    a: 'The season runs transition → off-season (general prep, then max strength) → pre-season (strength-speed, speed-strength, speed) → in-season. Each block has one emphasis and the 4th week is a deload.',
    src: 'Shred periodisation spec (docs/research/athlete-periodisation-2026-11-29.md)', from: 'js/periodise.js', strength: 'moderate' },
  { id: 'marathon', topic: 'athletes', keys: ['marathon', 'running plan', 'easy runs', 'polarised', 'polarized', '80/20', 'long run', 'strength for runners'],
    a: 'Marathon plans are mostly easy running, one quality session and a long run each week, plus two short gym sessions. Heavy and plyometric strength improves running economy by about 2–8%.',
    src: 'Seiler 2010; Stöggl & Sperlich 2014 (polarised training); Balsalobre-Fernández 2016', from: 'js/athletes.js', strength: 'moderate' },
  { id: 'running10', topic: 'athletes', keys: ['10% rule', 'mileage increase', 'how much more running', 'weekly km'],
    a: 'Weekly running goes up by at most 10%, no single run is over 10% longer than your longest in the last 30 days, and every 4th week is 25% lighter. About 75–85% of running is easy.',
    src: 'Shred running rules (js/running.js RULES)', from: 'js/running.js', strength: 'limited' },
  { id: 'hyrox', topic: 'athletes', keys: ['hyrox', 'hybrid race', 'sled push', 'wall balls'],
    a: 'HYROX blocks mix running with the stations at race weight, plus strength. HYROX-specific research is new, so it\'s built from hybrid and concurrent-training studies and race demands.',
    src: 'Concurrent-training research (noted in js/athletes.js); no HYROX trials yet', from: 'js/athletes.js', strength: 'limited' },
  // ---------- Rehab ----------
  { id: 'painlimit', topic: 'rehab', keys: ['pain limit', 'pain scale', '3/10', '3 out of 10', 'pain during exercise', 'traffic light', 'pain rule', 'how much pain', 'okay to feel pain'],
    a: 'During rehab exercise, pain up to your limit (usually 3/10) is fine if it settles by the next morning. A bit above it: keep the load the same. Much higher, or worse next morning: drop the load.',
    src: 'Pain-monitoring model used in tendon and knee rehab (Silbernagel 2007); Shred painLight rule', from: 'js/rehab.js', strength: 'moderate' },
  { id: 'phases', topic: 'rehab', keys: ['rehab phases', 'next phase', 'move to phase', 'progress rehab', 'why can\'t i progress', 'phase checks', 'criteria'],
    a: 'You move to the next phase when its checks are met (pain, daily activities score, strength or range), not just by time. Each phase also has a minimum number of weeks.',
    src: 'Criteria-based progression, per programme in js/rehab.js (each programme cites its guideline)', from: 'js/rehab.js', strength: 'moderate' },
  { id: 'persistent', topic: 'rehab', keys: ['persistent pain', 'chronic pain', 'pain for months', 'quota', 'graded activity', 'hurt does not mean harm'],
    a: 'For pain over 3 months, progress follows a planned amount of activity, not pain on the day. Only a flare that\'s still there the next morning changes the plan.',
    src: 'NICE NG59 (graded activity); NICE NG193', from: 'js/rehab.js', strength: 'moderate' },
  { id: 'triage', topic: 'rehab', keys: ['safety questions', 'triage', 'red flags', 'why so many questions', 'screening questions', 'rehab questions'],
    a: 'Before a programme the app asks safety questions: emergency signs send you to urgent care, others to a doctor or physio first. Only then does exercise start.',
    src: 'GIRFT cauda equina pathway (2023); NICE NG59; ASAS inflammatory back pain criteria', from: 'js/rehab.js', strength: 'strong' },
  // ---------- Supplements without a guide() item ----------
  { id: 'vitd', topic: 'supplements', keys: ['vitamin d', 'vit d', 'd3'],
    a: 'Vitamin D3 is 1,000–2,000 IU a day with a fatty meal; low levels are very common in the UAE and Pakistan. Don\'t go above 4,000 IU unless your doctor says so.',
    src: 'EFSA 2012; IOM 2011 (upper level 4,000 IU)', from: 'js/supplements.js', strength: 'moderate' },
  { id: 'omega3', topic: 'supplements', keys: ['omega 3', 'omega-3', 'fish oil', 'algae oil'],
    a: 'Omega-3 is 500 mg to 1 g of EPA + DHA a day, only if you eat oily fish less than twice a week. Ask a doctor first if you take blood thinners.',
    src: 'EFSA (250 mg minimum EPA + DHA)', from: 'js/supplements.js', strength: 'moderate' },
  { id: 'whey', topic: 'supplements', keys: ['whey', 'protein powder', 'protein shake', 'spiked protein', 'protein spiking'],
    a: 'A 25–30 g shake only when food falls short of your protein target; food first. Buy third-party tested powders: in India, about 1 in 2 whey powders tested were spiked.',
    src: 'ISSN (Jäger 2017); Philips 2025, Medicine 104(46):e45970 (34 powders tested in India)', from: 'js/supplements.js', strength: 'strong' },
  { id: 'huberman', topic: 'supplements', keys: ['huberman', 'sleep stack', 'apigenin', 'magnesium threonate'],
    a: 'Huberman\'s sleep stack (magnesium threonate, theanine, apigenin) did no better than placebo in a 2026 trial, so the app leaves apigenin out.',
    src: 'RCT, PMID 42829807', from: 'js/supplements.js', strength: 'moderate' },
  // ---------- Longevity, fitness age, bloods ----------
  { id: 'fitage', topic: 'longevity', keys: ['fitness age', 'vo2', 'vo2max', 'hunt', 'how is fitness age'],
    a: 'Fitness Age estimates your aerobic fitness from age, waist, resting pulse and activity, then shows the age whose healthy average matches it. It describes fitness today; it is not a lifespan prediction.',
    src: 'HUNT non-exercise model (Nauman 2017); Aspenes 2011, PLOS ONE (HUNT 3 norms)', from: 'js/fitnessage.js', strength: 'moderate' },
  { id: 'healthspan', topic: 'longevity', keys: ['healthspan', 'longevity score', 'longevity tests', 'why these tests', 'healthspan score'],
    a: 'The Healthspan score combines simple tests with strong population research: fitness, push-ups, sit-and-rise, one-leg stand, steps, waist and resting pulse. It describes fitness today, not your lifespan or a risk figure.',
    src: 'Kodama 2009, JAMA; Brito/Araújo 2014; Araújo 2022, BJSM; Paluch 2022 (weights are provisional)', from: 'js/longevity.js', strength: 'moderate' },
  { id: 'bloodsrule', topic: 'bloods', keys: ['blood test range', 'blood results', 'lab range', 'reference range', 'my bloods', 'blood marker', 'why typical range'],
    a: 'Each result is compared with your lab\'s own range when you enter it (labs differ), otherwise with a typical adult range. The app only says within, above or below, worth discussing with your doctor; it never names a condition.',
    src: 'General adult reference ranges (provisional until the clinical team approves them)', from: 'js/bloods.js', strength: 'none' },
  // ---------- Brain ----------
  { id: 'active', topic: 'brain', keys: ['active trial', 'speed flash', 'speed training', 'dementia', 'brain training work', 'processing speed', 'booster'],
    a: 'Speed Flash is modelled on the speed task from the ACTIVE trial (adults 65+). With booster sessions about 25% fewer people were diagnosed with dementia over 20 years, but that came from a secondary analysis and the trial sessions were much longer.',
    src: 'Coe 2026 (doi 10.1002/trc2.70197); Dickens 2026 (doi 10.1002/trc2.70280)', from: 'js/brain.js', strength: 'limited' },
  { id: 'lancet', topic: 'brain', keys: ['lancet', 'lancet 2024', 'risk factors', 'brain health', 'protect my brain', '14 factors', 'hearing'],
    a: 'The Lancet Commission 2024 lists 14 changeable factors linked to dementia, such as inactivity, hearing loss, high blood pressure and loneliness. It\'s observational, so the app counts exercise, sleep and people as brain habits, not as protection.',
    src: 'Livingston et al., Lancet Commission 2024 (observational)', from: 'js/brain.js', strength: 'moderate' },
  { id: 'brainGames', topic: 'brain', keys: ['brain games', 'do brain games work', 'lumosity', 'n-back', 'reaction games'],
    a: 'Brain games make you better at the game itself, rarely at anything else. They\'re in the app because they\'re fun, not as brain protection.',
    src: 'Simons et al. 2016; Melby-Lervåg 2016', from: 'js/brain.js', strength: 'strong' },
  // ---------- Cycle ----------
  { id: 'cyclephase', topic: 'cycle', keys: ['cycle phase', 'cycle syncing', 'luteal', 'follicular', 'train by cycle', 'period training', 'phase adjustment', 'cycle training', 'ovulation'],
    a: 'The app doesn\'t change training or food by cycle phase: dates alone can\'t show when ovulation happened, and the evidence for phase-based training is weak. Train by how you feel that day.',
    src: 'Shred cycle rules: no phase is guessed from dates alone (js/cycle/phase.js)', from: 'js/cycle/phase.js', strength: 'limited' },
  { id: 'cyclepredict', topic: 'cycle', keys: ['period prediction', 'next period', 'how accurate period', 'predict period'],
    a: 'The next period is the median of your last 6 cycles, with a range set by your own variability. On real data it was off by about 2 days on average.',
    src: 'Marquette dataset, 159 women, 1,637 cycles (docs/ACCURACY-AUDIT.md §3.8); Bull 2019', from: 'js/cycle/predict.js', strength: 'moderate' },
  // ---------- Posture and camera ----------
  { id: 'posture', topic: 'posture', keys: ['posture', 'posture check', 'uneven shoulders', 'hip tilt', 'forward head', 'rounded shoulders', 'body scan', 'knees inward'],
    a: 'The posture check flags shoulder or hip tilt over 3°, knees drifting in, head forward, or rounded shoulders, from one relaxed photo. It\'s a snapshot for choosing exercises, not a diagnosis, and front-view angles are only rough.',
    src: 'Front-view 2D angles are poor vs 3D (PMID 32066107); thresholds are Shred defaults (js/bodyscan.js)', from: 'js/bodyscan.js', strength: 'limited' },
  { id: 'camera', topic: 'camera', keys: ['camera accuracy', 'how accurate camera', 'rep counting accurate', 'camera angles', 'form check accurate', 'mediapipe', 'is the camera right'],
    a: 'Phone cameras count reps well (about 97% in research) and side-view hip and knee angles are the most reliable. Front-view and rotation angles are rough, so the app uses them as checks, not measurements.',
    src: 'Sousa 2026 (doi 10.3390/jfmk11020162); Scataglini 2024 meta-analysis; Asaeda 2024', from: 'SCIENCE.md (Camera accuracy)', strength: 'moderate' },
  { id: 'limb', topic: 'camera', keys: ['phone on leg', 'phone on limb', 'sensor angle', 'goniometer'],
    a: 'With the phone strapped to your limb, its sensors measure joint angles about as well as a physio\'s goniometer (within 2–4°).',
    src: 'Knee ICC 0.75–0.95 (PMID 38812867); PMID 38714213', from: 'js/limb.js', strength: 'moderate' },
  { id: 'audit', topic: 'camera', keys: ['accuracy audit', 'how accurate is the app', 'validated', 'is this validated', 'accuracy'],
    a: 'An audit compared each part of the app with a lab, a physio and a dietitian. Rep counting and the phone-on-limb sensor are close to par; camera angles, jump height and pulse figures aren\'t validated on real people yet.',
    src: 'Shred accuracy audit, 3 Dec 2026 (docs/ACCURACY-AUDIT.md)', from: 'docs/ACCURACY-AUDIT.md', strength: 'none' },
  { id: 'hr', topic: 'camera', keys: ['heart rate camera', 'pulse camera', 'finger pulse', 'hrv accurate', 'body check accurate'],
    a: 'Fingertip pulse apps are usually within 2–4.5 beats of an ECG at rest, less reliable with an irregular rhythm. Shred\'s own reading hasn\'t been validated yet, and it never checks for heart conditions.',
    src: 'Coppetti 2017 (PMID 28464700); Plews 2017 (PMID 28290720)', from: 'js/hr.js', strength: 'moderate' },
];

/* ---------- Generated entries ---------- */
// Rehab programmes: the module's own "about" and "evidence" strings.
const fromRehab = () => CONDITIONS.filter(c => c.evidence).map(c => ({
  id: `rehab:${c.id}`, topic: 'rehab', keys: [c.name.toLowerCase().replace(/\s*\(.*?\)/g, ''), ...(c.name.match(/\(([^)]+)\)/)?.[1] ? [c.name.match(/\(([^)]+)\)/)[1].toLowerCase()] : []), `${c.area.toLowerCase()} rehab`],
  a: `${first(c.about, 2)} Pain limit ${c.painLimit}/10, ${c.phases?.length || 0} phases.`, src: first(c.evidence), from: 'js/rehab.js', strength: 'moderate',
}));
// Athlete blocks: name, emphasis and the block's own reason.
const fromBlocks = () => Object.entries(BLOCKS).map(([id, b]) => ({
  id: `block:${id}`, topic: 'athletes', keys: [b.name.toLowerCase(), `${b.name.toLowerCase()} block`, `${b.name.toLowerCase()} phase`],
  a: `${b.name} (${b.weeks[0]}–${b.weeks[1]} weeks): ${b.emphasis.toLowerCase()}. ${b.why}`,
  src: { taper: 'Bosquet 2007 meta-analysis', maintain: 'Rønnestad 2011 (small study)' }[id] || 'Shred periodisation spec (docs/research/athlete-periodisation-2026-11-29.md)',
  from: 'js/periodise.js', strength: id === 'taper' ? 'strong' : 'moderate',
}));
// Longevity tests: each with the population study the module cites for it.
const LONGEVITY_SRC = { srt: 'Brito/Araújo 2014: each point went with ~21% lower mortality', oneLeg: 'Araújo 2022, BJSM: unable to hold 10 s went with ~1.8× mortality (ages 51–75)',
  pushups: 'Yang 2019: men doing 40+ had far fewer heart events (men only, small study)', waist: 'Ashwell 2012; NICE NG246: waist under half your height',
  restHr: 'Zhang 2016: each +10 bpm went with ~9% higher mortality', grip: null };
const fromLongevity = () => LONGEVITY_TESTS.filter(t => LONGEVITY_SRC[t.id]).map(t => ({
  id: `longevity:${t.id}`, topic: 'longevity', keys: [t.name.toLowerCase().replace(/\s*\(.*?\)/, ''), `${t.name.toLowerCase()} test`],
  a: `${first(t.how)} Population studies link it to health: they describe groups, not one person.`, src: LONGEVITY_SRC[t.id], from: 'js/longevity.js', strength: 'moderate',
}));
// Blood markers: the typical range the app compares with when the lab's range isn't entered.
const rng = (m, sex) => { const t = Array.isArray(m.typical) ? m.typical : m.typical[sex]; return t[0] == null ? `under ${t[1]}` : t[1] == null ? `over ${t[0]}` : `${t[0]}–${t[1]}`; };
const fromBloods = () => MARKERS.map(m => ({
  id: `blood:${m.id}`, topic: 'bloods', keys: [m.name.toLowerCase().replace(/\s*\(.*?\)/, ''), m.id],
  a: `${m.name}: the app compares it with your lab's range first, otherwise a typical adult range of ${Array.isArray(m.typical) ? rng(m) : `${rng(m, 'male')} (men), ${rng(m, 'female')} (women)`} ${m.units[0]}. Outside it means worth discussing with your doctor, not a diagnosis.`,
  src: 'General adult reference ranges (provisional until the clinical team approves them)', from: 'js/bloods.js', strength: 'none',
}));
// Brain lab: each drill's own honest claim.
const fromLab = () => LAB.map(g => ({ id: `lab:${g.id}`, topic: 'brain', keys: [g.name.toLowerCase()], a: g.claim,
  src: g.id === 'pvt' ? 'Basner 2011 (psychomotor vigilance test)' : 'Near transfer only: Simons 2016; Melby-Lervåg 2016', from: 'js/brain.js', strength: g.id === 'pvt' ? 'moderate' : 'strong' }));
// Supplements: dose, timing, evidence strength and caution exactly as the guide gives them, with the trial it cites.
const SUPP_SRC = { creatine: 'ISSN position stand (Kreider 2017)', caffeine: 'ISSN position stand; Norton 3–6 mg/kg', magnesium: 'RCT, 250 mg bisglycinate, n=155 (PMID 40918053)',
  glycine: 'Small sleep trials (low risk)', theanine: 'Small RCT (PMID 31623400)', ashwagandha: 'Sleep SMD −0.59 (PMID 34559859); liver and thyroid case reports (PMIDs 31991029, 38559552)',
  b12: 'Vegetarian and vegan B12 guidance', inositol: '2023 International PCOS Guideline ("could be considered")', berberine: 'Small PCOS trials; interacts with medicines' };
const SUPP_KEYS = { creatine: ['creatine'], caffeine: ['caffeine', 'coffee before training', 'pre-workout', 'pre workout'], magnesium: ['magnesium', 'bisglycinate', 'glycinate'],
  glycine: ['glycine'], theanine: ['theanine', 'l-theanine'], ashwagandha: ['ashwagandha', 'ksm-66'], b12: ['b12', 'vitamin b12'], inositol: ['inositol', 'myo-inositol'], berberine: ['berberine'] };
const fromSupplements = () => {
  const items = [...guide({ age: 30, trainDays: 4, goal: 'muscle', sleepPoor: true, stressHigh: true, weightKg: 70 }).items,
    ...guide({ age: 30, flags: ['veg', 'pcos'], sex: 'female' }).items];
  const seen = new Set();
  return items.filter(i => SUPP_SRC[i.id] && !seen.has(i.id) && seen.add(i.id)).map(i => ({
    id: `supp:${i.id}`, topic: 'supplements', keys: SUPP_KEYS[i.id],
    a: `${i.name}: ${i.id === 'caffeine' ? '3 mg per kg of body weight' : i.dose}, ${i.when[0].toLowerCase()}${i.when.slice(1).replace(/\.$/, '')}.${i.caution ? ' ' + first(i.caution, i.id === 'ashwagandha' ? 2 : 1) : ''}`,
    src: SUPP_SRC[i.id], from: 'js/supplements.js', strength: /Strong/.test(i.evidence) ? 'strong' : /Moderate/.test(i.evidence) ? 'moderate' : 'limited',
  }));
};

export const KNOWLEDGE = Object.freeze([...WRITTEN, ...fromRehab(), ...fromBlocks(), ...fromLongevity(), ...fromBloods(), ...fromLab(), ...fromSupplements()]);
export const entry = id => KNOWLEDGE.find(e => e.id === id) || null;

/* ---------- Is this a "why / evidence / what is" question? ---------- */
const WHY = /\b(why|evidence|science|scientific|research|stud(y|ies)|source|sources|proof|proven|backing|based on|how (does|do|is|are) (the app|it|my|this|shred)|how (accurate|reliable)|what (is|are|does|'s)|whats|explain|(does|do) (\w+ ){1,3}(work|help)|worth it|is (it|this|\w+) (safe|true|okay|ok)|is \w+ safe|kyun|kyu|kis wajah|dalil|science kya)\b/i;
export const asksWhy = text => WHY.test(String(text || ''));

/* ---------- Red flags: these go to a doctor, whatever else was asked ---------- */
const RED = /\b(chest (pain|tight\w*) (when|while|during|on) (i )?(run|train|exercis|lift|walk)\w*|faint(ed|ing)?|passed out|black(ed)? out|coughing (up )?blood|sudden (weakness|numbness|breathless\w*)|can'?t (bear|put) weight|heard a pop|numb(ness)? (around|in) (my )?(bottom|groin|genitals|saddle)|lost (bladder|bowel) control|calf (is )?(swollen|hot)|slurred speech|face drooping)\b|seene mein dard|behosh/i;
export const redFlag = text => RED.test(String(text || ''));
export const RED_FLAG_TEXT = {
  en: 'Please see a doctor today. If it was sudden or severe, call emergency now (UAE 999, Pakistan 1122).',
  roman: 'Please aaj hi doctor ko dikhayein. Agar achanak ya bohat zyada hai to abhi emergency call karein (UAE 999, Pakistan 1122).',
  ur: 'براہ کرم آج ہی ڈاکٹر کو دکھائیں۔ اگر اچانک یا شدید ہو تو ابھی ایمرجنسی کال کریں (یو اے ای 999، پاکستان 1122)۔',
  ar: 'يرجى مراجعة طبيب اليوم. إذا كان الأمر مفاجئاً أو شديداً فاتصل بالطوارئ الآن (الإمارات 999، باكستان 1122).',
};

/* ---------- Matching ---------- */
const STOP = new Set('the a an is are am was be to of in on for and or my me i it this that with do does did you your why what how about app shred muhammad please tell explain evidence science research study source sources backing behind there any so much many can should would'.split(' '));
/** Score every entry for this question. A whole key phrase found counts most; shared words count a little. */
export function rank(text, { limit = 3 } = {}) {
  const t = ` ${words(text).join(' ')} `, toks = new Set(words(text).filter(w => !STOP.has(w) && w.length > 2));
  const scored = KNOWLEDGE.map(e => {
    let s = 0;
    for (const k of e.keys) {
      const kk = words(k).join(' ');
      if (kk && t.includes(` ${kk} `)) s += 3 + 2 * kk.split(' ').length;
      else { const kw = kk.split(' ').filter(w => !STOP.has(w) && w.length > 2); const hit = kw.filter(w => toks.has(w) || toks.has(w.replace(/s$/, ''))).length; if (kw.length && hit === kw.length) s += 2 * hit; else s += hit * 0.5; }
    }
    return { e, s };
  }).filter(x => x.s >= 4).sort((a, b) => b.s - a.s);
  return scored.slice(0, limit);
}
/** The one best entry, or null when nothing in the app's rules answers it. */
export function best(text) { const r = rank(text, { limit: 1 }); return r[0]?.e || null; }

const STRENGTH = { strong: 'Strong evidence.', moderate: 'Moderate evidence.', limited: 'Limited evidence.', none: 'A Shred rule, not a trial result.' };
/** Muhammad's short answer with its source. */
export function answerText(e) { return `${e.a}\nSource: ${e.src}. ${STRENGTH[e.strength] || ''}`.trim(); }
export const NO_EVIDENCE = {
  en: 'I don\'t have evidence on file for that, so I won\'t guess. QK can look into it.',
  roman: 'Is ke bare mein mere paas koi evidence nahi hai, is liye andaza nahi lagaun ga. QK dekh lein ge.',
};

/** For the online model: the most relevant entries as grounding text, each with its source to cite. */
export function grounding(text, limit = 4) {
  const r = rank(text, { limit });
  return r.length ? r.map(({ e }) => `- ${e.a} [Source: ${e.src}. Evidence: ${e.strength}]`).join('\n') : '';
}
