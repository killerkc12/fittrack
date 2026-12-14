import { useState } from 'react';
import { api } from '../api.js';
import { useLive } from '../useLive.js';
import { addDays, startOfWeek, todayISO } from '../lib/fit.js';

const shiftWeek = (iso, weeks) => addDays(iso, weeks * 7);

const fmtSet = (s) => (s ? `${s.weightKg || 'BW'}×${s.reps}` : '–');

export default function Weekly() {
  const [start, setStart] = useState(() => startOfWeek(todayISO()));
  const [report] = useLive(() => api.weekly(start), [start]);

  if (!report) return <div className="page muted">Loading…</div>;

  return (
    <div className="page">
      <h1>Weekly report</h1>
      <div className="weeknav">
        <button aria-label="Previous week" onClick={() => setStart(shiftWeek(report.start, -1))}>‹</button>
        <span>
          {report.start} → {report.end}
        </span>
        <button aria-label="Next week" disabled={report.start >= startOfWeek(todayISO())} onClick={() => setStart(shiftWeek(report.start, 1))}>›</button>
      </div>

      <div className="stats">
        <div className="stat">
          <strong>{report.workoutsDone}</strong>
          <span>{report.workoutsDone === 1 ? 'workout' : 'workouts'}</span>
        </div>
        <div className="stat">
          <strong>{report.skipped.length}</strong>
          <span>skipped</span>
        </div>
        <div className="stat">
          <strong>{report.totalSets}</strong>
          <span>{report.totalSets === 1 ? 'set' : 'sets'}</span>
        </div>
        <div className="stat">
          <strong>{Math.round(report.totalVolumeKg).toLocaleString()}</strong>
          <span>kg volume</span>
        </div>
      </div>

      {report.skipped.length > 0 && (
        <section className="card">
          <h3>Skipped</h3>
          {report.skipped.map((s) => (
            <p key={s.date + s.day} className="history-line">
              {s.date} · {s.day}
              {s.notes ? ` — ${s.notes}` : ''}
            </p>
          ))}
        </section>
      )}

      <section className="card">
        <h3>Exercises</h3>
        {report.exercises.length === 0 ? (
          <p className="muted">Nothing logged this week.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Exercise</th>
                <th>Best</th>
                <th>Last wk</th>
                <th>Vol</th>
              </tr>
            </thead>
            <tbody>
              {report.exercises.map((e) => (
                <tr key={e.name}>
                  <td>
                    {e.name}
                    {e.isPersonalBest && <span className="pb"> PB</span>}
                  </td>
                  <td>{fmtSet(e.best)}</td>
                  <td>{fmtSet(e.previousBest)}</td>
                  <td>{Math.round(e.volumeKg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
