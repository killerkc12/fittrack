import { useState } from 'react';
import { ssoSignOut } from '@killerkc12/shared';
import { api } from '../api.js';
import { auth } from '../firebase.js';
import { PLAN } from '../lib/fit.js';
import { useLive } from '../useLive.js';
import { getData } from '../store.js';

export default function Settings() {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [next] = useLive(() => getData().state.nextDayOrder);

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

  return (
    <div className="page">
      <h1>Settings</h1>

      <section className="card">
        <h3>Change the next workout</h3>
        <p className="muted">Did a different day than planned? Point the rotation at the right one.</p>
        {PLAN.map((d) => (
          <button key={d.id} className={`block ${next === d.order ? 'current' : ''}`} aria-current={next === d.order ? 'true' : undefined} onClick={() => jumpTo(d.order)}>
            Day {d.order} · {d.name}{next === d.order ? ' (next)' : ''}
          </button>
        ))}
      </section>

      <section className="card">
        <h3>Import your Google Sheet log</h3>
        <p className="muted">
          In the Sheet, open the <b>Log</b> tab, then File → Download → CSV. Columns: Date, Workout day ("Day 3 - Legs"),
          Exercise, Set, Weight (kg), Reps, Notes. Importing the same file again won't add anything twice.
        </p>
        <label className="block filepick">
          {busy ? 'Importing…' : 'Choose the CSV file'}
          <input type="file" accept=".csv,text/csv" onChange={importFile} disabled={busy} />
        </label>
      </section>

      <section className="card">
        <h3>Account</h3>
        <p className="muted">Signed in as {auth.currentUser?.email || auth.currentUser?.displayName || 'you'}. One account for every killerkc12.in app.</p>
        <button className="block" onClick={() => ssoSignOut(auth)}>Sign out</button>
      </section>

      {status && <p className="notice" role="status">{status}</p>}
    </div>
  );
}
