// Import sets from the Google/Claude Sheet "Log" tab exported as CSV.
// Expected header: Date, Workout day, Exercise, Set, Weight (kg), Reps, Notes
// "Workout day" like "Day 3 - Legs" is matched to WorkoutDay.order by its number.
//
// Usage: node --env-file=.env scripts/import-log-csv.js path/to/Log.csv
import { readFileSync } from 'node:fs';
import { prisma } from '../src/db.js';
import { toDbDate } from '../src/dates.js';

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

/** Accepts 2026-12-14, 12/14/2026 or 14/12/2026 (if the first part > 12). */
function toISO(s) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) throw new Error(`Unrecognized date: ${s}`);
  let [, a, b, y] = m;
  let [month, day] = Number(a) > 12 ? [b, a] : [a, b];
  return `${y}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Pass the CSV path.');
  const [header, ...rows] = parseCsv(readFileSync(file, 'utf8'));
  const col = (name) => header.findIndex((h) => h.trim().toLowerCase().startsWith(name));
  const idx = {
    date: col('date'), day: col('workout'), ex: col('exercise'), set: col('set'),
    weight: col('weight'), reps: col('reps'), notes: col('notes'),
  };

  const days = await prisma.workoutDay.findMany();
  const sessionIds = new Map();
  let imported = 0;

  for (const r of rows) {
    const iso = toISO(r[idx.date].trim());
    const order = Number(r[idx.day].match(/Day\s*(\d+)/i)?.[1]);
    const day = days.find((d) => d.order === order);
    if (!day) { console.warn('Skipping row, unknown day:', r[idx.day]); continue; }

    const key = `${iso}|${day.id}`;
    if (!sessionIds.has(key)) {
      const existing = await prisma.session.findFirst({ where: { date: toDbDate(iso), dayId: day.id, status: 'DONE' } });
      const session = existing ?? (await prisma.session.create({ data: { date: toDbDate(iso), dayId: day.id, status: 'DONE' } }));
      sessionIds.set(key, session.id);
    }

    await prisma.setLog.create({
      data: {
        sessionId: sessionIds.get(key),
        exerciseName: r[idx.ex].trim(),
        setNumber: Number(r[idx.set]) || 1,
        weightKg: Number(r[idx.weight]) || 0,
        reps: Number(r[idx.reps]) || 0,
        notes: idx.notes >= 0 ? r[idx.notes]?.trim() || null : null,
      },
    });
    imported++;
  }
  console.log(`Imported ${imported} sets into ${sessionIds.size} sessions.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
