import { describe, expect, it } from 'vitest';
import { bestBefore, dayStreak, heatmap, isNewBest, setsByGroup, weekTotals } from './stats.js';

const today = '2026-12-24'; // a Thursday
const sess = (id, date, status = 'DONE') => ({ id, date, status });
const set = (id, sessionId, date, exerciseName, weightKg, reps = 8) => ({ id, sessionId, date, exerciseName, weightKg, reps });

describe('dayStreak', () => {
  it('counts trained and planned rest days in a row, ending today or yesterday', () => {
    const sessions = [sess('a', '2026-12-21'), sess('b', '2026-12-22', 'REST'), sess('c', '2026-12-23')];
    const sets = [set(1, 'a', '2026-12-21', 'Barbell bench press', 50), set(2, 'c', '2026-12-23', 'Barbell back squat', 60)];
    expect(dayStreak(sessions, sets, today)).toBe(3);
    expect(dayStreak([...sessions, sess('d', today)], [...sets, set(3, 'd', today, 'Lat pulldown', 40)], today)).toBe(4);
  });
  it('is broken by a skip, and a started workout with no sets does not count', () => {
    const sessions = [sess('a', '2026-12-22'), sess('b', '2026-12-23', 'SKIPPED'), sess('c', today)];
    expect(dayStreak(sessions, [set(1, 'a', '2026-12-22', 'x', 10)], today)).toBe(0);
  });
});

describe('weekTotals', () => {
  it('adds up Monday to today', () => {
    const sessions = [sess('old', '2026-12-20'), sess('a', '2026-12-22'), sess('b', today)];
    const sets = [set(1, 'old', '2026-12-20', 'x', 100), set(2, 'a', '2026-12-22', 'x', 50, 10), set(3, 'b', today, 'y', 20, 5)];
    expect(weekTotals(sessions, sets, today)).toEqual({ workouts: 2, sets: 2, volumeKg: 600 });
  });
});

describe('personal bests', () => {
  const sets = [set(1, 'a', '2026-12-10', 'Squat', 55), set(2, 'b', '2026-12-17', 'Squat', 57.5)];
  it('finds the best outside the current session', () => {
    expect(bestBefore([...sets, set(3, 't', today, 'Squat', 60)], 'Squat', 't')).toBe(57.5);
  });
  it('flags a heavier set once, not the first time ever, not a second set at the same weight', () => {
    const first = set(3, 't', today, 'Squat', 60);
    expect(isNewBest([...sets, first], first)).toBe(true);
    const again = set(4, 't', today, 'Squat', 60);
    expect(isNewBest([...sets, first, again], again)).toBe(false);
    const brandNew = set(5, 't', today, 'Leg press', 100);
    expect(isNewBest([...sets, brandNew], brandNew)).toBe(false);
  });
});

describe('heatmap', () => {
  it('gives weeks of 7 days, Monday first, ending this week, with levels by volume', () => {
    const sessions = [sess('a', '2026-12-21'), sess('b', '2026-12-22', 'REST'), sess('c', '2026-12-23')];
    const sets = [set(1, 'a', '2026-12-21', 'x', 100, 10), set(2, 'c', '2026-12-23', 'x', 25, 10)];
    const weeks = heatmap(sessions, sets, today, 4);
    expect(weeks).toHaveLength(4);
    const last = weeks.at(-1);
    expect(last.map((d) => d.date)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(last.map((d) => d.kind)).toEqual(['work', 'rest', 'work', 'none', 'future', 'future', 'future']);
    expect(last[0].level).toBe(4);
    expect(last[2].level).toBe(1);
  });
});

describe('setsByGroup', () => {
  it('counts working sets per muscle group, this week against last', () => {
    const sets = [
      set(1, 'a', '2026-12-15', 'Barbell bench press', 50), set(2, 'a', '2026-12-15', 'Barbell bench press', 50),
      set(3, 'b', '2026-12-22', 'Barbell bench press', 52.5), set(4, 'b', '2026-12-22', 'Barbell back squat', 60),
      set(5, 'b', '2026-12-22', 'Warm-up: cycle', 0),
    ];
    expect(setsByGroup(sets, today)).toEqual([
      { group: 'Chest', thisWeek: 1, lastWeek: 2 },
      { group: 'Legs', thisWeek: 1, lastWeek: 0 },
    ]);
  });
});
