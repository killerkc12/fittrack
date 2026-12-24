// In-memory Firestore: reads come from window.__seed (see seed.js); writes are accepted and ignored
// (the app updates its own copy at once, like it does offline).
import { seed } from './seed.js';
const data = seed();
let n = 1;
export const initializeFirestore = () => ({});
export const persistentLocalCache = () => ({});
export const persistentMultipleTabManager = () => ({});
export const collection = (_db, name) => ({ name });
export const where = (field, _op, value) => ({ field, value });
export const query = (col, w) => ({ name: col.name, w });
export const doc = (_db, name, id) => (typeof _db === 'object' && _db?.name ? { col: _db.name, id: `id${n++}` } : { col: name, id: id ?? `id${n++}` });
export const onSnapshot = (q, next) => {
  const rows = (data[q.name] || []).filter((r) => !q.w || r[q.w.field] === q.w.value);
  setTimeout(() => next({ docs: rows.map(({ id, ...rest }) => ({ id, data: () => rest })) }), 0);
  return () => {};
};
export const setDoc = async () => {};
export const updateDoc = async () => {};
export const deleteDoc = async () => {};
export const arrayUnion = (...v) => v;
export const writeBatch = () => ({ set() {}, update() {}, delete() {}, commit: async () => {} });
export const getDoc = async () => ({ exists: () => false, data: () => ({}) });
export const getDocs = async () => ({ docs: [] });
export const serverTimestamp = () => Date.now();
