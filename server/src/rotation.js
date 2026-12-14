// The rotation: AppState.nextDayOrder points at the workout to do next.
// - Finishing a workout (or acknowledging a rest day) advances it by one, wrapping 7 → 1.
// - Skipping records a SKIPPED session and leaves it alone, so the same workout comes back.
import { prisma } from './db.js';
import { todayISO, toDbDate } from './dates.js';

async function dayCount(tx = prisma) {
  return tx.workoutDay.count();
}

export async function getState(tx = prisma) {
  return tx.appState.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, nextDayOrder: 1 },
  });
}

export async function getNextDay(tx = prisma) {
  const state = await getState(tx);
  const day = await tx.workoutDay.findUnique({
    where: { order: state.nextDayOrder },
    include: { exercises: { orderBy: { order: 'asc' } } },
  });
  if (!day) throw new Error('No workout plan found. Run `npm run db:seed`.');
  return day;
}

async function advance(tx) {
  const state = await getState(tx);
  const total = await dayCount(tx);
  const next = (state.nextDayOrder % total) + 1;
  await tx.appState.update({ where: { id: 1 }, data: { nextDayOrder: next } });
  return next;
}

/** Start today's workout: creates (or reuses) today's DONE session for the next day and advances. */
export async function startToday() {
  return prisma.$transaction(async (tx) => {
    const day = await getNextDay(tx);
    const date = toDbDate(todayISO());

    const existing = await tx.session.findFirst({
      where: { date, dayId: day.id, status: 'DONE' },
    });
    if (existing) return existing;

    const session = await tx.session.create({
      data: { date, dayId: day.id, status: day.kind === 'REST' ? 'REST' : 'DONE' },
    });
    await advance(tx);
    return session;
  });
}

/** Skip today: record it and keep the pointer, so the same workout comes tomorrow. */
export async function skipToday(notes) {
  return prisma.$transaction(async (tx) => {
    const day = await getNextDay(tx);
    if (day.kind === 'REST') {
      // Nothing to skip on a rest day; treat it as rested.
      const session = await tx.session.create({
        data: { date: toDbDate(todayISO()), dayId: day.id, status: 'REST', notes },
      });
      await advance(tx);
      return session;
    }
    return tx.session.create({
      data: { date: toDbDate(todayISO()), dayId: day.id, status: 'SKIPPED', notes },
    });
  });
}

/** Manually point the rotation at a given day (e.g. you did legs out of order). */
export async function setNextDay(order) {
  const exists = await prisma.workoutDay.findUnique({ where: { order } });
  if (!exists) throw Object.assign(new Error('No such day'), { status: 404 });
  return prisma.appState.update({ where: { id: 1 }, data: { nextDayOrder: order } });
}
