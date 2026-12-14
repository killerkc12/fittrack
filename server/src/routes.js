import { Router } from 'express';
import { z } from 'zod';
import { prisma } from './db.js';
import { fromDbDate, toDbDate, todayISO } from './dates.js';
import { getNextDay, getState, setNextDay, skipToday, startToday } from './rotation.js';
import { exerciseHistory, weeklyReport } from './reports.js';
import { pushEnabled, saveSubscription, sendMorningReminder } from './push.js';

export const api = Router();

// Wrap async handlers so errors reach the error middleware.
const h = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const serializeSet = (s) => ({
  id: s.id,
  sessionId: s.sessionId,
  plannedExerciseId: s.plannedExerciseId,
  exerciseName: s.exerciseName,
  setNumber: s.setNumber,
  weightKg: Number(s.weightKg),
  reps: s.reps,
  notes: s.notes,
});

const serializeSession = (s) => ({
  id: s.id,
  date: fromDbDate(s.date),
  status: s.status,
  notes: s.notes,
  day: s.day ? { id: s.day.id, order: s.day.order, name: s.day.name, kind: s.day.kind } : undefined,
  sets: s.setLogs?.map(serializeSet),
});

/** Last logged sets for each exercise name (from the most recent session that had it). */
async function lastSetsFor(names) {
  const result = {};
  await Promise.all(
    names.map(async (name) => {
      const last = await prisma.setLog.findFirst({
        where: { exerciseName: name },
        orderBy: [{ session: { date: 'desc' } }, { createdAt: 'desc' }],
        select: { sessionId: true },
      });
      if (!last) return;
      const sets = await prisma.setLog.findMany({
        where: { exerciseName: name, sessionId: last.sessionId },
        orderBy: { setNumber: 'asc' },
      });
      result[name] = sets.map(serializeSet);
    }),
  );
  return result;
}

// ---- Today / rotation ----------------------------------------------------

api.get('/today', h(async (_req, res) => {
  const date = todayISO();
  const todaySessions = await prisma.session.findMany({
    where: { date: toDbDate(date) },
    include: { day: true },
    orderBy: { createdAt: 'desc' },
  });
  const active = todaySessions.find((s) => s.status === 'DONE');

  // If a workout was started today, keep showing that one (the pointer has already moved on).
  const day = active
    ? await prisma.workoutDay.findUnique({
        where: { id: active.dayId },
        include: { exercises: { orderBy: { order: 'asc' } } },
      })
    : await getNextDay();

  const lastSets = await lastSetsFor(day.exercises.map((e) => e.name));

  res.json({
    date,
    day: { id: day.id, order: day.order, name: day.name, kind: day.kind },
    exercises: day.exercises.map((e) => ({ ...e, lastSets: lastSets[e.name] ?? [] })),
    activeSessionId: active?.id ?? null,
    skippedToday: todaySessions.some((s) => s.status === 'SKIPPED'),
  });
}));

api.post('/today/start', h(async (_req, res) => {
  const session = await startToday();
  res.status(201).json(serializeSession(session));
}));

api.post('/today/skip', h(async (req, res) => {
  const { notes } = z.object({ notes: z.string().max(500).optional() }).parse(req.body ?? {});
  const session = await skipToday(notes);
  res.status(201).json(serializeSession(session));
}));

api.get('/state', h(async (_req, res) => {
  res.json(await getState());
}));

api.put('/state/next', h(async (req, res) => {
  const { order } = z.object({ order: z.number().int().min(1) }).parse(req.body);
  res.json(await setNextDay(order));
}));

// ---- Plan ----------------------------------------------------------------

api.get('/days', h(async (_req, res) => {
  const days = await prisma.workoutDay.findMany({
    orderBy: { order: 'asc' },
    include: { exercises: { orderBy: { order: 'asc' } } },
  });
  res.json(days);
}));

// ---- Sessions and sets ---------------------------------------------------

api.get('/sessions', h(async (req, res) => {
  const q = z.object({ from: isoDate.optional(), to: isoDate.optional() }).parse(req.query);
  const sessions = await prisma.session.findMany({
    where: {
      date: {
        ...(q.from && { gte: toDbDate(q.from) }),
        ...(q.to && { lte: toDbDate(q.to) }),
      },
    },
    include: { day: true, setLogs: { orderBy: [{ exerciseName: 'asc' }, { setNumber: 'asc' }] } },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    take: 100,
  });
  res.json(sessions.map(serializeSession));
}));

api.get('/sessions/:id', h(async (req, res) => {
  const id = z.coerce.number().int().parse(req.params.id);
  const session = await prisma.session.findUnique({
    where: { id },
    include: { day: true, setLogs: { orderBy: [{ createdAt: 'asc' }] } },
  });
  if (!session) return res.status(404).json({ error: 'Session not found' });
  res.json(serializeSession(session));
}));

const newSet = z.object({
  exerciseName: z.string().min(1).max(120),
  plannedExerciseId: z.number().int().nullable().optional(),
  weightKg: z.number().min(0).max(1000),
  reps: z.number().int().min(0).max(1000),
  notes: z.string().max(500).optional(),
});

api.post('/sessions/:id/sets', h(async (req, res) => {
  const sessionId = z.coerce.number().int().parse(req.params.id);
  const body = newSet.parse(req.body);
  const count = await prisma.setLog.count({ where: { sessionId, exerciseName: body.exerciseName } });
  const set = await prisma.setLog.create({
    data: { ...body, sessionId, setNumber: count + 1 },
  });
  res.status(201).json(serializeSet(set));
}));

api.delete('/sets/:id', h(async (req, res) => {
  const id = z.coerce.number().int().parse(req.params.id);
  await prisma.setLog.delete({ where: { id } });
  res.status(204).end();
}));

// ---- Progress and reports ------------------------------------------------

api.get('/exercises', h(async (_req, res) => {
  const rows = await prisma.setLog.groupBy({ by: ['exerciseName'], _count: true, orderBy: { exerciseName: 'asc' } });
  res.json(rows.map((r) => ({ name: r.exerciseName, sets: r._count })));
}));

api.get('/exercises/history', h(async (req, res) => {
  const { name } = z.object({ name: z.string().min(1) }).parse(req.query);
  res.json(await exerciseHistory(name));
}));

api.get('/reports/weekly', h(async (req, res) => {
  const { start } = z.object({ start: isoDate.optional() }).parse(req.query);
  res.json(await weeklyReport(start));
}));

// ---- Push ----------------------------------------------------------------

api.get('/push/public-key', (_req, res) => {
  res.json({ enabled: pushEnabled, publicKey: process.env.VAPID_PUBLIC_KEY || null });
});

api.post('/push/subscribe', h(async (req, res) => {
  const sub = z
    .object({ endpoint: z.string().url(), keys: z.object({ p256dh: z.string(), auth: z.string() }) })
    .parse(req.body);
  await saveSubscription(sub);
  res.status(201).json({ ok: true });
}));

api.post('/push/test', h(async (_req, res) => {
  res.json(await sendMorningReminder());
}));
