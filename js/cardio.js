// Cardio after the weights (QK, 2026-12-04): pick the machine and the minutes, tap Done, see about how many
// calories that was. Pure; tested by tests/cardio.test.mjs.
//
// Calories: MET × body weight (kg) × hours, the standard estimate (Compendium of Physical Activities, Ainsworth
// et al. 2011; https://pacompendium.com). MET values are for a moderate, "can talk but not sing" pace, which is
// what QK asks for here. An estimate for the average person, not a measurement: shown as "about".
export const MACHINES = Object.freeze([
  { id: 'treadmill', name: 'Treadmill', how: 'Incline walk, 3–6% grade', met: 5.3 },  // walking 3.5 mph, 1–5% grade
  { id: 'bike', name: 'Bike', how: 'Steady pedalling, moderate resistance', met: 6.8 }, // stationary cycling, moderate
  { id: 'airbike', name: 'Air bike', how: 'Steady arms and legs, not sprints', met: 7.0 },
  { id: 'rower', name: 'Rower', how: 'Long, smooth strokes', met: 7.0 },                 // stationary rowing, moderate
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
