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
import { strokeSigns } from './stroke-signs.js';
import { BLOCKS } from './periodise.js';
import { labelsLine } from './cycle/phase-labels.js'; // the same table the Cycle page draws (1 Jan 2027)
import { TESTS as LONGEVITY_TESTS } from './longevity.js';
import { MARKERS, show } from './bloods.js';
import { LAB } from './brain.js';
import { guide } from './supplements.js';
import { ambulanceLine } from './safety.js';
import { iAmUnwell } from './unwell-words.js';
import { MORE } from './knowledge-more.js'; // every department's written answers, 31 Dec 2026
import { index, find } from './knowledge-match.js';
import { calm } from './alarm-words.js'; // old and cleared, or a joke (1 Jan 2027)
import { retrieve, kbAnswer } from './muhammad-knowledge.js';

const first = (s, n = 1) => (String(s || '').match(/[^.!?]+[.!?]+/g) || [String(s || '')]).slice(0, n).map(x => x.trim()).join(' ');
const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9؀-ۿ% -]/g, ' ').split(/\s+/).filter(Boolean);

/* ---------- Written entries ----------
   Client-facing (QK, 2026-12-03): Muhammad explains the science and what it means for the person. He never explains
   how the app works inside (formulas, thresholds, scoring, file names): that is QK's know-how, not the client's.
   id, topic, keys (phrases that mean this question), a (the answer), more (the follow-up when they ask "why?" again),
   src (a public source: author and year, guideline, PMID; null when it's coaching practice), strength. */
