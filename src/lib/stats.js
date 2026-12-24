// Small summaries for the Today header, personal bests and the Progress overview. Pure functions
// over the same sessions/sets rows the rest of the app uses.
import { addDays, startOfWeek } from './fit.js';
import { groupOf } from './library.js';

const workedOn = (sessions, sets) => {
  const ids = new Set(sets.map((s) => s.sessionId));
  const days = new Map();
  for (const s of sessions) {
    if (s.status === 'DONE' && ids.has(s.id)) days.set(s.date, 'work');
    else if (s.status === 'REST' && !days.has(s.date)) days.set(s.date, 'rest');
    else if (s.status === 'SKIPPED' && !days.has(s.date)) days.set(s.date, 'skip');
  }
  return days;
};

/**
 * Days in a row you followed the plan (trained, or took the planned rest day), ending today, or
 * yesterday if today isn't done yet. A skipped or empty day ends the streak.
 */
export function dayStreak(sessions, sets, today) {
  const days = workedOn(sessions, sets);
  const ok = (d) => days.get(d) === 'work' || days.get(d) === 'rest';
  let d = ok(today) ? today : addDays(today, -1);
  let n = 0;
  while (ok(d) && n < 3660) { n++; d = addDays(d, -1); }
  return n;
}

/** This week (Monday to today): workouts, working sets and kilograms lifted. */
export function weekTotals(sessions, sets, today) {
  const from = startOfWeek(today);
  const mine = sets.filter((s) => s.date >= from && s.date <= today);
  const workouts = new Set(sessions.filter((s) => s.status === 'DONE' && s.date >= from && s.date <= today && mine.some((x) => x.sessionId === s.id)).map((s) => s.id));
  return {
    workouts: workouts.size,
    sets: mine.length,
    volumeKg: Math.round(mine.reduce((a, s) => a + (Number(s.weightKg) || 0) * (Number(s.reps) || 0), 0)),
  };
}

/** Heaviest weight ever lifted on an exercise, leaving out one session (the one in progress). 0 if never. */
export function bestBefore(sets, name, sessionId) {
  let best = 0;
  for (const s of sets) if (s.exerciseName === name && s.sessionId !== sessionId) best = Math.max(best, Number(s.weightKg) || 0);
  return best;
}

/** Is this just-logged set a new heaviest weight for the exercise (and not the very first time)? */
export function isNewBest(sets, set) {
  const before = bestBefore(sets.filter((s) => s.id !== set.id), set.exerciseName, set.sessionId);
  const earlierToday = sets.filter((s) => s.id !== set.id && s.sessionId === set.sessionId && s.exerciseName === set.exerciseName)
    .reduce((a, s) => Math.max(a, Number(s.weightKg) || 0), 0);
  return before > 0 && set.weightKg > before && set.weightKg > earlierToday;
}

/**
 * A calendar of the last `weeks` weeks (Monday first), each day with what happened and how hard:
 * level 0 (nothing) to 4 (one of your biggest days by kilograms lifted).
 */
export function heatmap(sessions, sets, today, weeks = 12) {
  const days = workedOn(sessions, sets);
  const volume = new Map();
  for (const s of sets) volume.set(s.date, (volume.get(s.date) || 0) + (Number(s.weightKg) || 0) * (Number(s.reps) || 0));
  const top = Math.max(1, ...volume.values());
  const start = addDays(startOfWeek(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, w * 7 + i);
      const kind = date > today ? 'future' : days.get(date) || 'none';
      const v = volume.get(date) || 0;
      const level = kind === 'work' ? Math.max(1, Math.ceil((v / top) * 4)) : 0;
      return { date, kind, level, volumeKg: Math.round(v) };
    }));
}

/** Working sets per muscle group this week and last week (warm-ups and cardio left out). */
export function setsByGroup(sets, today) {
  const thisFrom = startOfWeek(today);
  const lastFrom = addDays(thisFrom, -7);
  const out = new Map();
  for (const s of sets) {
    if (s.date < lastFrom || s.date > today) continue;
    const g = groupOf(s.exerciseName);
    if (g === 'Warm-up' || g === 'Cardio') continue;
    const row = out.get(g) || { group: g, thisWeek: 0, lastWeek: 0 };
    if (s.date >= thisFrom) row.thisWeek++; else row.lastWeek++;
    out.set(g, row);
  }
  return [...out.values()].sort((a, b) => b.thisWeek - a.thisWeek || b.lastWeek - a.lastWeek || a.group.localeCompare(b.group));
}
