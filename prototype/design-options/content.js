// Real Shred content for the five design prototypes (from the app's general-fitness scenario, week 12, and js/programs.js).
// Only the layout differs between directions; the words and numbers are the same in all five, so they compare fairly.
export const C = {
  name: 'Usman', initials: 'U', date: 'Wednesday 16 December',
  allah: { n: 14, ar: 'الْغَفَّارُ', name: 'Al-Ghaffar', meaning: 'The Perpetual Forgiver' },
  progress: { score: 75, areas: '3 of 4 areas', win: 'Your sleep was as regular as your usual nights', weekPts: 64 },
  readiness: { score: 72, line: 'Ready to train. Sleep and HRV are close to your normal.' },
  fitnessAge: { age: 29, real: 34 },
  workout: {
    programme: 'Gains Engine', week: 'Month 3 · week 3 of 4', day: 'Day C', focus: 'Squat · bench · hinge', mins: 52,
    items: [
      { name: 'Back squat', sets: 3, reps: '5', kg: 82.5, rest: '3 min', muscles: ['femurL', 'femurR', 'pelvis'], cue: 'Brace, sit between your heels, knees over toes.' },
      { name: 'Bench press', sets: 3, reps: '5', kg: 67.5, rest: '3 min', muscles: ['torso', 'humerusL', 'humerusR'], cue: 'Shoulder blades back, bar to lower chest.' },
      { name: 'Romanian deadlift', sets: 3, reps: '8', kg: 70, rest: '2 min', muscles: ['femurL', 'femurR', 'lumbar'], cue: 'Push hips back, soft knees, bar close.' },
      { name: 'Face pull', sets: 2, reps: '15', kg: 20, rest: '1 min', muscles: ['torso', 'humerusL', 'humerusR'], cue: 'Pull to your eyes, thumbs back.' },
    ],
    week: [['Mon', 'A', 1], ['Tue', '', 0], ['Wed', 'C', 2], ['Thu', '', 0], ['Fri', 'B', 0], ['Sat', '', 0], ['Sun', '', 0]],
  },
  food: {
    kcal: 2705, target: 2670, range: '2,350–3,060',
    macros: [['Protein', 132, 138, 'g'], ['Carbs', 242, 350, 'g'], ['Fat', 135, 80, 'g'], ['Fibre', 23, 37, 'g']],
    meals: [['Breakfast', 'Omelette (2 eggs)', 761], ['Lunch', 'Chicken biryani · 1½ plates', 1051], ['Snack', '—', 0], ['Dinner', 'Daal masoor · 3 katori', 893]],
    quick: ['Chai', 'Cold drink', 'Raita', '1 roti', 'Mithai'], water: [1.25, 2.75], streak: 3,
    note: '35 kcal above today\'s target. That\'s fine: the weekly numbers count, not one day.',
  },
  board: {
    pts: 64, of: 100, week: 'week of 14 Dec · resets Monday',
    cats: [['Training', 20, 30], ['Food plan', 12, 20], ['Fitness Age', 10, 10], ['Sleep', 7, 10], ['Recovery', 6, 10], ['Stress & mind', 6, 10], ['Steps', 3, 10]],
    earn: [['Train 1 more day this week', 10], ['Eat to your plan on 2 more days', 8], ['Do the 10-second morning check on 2 more days', 9]],
    // Sample names: the real board shows the people in your coach's group.
    rows: [[1, 'Ayesha', 88], [2, 'Hamza', 81], [3, 'Zainab', 77], [4, 'Usman', 64, true], [5, 'Bilal', 58], [6, 'Omar', 51], [7, 'Sara', 47]],
    note: 'Points for showing up for your own plan. Points are not a measure of health.',
  },
};

