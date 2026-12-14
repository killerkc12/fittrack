import { useState } from 'react';
import Today from './pages/Today.jsx';
import History from './pages/History.jsx';
import Progress from './pages/Progress.jsx';
import Weekly from './pages/Weekly.jsx';
import Settings from './pages/Settings.jsx';

const TABS = [
  { id: 'today', label: 'Today', icon: '🏋️' },
  { id: 'history', label: 'History', icon: '📅' },
  { id: 'progress', label: 'Progress', icon: '📈' },
  { id: 'weekly', label: 'Week', icon: '🧾' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
];

export default function App() {
  const [tab, setTab] = useState('today');

  return (
    <div className="app">
      <main className="content">
        {tab === 'today' && <Today />}
        {tab === 'history' && <History />}
        {tab === 'progress' && <Progress />}
        {tab === 'weekly' && <Weekly />}
        {tab === 'settings' && <Settings />}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            <span aria-hidden>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
