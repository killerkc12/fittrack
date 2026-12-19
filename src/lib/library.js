// The exercise library: every exercise in the plan (with its how-to and form check), a few more
// per muscle group to swap in, and the user's own.
import { DEFAULT_PLAN } from './fit.js';

export const GROUPS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Core', 'Cardio', 'Warm-up'];

/** Muscle group of a plan exercise, from its name. */
export function groupOf(name) {
  const n = name.toLowerCase();
  if (n.startsWith('warm-up')) return 'Warm-up';
  if (/curl/.test(n) && !/leg curl/.test(n)) return 'Biceps';
  if (/tricep|close-grip|pushdown|skull|dip/.test(n)) return 'Triceps';
  if (/bench|incline|fly|pec deck|push-up|chest/.test(n) && !/reverse pec/.test(n)) return 'Chest';
  if (/squat|lunge|leg|calf|romanian|hip thrust|glute/.test(n)) return 'Legs';
  if (/pull-up|chin-up|row|pulldown|deadlift|back/.test(n)) return 'Back';
  if (/overhead press|lateral|face pull|reverse pec|shrug|arnold|front raise|shoulder/.test(n)) return 'Shoulders';
  if (/crunch|plank|knee raise|twist|dead bug|core|ab/.test(n)) return 'Core';
  if (/cycl|treadmill|walk|run|row(ing)? machine|rope|stair|cardio/.test(n)) return 'Cardio';
  return 'Other';
}

/** More exercises to swap in, with one cue each. */
const EXTRA = [
  ['Chest', 'Push-ups', 'Body in a straight line, chest to just above the floor.'],
  ['Chest', 'Dumbbell bench press', 'Lower the dumbbells to chest level, press up and slightly in.'],
  ['Chest', 'Decline bench press', 'Lower to the lower chest; keep shoulder blades pinched.'],
  ['Back', 'Deadlift', 'Bar over mid-foot, flat back, push the floor away; stand tall, don\'t lean back.'],
  ['Back', 'Single-arm dumbbell row', 'Pull the dumbbell to your hip, not your chest; keep the back flat.'],
  ['Back', 'Chin-ups', 'Palms facing you, pull your chest to the bar, lower all the way.'],
  ['Shoulders', 'Arnold press', 'Start palms facing you, rotate out as you press overhead.'],
  ['Shoulders', 'Dumbbell front raise', 'Raise to shoulder height with a slight bend in the elbows; no swinging.'],
  ['Shoulders', 'Seated dumbbell press', 'Back against the pad, press without arching your lower back.'],
  ['Biceps', 'Preacher curl', 'Upper arm flat on the pad; lower slowly to almost straight.'],
  ['Biceps', 'Incline dumbbell curl', 'Arms hang behind you; curl without moving the elbows forward.'],
  ['Biceps', 'Cable curl', 'Elbows pinned to your sides; squeeze at the top.'],
  ['Triceps', 'Skull crushers', 'Lower the bar to your forehead with elbows pointing up; press back.'],
  ['Triceps', 'Bench dips', 'Hands behind you on a bench, lower until upper arms are level.'],
  ['Triceps', 'Single-arm cable extension', 'Elbow fixed by your side; straighten the arm fully.'],
  ['Legs', 'Goblet squat', 'Hold a dumbbell at your chest, sit between your knees, chest up.'],
  ['Legs', 'Bulgarian split squat', 'Back foot on a bench, front knee tracks over toes; go down straight.'],
  ['Legs', 'Walking lunges', 'Long steps, back knee just above the floor, torso upright.'],
  ['Legs', 'Hip thrust', 'Upper back on a bench, drive through heels, squeeze glutes at the top.'],
  ['Core', 'Dead bug', 'Lower back pressed to the floor while you lower opposite arm and leg.'],
  ['Core', 'Side plank', 'Body in a straight line from head to feet; hips don\'t sag.'],
  ['Core', 'Russian twist', 'Lean back slightly, rotate from the torso, not just the arms.'],
  ['Cardio', 'Rowing machine', 'Legs, then body, then arms; reverse on the way back.'],
  ['Cardio', 'Skipping rope', 'Small hops on the balls of your feet; turn the rope from the wrists.'],
  ['Cardio', 'Stair climber', 'Stand tall, don\'t lean on the rails.'],
];

/** The whole library: plan exercises first in each group, then extras, then the user's own. */
export function buildLibrary(custom = [], plan = DEFAULT_PLAN) {
  const seen = new Set();
  const out = [];
  for (const day of plan) {
    for (const ex of day.exercises) {
      if (seen.has(ex.name)) continue;
      seen.add(ex.name);
      out.push({ name: ex.name, group: groupOf(ex.name), source: 'plan', day: day.name, howTo: ex.howTo, formCheck: ex.formCheck, note: ex.notes });
    }
  }
  // Exercises in the starting plan that were swapped out keep their how-to in the library.
  for (const day of DEFAULT_PLAN) {
    for (const ex of day.exercises) {
      if (seen.has(ex.name)) continue;
      seen.add(ex.name);
      out.push({ name: ex.name, group: groupOf(ex.name), source: 'library', howTo: ex.howTo, formCheck: ex.formCheck, note: ex.notes });
    }
  }
  for (const [group, name, cue] of EXTRA) {
    if (seen.has(name)) continue;
    seen.add(name);
    out.push({ name, group, source: 'library', note: cue });
  }
  for (const c of custom) {
    if (seen.has(c.name)) continue;
    seen.add(c.name);
    out.push({ id: c.id, name: c.name, group: c.group || 'Other', source: 'mine', note: c.note ?? null });
  }
  return out;
}
