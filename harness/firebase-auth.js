const user = { uid: 'u1', displayName: 'Kiran Test', email: 'k@example.com', getIdToken: async () => 'x' };
export const getAuth = () => ({ currentUser: user });
export const onAuthStateChanged = (_a, cb) => { setTimeout(() => cb(user), 0); return () => {}; };
export const signOut = async () => {};
export const signInWithCustomToken = async () => ({ user });