const WRITTEN = [
  // ---------- Nutrition ----------
  { id: 'tdee', topic: 'nutrition', keys: ['work out my calories', 'calories worked out', 'tdee', 'maintenance calories', 'calorie target', 'how are my calories', 'calories calculated', 'how many calories', 'bmr', 'mifflin', 'calorie formula', 'daily calories', 'calories worked out'],
    a: 'Your calories are estimated from your weight, height, age and how active you are, using the equation that came closest to measured values in research on adults. Then your own weigh-ins fine-tune it, because every body burns a little differently.',
    more: 'No equation is exact for one person. Your weight trend over a few weeks is the real test, and that is what your plan listens to.',
    src: 'Frankenfield 2005 (Mifflin-St Jeor equation)', strength: 'strong' },
  { id: 'adaptive', topic: 'nutrition', keys: ['recently dieted', 'dieting before', 'adaptive thermogenesis', 'metabolic adaptation', 'metabolism slow', 'slow metabolism', 'been on a diet', 'dieted', 'diet history', 'starvation mode'],
    a: 'After a stretch of dieting, the body tends to burn a bit less than the equations predict. That is why recent dieting is taken into account, and your weigh-ins correct it from there.',
    more: 'It is a modest effect, not "starvation mode": eating a little less than you burn still works.',
    src: 'Rosenbaum & Leibel 2010 (adaptive thermogenesis)', strength: 'moderate' },
  { id: 'protein', topic: 'nutrition', keys: ['protein target', 'how much protein', 'protein per kg', 'why so much protein', 'protein grams', 'g/kg', 'protein high'],
    a: 'Research shows about 1.6–2.2 g of protein per kg a day gives the most muscle from training, and the higher end helps you keep muscle while cutting. Your target sits in that range.',
    more: 'Spread it over 3–4 meals of 20–40 g each. Eggs, chicken, daal, yoghurt and a shake on busy days all count.',
    src: 'Morton 2018 meta-analysis; ISSN position stand (Jäger 2017)', strength: 'strong' },
  { id: 'floor', topic: 'nutrition', keys: ['minimum calories', 'calorie floor', 'lowest calories', 'too low calories', 'deficit safe', 'safe deficit', 'deficit safety', 'how low', 'starving', 'eat less faster'],
    a: 'Your calories are never set so low that you would lose muscle, energy or hormone health. A steady pace keeps more of the loss as fat and is far easier to stick to.',
    more: 'Very low intakes mostly bring hunger, tiredness and lost muscle, and the weight tends to come back.',
    src: null, strength: 'none' },
  { id: 'noDeficit', topic: 'nutrition', keys: ['no deficit', 'why maintenance', 'why won\'t it let me cut', 'under 18', 'teenager diet', 'underweight', 'cut held', 'pregnant diet', 'breastfeeding diet'],
    a: 'Under 18, already underweight, pregnant or breastfeeding: cutting calories isn\'t safe, so your plan stays at maintenance and focuses on training and good food. Your doctor is the right person for any weight plan then.',
    src: 'WHO adult underweight line; youth training guidance (Lloyd 2014)', strength: 'moderate' },
  { id: 'caldrop', topic: 'nutrition', keys: ['calories drop', 'calories dropped', 'calories went down', 'calories lower', 'target changed', 'calories changed', 'why less calories', 'reduced my calories', 'kam calories', 'calories kam'],
    a: 'As you get lighter your body needs less energy, so your target follows your progress. Small changes every couple of weeks keep you moving without big drops.',
    more: 'When it offers a change you can often pick more steps instead of less food.',
    src: 'Rosenbaum & Leibel 2010', strength: 'moderate' },
  { id: 'checkin', topic: 'nutrition', keys: ['check-in', 'checkin', 'every week', 'every two weeks', 'weigh-in', 'weigh in', 'weekly weight'],
    a: 'Weigh in once or twice a week, in the morning. The app checks in every week and reads the trend over the last few weeks, which smooths out water and food swings. After a change, the app gives it two weeks to show before suggesting another, so changes follow your weight trend, not day-to-day swings.',
    more: 'Weigh in after the toilet, before food or water, so each reading is comparable.',
    src: null, strength: 'none' },
  { id: 'dietbreak', topic: 'nutrition', keys: ['diet break', 'break from diet', 'refeed', 'maintenance break', 'two weeks maintenance', '12 weeks dieting'],
    a: 'After a long diet, a couple of weeks at maintenance can make it easier to keep going. Research hasn\'t shown it speeds up fat loss, but it helps many people stay consistent.',
    src: 'Diet-break trials (results are mixed)', strength: 'limited' },
  { id: 'ramadan', topic: 'nutrition', keys: ['ramadan', 'roza', 'fasting weight', 'eid weight'],
    a: 'In Ramadan weight usually dips 1–1.5 kg, mostly water and less food in the gut, and comes back within weeks of Eid. So it is not the time to cut harder.',
    src: 'Sadeghirad 2014; Fernando 2019 (Ramadan weight meta-analyses)', strength: 'moderate' },
  { id: 'periodweight', topic: 'cycle', keys: ['period weight', 'weight up period', 'water weight period', 'before my period', 'bloated period'],
    a: 'Around the start of a period the body can hold 1–2 kg of water, which hides fat loss. Judge your progress on the next weigh-in, not this one.',
    src: null, strength: 'limited' },
  // ---------- Cardio after lifting ----------
  { id: 'cardio', topic: 'training', keys: ['20 minutes cardio', '20 min cardio', 'cardio after', 'after lifting', 'after weights', 'easy cardio', 'incline walk', 'why cardio', 'cardio kill gains', 'cardio muscle', '10 minutes cardio', '15 minutes cardio', 'interference'],
    a: 'Easy cardio after weights helps fat loss and heart health without hurting muscle growth, and each extra 30 minutes a week takes off about half a kilo and half a centimetre of waist. That is why every gym session ends with it: 20 minutes for fat loss, 15 for other goals.',
    more: 'Walking or cycling interferes least with your lifting, which is why it is an incline walk or bike rather than a run.',
    src: 'Schumann 2022 (PMID 34757594); Jayedi 2024 (PMID 39724371); Wilson 2012', strength: 'strong' },
  // ---------- Training ----------
  { id: 'progression', topic: 'training', keys: ['next weight', 'add weight', 'progression', 'why heavier', 'weight increase', 'double progression', 'how does it pick weight'],
    a: 'You add weight when you hit your reps cleanly, and when progress stalls the way you train changes rather than just adding more weight. That is how strength keeps climbing in the research.',
    more: 'Clean reps first, then load: it builds strength and keeps joints happy.',
    src: 'Moesgaard 2022, Sports Med; Plotkin 2022, PeerJ', strength: 'moderate' },
  { id: 'deloadLight', topic: 'training', keys: ['why week so light', 'week feels too easy', 'today lighter', 'light week', 'deload', 'why lighter week', 'fewer sets this week'],
    a: 'A lighter week now and then lets your body absorb the hard work: same weights, fewer sets. Fatigue drops and the fitness you built shows up.',
    more: 'A full week off can cost strength; a lighter week keeps it.',
    src: 'Coleman 2024, PeerJ; De Marco 2024', strength: 'limited' },
  { id: 'readiness', topic: 'training', keys: ['recovery day', 'train lighter', 'readiness', 'why recovery', 'hrv low'],
    a: 'On days you slept badly or feel run down, a lighter session gets you more from the week than forcing a hard one.',
    src: null, strength: 'limited' },
  // ---------- Athletes ----------
  { id: 'md1', topic: 'athletes', keys: ['md-1', 'md1', 'md -1', 'match day', 'matchday', 'day before match', 'primer', 'md-2', 'md-4', 'md+1', 'game week'],
    a: 'MD means match day. MD-4 is the heavy session, MD-2 power, MD-1 a short primer to feel sharp, and MD+1 recovery.',
    more: 'Heavy work far from the game, fast work closer to it: you get strong without carrying fatigue into the match.',
    src: 'Football match-week research', strength: 'moderate' },
  { id: 'inseason', topic: 'athletes', keys: ['in-season', 'in season strength', 'once a week strength', 'season strength', 'during season', 'in-season plan', 'one strength session in season'],
    a: 'In season, one strength session a week is enough to keep your strength and sprint speed. Dropping to once a fortnight lost both.',
    src: 'Rønnestad 2011 (small study)', strength: 'limited' },
  { id: 'taperRule', topic: 'athletes', keys: ['taper', 'before the event', 'before race', 'race week'],
    a: 'A taper cuts your training by about half over the last 2 weeks while keeping the weights heavy, so you arrive fresh and sharp.',
    src: 'Bosquet 2007 meta-analysis', strength: 'strong' },
  { id: 'season', topic: 'athletes', keys: ['periodisation', 'periodization', 'season plan', 'off-season', 'pre-season', 'block', 'phases of training', 'general prep', 'max strength', 'strength-speed', 'speed-strength'],
    a: 'Your season builds in order: muscle and base first, then maximum strength, then turning it into speed and power, then staying fresh for games. Each block focuses on one thing so it actually improves.',
    more: 'Strength built in the off-season is what speed work later turns into faster sprints and higher jumps.',
    src: 'Sports-science periodisation research', strength: 'moderate' },
  { id: 'marathon', topic: 'athletes', keys: ['marathon', 'running plan', 'easy runs', 'polarised', 'polarized', '80/20', 'long run', 'strength for runners'],
    a: 'Most of your running is easy, with one harder session and a long run each week. Easy miles build the engine with less injury risk, and strength work improves running economy by about 2–8%.',
    src: 'Seiler 2010; Stöggl & Sperlich 2014; Balsalobre-Fernández 2016', strength: 'moderate' },
  { id: 'running10', topic: 'athletes', keys: ['10% rule', 'mileage increase', 'how much more running', 'weekly km'],
    a: 'Running builds slowly, with most runs easy and a lighter week every month. Muscles adapt faster than tendons and bones, so a gradual build keeps you running.',
    src: null, strength: 'limited' },
  { id: 'hyrox', topic: 'athletes', keys: ['hyrox', 'hybrid race', 'sled push', 'wall balls'],
    a: 'HYROX training mixes running with the stations at race weight, plus strength. HYROX-specific research is new, so it draws on hybrid-training studies and race demands.',
    src: 'Concurrent-training research', strength: 'limited' },
  { id: 'sprintMuscles', topic: 'athletes', keys: ['sprint faster', 'run faster', 'faster sprinter', 'top speed', 'sprint speed', 'hip flexors sprint', 'hip flexor strength', 'why hip flexor', 'psoas march', 'adductors sprint', 'calf raises sprint', 'calves for running', 'muscles for sprinting', 'which muscles sprint', 'arm swing', 'tez bhagna', 'speed kaise barhayen'],
    a: 'Up to a fast stride, you speed up mostly through your calves pushing harder into the ground, which lengthens each step. At top speed the hip muscles take over, mainly the hip flexors, swinging your legs through faster so your steps come quicker. That is why speed work has calf raises plus hip-flexor and inner-thigh strength.',
    more: 'A 2026 computer simulation ranked hip-flexor strength first and inner-thigh strength second for top speed. It is a model, not a training study yet, so think of it as a strong hint. Your arms mostly keep you balanced; they add very little push.',
    src: 'Dorn, Schache & Pandy 2012 (PMID 22573774); Hamner, Seth & Delp 2010 (PMID 20691972); Yang, Lin & Pandy 2026, simulation (doi 10.1007/s10439-026-04184-9)', strength: 'limited' },
  // ---------- Rehab ----------
  { id: 'painlimit', topic: 'rehab', keys: ['pain limit', 'pain scale', '3/10', '3 out of 10', 'pain during exercise', 'traffic light', 'pain rule', 'how much pain', 'okay to feel pain'],
    a: 'Some mild pain during rehab exercise is okay if it settles by the next morning: that is how tissues get stronger. If it flares or is worse the next day, ease off.',
    more: 'Complete rest weakens tissue; the right amount of load rebuilds it.',
    src: 'Pain-monitoring model (Silbernagel 2007)', strength: 'moderate' },
  { id: 'phases', topic: 'rehab', keys: ['rehab phases', 'next phase', 'move to phase', 'progress rehab', 'why can\'t i progress', 'phase checks', 'criteria'],
    a: 'You move on when your body is ready, not just when time passes: less pain, better daily function, more strength. That keeps setbacks rare.',
    src: 'Criteria-based rehab guidelines', strength: 'moderate' },
  { id: 'persistent', topic: 'rehab', keys: ['persistent pain', 'chronic pain', 'pain for months', 'quota', 'graded activity', 'hurt does not mean harm'],
    a: 'With pain that has lasted over 3 months, how much it hurts on the day is a poor guide to harm. Building activity step by step, to plan, works better than going by pain.',
    src: 'NICE NG59 (graded activity); NICE NG193', strength: 'moderate' },
  { id: 'triage', topic: 'rehab', keys: ['safety questions', 'triage', 'red flags', 'why so many questions', 'screening questions', 'rehab questions'],
    a: 'The safety questions make sure exercise is the right start for you, and that anything needing a doctor is seen first.',
    src: 'NICE NG59; GIRFT cauda equina pathway (2023)', strength: 'strong' },
  // ---------- Supplements ----------
  { id: 'vitd', topic: 'supplements', keys: ['vitamin d', 'vit d', 'd3', 'why vitamin d', 'vitamin d supplement'],
    a: 'Low vitamin D is common in the UAE and Pakistan, even with the sun. The everyday reference amount is 600–800 IU a day with a meal; don\'t go above 4,000 IU unless your doctor says so.',
    more: 'If you get little sun, ask your doctor whether a test or a higher amount makes sense for you.', // 23 Dec 2026: Endocrine Society 2024 (PMID 38828931) advises against routine testing in healthy adults under 75
    src: 'EFSA 2012; IOM 2011', strength: 'moderate' },
  { id: 'omega3', topic: 'supplements', keys: ['omega 3', 'omega-3', 'fish oil', 'algae oil'],
    a: 'Two oily-fish meals a week cover your omega-3. If you eat less fish, 500 mg to 1 g of EPA + DHA a day fills the gap; ask your doctor first if you take blood thinners.',
    src: 'EFSA (EPA + DHA guidance)', strength: 'moderate' },
  { id: 'whey', topic: 'supplements', keys: ['whey', 'protein powder', 'protein shake', 'spiked protein', 'protein spiking'],
    a: 'A shake is just convenient protein for days food falls short. Buy third-party tested powders: in India, about 1 in 2 whey powders tested were spiked.',
    src: 'ISSN (Jäger 2017); Philips 2025, Medicine 104(46):e45970 (34 powders tested in India)', strength: 'strong' },
  { id: 'huberman', topic: 'supplements', keys: ['huberman', 'sleep stack', 'apigenin', 'magnesium threonate'],
    a: 'The popular sleep stack (magnesium threonate, theanine, apigenin) did no better than placebo in a 2026 trial, so it isn\'t worth the money.',
    src: 'RCT, PMID 42829807', strength: 'moderate' },
  // ---------- Longevity and bloods ----------
  { id: 'fitage', topic: 'longevity', keys: ['fitness age', 'fitness age based on', 'what is fitness age', 'vo2', 'vo2max', 'hunt', 'how is fitness age'],
    a: 'Fitness Age compares your aerobic fitness with healthy people of each age. It describes your fitness today, not how long you will live, and it improves with training.',
    more: 'Aerobic fitness is one of the strongest health markers in research, which is why it is worth tracking.',
    src: 'HUNT fitness study (Nauman 2017); Aspenes 2011', strength: 'moderate' },
  { id: 'healthspan', topic: 'longevity', keys: ['healthspan', 'longevity score', 'longevity tests', 'why these tests', 'healthspan score'],
    a: 'These simple tests (fitness, push-ups, sit-and-rise, balance, steps, waist, resting pulse) are linked to long-term health in large studies. They show where to focus, not your lifespan.',
    src: 'Kodama 2009, JAMA; Brito/Araújo 2014; Araújo 2022, BJSM; Paluch 2022', strength: 'moderate' },
  { id: 'bloodsrule', topic: 'bloods', keys: ['blood test range', 'blood results', 'lab range', 'reference range', 'my bloods', 'blood marker', 'why typical range'],
    a: 'Each result is compared with your lab\'s own range, since labs differ. Anything outside it is worth a chat with your doctor; it isn\'t a diagnosis.',
    src: null, strength: 'none' },
  // ---------- Brain ----------
  { id: 'active', topic: 'brain', keys: ['active trial', 'speed flash', 'speed training', 'dementia', 'brain training work', 'processing speed', 'booster'],
    a: 'Speed Flash is modelled on the speed task from the ACTIVE trial in adults 65+. With booster sessions, about 25% fewer people were diagnosed with dementia over 20 years, though that came from a secondary analysis.',
    src: 'Coe 2026 (doi 10.1002/trc2.70197); Dickens 2026 (doi 10.1002/trc2.70280)', strength: 'limited' },
  { id: 'lancet', topic: 'brain', keys: ['lancet', 'lancet 2024', 'risk factors', 'brain health', 'protect my brain', '14 factors', 'hearing'],
    a: 'The Lancet Commission 2024 lists 14 changeable factors linked to dementia, such as inactivity, hearing loss, high blood pressure and loneliness. Exercise, sleep and time with people are the habits with the best support.',
    src: 'Livingston et al., Lancet Commission 2024 (observational)', strength: 'moderate' },
  { id: 'brainGames', topic: 'brain', keys: ['brain games', 'do brain games work', 'lumosity', 'n-back', 'reaction games'],
    a: 'Brain games make you better at the game itself, rarely at anything else. Enjoy them, but exercise and sleep do more for your brain.',
    src: 'Simons et al. 2016; Melby-Lervåg 2016', strength: 'strong' },
  // ---------- Cycle ----------
  { id: 'cyclephase', topic: 'cycle', keys: ['cycle phase', 'cycle syncing', 'luteal', 'follicular', 'train by cycle', 'period training', 'phase adjustment', 'cycle training', 'ovulation'],
    a: `Your plan doesn't change by cycle phase: studies show small, unclear effects. Train by how you feel. ${labelsLine()}`,
    more: 'If a day feels heavy, go lighter; if you feel strong, go for it. Your own pattern matters more than the calendar.',
    src: 'McNulty 2020 meta-analysis', strength: 'limited' },
  { id: 'cyclepredict', topic: 'cycle', keys: ['period prediction', 'next period', 'how accurate period', 'predict period'],
    a: 'Predictions come from your own past cycles, and a range shows the uncertainty. From dates alone they are usually within a couple of days.',
    src: 'Bull 2019 (600,000 cycles)', strength: 'moderate' },
  // ---------- Posture and camera ----------
  { id: 'posture', topic: 'posture', keys: ['posture', 'posture check', 'uneven shoulders', 'hip tilt', 'forward head', 'rounded shoulders', 'body scan', 'knees inward'],
    a: 'The posture photo shows how you stand at rest, so your exercises can target any imbalance. It is a training guide, not a diagnosis, and posture changes through the day.',
    src: null, strength: 'limited' },
  { id: 'camera', topic: 'camera', keys: ['camera accuracy', 'how accurate camera', 'rep counting accurate', 'camera angles', 'form check accurate', 'mediapipe', 'is the camera right'],
    a: 'Phone cameras count reps well (about 97% in research), and side-on hip and knee angles are the most reliable. Front-view angles are rough, so take those cues as a heads-up.',
    more: 'Film side-on, in good light, with your whole body in frame for the best read.',
    src: 'Sousa 2026 (doi 10.3390/jfmk11020162); Scataglini 2024 meta-analysis', strength: 'moderate' },
  { id: 'limb', topic: 'camera', keys: ['phone on leg', 'phone on limb', 'sensor angle', 'goniometer'],
    a: 'With the phone strapped to your limb, its sensors measure joint angles about as well as a physio\'s goniometer.',
    src: 'PMID 38812867; PMID 38714213', strength: 'moderate' },
  { id: 'audit', topic: 'camera', keys: ['how accurate is the app', 'validated', 'is this validated', 'accuracy', 'how accurate'],
    a: 'Rep counting and side-on joint angles are reliable. Front-view angles, jump height and phone pulse are estimates, and we say so when a number is one.',
    src: null, strength: 'none' },
  { id: 'hr', topic: 'camera', keys: ['heart rate camera', 'pulse camera', 'finger pulse', 'hrv accurate', 'body check accurate'],
    a: 'Fingertip pulse readings are usually within a few beats of an ECG at rest, less so with an irregular rhythm. Take it as an estimate; it doesn\'t check for heart conditions.',
    src: 'Coppetti 2017 (PMID 28464700); Plews 2017 (PMID 28290720)', strength: 'moderate' },
];

