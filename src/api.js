// The app's data functions. Same shape as the old REST API, now over Firestore + the pure logic in
// lib/fit.js. Writes show at once (offline too) and sync when there's a connection.
import { arrayUnion, collection, deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase.js';
import { COLLECTIONS, getData, patch } from './store.js';
import {
  DEFAULT_PLAN, editPlan, storablePlan, exerciseHistory, exerciseList, nextSetNumber, parseSheetLog, planSkip, planStart, sessionsWithSets,
  todayISO, todayView, weeklyReport, weightSeries,
  weekStrip, workoutSummary,
} from './lib/fit.js';
import { buildLibrary } from './lib/library.js';
import { dayStreak, heatmap, isNewBest, setsByGroup, weekTotals } from './lib/stats.js';

const uid = () => {
  const u = getData().uid;
  if (!u) throw new Error('Not signed in');
  return u;
};
const newId = (col) => doc(collection(db, col)).id;

// Don't wait for the server (that never happens offline); report failures instead.
const failures = new Set();
export const onWriteError = (fn) => { failures.add(fn); return () => failures.delete(fn); };
const send = (p) => { p.catch((err) => { console.error('Kasrat write failed', err); failures.forEach((fn) => fn(err)); }); };

const upsert = (key, row) => patch({ [key]: [...getData()[key].filter((x) => x.id !== row.id), row] });
const removeLocal = (key, id) => patch({ [key]: getData()[key].filter((x) => x.id !== id) });

function setNextDayOrder(order) {
  const u = uid();
  patch({ state: { ...getData().state, nextDayOrder: order } });
  send(setDoc(doc(db, COLLECTIONS.state, u), { userId: u, nextDayOrder: order }, { merge: true }));
}

function saveSession(s) {
  const row = { id: newId(COLLECTIONS.sessions), userId: uid(), createdAt: Date.now(), ...s };
  upsert('sessions', row);
  const { id, ...fields } = row;
  send(setDoc(doc(db, COLLECTIONS.sessions, id), fields));
  return row;
}

const plan = () => getData().plan;
const library = () => buildLibrary(getData().custom, plan());

/** Saves the whole plan to the user's fitState document (shows at once, syncs later). */
function savePlan(next) {
  const u = uid();
  patch({ plan: next, planSaved: true });
  send(setDoc(doc(db, COLLECTIONS.state, u), { userId: u, plan: storablePlan(next) }, { merge: true }));
  return next;
}

export const api = {
  async today() {
    const d = getData();
    return todayView({ sessions: d.sessions, sets: d.sets, state: d.state, today: todayISO(), library: library(), plan: d.plan });
  },
  async start() {
    const d = getData();
    const r = planStart({ sessions: d.sessions, state: d.state, today: todayISO(), plan: d.plan });
    if (!r.created) return r.session;
    const session = saveSession(r.session);
    setNextDayOrder(r.nextDayOrder);
    return session;
  },
  async skip(notes) {
    const r = planSkip({ state: getData().state, today: todayISO(), notes, plan: plan() });
    const session = saveSession(r.session);
    if (r.nextDayOrder !== getData().state.nextDayOrder) setNextDayOrder(r.nextDayOrder);
    return session;
  },
  async setNext(order) {
    if (!plan().some((d) => d.order === order)) throw new Error('No such day');
    setNextDayOrder(order);
    return { nextDayOrder: order };
  },
  async days() { return plan(); },
  /** Remember (on the account, so it holds on every device) that the welcome tour was seen. */
  async setTourSeen() {
    const u = uid();
    patch({ state: { ...getData().state, tourSeen: true } });
    send(setDoc(doc(db, COLLECTIONS.state, u), { userId: u, tourSeen: true }, { merge: true }));
  },
  /** Apply one change to the plan (see editPlan in lib/fit.js); throws with a message if it can't. */
  async editPlan(change) { return savePlan(editPlan(plan(), change)); },
  /** Go back to the built-in starting plan. Logged workouts are kept. */
  async resetPlan() { return savePlan(DEFAULT_PLAN); },
  async sessions() { const d = getData(); return sessionsWithSets(d.sessions, d.sets, 100, d.plan); },
  async session(id) {
    const d = getData();
    const s = sessionsWithSets(d.sessions.filter((x) => x.id === id), d.sets, 1, d.plan)[0];
    if (!s) throw new Error('Session not found');
    return { ...s, sets: d.sets.filter((x) => x.sessionId === id).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)) };
  },
  /** Log a set (works offline: it shows at once and syncs later). */
  async logSet(sessionId, set) {
    const d = getData();
    const session = d.sessions.find((s) => s.id === sessionId);
    if (!session) throw new Error('Start the workout first');
    const weightKg = Math.max(0, Math.min(1000, Number(set.weightKg) || 0));
    const reps = Math.max(0, Math.min(1000, Math.round(Number(set.reps) || 0)));
    const row = {
      id: newId(COLLECTIONS.sets), userId: uid(), sessionId, date: session.date,
      exerciseName: String(set.exerciseName).slice(0, 120), setNumber: nextSetNumber(d.sets, sessionId, set.exerciseName),
      weightKg, reps, createdAt: Date.now(),
      ...(set.plannedExerciseId && !String(set.plannedExerciseId).startsWith('extra-') ? { plannedExerciseId: String(set.plannedExerciseId) } : {}),
      ...(set.notes ? { notes: String(set.notes).slice(0, 500) } : {}),
    };
    upsert('sets', row);
    const { id, ...fields } = row;
    send(setDoc(doc(db, COLLECTIONS.sets, id), fields));
    return row;
  },
  async deleteSet(id) {
    removeLocal('sets', id);
    send(deleteDoc(doc(db, COLLECTIONS.sets, id)));
  },
  /** Add an exercise that isn't in today's plan to the workout in progress. */
  async addExtra(sessionId, name) {
    const s = getData().sessions.find((x) => x.id === sessionId);
    if (!s) throw new Error('Start the workout first');
    upsert('sessions', { ...s, extras: [...new Set([...(s.extras || []), name])] });
    send(updateDoc(doc(db, COLLECTIONS.sessions, sessionId), { extras: arrayUnion(name) }));
  },
  async exercises() { return exerciseList(getData().sets); },
  async history(name) { return exerciseHistory(getData().sets, name); },
  /** Streak and this week's totals, for the Today header. */
  async glance() { const d = getData(); const t = todayISO(); return { streak: dayStreak(d.sessions, d.sets, t), week: weekTotals(d.sessions, d.sets, t) }; },
  /** Everything the Progress overview shows. */
  async overview() {
    const d = getData(); const t = todayISO();
    return { streak: dayStreak(d.sessions, d.sets, t), week: weekTotals(d.sessions, d.sets, t), heatmap: heatmap(d.sessions, d.sets, t, 12), groups: setsByGroup(d.sets, t), weights: weightSeries(d.weights) };
  },
  /** Was this just-logged set a new heaviest weight for its exercise? */
  isNewBest(set) { return isNewBest(getData().sets, set); },
  async week() { const d = getData(); return weekStrip(d.sessions, d.sets, todayISO(), d.plan); },
  async summary(id) { return workoutSummary(id, getData().sets); },
  async weekly(start) { const d = getData(); return weeklyReport(d.sessions, d.sets, start, d.plan); },

  /* Body weight */
  async weights() { return weightSeries(getData().weights); },
  async addWeight(date, kg) {
    const value = Math.round(Number(kg) * 10) / 10;
    if (!(value > 20 && value < 400)) throw new Error('Enter your weight in kg');
    const row = { id: newId(COLLECTIONS.weights), userId: uid(), date, kg: value, createdAt: Date.now() };
    upsert('weights', row);
    const { id, ...fields } = row;
    send(setDoc(doc(db, COLLECTIONS.weights, id), fields));
    return row;
  },
  async deleteWeight(id) { removeLocal('weights', id); send(deleteDoc(doc(db, COLLECTIONS.weights, id))); },

  /* Exercise library */
  async library() { return library(); },
  async addCustom({ name, group, note }) {
    const clean = String(name || '').trim().slice(0, 80);
    if (!clean) throw new Error('Give the exercise a name');
    if (library().some((e) => e.name.toLowerCase() === clean.toLowerCase())) throw new Error('That exercise is already in the library');
    const row = { id: newId(COLLECTIONS.custom), userId: uid(), name: clean, group: group || 'Other', createdAt: Date.now(), ...(note?.trim() ? { note: note.trim().slice(0, 200) } : {}) };
    upsert('custom', row);
    const { id, ...fields } = row;
    send(setDoc(doc(db, COLLECTIONS.custom, id), fields));
    return row;
  },
  async deleteCustom(id) { removeLocal('custom', id); send(deleteDoc(doc(db, COLLECTIONS.custom, id))); },

  /**
   * Import the Google Sheet "Log" tab (CSV). Sets go into the matching day's session (reusing one
   * already there); a set already logged with the same exercise and set number is skipped, so
   * importing the same file twice adds nothing.
   */
  async importSheet(text) {
    const parsed = parseSheetLog(text, plan());
    const u = uid();
    const d = getData();
    let batch = writeBatch(db);
    let ops = 0;
    const commits = [];
    const add = (col, id, fields) => {
      batch.set(doc(db, col, id), fields);
      if (++ops === 450) { commits.push(batch.commit()); batch = writeBatch(db); ops = 0; }
    };
    let sets = 0;
    let duplicates = 0;
    const newSessions = [];
    const newSets = [];
    for (const s of parsed.sessions) {
      let session = d.sessions.find((x) => x.date === s.date && x.dayOrder === s.dayOrder && x.status === 'DONE');
      if (!session) {
        session = { id: newId(COLLECTIONS.sessions), userId: u, date: s.date, dayOrder: s.dayOrder, status: 'DONE', createdAt: Date.now() };
        newSessions.push(session);
        const { id, ...f } = session;
        add(COLLECTIONS.sessions, id, f);
      }
      const existing = [...d.sets, ...newSets].filter((x) => x.sessionId === session.id);
      for (const st of s.sets) {
        if (existing.some((x) => x.exerciseName === st.exerciseName && x.setNumber === st.setNumber)) { duplicates++; continue; }
        const row = { id: newId(COLLECTIONS.sets), userId: u, sessionId: session.id, date: s.date, createdAt: Date.now(), ...st };
        newSets.push(row);
        const { id, ...f } = row;
        add(COLLECTIONS.sets, id, f);
        sets++;
      }
    }
    if (ops) commits.push(batch.commit());
    patch({ sessions: [...d.sessions, ...newSessions], sets: [...d.sets, ...newSets] });
    commits.forEach(send);
    return { sets, sessions: newSessions.length, duplicates, skipped: parsed.skipped, dateOrder: parsed.dateOrder };
  },
};
