// All "days" are calendar days in the app's time zone (TZ env, default Asia/Kolkata).
// Session.date is a Postgres DATE, which Prisma maps to midnight UTC of that day.

const TZ = process.env.TZ || 'Asia/Kolkata';

/** Today's date in the app time zone as "YYYY-MM-DD". */
export function todayISO(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** "YYYY-MM-DD" → Date at midnight UTC (what Prisma expects for @db.Date). */
export function toDbDate(iso) {
  return new Date(`${iso}T00:00:00.000Z`);
}

/** Date from the DB (@db.Date) → "YYYY-MM-DD". */
export function fromDbDate(date) {
  return date.toISOString().slice(0, 10);
}

/** Add days to a "YYYY-MM-DD" string. */
export function addDays(iso, days) {
  const d = toDbDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return fromDbDate(d);
}

/** Monday of the week containing the given "YYYY-MM-DD". */
export function startOfWeek(iso) {
  const d = toDbDate(iso);
  const dow = (d.getUTCDay() + 6) % 7; // Mon=0 … Sun=6
  return addDays(iso, -dow);
}
