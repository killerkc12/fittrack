// FitTrack's workout logic as plain functions over the user's data, so it can run in the app
// (with Firestore) and be unit-tested. Shapes:
//   Session  { id, date: 'YYYY-MM-DD', dayOrder, status: 'DONE'|'SKIPPED'|'REST', notes?, extras?: string[], createdAt }
//   SetLog   { id, sessionId, date, exerciseName, plannedExerciseId?, setNumber, weightKg, reps, notes?, createdAt }
//   State    { nextDayOrder }
//   Weight   { id, date, kg }
//   Custom   { id, name, group, note? }
import { plan as RAW_PLAN } from '../plan.js';

/* ---------------- Dates (the phone's own calendar day) ---------------- */

const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = (now = new Date()) => toISO(now);
const parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export function addDays(iso, days) { const d = parse(iso); d.setDate(d.getDate() + days); return toISO(d); }
/** Monday of the week containing `iso`. */
export function startOfWeek(iso) { const d = parse(iso); return addDays(iso, -((d.getDay() + 6) % 7)); }

/* ---------------- The plan ---------------- */

/** The 7-day split with ids: day.id = its order, exercise ids like "1-2" (day 1, 2nd exercise). */
export const PLAN = RAW_PLAN.map((day) => ({
  id: day.order,
  order: day.order,
  name: day.name,
  kind: day.kind,
  exercises: day.exercises.map((ex, i) => ({
    id: `${day.order}-${i + 1}`,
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
}));

export const dayByOrder = (order) => PLAN.find((d) => d.order === order) ?? PLAN[0];
/** The day after `order`, wrapping 7 -> 1. */
export const advance = (order) => (order % PLAN.length) + 1;

/* ---------------- Sets ---------------- */

const byTime = (a, b) => (a.date === b.date ? (a.createdAt || 0) - (b.createdAt || 0) : a.date < b.date ? -1 : 1);

/** Sets of one session in the order they were logged. */
export const setsOf = (sets, sessionId) =>
  sets.filter((s) => s.sessionId === sessionId).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

/**
 * For each exercise name, the sets from the most recent earlier session that had it
 * (today's own sets don't count, so "Last time" really is last time).
 */
export function lastSetsFor(names, sets, { excludeSessionId } = {}) {
  const out = {};
  for (const name of names) {
    const mine = sets.filter((s) => s.exerciseName === name && s.sessionId !== excludeSessionId).sort(byTime);
    if (!mine.length) continue;
    const last = mine[mine.length - 1].sessionId;
    out[name] = mine.filter((s) => s.sessionId === last).sort((a, b) => a.setNumber - b.setNumber);
  }
  return out;
}

/* ---------------- Today and the rotation ---------------- */

/** What the Today page shows: the workout in progress today, or the next one in the rotation. */
export function todayView({ sessions, sets, state, today = todayISO(), library = [] }) {
  const todays = sessions.filter((s) => s.date === today).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const active = todays.find((s) => s.status === 'DONE');
  const day = dayByOrder(active ? active.dayOrder : state?.nextDayOrder || 1);
  // Exercises added to today's workout that aren't in the plan.
  const extras = (active?.extras ?? [])
    .filter((name) => !day.exercises.some((e) => e.name === name))
    .map((name, i) => {
      const lib = library.find((x) => x.name === name);
      return {
        id: `extra-${i + 1}`, name, sets: '3', reps: '8–12', rest: null, notes: lib?.note ?? null,
        howTo: lib?.howTo ?? null, formCheck: lib?.formCheck ?? null, isWarmup: false, extra: true,
      };
    });
  const exercises = [...day.exercises, ...extras];
  const last = lastSetsFor(exercises.map((e) => e.name), sets, { excludeSessionId: active?.id });
  return {
    date: today,
    day: { id: day.id, order: day.order, name: day.name, kind: day.kind },
    exercises: exercises.map((e) => ({ ...e, lastSets: last[e.name] ?? [] })),
    activeSessionId: active?.id ?? null,
    skippedToday: todays.some((s) => s.status === 'SKIPPED'),
  };
}

/**
 * Starting today's workout: reuses today's session for that day if there is one, otherwise
 * creates it (REST on a rest day) and moves the rotation on.
 */
export function planStart({ sessions, state, today = todayISO() }) {
  const day = dayByOrder(state?.nextDayOrder || 1);
  const existing = sessions.find((s) => s.date === today && s.dayOrder === day.order && s.status === 'DONE');
  if (existing) return { session: existing, created: false, nextDayOrder: state?.nextDayOrder || 1 };
  return {
    session: { date: today, dayOrder: day.order, status: day.kind === 'REST' ? 'REST' : 'DONE' },
    created: true,
    nextDayOrder: advance(day.order),
  };
}

/** Skipping today: the same workout stays next. A rest day can't be skipped; it just counts as rested. */
export function planSkip({ state, today = todayISO(), notes }) {
  const day = dayByOrder(state?.nextDayOrder || 1);
  const rest = day.kind === 'REST';
  return {
    session: { date: today, dayOrder: day.order, status: rest ? 'REST' : 'SKIPPED', ...(notes ? { notes } : {}) },
    nextDayOrder: rest ? advance(day.order) : day.order,
  };
}

/** The next set number for an exercise in a session. */
export const nextSetNumber = (sets, sessionId, name) =>
  sets.filter((s) => s.sessionId === sessionId && s.exerciseName === name).length + 1;

/* ---------------- This week at a glance ---------------- */

/**
 * Monday to Sunday of the week containing `today`, each with what happened that day:
 * 'done' (a workout with sets, or a rest day taken), 'skipped', 'today' or 'none'.
 */
export function weekStrip(sessions, sets, today = todayISO()) {
  const start = startOfWeek(today);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const that = sessions.filter((s) => s.date === date);
    const worked = that.find((s) => s.status === 'DONE' && sets.some((x) => x.sessionId === s.id));
    const rested = that.find((s) => s.status === 'REST');
    const skipped = that.find((s) => s.status === 'SKIPPED');
    const pick = worked || rested || skipped;
    return {
      date,
      status: worked || rested ? 'done' : skipped ? 'skipped' : date === today ? 'today' : 'none',
      label: pick ? (rested && !worked ? 'Rest' : dayByOrder(pick.dayOrder).name) : null,
      isToday: date === today,
      isFuture: date > today,
    };
  });
}

/**
 * What a finished (or in-progress) workout added up to: sets, volume, minutes from the first to the last
 * set, and personal bests (heavier than any earlier session of that exercise).
 */
export function workoutSummary(sessionId, sets) {
  const mine = sets.filter((s) => s.sessionId === sessionId).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  if (!mine.length) return { sets: 0, volumeKg: 0, minutes: 0, exercises: 0, personalBests: [] };
  const date = mine[0].date;
  const names = [...new Set(mine.map((s) => s.exerciseName))];
  const personalBests = names.flatMap((name) => {
    const best = bestSet(mine.filter((s) => s.exerciseName === name));
    const before = sets.filter((s) => s.exerciseName === name && s.sessionId !== sessionId && s.date <= date).map((s) => Number(s.weightKg) || 0);
    return best.weightKg > 0 && before.length && best.weightKg > Math.max(...before) ? [{ name, ...best }] : [];
  });
  const span = (mine[mine.length - 1].createdAt || 0) - (mine[0].createdAt || 0);
  return { sets: mine.length, volumeKg: volume(mine), minutes: Math.round(span / 60000), exercises: names.length, personalBests };
}

/* ---------------- History and progress ---------------- */

/** Sessions newest first, each with its sets and day. */
export function sessionsWithSets(sessions, sets, limit = 100) {
  return [...sessions]
    .sort((a, b) => (a.date === b.date ? (b.createdAt || 0) - (a.createdAt || 0) : a.date < b.date ? 1 : -1))
    .slice(0, limit)
    .map((s) => {
      const d = dayByOrder(s.dayOrder);
      return {
        ...s,
        day: { id: d.id, order: d.order, name: d.name, kind: d.kind },
        sets: setsOf(sets, s.id).sort((a, b) => a.exerciseName.localeCompare(b.exerciseName) || a.setNumber - b.setNumber),
      };
    });
}

/** Best set = heaviest; ties go to more reps. */
export function bestSet(sets) {
  return sets.reduce((best, s) => {
    const w = Number(s.weightKg) || 0;
    if (!best || w > best.weightKg || (w === best.weightKg && s.reps > best.reps)) return { weightKg: w, reps: s.reps };
    return best;
  }, null);
}

/** Estimated one-rep max (Epley); 0 for bodyweight sets. */
export const e1rm = (s) => (s && s.weightKg > 0 ? Math.round(s.weightKg * (1 + s.reps / 30) * 10) / 10 : 0);
const volume = (sets) => sets.reduce((a, s) => a + (Number(s.weightKg) || 0) * s.reps, 0);

/** Exercises that have logged sets, with how many. */
export function exerciseList(sets) {
  const counts = new Map();
  for (const s of sets) counts.set(s.exerciseName, (counts.get(s.exerciseName) || 0) + 1);
  return [...counts].map(([name, n]) => ({ name, sets: n })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Per-session history of one exercise, oldest first, for the progress charts. */
export function exerciseHistory(sets, name) {
  const bySession = new Map();
  for (const s of [...sets].filter((x) => x.exerciseName === name).sort(byTime)) {
    if (!bySession.has(s.sessionId)) bySession.set(s.sessionId, { date: s.date, sets: [] });
    bySession.get(s.sessionId).sets.push(s);
  }
  return [...bySession.values()].map(({ date, sets: ss }) => {
    const best = bestSet(ss);
    return { date, sets: ss.length, totalReps: ss.reduce((a, s) => a + s.reps, 0), volumeKg: volume(ss), best, e1rm: e1rm(best) };
  });
}

/** Monday–Sunday summary; `start` defaults to this week's Monday. */
export function weeklyReport(sessions, sets, start = startOfWeek(todayISO())) {
  const end = addDays(start, 6);
  const prevStart = addDays(start, -7);
  const inWeek = sessions.filter((s) => s.date >= start && s.date <= end).sort(byTime);
  const ids = new Set(inWeek.map((s) => s.id));
  const thisSets = sets.filter((s) => ids.has(s.sessionId));
  const prevSets = sets.filter((s) => s.date >= prevStart && s.date < start);
  const names = [...new Set(thisSets.map((s) => s.exerciseName))];
  const exercises = names.map((name) => {
    const mine = thisSets.filter((s) => s.exerciseName === name);
    const prev = prevSets.filter((s) => s.exerciseName === name);
    const before = sets.filter((s) => s.exerciseName === name && s.date < start).map((s) => Number(s.weightKg) || 0);
    const best = bestSet(mine);
    return {
      name,
      sets: mine.length,
      volumeKg: volume(mine),
      best,
      previousBest: prev.length ? bestSet(prev) : null,
      isPersonalBest: best.weightKg > 0 && (before.length === 0 || best.weightKg > Math.max(...before)),
    };
  });
  return {
    start,
    end,
    workoutsDone: inWeek.filter((s) => s.status === 'DONE').length,
    skipped: inWeek.filter((s) => s.status === 'SKIPPED').map((s) => ({ date: s.date, day: dayByOrder(s.dayOrder).name, notes: s.notes ?? null })),
    totalSets: thisSets.length,
    totalVolumeKg: volume(thisSets),
    sessions: inWeek.map((s) => {
      const ss = thisSets.filter((x) => x.sessionId === s.id);
      return { id: s.id, date: s.date, day: dayByOrder(s.dayOrder).name, status: s.status, sets: ss.length, volumeKg: volume(ss) };
    }),
    exercises: exercises.sort((a, b) => b.volumeKg - a.volumeKg),
  };
}

/* ---------------- Body weight ---------------- */

/**
 * Weigh-ins oldest first, one per day (the latest entry of a day wins), each with the average of
 * the last 7 days of weigh-ins to smooth out daily water-weight swings.
 */
export function weightSeries(weights) {
  const perDay = new Map();
  for (const w of [...weights].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))) perDay.set(w.date, w);
  const days = [...perDay.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  return days.map((w) => {
    const from = addDays(w.date, -6);
    const win = days.filter((x) => x.date >= from && x.date <= w.date);
    return { ...w, avg7: Math.round((win.reduce((a, x) => a + x.kg, 0) / win.length) * 10) / 10 };
  });
}

/** Change in the 7-day average over the last `days` days (null without enough data). */
export function weightChange(series, days = 30, today = todayISO()) {
  if (series.length < 2) return null;
  const latest = series[series.length - 1];
  const from = addDays(today, -days);
  const base = [...series].reverse().find((p) => p.date <= from) ?? series[0];
  if (base === latest) return null;
  return { kg: Math.round((latest.avg7 - base.avg7) * 10) / 10, since: base.date };
}

/* ---------------- Import from the Google Sheet "Log" tab ---------------- */

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

/** Which way round a file's d/m/y dates are: a part over 12 settles it; otherwise day first (India). */
export function dateOrder(values) {
  for (const v of values) {
    const m = String(v || '').trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{4}$/);
    if (!m) continue;
    if (Number(m[1]) > 12) return 'DMY';
    if (Number(m[2]) > 12) return 'MDY';
  }
  return 'DMY';
}

/** 2026-12-14, or 14/12/2026 (DMY) / 12/14/2026 (MDY). Null for dates that don't exist. */
export function sheetDate(s, order = 'DMY') {
  const t = String(s || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [day, month] = order === 'MDY' ? [Number(m[2]), Number(m[1])] : [Number(m[1]), Number(m[2])];
  if (month < 1 || month > 12 || day < 1 || day > new Date(Number(m[3]), month, 0).getDate()) return null;
  return `${m[3]}-${pad(month)}-${pad(day)}`;
}

/**
 * Rows of the Sheet's Log tab (Date, Workout day, Exercise, Set, Weight (kg), Reps, Notes) as sets
 * grouped into sessions. "Day 3 - Legs" is matched by its number. Rows it can't read are counted.
 */
export function parseSheetLog(text) {
  const [header = [], ...rows] = parseCsv(text);
  const col = (name) => header.findIndex((h) => h.trim().toLowerCase().startsWith(name));
  const idx = { date: col('date'), day: col('workout'), ex: col('exercise'), set: col('set'), weight: col('weight'), reps: col('reps'), notes: col('note') };
  if (idx.date < 0 || idx.ex < 0 || idx.reps < 0) throw new Error('Expected columns Date, Workout day, Exercise, Set, Weight (kg), Reps.');
  const order = dateOrder(rows.map((r) => r[idx.date]));
  const sessions = new Map();
  let skipped = 0;
  for (const r of rows) {
    const date = sheetDate(r[idx.date], order);
    const dayNo = Number(String(r[idx.day] ?? '').match(/day\s*(\d+)/i)?.[1]);
    const name = String(r[idx.ex] ?? '').trim();
    const repsCell = String(r[idx.reps] ?? '').trim();
    const reps = repsCell === '' ? NaN : Number(repsCell);
    if (!date || !PLAN.some((d) => d.order === dayNo) || !name || !Number.isFinite(reps)) { skipped++; continue; }
    const key = `${date}|${dayNo}`;
    if (!sessions.has(key)) sessions.set(key, { date, dayOrder: dayNo, sets: [] });
    const s = sessions.get(key);
    s.sets.push({
      exerciseName: name,
      setNumber: Number(r[idx.set]) || s.sets.filter((x) => x.exerciseName === name).length + 1,
      weightKg: Number(r[idx.weight]) || 0,
      reps,
      ...(idx.notes >= 0 && String(r[idx.notes] ?? '').trim() ? { notes: String(r[idx.notes]).trim() } : {}),
    });
  }
  return { sessions: [...sessions.values()].sort((a, b) => (a.date < b.date ? -1 : 1)), skipped, dateOrder: order };
}
