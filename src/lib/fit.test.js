import { describe, expect, it } from 'vitest';
import {
  PLAN, addDays, advance, bestSet, dateOrder, e1rm, exerciseHistory, exerciseList, lastSetsFor, nextSetNumber,
  parseSheetLog, planSkip, planStart, sessionsWithSets, sheetDate, startOfWeek, todayView, weeklyReport,
  weightChange, weightSeries,
} from './fit.js';
import { buildLibrary, groupOf } from './library.js';

const T = '2026-12-14'; // a Monday
let t = 0;
const sess = (over) => ({ id: `s${++t}`, date: T, dayOrder: 1, status: 'DONE', createdAt: t, ...over });
const set = (sessionId, date, exerciseName, weightKg, reps, setNumber = 1) =>
  ({ id: `x${++t}`, sessionId, date, exerciseName, weightKg, reps, setNumber, createdAt: t });

describe('plan and dates', () => {
  it('has the 7-day split with stable ids', () => {
    expect(PLAN.map((d) => d.name)).toEqual(['Chest & Triceps', 'Back & Biceps', 'Legs', 'Rest', 'Shoulders & Core', 'Cardio', 'Rest']);
    expect(PLAN[0].exercises[1]).toMatchObject({ id: '1-2', name: 'Flat barbell bench press', sets: '4' });
    expect(PLAN[0].exercises[1].howTo.split('\n').length).toBeGreaterThan(2);
  });
  it('wraps the rotation and works with weeks', () => {
    expect(advance(3)).toBe(4);
    expect(advance(7)).toBe(1);
    expect(startOfWeek('2026-12-20')).toBe('2026-12-14');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('rotation: start and skip', () => {
  it('starting creates today\'s session and moves the rotation on', () => {
    const r = planStart({ sessions: [], state: { nextDayOrder: 3 }, today: T });
    expect(r).toMatchObject({ created: true, nextDayOrder: 4, session: { date: T, dayOrder: 3, status: 'DONE' } });
  });
  it('starting twice the same day reuses the session and does not skip a day', () => {
    const existing = sess({ dayOrder: 3 });
    expect(planStart({ sessions: [existing], state: { nextDayOrder: 3 }, today: T })).toMatchObject({ created: false, session: existing, nextDayOrder: 3 });
  });
  it('a rest day is acknowledged as REST and moves on', () => {
    expect(planStart({ sessions: [], state: { nextDayOrder: 4 }, today: T })).toMatchObject({ session: { status: 'REST' }, nextDayOrder: 5 });
  });
  it('skipping keeps the same workout for tomorrow; skipping a rest day counts as rested', () => {
    expect(planSkip({ state: { nextDayOrder: 2 }, today: T, notes: 'Travel' })).toEqual({ session: { date: T, dayOrder: 2, status: 'SKIPPED', notes: 'Travel' }, nextDayOrder: 2 });
    expect(planSkip({ state: { nextDayOrder: 7 }, today: T })).toMatchObject({ session: { status: 'REST' }, nextDayOrder: 1 });
  });
});

describe('today', () => {
  it('shows the next workout with last time\'s sets, not today\'s', () => {
    const old = sess({ date: '2026-12-07', dayOrder: 1 });
    const now = sess({ dayOrder: 1 });
    const sets = [
      set(old.id, old.date, 'Flat barbell bench press', 60, 10, 1),
      set(old.id, old.date, 'Flat barbell bench press', 60, 8, 2),
      set(now.id, T, 'Flat barbell bench press', 62.5, 8, 1),
    ];
    const v = todayView({ sessions: [old, now], sets, state: { nextDayOrder: 2 }, today: T });
    expect(v.day.name).toBe('Chest & Triceps'); // the workout in progress, though the rotation moved on
    expect(v.activeSessionId).toBe(now.id);
    expect(v.exercises.find((e) => e.name === 'Flat barbell bench press').lastSets.map((s) => [s.weightKg, s.reps])).toEqual([[60, 10], [60, 8]]);
    expect(nextSetNumber(sets, now.id, 'Flat barbell bench press')).toBe(2);
  });
  it('without a workout today it shows the next one, and remembers a skip', () => {
    const v = todayView({ sessions: [sess({ dayOrder: 2, status: 'SKIPPED' })], sets: [], state: { nextDayOrder: 2 }, today: T });
    expect(v).toMatchObject({ activeSessionId: null, skippedToday: true, day: { order: 2, name: 'Back & Biceps' } });
  });
  it('adds extra exercises from the library to today\'s workout', () => {
    const now = sess({ dayOrder: 1, extras: ['Push-ups', 'Flat barbell bench press'] });
    const v = todayView({ sessions: [now], sets: [], state: { nextDayOrder: 2 }, today: T, library: buildLibrary() });
    const extras = v.exercises.filter((e) => e.extra);
    expect(extras.map((e) => e.name)).toEqual(['Push-ups']); // already in the plan: not added twice
    expect(extras[0].notes).toMatch(/straight line/);
  });
});

describe('progress', () => {
  const a = sess({ date: '2026-12-01' });
  const b = sess({ date: '2026-12-08' });
  const sets = [
    set(a.id, a.date, 'Squat', 80, 8, 1), set(a.id, a.date, 'Squat', 80, 6, 2),
    set(b.id, b.date, 'Squat', 85, 5, 1), set(b.id, b.date, 'Pull-ups', 0, 8, 1),
  ];
  it('best set is the heaviest, then most reps; 1RM by Epley', () => {
    expect(bestSet([{ weightKg: 80, reps: 6 }, { weightKg: 80, reps: 8 }, { weightKg: 70, reps: 12 }])).toEqual({ weightKg: 80, reps: 8 });
    expect(e1rm({ weightKg: 100, reps: 5 })).toBe(116.7);
    expect(e1rm({ weightKg: 0, reps: 10 })).toBe(0);
  });
  it('history per session, oldest first', () => {
    expect(exerciseHistory(sets, 'Squat')).toEqual([
      { date: '2026-12-01', sets: 2, totalReps: 14, volumeKg: 1120, best: { weightKg: 80, reps: 8 }, e1rm: 101.3 },
      { date: '2026-12-08', sets: 1, totalReps: 5, volumeKg: 425, best: { weightKg: 85, reps: 5 }, e1rm: 99.2 },
    ]);
    expect(exerciseList(sets)).toEqual([{ name: 'Pull-ups', sets: 1 }, { name: 'Squat', sets: 3 }]);
  });
  it('history list is newest first with day names and sets', () => {
    const list = sessionsWithSets([a, b], sets);
    expect(list.map((s) => [s.date, s.day.name, s.sets.length])).toEqual([['2026-12-08', 'Chest & Triceps', 2], ['2026-12-01', 'Chest & Triceps', 2]]);
  });
});

describe('weekly report', () => {
  it('counts workouts and skips, compares with last week and spots personal bests', () => {
    const last = sess({ date: '2026-12-09', dayOrder: 3 });
    const mon = sess({ date: '2026-12-14', dayOrder: 3 });
    const tue = sess({ date: '2026-12-15', dayOrder: 5, status: 'SKIPPED', notes: 'Fever' });
    const sets = [
      set(last.id, last.date, 'Barbell back squat', 80, 8),
      set(mon.id, mon.date, 'Barbell back squat', 85, 6),
      set(mon.id, mon.date, 'Leg press', 120, 10),
    ];
    const r = weeklyReport([last, mon, tue], sets, '2026-12-14');
    expect(r).toMatchObject({ start: '2026-12-14', end: '2026-12-20', workoutsDone: 1, totalSets: 2, totalVolumeKg: 1710 });
    expect(r.skipped).toEqual([{ date: '2026-12-15', day: 'Shoulders & Core', notes: 'Fever' }]);
    expect(r.exercises).toEqual([
      { name: 'Leg press', sets: 1, volumeKg: 1200, best: { weightKg: 120, reps: 10 }, previousBest: null, isPersonalBest: true },
      { name: 'Barbell back squat', sets: 1, volumeKg: 510, best: { weightKg: 85, reps: 6 }, previousBest: { weightKg: 80, reps: 8 }, isPersonalBest: true },
    ]);
  });
});

describe('body weight', () => {
  const w = (date, kg, createdAt = 0) => ({ id: date + kg, date, kg, createdAt });
  it('one weigh-in per day (the latest), with a 7-day average', () => {
    const s = weightSeries([w('2026-12-01', 80), w('2026-12-02', 79), w('2026-12-02', 79.4, 5), w('2026-12-09', 78)]);
    expect(s.map((p) => [p.date, p.kg, p.avg7])).toEqual([['2026-12-01', 80, 80], ['2026-12-02', 79.4, 79.7], ['2026-12-09', 78, 78]]);
  });
  it('change over the last 30 days', () => {
    const s = weightSeries([w('2026-11-01', 82), w('2026-11-14', 81), w('2026-12-14', 79.5)]);
    expect(weightChange(s, 30, T)).toEqual({ kg: -1.5, since: '2026-11-14' });
    expect(weightChange(weightSeries([w(T, 80)]), 30, T)).toBeNull();
  });
});

describe('Sheet log import', () => {
  it('reads dates either way round, groups sets into sessions and counts rows it can\'t read', () => {
    const csv = [
      'Date,Workout day,Exercise,Set,Weight (kg),Reps,Notes',
      '14/12/2026,Day 1 - Chest,Flat barbell bench press,1,60,10,',
      '14/12/2026,Day 1 - Chest,Flat barbell bench press,2,60,8,"felt heavy, slept late"',
      '15/12/2026,Day 2 - Back,Pull-ups (or assisted),1,0,8,',
      '15/12/2026,Day 9 - ???,Something,1,10,10,',
      '31/02/2026,Day 1,Flat barbell bench press,1,60,10,',
      '16/12/2026,Day 3,Leg press,1,100,,',
    ].join('\n');
    const r = parseSheetLog(csv);
    expect(r.dateOrder).toBe('DMY');
    expect(r.skipped).toBe(3);
    expect(r.sessions.map((s) => [s.date, s.dayOrder, s.sets.length])).toEqual([['2026-12-14', 1, 2], ['2026-12-15', 2, 1]]);
    expect(r.sessions[0].sets[1]).toEqual({ exerciseName: 'Flat barbell bench press', setNumber: 2, weightKg: 60, reps: 8, notes: 'felt heavy, slept late' });
  });
  it('a US-style file is read month first', () => {
    expect(dateOrder(['12/03/2026', '12/14/2026'])).toBe('MDY');
    expect(dateOrder(['03/04/2026'])).toBe('DMY');
    expect(sheetDate('12/14/2026', 'MDY')).toBe('2026-12-14');
    expect(sheetDate('2026-12-14')).toBe('2026-12-14');
    expect(sheetDate('29/02/2027')).toBeNull();
  });
  it('explains what columns it needs', () => {
    expect(() => parseSheetLog('Name,Value\nx,1')).toThrow(/Expected columns/);
  });
});

describe('exercise library', () => {
  it('has the plan\'s exercises with how-to, more to swap in, and your own', () => {
    const lib = buildLibrary([{ id: 'c1', name: 'Battle ropes', group: 'Cardio' }, { id: 'c2', name: 'Push-ups', group: 'Chest' }]);
    const bench = lib.find((e) => e.name === 'Flat barbell bench press');
    expect(bench).toMatchObject({ group: 'Chest', source: 'plan', day: 'Chest & Triceps' });
    expect(bench.howTo).toBeTruthy();
    expect(lib.filter((e) => e.name === 'Push-ups')).toHaveLength(1); // no duplicates
    expect(lib.find((e) => e.name === 'Battle ropes')).toMatchObject({ source: 'mine', group: 'Cardio' });
    for (const g of ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Core', 'Cardio']) {
      expect(lib.filter((e) => e.group === g).length, g).toBeGreaterThanOrEqual(3);
    }
  });
  it('puts every plan exercise in a sensible group', () => {
    expect(groupOf('Romanian deadlift')).toBe('Legs');
    expect(groupOf('Close-grip bench press')).toBe('Triceps');
    expect(groupOf('Reverse pec deck')).toBe('Shoulders');
    expect(groupOf('Lying leg curl')).toBe('Legs');
    expect(groupOf('Hammer curl')).toBe('Biceps');
    expect(groupOf('Seated cable row')).toBe('Back');
    const other = PLAN.flatMap((d) => d.exercises).filter((e) => groupOf(e.name) === 'Other').map((e) => e.name);
    expect(other).toEqual([]);
  });
});

import { weekStrip, workoutSummary } from './fit.js';
import { clock, restSeconds, setText, shortDate, targetSets, weekRange } from './format.js';

describe('this week and workout summary', () => {
  it('shows each day of this week', () => {
    const a = { id: 'a', date: '2026-12-14', dayOrder: 1, status: 'DONE' };
    const b = { id: 'b', date: '2026-12-15', dayOrder: 2, status: 'SKIPPED' };
    const c = { id: 'c', date: '2026-12-16', dayOrder: 4, status: 'REST' };
    const d = { id: 'd', date: '2026-12-17', dayOrder: 2, status: 'DONE' }; // started, nothing logged
    const strip = weekStrip([a, b, c, d], [{ sessionId: 'a', exerciseName: 'x', weightKg: 1, reps: 1 }], '2026-12-17');
    expect(strip.map((x) => x.status)).toEqual(['done', 'skipped', 'done', 'today', 'none', 'none', 'none']);
    expect(strip.map((x) => x.label).slice(0, 3)).toEqual(['Chest & Triceps', 'Back & Biceps', 'Rest']);
    expect(strip[4].isFuture).toBe(true);
  });
  it('adds up a workout and spots personal bests', () => {
    const sets = [
      { sessionId: 'old', date: '2026-12-07', exerciseName: 'Squat', weightKg: 80, reps: 8, createdAt: 1 },
      { sessionId: 'now', date: '2026-12-14', exerciseName: 'Squat', weightKg: 85, reps: 5, createdAt: 1_000_000 },
      { sessionId: 'now', date: '2026-12-14', exerciseName: 'Squat', weightKg: 85, reps: 5, createdAt: 1_000_000 + 4 * 60000 },
      { sessionId: 'now', date: '2026-12-14', exerciseName: 'Plank', weightKg: 0, reps: 60, createdAt: 1_000_000 + 30 * 60000 },
    ];
    expect(workoutSummary('now', sets)).toEqual({ sets: 3, volumeKg: 850, minutes: 30, exercises: 2, personalBests: [{ name: 'Squat', weightKg: 85, reps: 5 }] });
    expect(workoutSummary('none', sets).sets).toBe(0);
  });
});

describe('formatting', () => {
  it('dates, sets and rest times', () => {
    expect(shortDate('2026-12-17', new Date(2026, 11, 18))).toBe('Thu 17 Dec');
    expect(shortDate('2025-12-17', new Date(2026, 11, 18))).toBe('Wed 17 Dec 2025');
    expect(weekRange('2026-12-14', '2026-12-20')).toBe('14–20 Dec');
    expect(weekRange('2026-12-28', '2027-01-03')).toBe('28 Dec – 3 Jan');
    expect(setText({ weightKg: 62.5, reps: 8 })).toBe('62.5 × 8');
    expect(setText({ weightKg: 0, reps: 12 })).toBe('BW × 12');
    expect(restSeconds('2 min')).toBe(120);
    expect(restSeconds('90 sec')).toBe(90);
    expect(restSeconds('1–2 min')).toBe(90);
    expect(restSeconds(null)).toBeNull();
    expect(targetSets('4')).toBe(4);
    expect(targetSets('3–4')).toBe(4);
    expect(targetSets('1 × 2–3 min')).toBe(1);
    expect(clock(65)).toBe('1:05');
  });
});

describe('plan as data', async () => {
  const { DEFAULT_PLAN, editPlan, normalizePlan, planFrom, storablePlan } = await import('./fit.js');

  it('saves and loads the same plan', () => {
    const stored = JSON.parse(JSON.stringify(storablePlan(DEFAULT_PLAN)));
    expect(normalizePlan(stored)).toEqual(DEFAULT_PLAN);
    expect(planFrom(stored)).toEqual(DEFAULT_PLAN);
  });

  it('falls back to the starting plan when nothing or something broken is saved', () => {
    expect(planFrom(undefined)).toBe(DEFAULT_PLAN);
    expect(planFrom([{ order: 1, name: 'x' }])).toBe(DEFAULT_PLAN);
  });

  it('edits without touching the original', () => {
    let p = editPlan(DEFAULT_PLAN, { op: 'update_exercise', day: 1, exercise: 'close-grip bench press', name: 'Bench dips', reps: '10–15' });
    expect(DEFAULT_PLAN[0].exercises[4].name).toBe('Close-grip bench press');
    expect(p[0].exercises[4]).toMatchObject({ id: '1-5', name: 'Bench dips', reps: '10–15', howTo: null });
    p = editPlan(p, { op: 'add_exercise', day: 3, name: 'Goblet squat', sets: '3', reps: '10–12', position: 2 });
    expect(p[2].exercises[1].name).toBe('Goblet squat');
    expect(p[2].exercises[1].id).toMatch(/^x/);
    p = editPlan(p, { op: 'move_exercise', day: 3, exercise: 'Goblet squat', position: 99 });
    expect(p[2].exercises.at(-1).name).toBe('Goblet squat');
    p = editPlan(p, { op: 'remove_exercise', day: 3, exercise: 'goblet squat' });
    expect(p[2].exercises.some((e) => e.name === 'Goblet squat')).toBe(false);
    p = editPlan(p, { op: 'update_day', day: 6, name: 'Cardio + mobility' });
    expect(p[5].name).toBe('Cardio + mobility');
    // A rest day with an exercise added becomes a workout day.
    p = editPlan(p, { op: 'add_exercise', day: 7, name: 'Stretching', sets: '1', reps: '15 min' });
    expect(p[6].kind).toBe('WORKOUT');
  });

  it('refuses bad changes', () => {
    expect(() => editPlan(DEFAULT_PLAN, { op: 'add_exercise', day: 1, name: 'T-bar row' })).not.toThrow();
    expect(() => editPlan(DEFAULT_PLAN, { op: 'add_exercise', day: 1, name: 'Flat barbell bench press' })).toThrow(/already/);
    expect(() => editPlan(DEFAULT_PLAN, { op: 'remove_exercise', day: 1, exercise: 'Squat' })).toThrow(/no exercise/);
    expect(() => editPlan(DEFAULT_PLAN, { op: 'update_day', day: 8, name: 'x' })).toThrow(/day must be/);
    expect(() => editPlan(DEFAULT_PLAN, { op: 'update_day', day: 1, kind: 'NAP' })).toThrow(/kind/);
    expect(() => editPlan(DEFAULT_PLAN, { op: 'explode', day: 1 })).toThrow(/Unknown change/);
  });

  it('the rotation follows the given plan', async () => {
    const { todayView, planStart } = await import('./fit.js');
    const p = editPlan(DEFAULT_PLAN, { op: 'update_day', day: 2, name: 'Pull day' });
    const v = todayView({ sessions: [], sets: [], state: { nextDayOrder: 2 }, today: '2026-12-20', plan: p });
    expect(v.day.name).toBe('Pull day');
    expect(planStart({ sessions: [], state: { nextDayOrder: 7 }, today: '2026-12-20', plan: p }).nextDayOrder).toBe(1);
  });
});
