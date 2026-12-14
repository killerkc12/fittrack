// Seeds (or re-seeds) the workout plan. Safe to re-run: it replaces the plan
// but keeps logged sessions and sets (their plannedExerciseId is set to null
// if an exercise is removed; exerciseName is kept on every set).
import { PrismaClient } from '@prisma/client';
import { plan } from './plan.js';

const prisma = new PrismaClient();

async function main() {
  for (const day of plan) {
    const saved = await prisma.workoutDay.upsert({
      where: { order: day.order },
      update: { name: day.name, kind: day.kind },
      create: { order: day.order, name: day.name, kind: day.kind },
    });

    await prisma.plannedExercise.deleteMany({ where: { dayId: saved.id } });
    if (day.exercises.length) {
      await prisma.plannedExercise.createMany({
        data: day.exercises.map((ex, i) => ({
          dayId: saved.id,
          order: i + 1,
          name: ex.name,
          sets: ex.sets,
          reps: ex.reps,
          rest: ex.rest ?? null,
          notes: ex.notes ?? null,
          howTo: ex.howTo?.join('\n') ?? null,
          formCheck: ex.formCheck?.join('\n') ?? null,
          isWarmup: Boolean(ex.isWarmup),
        })),
      });
    }
  }

  await prisma.appState.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, nextDayOrder: 1 },
  });

  console.log(`Seeded ${plan.length} workout days.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