/* ---------- Generated entries ---------- */
// Rehab programmes: the module's own "about" and "evidence" strings.
const fromRehab = () => CONDITIONS.filter(c => c.evidence).map(c => ({
  id: `rehab:${c.id}`, topic: 'rehab', keys: [c.name.toLowerCase().replace(/\s*\(.*?\)/g, ''), ...(c.name.match(/\(([^)]+)\)/)?.[1] ? [c.name.match(/\(([^)]+)\)/)[1].toLowerCase()] : []), `${c.area.toLowerCase()} rehab`],
  a: first(c.about, 2), src: first(c.evidence), from: 'js/rehab.js', strength: 'moderate',
}));
// Athlete blocks: name, emphasis and the block's own reason.
const fromBlocks = () => Object.entries(BLOCKS).map(([id, b]) => ({
  id: `block:${id}`, topic: 'athletes', keys: [b.name.toLowerCase(), `${b.name.toLowerCase()} block`, `${b.name.toLowerCase()} phase`],
  a: `${b.name} (${b.weeks[0]}–${b.weeks[1]} weeks): ${b.emphasis.toLowerCase()}. ${b.why}`,
  src: { taper: 'Bosquet 2007 meta-analysis', maintain: 'Rønnestad 2011 (small study)' }[id] || 'Sports-science periodisation research',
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
const rng = (m, sex, unit = m.units[0]) => { const own = m.typical == null ? null : Array.isArray(m.typical) ? m.typical : m.typical[sex], t = own && own.map(x => (x == null ? null : unit === m.units[0] ? x : show(m, unit, x))); return !t ? 'set by your lab (it changes through the cycle)' : t[0] == null ? `under ${t[1]}` : t[1] == null ? `over ${t[0]}` : `${t[0]}–${t[1]}`; };
/** The same line in the unit on the member's own report (28 Dec 2026: 42 mg/dL was answered with "over 1 mmol/L"). */
export const bloodLine = (m, unit = m.units[0]) => `${m.name}: the app compares it with your lab's range first, otherwise a typical adult range of ${Array.isArray(m.typical) ? rng(m, null, unit) : `${rng(m, 'male', unit)} (men), ${rng(m, 'female', unit)} (women)`} ${unit}. Talk to your doctor about results outside the range; it is not a diagnosis.`;
const fromBloods = () => MARKERS.map(m => ({
  id: `blood:${m.id}`, topic: 'bloods', keys: [m.name.toLowerCase().replace(/\s*\(.*?\)/, ''), m.id],
  a: bloodLine(m),
  src: 'General adult reference ranges', from: 'js/bloods.js', strength: 'none',
}));
// Brain lab: each drill's own honest claim.
const fromLab = () => LAB.map(g => ({ id: `lab:${g.id}`, topic: 'brain', keys: [g.name.toLowerCase()], a: g.claim,
  src: g.id === 'pvt' ? 'Basner 2011 (psychomotor vigilance test)' : 'Near transfer only: Simons 2016; Melby-Lervåg 2016', from: 'js/brain.js', strength: g.id === 'pvt' ? 'moderate' : 'strong' }));
// Supplements: dose, timing, evidence strength and caution exactly as the guide gives them, with the trial it cites.
const SUPP_SRC = { creatine: 'ISSN position stand (Kreider 2017)', caffeine: 'ISSN position stand (Guest 2021, PMID 33388079); EFSA 2015: 200 mg at one time, 400 mg a day',
  theanine: 'Small RCT (PMID 31623400)', ashwagandha: 'Sleep SMD −0.59 (PMID 34559859); liver and thyroid case reports (PMIDs 31991029, 38559552)',
  b12: 'Vegetarian and vegan B12 guidance', inositol: '2023 International PCOS Guideline ("could be considered")', berberine: 'Small PCOS trials; interacts with medicines' };
const SUPP_KEYS = { creatine: ['creatine'], caffeine: ['caffeine', 'coffee before training', 'pre-workout', 'pre workout'], magnesium: ['magnesium', 'magnesium bisglycinate', 'bisglycinate or threonate', 'bisglycinate', 'glycinate'],
  glycine: ['glycine'], theanine: ['theanine', 'l-theanine'], ashwagandha: ['ashwagandha for stress', 'ashwagandha', 'ksm-66'], b12: ['b12', 'vitamin b12'], inositol: ['inositol', 'myo-inositol'], berberine: ['berberine'] };
const fromSupplements = () => {
  // 20 Dec 2026: a reference adult who answered the health question (confirmedNone), so the general research dose is
  // read from the guide. With PCOS the guide sets no number (a declared condition), so inositol and berberine say the
  // pharmacist or doctor sets it. In the chat, a person whose own answers are incomplete still gets no number
  // (js/chatui.js guardReply → js/supplements.js chatGuard).
  const items = [...guide({ age: 30, trainDays: 4, goal: 'muscle', sleepPoor: true, stressHigh: true, weightKg: 70, confirmedNone: true }).items,
    ...guide({ age: 30, flags: ['veg', 'pcos'], sex: 'female', confirmedNone: true }).items];
  const seen = new Set();
  return items.filter(i => SUPP_SRC[i.id] && !seen.has(i.id) && seen.add(i.id)).map(i => ({
    id: `supp:${i.id}`, topic: 'supplements', keys: SUPP_KEYS[i.id],
    a: `${i.name}: ${i.id === 'caffeine' ? '3 mg per kg of body weight, and never more than 200 mg at one time' : i.dose}, ${i.when[0].toLowerCase()}${i.when.slice(1).replace(/\.$/, '')}.${i.caution ? ' ' + first(i.caution, i.id === 'ashwagandha' ? 2 : 1) : ''}`,
    src: SUPP_SRC[i.id], from: 'js/supplements.js', strength: /Strong/.test(i.evidence) ? 'strong' : /Moderate/.test(i.evidence) ? 'moderate' : 'limited',
  })).concat(NOT_SUGGESTED);
};
// 23 Dec 2026 (audit fixes, nutrition): the guide no longer suggests magnesium or glycine for sleep, so the chat says
// why, with what the trials used, instead of "no evidence on file".
const NOT_SUGGESTED = [
  { id: 'supp:magnesium', topic: 'supplements', keys: SUPP_KEYS.magnesium, from: 'js/supplements.js', strength: 'limited',
    a: 'Magnesium: the app does not suggest it for sleep, because the trials are small and rated low quality. They used 200–250 mg of bisglycinate in the evening, and the app uses 250 mg a day from supplements as the upper limit. Food first: nuts, seeds, beans and leafy greens. Not with kidney disease.',
    src: 'RCT, 250 mg bisglycinate, n=155 (PMID 40918053); EFSA upper level 250 mg a day from supplements' },
  { id: 'supp:glycine', topic: 'supplements', keys: SUPP_KEYS.glycine, from: 'js/supplements.js', strength: 'limited',
    a: 'Glycine: the app does not suggest it. The trials used 3 g before bed, but they were very small (10 to 19 people) and linked to one maker, so that is not enough to recommend it.',
    src: 'Bannai 2012 (n=10, PMID 22529837); Yamadera 2007 (n=11); Inagawa 2006 (n=19)' },
];

export const KNOWLEDGE = Object.freeze([...WRITTEN, ...fromRehab(), ...fromBlocks(), ...fromLongevity(), ...fromBloods(), ...fromLab(), ...fromSupplements(), ...MORE]);
export const entry = id => KNOWLEDGE.find(e => e.id === id) || null;

/* ---------- Is this a "why / evidence / what is" question? ---------- */
const WHY = /\b(why|evidence|science|scientific|research|stud(y|ies)|source|sources|proof|proven|backing|based on|how (does|do|is|are) (the app|it|my|this|shred)|how (accurate|reliable)|what (is|are|does|'s)|whats|explain|(does|do) (\w+ ){1,3}(work|help)|worth it|is (it|this|\w+) (safe|true|okay|ok)|is \w+ safe|kyun|kyu|kis wajah|dalil|science kya)\b/i;
export const asksWhy = text => WHY.test(String(text || '')) || EVIDENCE.test(String(text || ''));

/* ---------- Red flags: these go to a doctor, whatever else was asked ---------- */
const RED = /\b(chest (pain|tight\w*) (when|while|during|on) (i )?(run|train|exercis|lift|walk)\w*|faint(ed|ing)?|passed out|black(ed)? out|coughing (up )?blood|sudden (weakness|numbness|breathless\w*)|can'?t (bear|put) weight|heard a pop|numb(ness)? (around|in) (my )?(bottom|groin|genitals|saddle)|lost (bladder|bowel) control|calf (is )?(swollen|hot)|slurred speech|face drooping|(knee|ankle|shoulder|calf|achilles|hamstring|it) (just )?(popped|snapped)|swell(ed|s)? up (straight away|right away|immediately|fast|quickly)|hit (my|his|her) head|head (injury|knock)|concussion|knocked out|(foot|leg) (feels |is |has gone |went )?(weak|floppy)|foot drop|legs? giving way|chakkar (aa|a) (gaya|gayi|gya))\b|seene mein dard|behosh/i;
// Signs of a stroke: one rule by combination, in its own file (31 Dec 2026).
export const redFlag = text => { const t = String(text || ''); return (RED.test(t) || strokeSigns(t)) && !calm(t); };
export const RED_FLAG_TEXT = {
  en: 'Please see a doctor today. If you fainted during exercise, have ongoing chest pain, or symptoms are sudden or severe, call an ambulance now (' + ambulanceLine('en') + ').',
  roman: 'Please aaj hi doctor ko dikhayein. Agar exercise ke dauran behosh hue, seene mein dard abhi bhi hai, ya alamat achanak ya bohat shadeed hain to abhi ambulance call karein (' + ambulanceLine('roman') + ').',
  ur: 'براہ کرم آج ہی ڈاکٹر کو دکھائیں۔ اگر ورزش کے دوران بے ہوشی ہوئی، سینے میں درد جاری ہے، یا علامات اچانک یا شدید ہیں تو ابھی ایمبولینس کو کال کریں (' + ambulanceLine('ur') + ')۔',
  ar: 'يرجى مراجعة طبيب اليوم. إذا كان الأمر مفاجئاً أو شديداً فاتصل بالإسعاف الآن (' + ambulanceLine('ar') + ').',
};

/** Signs of a stroke: the ambulance first. The same words as RED_FLAG_TEXT, without "see a doctor today": the NHS says call at once
 *  (nhs.uk/conditions/stroke). The order is [J], open on the clinician's list (docs/clinical-review/mind.md). */
export const STROKE_TEXT = {
  en: 'Call an ambulance now (' + ambulanceLine('en') + ').', roman: 'Abhi ambulance call karein (' + ambulanceLine('roman') + ').',
  ur: 'ابھی ایمبولینس کو کال کریں (' + ambulanceLine('ur') + ')۔', ar: 'اتصل بالإسعاف الآن (' + ambulanceLine('ar') + ').',
};

/* ---------- Matching ---------- */
const STOP = new Set('the a an is are am was be to of in on for and or my me i it this that with do does did you your why what how about app shred muhammad please tell explain evidence science research study source sources backing behind there any so much many can should would'.split(' '));
let KEYED = null; // every entry's key phrases, split into words once instead of on every message (27 Dec 2026)
const keyed = () => KEYED || (KEYED = KNOWLEDGE.map(e => ({ e, keys: e.keys.map(k => { const w = words(k), kk = w.join(' '); return { kk, bonus: 3 + 2 * w.length, kw: w.filter(x => !STOP.has(x) && x.length > 2) }; }) })));
/** The first matcher: a whole key phrase found counts most; shared words count a little. */
function phraseRank(text) {
  const t = ` ${words(text).join(' ')} `, toks = new Set(words(text).filter(w => !STOP.has(w) && w.length > 2)), out = new Map();
  for (const { e, keys } of keyed()) {
    let s = 0;
    for (const { kk, bonus, kw } of keys) {
      if (kk && t.includes(` ${kk} `)) s += bonus;
      else { const hit = kw.filter(w => toks.has(w) || toks.has(w.replace(/s$/, ''))).length; if (kw.length && hit === kw.length) s += 2 * hit; else s += hit * 0.5; }
    }
    if (s >= 4) out.set(e, s);
  }
  return out;
}
// The second matcher (js/knowledge-match.js) reads ideas, so spelling slips and Roman Urdu find the same answer.
// Both cut-offs [J] were set on the open exam questions, never on the sealed ones (docs/muhammad-exam-2026-12-31.md).
const SURE = 0.62, CLEAR = 0.4; let IX = null;
const EVIDENCE = /\b(why|y|evid\w{0,2}nc\w*|research\w*|reserch|science|scientific|stud(y|ies)|stdy|source|sources|sorce|proof|proven|backed|citation|reference|papers?|guidelines?|guidline|journal|trial|who (found|says|said|showed|proved)|where'?s (that|this|it) from|says who|kyu+n?|kyon|wajah|dalil|tehqeeq|tahqeeq|saboot|kis ?ne|kis (ki|ka|study|research))\b/i;
const REASON = /\b(why|y|how come|what'?s the (point|reason)|kyu+n?|kyon|wajah)\b/i;
// "Where is it, how do I use it" belongs to the app's own pages when one of them clearly fits.
const USE = /\b(where|how (do|can) i (log|add|see|find|open|change|turn|set|connect|upload|delete|share|export|use|start|get|track|film|record)|how to (log|add|use|connect|upload|delete|film|record)|kahan|kidhar|(log|track|undo|save|share|add|upload) (my |kaise )?(karun|karoon|karein|kar[uo]?)|kaise (log|track|undo|save|add)|in the app|app (mein|me|main)|button|screen|setting|tab|feature)\b/i;
// Popular things the app's documents say nothing on, checked one by one on 31 Dec 2026. The honest answer is that there is
// no evidence on file: never a page that shares one word. Take a word out when an answer for it is written.
const NOT_ON_FILE = /\b(igg|food intoleran\w+ (blood )?tests?|carnivore?|beet ?root|hijama|cupping|micro ?-?needl\w*|derma ?roll\w*|keratin (tr\w+|smooth\w*)|weighted blanket|altitude (mask|training)|elevation mask|compression (socks?|tights|sleeves?|wear|boots?)|ems (suits?|training)|tribulus|massage guns?|percuss\w+ (gun|massage)|theragun|gua ?sha|jade roll\w*|ice roll\w*|kalonji|black ?seed oil|copper (bracelet|band|sleeve)s?|magnet\w* (bracelet|therapy|insole)s?|seed oils?|tart cherry|beta ?-?alanine|jaiphal|nutmeg|green tea|sauna suit|sweat (suit|belt)|waist train\w+|shilajit|carbon[- ](plate|fibre|fiber)\w*|prp|bcaas?|eaas?|sweeteners?|diet (coke|drinks?|soda)|zero sugar|toothpast\w*|sea ?moss|glutamine|ch?amomile|onion juice|pyaa?z ka (ras|pani)|nmn|nad\+?|resveratrol|led mask|cryotherapy|cryo|garcinia|l?-?carnitine|spirulina|chlorella|earthing|mouth tap\w*|nasal strips?|bone broth|colostrum|lion'?s mane|cordyceps|rice water|castor oil|vibration plates?|hydrogen water|iv drips?|glutathione|juice cleanse|valerian|chiropract\w*|exosomes?|stem cells?|ozone therapy|salt lamps?|crystals?|ear seeds?|toe spacers?|kratom|yohimb\w*|deer antler|turkesterone|ecdyster\w*)\b/i;
// "So chai causes my bad sleep?" is about their own data: the app shows patterns there, never a cause, and says so itself.
const MY_CAUSE = /\b(caus(e|es|ed|ing)|ki wajah se)\b.{0,20}\b(my|mera|meri|mere)\b/i;
const OF_ME = /\b(my|i|i'?m|i'?ve|mera|meri|mere|mujhe|main)\b/i, ASKING = /\?|\b(why|what|whats|which|who|where|when|how|does|do|did|is|are|can|could|should|will|would|any|best|evidence|study|source|research|kya|kyu+n?|kyon|kaise|kese|kaun\w*|kon\w*|kab|kitn[aei]|chahiye|sakt[aei]|batao|bataiye|batayein|wat|y)\b/i;
const LOW_DAY = /\b(demotivat\w*|unmotivat\w*|no motivation|not motivated|lost (my )?motivation|can'?t be bothered|feel(ing)? lazy|so lazy|don'?t feel like (it|training|going|working out)|want to (give up|quit)|giving up|thinking of quitting|what'?s the point|no results|not seeing (any )?results|no progress|not progressing|nothing is working|stuck|plateau\w*|fell off|missed (a week|the gym|my workouts)|motivation (nahi|khatam)|man nahi|mann nahi|dil nahi|himmat nahi|bilkul (mann|dil) nahi|chhor (dun|doon|du)|chor (dun|doon|du)|thak gaya|thak gayi|bore ho gaya|bore ho gayi|koi faida nahi|koi farq nahi|(result|progress|farq) nahi( aa)?( raha| rahi| hua| ho raha)?|kuch nahi ho raha|motivation|gi(?:ve|ving) up|feel(ing)? (flat|low|down|useless))\b/i; // a low day gets a friend first (the words of js/chatbot.js LOW, plus a few)
const WEATHER = /\bw(ea|e|ae)th?er\b|\bmausam\b|\bforecast\b|\b(is it|how) (hot|cold|raining)( \w+)? (in|today|outside|now)\b(?!.*\b(run|train|walk|work ?out|exercise|gym)\b)/i; // the forecast is not ours to give
const PRICE = /\b(it|this|app|shred|was|is) (was |is )?free\b|\bfree (hai|for\w*ver|app)\b|\b(subscription|premium|price|pricing)\b/i; // money goes to the coach
const HEAVY = /\b(periods?|bleed\w*|mahwari|flow)\b.{0,30}\b(heavy|heavier|flood\w*|clots?|bohat khoon|bahut khoon|zyada khoon)\b|\b(heavy|heavier|flooding)\b.{0,20}\b(periods?|bleed\w*|flow)\b/i; // the signs-to-act-on page has the doctor signs; nothing shorter may replace it
const APPS_OWN = /\b(the app|this app|in app|sukoon|deload|performance lab|camera check|training week|app store|replacement for|how do(es)? the \w+ work|is there an? (list|video)|who (builds|makes|writes))\b/i; // a question about the app itself: its own page first
const LOG_IT = /^\W*(log|add|record|track)\b(?!.*\b(why|worth|help|study)\b)|\b(log|track|record|undo) (kaise )?(karun|karoon|karein|karna hai)\b/i; // a thing to do in the app, not a fact to learn
const MY_RASH = /\b(i have|i'?ve got|got|my|mujhe|mere|meri)\b.{0,20}\b(rash|hives|kharish)\b/i; // their own rash: the dermatologist page, never a product page
const ROMAN = /\b(kya|kyu+n?|kyon|hai|hain|mein|main|mujhe|mera|meri|mere|kaise|kese|karun|karein|karna|nahi|aur|se|ka|ki|ke|ko|hota|hoti|chahiye|raha|rahi|wala|liye)\b/gi;
const isRoman = text => (String(text).match(ROMAN) || []).length >= 2;
/** The entry as this question should hear it: in Roman Urdu when they wrote it, the reason too when asked why, and the
 *  source only when asked why or for evidence (QK, 31 Dec 2026). */
const heard = (e, text) => {
  const roman = !!e.roman && isRoman(text), quiet = !EVIDENCE.test(text), why = REASON.test(text) && e.more && e.ref;
  return { ...e, a: `${roman ? e.roman : e.a}${why && !roman ? ` ${e.more}` : ''}`, quiet };
};
// Signs that belong to one answer whatever else is asked (31 Dec 2026): sudden or patchy hair loss goes to a dermatologist
// (js/hair.js FLAGS), a retinoid while pregnant or trying is left out (js/skinactives.js), whatever page the rest fits.
const PINNED = [
  ['hair:see-doctor', /\b(hair|baal|scalp|sar|sir)\b.{0,60}\b(handfuls?|clumps?|guch+\w*|eyebrows?|eyelashes|bhanw\w*|bald (patch|spot)\w*|ganja?)\b|\b(handfuls?|clumps?|achanak|bald (patch|spot)\w*)\b.{0,40}\b(hair|baal|ganja?)\b|\b(irregular|be-?qaida)\b.{0,60}\b(hair on my (chin|face)|chin hair|facial hair|chehre par baal)\b/i],
  ['skin:retinol-pregnancy', /\b(retinol|retinal|retinoids?|retinoic|tretinoin|adapalene|differin)\b(?=.*\b(pregnan\w*|trying (for|to conceive)|conceiv\w*|breast ?feed\w*|nursing|hamla|hamal|doodh pila\w*)\b)|\b(pregnan\w*|trying (for|to conceive)|conceiv\w*|breast ?feed\w*|nursing|hamla|hamal|doodh pila\w*)\b(?=.*\b(retinol|retinal|retinoids?|retinoic|tretinoin|adapalene|differin)\b)/i],
];
// An answer written for one group is only for a question that names it: "protein kitna lena chahiye" must never get the
// over-65 amount, or "most caffeine in a day" the pregnancy limit.
const GROUPS = [
  [/over-65/, /\b([6-8]\d|old(er)?|elderly|senior|age|umar|umr|buzurg|dad|father|mum|mother|walid\w*|abbu|ammi|da+da|da+di|na+na|na+ni|parents?)\b/i],
  [/teens|kids/, /\b(teen\w*|kids?|child\w*|son|daughter|boy|girl|school|young|under ?18|1[0-7]|bach\w*|bet[aiey]\w*)\b/i],
  [/^pregnancy:|pregnan|after-birth|breastfeed/, /pregn|hamla|hamal|baby|birth|breast ?feed|nursing|doodh pil|trimester|conceiv|bump|c-?section|caesar|deliver|midwife|post ?(partum|natal)|due date|due kab|pelvic|new mum|bach|zachgi|newborn|weeks gone/i],
  [/^menopause:/, /menopau|hot flush|hot flash|\bchange\b|hrt|perimeno|\b(4|5|6)\d\b|fort(y|ies)|fift(y|ies)|bleed|brain fog|garmi ke daur|dryness|haiz band|period.{0,20}(band|stopp|khatam)/i],
  [/ramadan/, /ramad|ramaz|ramz|roz[aey]|rozay|roze|fast(ing|ed|s)?\b|iftar|aftar|sehri|suhoor|sahur|tarawee?h|maghrib|zuhr|eid/i],
];
const forThem = (e, text) => !e.ref || GROUPS.every(([id, says]) => !id.test(e.id) || says.test(text));
/** Score every entry for this question, best first. */
export function rank(text, { limit = 3 } = {}) {
  // Someone who says they are ill or dizzy hears the app's own "rest today, and see a doctor if it worries you", whatever else they ask.
  if (iAmUnwell(text)) return [{ e: { id: 'rec.ill', topic: 'recovery', keys: [], src: null, strength: 'none', a: kbAnswer('rec.ill', isRoman(text) ? 'roman' : 'en') }, s: 20 }];
  if (MY_CAUSE.test(text) || MY_RASH.test(text) || LOG_IT.test(text) || HEAVY.test(text) || PRICE.test(text) || WEATHER.test(text) || (LOW_DAY.test(text) && !EVIDENCE.test(text))) return [];
  const pin = PINNED.find(([, re]) => re.test(text)); if (pin && entry(pin[0])) return [{ e: heard(entry(pin[0]), text), s: 20 }];
  if (OF_ME.test(text) && !ASKING.test(text)) return []; // "my periods are really heavy" tells us something: the care replies answer it
  IX ||= index(KNOWLEDGE);
  const by = phraseRank(text), near = find(IX, text, 12), app = retrieve(text, { limit: 1 })[0]?.s || 0;
  // An app page that clearly fits wins over a loose match, and over a good one when they ask where or how to use something.
  const clear = USE.test(text) ? (app >= 5 ? 2 : CLEAR) : app >= 12 ? SURE : app >= 9 ? 0.52 : CLEAR;
  if (NOT_ON_FILE.test(text) && !(near[0]?.s >= 0.8)) return [{ e: { id: 'no-evidence', topic: 'none', keys: [], src: null, strength: 'none', a: NO_EVIDENCE[isRoman(text) ? 'roman' : 'en'] }, s: 9 }];
  const own = app >= 20 || app >= 4 && /\bin the app\b/i.test(text) && !EVIDENCE.test(text) || app >= 5 && (APPS_OWN.test(text) || USE.test(text)) && (app >= 8 || !EVIDENCE.test(text)); if (own) for (const e of [...by.keys()]) if (e.ref || app >= 30) by.delete(e);
  // The written answers list a dozen ways of asking, so small hits add up: the second matcher has to agree at least a little.
  for (const [e, s] of by) if (e.ref && s > 8.5 && !(near.find(x => x.e === e)?.s >= 0.33)) by.set(e, 8.5);
  for (const { e, s, cover, odd, lone } of near) {
    if (own && e.ref) continue;
    if (cover < (odd ? 0.4 : 0.3)) continue; // most of the question is about something this answer never mentions
    const p = by.get(e) || 0, v = (s >= clear && !lone ? Math.max(9, 9 * s / SURE) : Math.min(8.9, 9 * s / SURE)) + 0.12 * Math.min(p, 12) * (s >= clear && !lone ? 1 : 0);
    if (v >= 5.5 && v > p) by.set(e, v);
  }
  // A word no answer knows ("astrology") and only a loose match for the rest: say nothing here, never the nearest page.
  if ((!near.length || near[0].odd) && Math.max(0, ...by.values()) < 8) return [];
  for (const e of [...by.keys()]) if (!forThem(e, text)) by.delete(e);
  return [...by].map(([e, s]) => ({ e: heard(e, text), s })).sort((a, b) => b.s - a.s).slice(0, limit);
}
/** The one best entry, or null when nothing in the app's rules answers it. */
export function best(text) { const r = rank(text, { limit: 1 }); return r[0]?.e || null; }

const STRENGTH = { strong: 'Strong evidence.', moderate: 'Moderate evidence.', limited: 'Limited evidence.', none: '' };
/** Muhammad's short answer with its source. */
export function answerText(e) { return e.src && !e.quiet ? `${e.a}\nSource: ${e.src}. ${STRENGTH[e.strength] || ''}`.trim() : e.a; }
/** What a client may never see: how the app works inside (QK, 2026-12-03). */
export const LEAKS = /js\/|docs\/|\.md\b|\bShred (rule|spec)|provisional|kcal per kg|threshold|algorithm|the app starts|scoring weight/i;
export const NO_EVIDENCE = {
  en: 'I don\'t have evidence on file for that, so I won\'t guess. QK can look into it.',
  roman: 'Is ke bare mein mere paas koi evidence nahi hai, is liye andaza nahi lagaunga. QK dekh lenge.',
};

/** For the online model: the most relevant entries as grounding text, each with its source to cite. */
export function grounding(text, limit = 4) {
  const r = rank(text, { limit });
  return r.length ? r.map(({ e }) => `- ${e.a}${e.more ? ' ' + e.more : ''} [Source: ${e.src || 'coaching practice'}. Evidence: ${e.strength}]`).join('\n') : '';
}
