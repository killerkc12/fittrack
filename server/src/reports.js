import { prisma } from './db.js';
import { addDays, fromDbDate, startOfWeek, toDbDate, todayISO } from './dates.js';

const num = (d) => Number(d);

/** Best set = highest weight; ties broken by reps. Estimated 1RM uses Epley. */
function bestSet(sets) {
  return sets.reduce((best, s) => {
    const w = num(s.weightKg);
    if (!best || w > best.weightKg || (w === best.weightKg && s.reps > best.reps)) {
      return { weightKg: w, reps: s.reps };
    }
    return best;
  }, null);
}

const e1rm = ({ weightKg, reps }) => (weightKg > 0 ? Math.round(weightKg * (1 + reps / 30) * 10) / 10 : 0);

/** Per-session history for one exercise, for progress charts. */
export async function exerciseHistory(name) {
  const sets = await prisma.setLog.findMany({
    where: { exerciseName: name },
    include: { session: true },
    orderBy: [{ session: { date: 'asc' } }, { setNumber: 'asc' }],
  });

  const bySession = new Map();
  for (const s of sets) {
    const key = s.sessionId;
    if (!bySession.has(key)) bySession.set(key, { date: fromDbDate(s.session.date), sets: [] });
    bySession.get(key).sets.push(s);
  }

  return [...bySession.values()].map(({ date, sets }) => {
    const best = bestSet(sets);
    return {
      date,
      sets: sets.length,
      totalReps: sets.reduce((a, s) => a + s.reps, 0),
      volumeKg: sets.reduce((a, s) => a + num(s.weightKg) * s.reps, 0),
      best,
      e1rm: e1rm(best),
    };
  });
}

/** Weekly summary, Monday–Sunday. `start` defaults to this week's Monday. */
export async function weeklyReport(start = startOfWeek(todayISO())) {
  const end = addDays(start, 6);
  const prevStart = addDays(start, -7);

  const [sessions, prevSets] = await Promise.all([
    prisma.session.findMany({
      where: { date: { gte: toDbDate(start), lte: toDbDate(end) } },
      include: { day: true, setLogs: true },
      orderBy: { date: 'asc' },
    }),
    prisma.setLog.findMany({
      where: { session: { date: { gte: toDbDate(prevStart), lt: toDbDate(start) } } },
    }),
  ]);

  const thisSets = sessions.flatMap((s) => s.setLogs);

  // Best set per exercise this week vs last week, plus all-time PR check.
  const exerciseNames = [...new Set(thisSets.map((s) => s.exerciseName))];
  const exercises = await Promise.all(
    exerciseNames.map(async (name) => {
      const mine = thisSets.filter((s) => s.exerciseName === name);
      const prev = prevSets.filter((s) => s.exerciseName === name);
      const before = await prisma.setLog.aggregate({
        where: { exerciseName: name, session: { date: { lt: toDbDate(start) } } },
        _max: { weightKg: true },
      });
      const best = bestSet(mine);
      const prevBest = prev.length ? bestSet(prev) : null;
      const priorMax = before._max.weightKg == null ? null : num(before._max.weightKg);
      return {
        name,
        sets: mine.length,
        volumeKg: mine.reduce((a, s) => a + num(s.weightKg) * s.reps, 0),
        best,
        previousBest: prevBest,
        isPersonalBest: best.weightKg > 0 && (priorMax == null || best.weightKg > priorMax),
      };
    }),
  );

  return {
    start,
    end,
    workoutsDone: sessions.filter((s) => s.status === 'DONE').length,
    skipped: sessions
      .filter((s) => s.status === 'SKIPPED')
      .map((s) => ({ date: fromDbDate(s.date), day: s.day.name, notes: s.notes })),
    totalSets: thisSets.length,
    totalVolumeKg: thisSets.reduce((a, s) => a + num(s.weightKg) * s.reps, 0),
    sessions: sessions.map((s) => ({
      id: s.id,
      date: fromDbDate(s.date),
      day: s.day.name,
      status: s.status,
      sets: s.setLogs.length,
      volumeKg: s.setLogs.reduce((a, x) => a + num(x.weightKg) * x.reps, 0),
    })),
    exercises: exercises.sort((a, b) => b.volumeKg - a.volumeKg),
  };
}
