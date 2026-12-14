// Firebase: the shared killerkc12-build project (same as FinTrack Pro, MasteryTech and TaskBoard).
// Sign-in is the shared killerkc12.in session (auth.killerkc12.in); data lives in Firestore,
// cached on the phone so the app works without signal and syncs later.
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import config from './firebaseConfig.json';

const app = initializeApp(config);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
