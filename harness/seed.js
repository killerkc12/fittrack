// Six weeks of sample workouts following the starting plan, with slowly rising weights.
import { DEFAULT_PLAN, addDays, todayISO } from '../src/lib/fit.js';

export function seed() {
  const today = todayISO();
  const sessions = [], sets = [], weights = [];
  let order = 1, k = 0;
  const params = new URLSearchParams(location.search);
  const started = params.get('started') !== '0';
  for (let back = 42; back >= 1; back--) {
    const date = addDays(today, -back);
    const day = DEFAULT_PLAN.find((d) => d.order === order);
    if (back % 9 === 4) continue; // a missed day now and then
    const id = `s${k++}`;
    if (day.kind === 'REST') sessions.push({ id, userId: 'u1', date, dayOrder: order, status: 'REST', createdAt: Date.parse(date) });
    else {
      sessions.push({ id, userId: 'u1', date, dayOrder: order, status: 'DONE', createdAt: Date.parse(date) + 18 * 3600e3 });
      const progress = Math.floor((42 - back) / 7);
      day.exercises.filter((e) => !e.isWarmup).forEach((ex, i) => {
        const base = [40, 20, 15, 25, 12, 30][i % 6] + progress * 2.5;
        for (let s = 1; s <= 3; s++) sets.push({ id: `x${k}-${i}-${s}`, userId: 'u1', sessionId: id, date, exerciseName: ex.name, setNumber: s, weightKg: base, reps: 10 - s + (back % 3), createdAt: Date.parse(date) + 18 * 3600e3 + (i * 3 + s) * 120e3 });
      });
    }
    if (back % 4 === 0) weights.push({ id: `w${back}`, userId: 'u1', date, kg: 78 - (42 - back) * 0.06 });
    order = order % 7 + 1;
  }
  if (started) {
    const day = DEFAULT_PLAN.find((d) => d.order === order && d.kind !== 'REST') || DEFAULT_PLAN.find((d) => d.kind === 'WORKOUT');
    order = day.order;
    const id = 'today';
    sessions.push({ id, userId: 'u1', date: today, dayOrder: order, status: 'DONE', createdAt: Date.now() - 25 * 60e3 });
    const first = day.exercises.filter((e) => !e.isWarmup)[0];
    for (let s = 1; s <= 2; s++) sets.push({ id: `t${s}`, userId: 'u1', sessionId: id, date: today, exerciseName: first.name, setNumber: s, weightKg: 57.5, reps: 9, createdAt: Date.now() - (20 - s * 5) * 60e3 });
    order = order % 7 + 1;
  }
  return {
    fitSessions: sessions, fitSets: sets, fitWeights: weights, fitExercises: [],
    fitState: [{ id: 'u1', userId: 'u1', nextDayOrder: order, tourSeen: true }],
  };
}
