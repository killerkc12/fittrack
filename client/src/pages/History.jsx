import { useEffect, useState } from 'react';
import { api } from '../api.js';

const STATUS = { DONE: '✅ Done', SKIPPED: '⏭️ Skipped', REST: '😴 Rest' };

function groupByExercise(sets) {
  const map = new Map();
  for (const s of sets) {
    if (!map.has(s.exerciseName)) map.set(s.exerciseName, []);
    map.get(s.exerciseName).push(s);
  }
  return [...map.entries()];
}

export default function History() {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.sessions().then(setSessions).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="page error">{error}</div>;
  if (!sessions) return <div className="page muted">Loading…</div>;

  return (
    <div className="page">
      <h1>History</h1>
      {sessions.length === 0 && <p className="muted">No sessions yet. Start one from Today.</p>}
      {sessions.map((s) => (
        <section key={s.id} className="card">
          <header>
            <h3>
              {s.date} · {s.day?.name}
            </h3>
            <span className="target">{STATUS[s.status]}</span>
          </header>
          {s.notes && <p className="muted">{s.notes}</p>}
          {groupByExercise(s.sets ?? []).map(([name, sets]) => (
            <p key={name} className="history-line">
              <strong>{name}</strong>: {sets.map((x) => `${x.weightKg || 'BW'}×${x.reps}`).join(', ')}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
