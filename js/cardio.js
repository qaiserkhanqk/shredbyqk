// Cardio after the weights (QK, 2026-12-04): pick the machine and the minutes, tap Done, see about how many
// calories that was. Pure; tested by tests/cardio.test.mjs.
//
// Calories: MET × body weight (kg) × hours, the standard estimate (Compendium of Physical Activities, Ainsworth
// et al. 2011; https://pacompendium.com). MET values are for a moderate, "can talk but not sing" pace, which is
// what QK asks for here. An estimate for the average person, not a measurement: shown as "about".
// Rower (QK, 2026-12-12): 7.0 → 5.0, the 2024 Adult Compendium's steady value, code 02071 "Rowing, stationary
// ergometer, general, <100 watts, moderate effort" (pacompendium.com/conditioning-exercise, read 12 Dec 2026).
// 7.0 sat next to the vigorous codes (02070 7.3, 02072 7.5), too high for a "can talk" pace.
// Air bike: the Compendium has no arms-and-legs air bike entry (only 02119, Airdyne arms only, 4.3), so 7.0 is the
// app's own figure. It carries `estimate: true` and a `note` that the picker shows under the calories.
export const MACHINES = Object.freeze([
  { id: 'treadmill', name: 'Treadmill', how: 'Incline walk, 3–6% grade', met: 5.3 },  // walking 3.5 mph, 1–5% grade
  { id: 'bike', name: 'Bike', how: 'Steady pedalling, moderate resistance', met: 6.8 }, // stationary cycling, moderate
  { id: 'airbike', name: 'Air bike', how: 'Steady arms and legs, not sprints', met: 7.0, estimate: true, // no Compendium code
    note: 'Rough estimate: there is no published figure for air bikes.' },
  { id: 'rower', name: 'Rower', how: 'Long, smooth strokes', met: 5.0, code: '02071' },  // 2024 Compendium 02071, <100 W, moderate
  { id: 'elliptical', name: 'Cross-trainer', how: 'Steady, upright', met: 5.0 },        // elliptical, moderate
  { id: 'stairs', name: 'Stair climber', how: 'Slow steps, light hands on the rails', met: 9.0 },
]);
export const MINUTES = Object.freeze([10, 15, 20, 25, 30]);
export const byId = id => MACHINES.find(m => m.id === id) || MACHINES[0];

/** About how many calories: MET × kg × hours, rounded to 5. Null without a body weight. */
export function kcal(machineId, minutes, kg) {
  if (!(kg > 0) || !(minutes > 0)) return null;
  return Math.round((byId(machineId).met * kg * minutes / 60) / 5) * 5;
}

/** A cardio finisher (the "Easy Cardio · N min" items), shown with the machine picker instead of a timer. */
export const isCardio = (id, item) => /^cardio\d+$/.test(id) || !!item?.cardio;

/** Planned minutes from the item ("Easy Cardio · 20 min" holds 1200 s). */
export const plannedMinutes = item => Math.round((item?.hold || 1200) / 60);