// ---- Extra content for the interactive versions (16–17 Dec 2026). Histories are sample data and are labelled so on screen.
// The week, day by day: Gains Engine Days A, B, C from js/programs.js.
C.days = [
  { d: 'Mon', name: 'Day A', focus: 'Squat · bench · row', status: 'done', lines: ['Back squat 3×5 @ 80 kg', 'Bench press 3×5 @ 65 kg', 'Bent-over row 3×8 @ 55 kg', 'Plank 3×30 s'], note: 'Done · 49 min · all sets hit' },
  { d: 'Tue', name: 'Rest', focus: 'Walk and mobility', status: 'rest', lines: ['Walk 20–30 min', 'Hips and thoracic mobility, 10 min'], note: 'Rest day · 7,840 steps' },
  { d: 'Wed', name: 'Day C', focus: 'Squat · bench · hinge', status: 'today', lines: ['Back squat 3×5 @ 82.5 kg', 'Bench press 3×5 @ 67.5 kg', 'Romanian deadlift 3×8 @ 70 kg', 'Face pull 2×15 @ 20 kg'], note: 'Today · est. 52 min · +2.5 kg on squat and bench' },
  { d: 'Thu', name: 'Rest', focus: 'Walk and mobility', status: 'rest', lines: ['Walk 20–30 min', 'Easy stretching, 10 min'], note: 'Rest day' },
  { d: 'Fri', name: 'Day B', focus: 'Deadlift · press · pull', status: 'next', lines: ['Deadlift 2×5 @ 105 kg', 'Overhead press 3×5 @ 42.5 kg', 'Lat pulldown 3×10 @ 50 kg', 'Hanging leg raise 3×10'], note: 'Planned · est. 48 min' },
  { d: 'Sat', name: 'Rest', focus: 'Something you enjoy', status: 'rest', lines: ['A walk, a game, or a swim'], note: 'Rest day' },
  { d: 'Sun', name: 'Rest', focus: 'Rest and plan the week', status: 'rest', lines: ['Sleep in if you can', 'Check next week takes 1 minute'], note: 'Rest day' },
];
// Sample histories behind each helix step (oldest first).
C.trends = {
  'Fitness Age': { v: [32, 32, 31, 31, 30, 30, 29, 29], unit: ' yrs', lower: true, span: ['Oct', 'Dec'], src: 'From your fitness tests (last one 2 Dec).' },
  'Readiness': { v: [64, 70, 58, 75, 68, 71, 72], unit: '', span: ['Thu', 'Today'], src: 'From morning HRV, resting heart rate and sleep.' },
  'Progress · 7 days': { v: [52, 58, 61, 66, 63, 70, 72, 75], unit: '', span: ['8 wk ago', 'This wk'], src: 'Training, food, sleep and recovery against your plan.' },
  'Protein': { v: [118, 140, 126, 135, 102, 138, 132], unit: ' g', span: ['Thu', 'Today'], src: 'From your food log. Target 138 g (1.6 g per kg).' },
  'Sleep regularity': { v: [38, 22, 45, 18, 25, 20, 21], unit: ' min', lower: true, span: ['Thu', 'Today'], src: 'Minutes your sleep time was off your usual. Lower is steadier.' },
  'Training': { v: [2, 3, 3, 3, 2, 3, 3, 1], unit: '', span: ['8 wk ago', 'This wk'], src: 'Sessions per week. This week so far: 1 of 3.' },
  'Consistency': { v: [48, 55, 52, 61, 58, 66, 70, 64], unit: ' pts', span: ['8 wk ago', 'This wk'], src: 'Weekly points. This week is not finished yet.' },
};
// Where today's macros came from (estimated split per meal, adds up to the day's totals).
C.food.split = {
  Protein: [['Omelette', 28], ['Biryani', 52], ['Daal', 41], ['Other', 11]],
  Carbs: [['Omelette', 6], ['Biryani', 128], ['Daal', 86], ['Other', 22]],
  Fat: [['Omelette', 58], ['Biryani', 46], ['Daal', 24], ['Other', 7]],
  Fibre: [['Omelette', 1], ['Biryani', 6], ['Daal', 14], ['Other', 2]],
};
// Leaderboard points by day this week (sample, adds up to each person's total).
C.board.days = { Ayesha: [30, 31, 27], Hamza: [28, 27, 26], Zainab: [25, 28, 24], Usman: [22, 20, 22], Bilal: [20, 19, 19], Omar: [18, 16, 17], Sara: [15, 17, 15] };
