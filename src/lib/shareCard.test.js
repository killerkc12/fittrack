import { describe, expect, it } from 'vitest';
import { cardFileName, groupSets, setsLine, shareText } from './shareCard.js';

const s = (name, w, r, t) => ({ exerciseName: name, weightKg: w, reps: r, createdAt: t });
const sets = [s('Bench', 30, 15, 1), s('Bench', 30, 15, 2), s('Plank', 0, 60, 5), s('Fly', 10, 15, 3), s('Fly', 20, 12, 4)];

describe('share card', () => {
  it('groups sets in the order they were done', () => {
    expect(groupSets(sets).map((g) => g.name)).toEqual(['Bench', 'Fly', 'Plank']);
  });
  it('writes sets compactly', () => {
    expect(setsLine([s('B', 30, 15), s('B', 30, 15)])).toBe('30 × 15  ×2');
    expect(setsLine([s('F', 10, 15), s('F', 20, 12)])).toBe('10 × 15, 20 × 12');
    expect(setsLine([s('P', 0, 60)])).toBe('BW × 60');
  });
  it('makes a caption', () => {
    const t = shareText({ dayName: 'Chest & Triceps', date: '2026-12-19', sets, summary: { sets: 5, volumeKg: 1515, minutes: 40, personalBests: [{ name: 'Bench', weightKg: 30, reps: 15 }] } });
    expect(t).toContain('Chest & Triceps');
    expect(t).toContain('5 sets · 1,515 kg lifted · 40 min');
    expect(t).toContain('🏆 New best: Bench 30 × 15');
    expect(t).toContain('• Fly: 10 × 15, 20 × 12');
    expect(t).toContain('fittrack.killerkc12.in');
  });
  it('names the file', () => {
    expect(cardFileName('2026-12-19', 'Chest & Triceps')).toBe('fittrack-2026-12-19-chest-triceps.png');
  });
});
