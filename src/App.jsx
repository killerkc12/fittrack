import { Component, useEffect, useState, useSyncExternalStore } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { BookOpen, CalendarDays, Dumbbell, Settings as Cog, TrendingUp } from 'lucide-react';
import { AppSwitcher, identifyUser, ssoSignIn } from '@killerkc12/shared';
import { auth } from './firebase.js';
import { connect, getData, subscribe } from './store.js';
import { api, onWriteError } from './api.js';
import Tour from './Tour.jsx';
import Landing from './Landing.jsx';
import Today from './pages/Today.jsx';
import History from './pages/History.jsx';
import Progress from './pages/Progress.jsx';
import Library from './pages/Library.jsx';
import Settings from './pages/Settings.jsx';
import { scrollToTop } from './nav.js';

/** Shows a message instead of a blank screen if a page crashes. */
class PageBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error('Kasrat page error', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page">
        <p className="error">Something went wrong on this page.</p>
        <button onClick={() => this.setState({ error: null })}>Try again</button>
      </div>
    );
  }
}

const TABS = [
  { id: 'today', label: 'Today', Icon: Dumbbell },
  { id: 'history', label: 'History', Icon: CalendarDays },
  { id: 'progress', label: 'Progress', Icon: TrendingUp },
  { id: 'library', label: 'Exercises', Icon: BookOpen },
  { id: 'settings', label: 'Settings', Icon: Cog },
];

export function Shell() {
  const [tab, setTab] = useState('today');
  const data = useSyncExternalStore(subscribe, getData);
  const [writeError, setWriteError] = useState('');
  const [replayTour, setReplayTour] = useState(false);
  useEffect(() => {
    const nav = (e) => { setTab(e.detail); scrollToTop(); };
    const tour = () => setReplayTour(true);
    window.addEventListener('fittrack:nav', nav);
    window.addEventListener('fittrack:tour', tour);
    return () => { window.removeEventListener('fittrack:nav', nav); window.removeEventListener('fittrack:tour', tour); };
  }, []);
  useEffect(() => onWriteError((err) => setWriteError(err.code === 'permission-denied'
    ? "Couldn't save: the database doesn't allow Kasrat's data yet (its security rules need publishing)."
    : `Couldn't save: ${err.message}`)), []);

  if (!data.ready) return <div className="page muted">Loading your workouts…</div>;
  // First visit (on this account, any device), or replayed from Settings.
  if (replayTour || (!data.state.tourSeen && !data.error)) {
    return <Tour onDone={() => { setReplayTour(false); setTab('today'); if (!data.state.tourSeen) api.setTourSeen().catch(() => {}); }} />;
  }
  return (
    <div className="app">
      <header className="topbar">
        <span className="brand"><span className="mark" aria-hidden>KS</span>Kasrat</span>
        <AppSwitcher current="fittrack" />
      </header>
      {(data.error === 'permission' || writeError) && (
        <p className="notice banner" role="alert">
          {writeError || "Kasrat can't read your data yet: the database's security rules need publishing in the Firebase console."}
        </p>
      )}
      <main className="content">
        <PageBoundary key={tab}>
        {tab === 'today' && <Today />}
        {tab === 'history' && <History />}
        {tab === 'progress' && <Progress />}
        {tab === 'library' && <Library />}
        {tab === 'settings' && <Settings />}
        </PageBoundary>
      </main>
      <nav className="tabbar" aria-label="Sections">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => { setTab(t.id); scrollToTop(); }}>
            <t.Icon size={22} strokeWidth={tab === t.id ? 2.4 : 1.8} aria-hidden />
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  // undefined = still checking, null = signed out
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    let tried = false;
    return onAuthStateChanged(auth, async (u) => {
      if (u) {
        identifyUser(u.uid);
        setUser(u);
        connect(u.uid);
        return;
      }
      connect(null);
      // Signed out here: pick up the shared killerkc12.in session if there is one.
      if (!tried) {
        tried = true;
        const signedIn = await ssoSignIn(auth);
        if (signedIn) return; // onAuthStateChanged fires again with the user
      }
      setUser(null);
    });
  }, []);

  if (user === undefined) return <div className="page muted">Loading…</div>;
  if (!user) return <Landing />;
  return <Shell />;
}
