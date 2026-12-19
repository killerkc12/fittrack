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
//
// The plan is data: each user's own copy lives in their fitState document (field `plan`), so the
// app and the Claude connector read the same one, and it can be edited in the app or through Claude.
// src/plan.js is only the starting plan for someone who hasn't saved one yet.

export const LIMITS = { days: 7, exercisesPerDay: 15, name: 80, short: 20, notes: 300, lines: 2000 };
const KINDS = ['WORKOUT', 'CARDIO', 'REST'];
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const textOf = (v) => (Array.isArray(v) ? v.join('\n') : v ? String(v) : null);

/**
 * A plan in the shape everything uses: 7 days ordered 1..7, each exercise with an id. Accepts the
 * starting plan (how-to steps as arrays) or a saved one (as text). Throws on a broken plan.
 */
export function normalizePlan(raw) {
  if (!Array.isArray(raw) || raw.length !== LIMITS.days) throw new Error(`A plan has ${LIMITS.days} days.`);
  const days = [...raw].sort((a, b) => a.order - b.order);
  return days.map((day, i) => {
    if (day.order !== i + 1) throw new Error('Days must be numbered 1 to 7.');
    const kind = KINDS.includes(day.kind) ? day.kind : 'WORKOUT';
    const exercises = Array.isArray(day.exercises) ? day.exercises : [];
    if (exercises.length > LIMITS.exercisesPerDay) throw new Error(`At most ${LIMITS.exercisesPerDay} exercises a day.`);
    const name = clip(day.name, LIMITS.name);
    if (!name) throw new Error(`Day ${day.order} needs a name.`);
    return {
      id: day.order,
      order: day.order,
      name,
      kind,
      exercises: exercises.map((ex, j) => {
        const exName = clip(ex.name, LIMITS.name);
        if (!exName) throw new Error(`An exercise on Day ${day.order} has no name.`);
        return {
          id: clip(ex.id, 40) || `${day.order}-${j + 1}`,
          order: j + 1,
          name: exName,
          sets: clip(ex.sets, LIMITS.short) || '3',
          reps: clip(ex.reps, LIMITS.short) || '8–12',
          rest: clip(ex.rest, LIMITS.short) || null,
          notes: clip(ex.notes, LIMITS.notes) || null,
          howTo: textOf(ex.howTo)?.slice(0, LIMITS.lines) || null,
          formCheck: textOf(ex.formCheck)?.slice(0, LIMITS.lines) || null,
          isWarmup: Boolean(ex.isWarmup),
        };
      }),
    };
  });
}

/** The built-in starting plan (Kiran's 7-day split). */
export const DEFAULT_PLAN = normalizePlan(RAW_PLAN);
/** @deprecated use the user's plan; kept for code that hasn't got one */
export const PLAN = DEFAULT_PLAN;

/** The user's saved plan if it is valid, else the starting plan. */
export function planFrom(saved) {
  if (!saved) return DEFAULT_PLAN;
  try { return normalizePlan(saved); } catch { return DEFAULT_PLAN; }
}

/** A plan as stored in Firestore: plain fields, no derived ids on days. */
export const storablePlan = (plan) => plan.map((d) => ({
  order: d.order, name: d.name, kind: d.kind,
  exercises: d.exercises.map(({ order, ...e }) => e),
}));

export const dayByOrder = (order, plan = DEFAULT_PLAN) => plan.find((d) => d.order === order) ?? plan[0];
/** The day after `order`, wrapping 7 -> 1. */
export const advance = (order, plan = DEFAULT_PLAN) => (order % plan.length) + 1;

