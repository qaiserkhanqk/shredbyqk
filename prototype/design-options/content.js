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
