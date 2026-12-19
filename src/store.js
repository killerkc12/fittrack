// A live copy of the signed-in user's FitTrack data. Firestore listeners keep it current (including
// writes made offline, which show at once and sync later); pages read it through api.js.
import { collection, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { db } from './firebase.js';
import { DEFAULT_PLAN, planFrom, storablePlan } from './lib/fit.js';

export const COLLECTIONS = {
  sessions: 'fitSessions',
  sets: 'fitSets',
  weights: 'fitWeights',
  custom: 'fitExercises',
  state: 'fitState',
};

const empty = () => ({ uid: null, ready: false, error: null, sessions: [], sets: [], weights: [], custom: [], state: { nextDayOrder: 1 }, plan: DEFAULT_PLAN, planSaved: false });
let data = empty();
const listeners = new Set();
let unsubs = [];

const emit = () => listeners.forEach((fn) => fn());
export const getData = () => data;
/** Calls `fn` whenever the data changes; returns the unsubscribe function. */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Replace part of the data (used for optimistic updates right after a write). */
export function patch(partial) {
  data = { ...data, ...partial };
  emit();
}

/** Start listening to a user's data (or stop, with null). Resolves once everything has loaded once. */
export function connect(uid) {
  unsubs.forEach((u) => u());
  unsubs = [];
  data = { ...empty(), uid };
  emit();
  if (!uid) return Promise.resolve();
  const keys = Object.keys(COLLECTIONS);
  const loaded = new Set();
  return new Promise((resolve) => {
    for (const key of keys) {
      const q = query(collection(db, COLLECTIONS[key]), where('userId', '==', uid));
      unsubs.push(onSnapshot(q, (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (key === 'state') {
          const { plan, ...state } = rows[0] || {};
          data = { ...data, state: { nextDayOrder: 1, ...state }, plan: planFrom(plan), planSaved: Boolean(plan) };
        }
        else data = { ...data, [key]: rows };
        loaded.add(key);
        if (loaded.size === keys.length && !data.ready) { data = { ...data, ready: true }; seedPlan(uid); resolve(); }
        emit();
      }, (err) => {
        // A collection the database rules don't allow yet (rules not published) shouldn't block the app.
        console.error(`FitTrack: ${COLLECTIONS[key]}`, err);
        loaded.add(key);
        data = { ...data, error: err.code === 'permission-denied' ? 'permission' : err.message };
        if (loaded.size === keys.length && !data.ready) { data = { ...data, ready: true }; resolve(); }
        emit();
      }));
    }
  });
}

/**
 * The first time someone opens FitTrack, save the starting plan to their account, so the app and
 * the Claude connector both read the same copy from then on (and it can be edited).
 */
function seedPlan(uid) {
  if (data.planSaved || data.error) return;
  setDoc(doc(db, COLLECTIONS.state, uid), { userId: uid, plan: storablePlan(DEFAULT_PLAN) }, { merge: true })
    .catch((err) => console.error('FitTrack: saving the starting plan failed', err));
}
