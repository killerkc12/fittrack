import { useState } from 'react';
import { ssoSignOut } from '@killerkc12/shared';
import { Check, ChevronRight, Compass, FileUp, ListChecks, LogOut } from 'lucide-react';
import { openTour } from '../nav.js';
import { api } from '../api.js';
import { auth } from '../firebase.js';
import PlanEditor from './PlanEditor.jsx';
import ClaudeCard from '../ClaudeCard.jsx';
import { useLive } from '../useLive.js';
import { getData } from '../store.js';

export default function Settings() {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [next] = useLive(() => getData().state.nextDayOrder);
  const [plan] = useLive(() => getData().plan);
  const [editingPlan, setEditingPlan] = useState(false);

  async function jumpTo(order) {
    await api.setNext(order);
    setStatus(`Next workout set to Day ${order}.`);
  }

  async function importFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const r = await api.importSheet(await file.text());
      const parts = [`Imported ${r.sets} set${r.sets === 1 ? '' : 's'}${r.sessions ? ` into ${r.sessions} new workout${r.sessions === 1 ? '' : 's'}` : ''}.`];
      if (r.duplicates) parts.push(`${r.duplicates} were already here.`);
      if (r.skipped) parts.push(`${r.skipped} row${r.skipped === 1 ? '' : 's'} couldn't be read (date, day number or reps missing).`);
      parts.push(`Dates read as ${r.dateOrder === 'MDY' ? 'month/day/year' : 'day/month/year'}.`);
      setStatus(parts.join(' '));
    } catch (err) {
      setStatus(`Couldn't import: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  if (editingPlan) return <PlanEditor onClose={() => { setEditingPlan(false); window.scrollTo(0, 0); }} />;

  return (
    <div className="page">
      <h1>Settings</h1>

      <section className="card">
        <h3>Workout plan</h3>
        <p className="muted small">Change the exercises, sets and reps for each day. Claude uses the same plan.</p>
        <button className="ghost block" onClick={() => { setEditingPlan(true); window.scrollTo(0, 0); }}>
          <ListChecks size={18} /> Edit your plan <ChevronRight size={16} />
        </button>
      </section>

      <section className="card">
        <h3>Next workout</h3>
        <p className="muted small">Did a different day than planned? Pick the one you want next.</p>
        <ul className="radiolist" role="radiogroup" aria-label="Next workout">
          {(plan || []).map((d) => (
            <li key={d.id}>
              <button role="radio" aria-checked={next === d.order} className={next === d.order ? 'on' : ''} onClick={() => jumpTo(d.order)}>
                <span className="radio-num">{d.order}</span>
                <span className="radio-name">{d.name}</span>
                {next === d.order && <Check size={18} className="accent-text" />}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h3>Import your Google Sheet log</h3>
        <p className="muted small">
          In the Sheet, open the <b>Log</b> tab, then File → Download → CSV. Columns: Date, Workout day ("Day 3 - Legs"),
          Exercise, Set, Weight (kg), Reps, Notes. Importing the same file again won't add anything twice.
        </p>
        <label className="block filepick">
          <FileUp size={18} /> {busy ? 'Importing…' : 'Choose the CSV file'}
          <input type="file" accept=".csv,text/csv" onChange={importFile} disabled={busy} />
        </label>
      </section>

      <ClaudeCard />

      <section className="card">
        <h3>Help</h3>
        <p className="muted small">A quick look at how FitTrack works, and how to connect Claude.</p>
        <button className="ghost block" onClick={openTour}><Compass size={18} /> Replay the tour</button>
      </section>

      <section className="card">
        <h3>Account</h3>
        <p className="muted small">Signed in as {auth.currentUser?.email || auth.currentUser?.displayName || 'you'}. One account for every killerkc12.in app.</p>
        <button className="ghost block" onClick={() => ssoSignOut(auth)}><LogOut size={16} /> Sign out</button>
      </section>

      {status && <p className="toast" role="status" onClick={() => setStatus('')}>{status}</p>}
    </div>
  );
}