const findExercise = (day, name) => {
  const q = String(name || '').trim().toLowerCase();
  const i = day.exercises.findIndex((e) => e.name.toLowerCase() === q || e.id === name);
  if (i < 0) throw new Error(`Day ${day.order} (${day.name}) has no exercise "${name}".`);
  return i;
};
const newExerciseId = () => `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/**
 * One change to the plan; returns the new plan (the old one is untouched) or throws. Changes:
 *   { op: 'add_exercise', day, name, sets?, reps?, rest?, notes?, position?, howTo?, formCheck? }
 *   { op: 'update_exercise', day, exercise, name?, sets?, reps?, rest?, notes? }
 *   { op: 'remove_exercise', day, exercise }
 *   { op: 'move_exercise', day, exercise, position }      (position counts from 1)
 *   { op: 'update_day', day, name?, kind? }
 * `exercise` is its current name (any case) or id.
 */
export function editPlan(plan, change) {
  const days = plan.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e })) }));
  const day = days.find((d) => d.order === Number(change?.day));
  if (!day) throw new Error(`day must be 1 to ${days.length}.`);
  const has = (k) => change[k] !== undefined && change[k] !== null;
  const dupe = (name, except) => day.exercises.some((e, i) => i !== except && e.name.toLowerCase() === String(name).trim().toLowerCase());

  switch (change.op) {
    case 'add_exercise': {
      const name = clip(change.name, LIMITS.name);
      if (!name) throw new Error('Give the exercise a name.');
      if (dupe(name, -1)) throw new Error(`${name} is already on Day ${day.order}.`);
      if (day.exercises.length >= LIMITS.exercisesPerDay) throw new Error(`At most ${LIMITS.exercisesPerDay} exercises a day.`);
      const ex = {
        id: newExerciseId(), name, sets: clip(change.sets, LIMITS.short) || '3', reps: clip(change.reps, LIMITS.short) || '8–12',
        rest: clip(change.rest, LIMITS.short) || null, notes: clip(change.notes, LIMITS.notes) || null,
        howTo: textOf(change.howTo), formCheck: textOf(change.formCheck), isWarmup: false,
      };
      const at = has('position') ? Math.min(Math.max(1, Math.round(Number(change.position)) || 1), day.exercises.length + 1) - 1 : day.exercises.length;
      day.exercises.splice(at, 0, ex);
      if (day.kind === 'REST') day.kind = 'WORKOUT';
      break;
    }
    case 'update_exercise': {
      const i = findExercise(day, change.exercise);
      const ex = day.exercises[i];
      if (has('name')) {
        const name = clip(change.name, LIMITS.name);
        if (!name) throw new Error('The name can\'t be empty.');
        if (dupe(name, i)) throw new Error(`${name} is already on Day ${day.order}.`);
        // A new exercise in its place: the old how-to no longer applies.
        if (name.toLowerCase() !== ex.name.toLowerCase()) Object.assign(ex, { howTo: textOf(change.howTo), formCheck: textOf(change.formCheck) });
        ex.name = name;
      }
      for (const k of ['sets', 'reps', 'rest']) if (has(k)) ex[k] = clip(change[k], LIMITS.short) || (k === 'rest' ? null : ex[k]);
      if (has('notes')) ex.notes = clip(change.notes, LIMITS.notes) || null;
      break;
    }
    case 'remove_exercise':
      day.exercises.splice(findExercise(day, change.exercise), 1);
      break;
    case 'move_exercise': {
      const i = findExercise(day, change.exercise);
      const [ex] = day.exercises.splice(i, 1);
      const to = Math.min(Math.max(1, Math.round(Number(change.position)) || 1), day.exercises.length + 1) - 1;
      day.exercises.splice(to, 0, ex);
      break;
    }
    case 'update_day': {
      if (has('name')) { const n = clip(change.name, LIMITS.name); if (!n) throw new Error('The day needs a name.'); day.name = n; }
      if (has('kind')) { if (!KINDS.includes(change.kind)) throw new Error('kind must be WORKOUT, CARDIO or REST.'); day.kind = change.kind; }
      break;
    }
    default:
      throw new Error('Unknown change. Use add_exercise, update_exercise, remove_exercise, move_exercise or update_day.');
  }
  return normalizePlan(days);
}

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
export function todayView({ sessions, sets, state, today = todayISO(), library = [], plan = DEFAULT_PLAN }) {
  const todays = sessions.filter((s) => s.date === today).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const active = todays.find((s) => s.status === 'DONE');
  const day = dayByOrder(active ? active.dayOrder : state?.nextDayOrder || 1, plan);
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
export function planStart({ sessions, state, today = todayISO(), plan = DEFAULT_PLAN }) {
  const day = dayByOrder(state?.nextDayOrder || 1, plan);
  const existing = sessions.find((s) => s.date === today && s.dayOrder === day.order && s.status === 'DONE');
  if (existing) return { session: existing, created: false, nextDayOrder: state?.nextDayOrder || 1 };
  return {
    session: { date: today, dayOrder: day.order, status: day.kind === 'REST' ? 'REST' : 'DONE' },
    created: true,
    nextDayOrder: advance(day.order, plan),
  };
}

/** Skipping today: the same workout stays next. A rest day can't be skipped; it just counts as rested. */
export function planSkip({ state, today = todayISO(), notes, plan = DEFAULT_PLAN }) {
  const day = dayByOrder(state?.nextDayOrder || 1, plan);
  const rest = day.kind === 'REST';
  return {
    session: { date: today, dayOrder: day.order, status: rest ? 'REST' : 'SKIPPED', ...(notes ? { notes } : {}) },
    nextDayOrder: rest ? advance(day.order, plan) : day.order,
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
export function weekStrip(sessions, sets, today = todayISO(), plan = DEFAULT_PLAN) {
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
      label: pick ? (rested && !worked ? 'Rest' : dayByOrder(pick.dayOrder, plan).name) : null,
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
export function sessionsWithSets(sessions, sets, limit = 100, plan = DEFAULT_PLAN) {
  return [...sessions]
    .sort((a, b) => (a.date === b.date ? (b.createdAt || 0) - (a.createdAt || 0) : a.date < b.date ? 1 : -1))
    .slice(0, limit)
    .map((s) => {
      const d = dayByOrder(s.dayOrder, plan);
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
export function weeklyReport(sessions, sets, start = startOfWeek(todayISO()), plan = DEFAULT_PLAN) {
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
    skipped: inWeek.filter((s) => s.status === 'SKIPPED').map((s) => ({ date: s.date, day: dayByOrder(s.dayOrder, plan).name, notes: s.notes ?? null })),
    totalSets: thisSets.length,
    totalVolumeKg: volume(thisSets),
    sessions: inWeek.map((s) => {
      const ss = thisSets.filter((x) => x.sessionId === s.id);
      return { id: s.id, date: s.date, day: dayByOrder(s.dayOrder, plan).name, status: s.status, sets: ss.length, volumeKg: volume(ss) };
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
export function parseSheetLog(text, plan = DEFAULT_PLAN) {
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
    if (!date || !plan.some((d) => d.order === dayNo) || !name || !Number.isFinite(reps)) { skipped++; continue; }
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
