import { useCallback, useEffect, useState } from 'react';
import { api, flushQueue, pendingCount } from '../api.js';

const lines = (text) => (text ? text.split('\n').filter(Boolean) : []);

function ExerciseCard({ exercise, sessionId, sets, onLogged, onDeleted }) {
  const [open, setOpen] = useState(null); // 'how' | 'form' | null
  const mine = sets.filter((s) => s.exerciseName === exercise.name);
  const last = exercise.lastSets ?? [];
  const template = last[mine.length] ?? last[last.length - 1];
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [busy, setBusy] = useState(false);

  // Pre-fill from the matching set last time.
  useEffect(() => {
    setWeight(template ? String(template.weightKg) : '');
    setReps(template ? String(template.reps) : '');
  }, [template?.weightKg, template?.reps, mine.length]);

  async function log() {
    if (reps === '') return;
    setBusy(true);
    try {
      const saved = await api.logSet(sessionId, {
        exerciseName: exercise.name,
        plannedExerciseId: exercise.id,
        weightKg: Number(weight) || 0,
        reps: Number(reps),
      });
      onLogged({ ...saved, setNumber: saved.setNumber ?? mine.length + 1 });
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`card exercise ${exercise.isWarmup ? 'warmup' : ''}`}>
      <header>
        <h3>{exercise.name}</h3>
        <span className="target">
          {exercise.sets} × {exercise.reps}
          {exercise.rest ? ` · rest ${exercise.rest}` : ''}
        </span>
      </header>
      {exercise.notes && <p className="muted">{exercise.notes}</p>}

      {last.length > 0 && (
        <p className="last">
          Last time: {last.map((s) => `${s.weightKg || 'BW'}×${s.reps}`).join(', ')}
        </p>
      )}

      {!exercise.isWarmup && sessionId && (
        <>
          {mine.length > 0 && (
            <ol className="sets">
              {mine.map((s) => (
                <li key={s.id}>
                  <span>
                    Set {s.setNumber}: {s.weightKg || 'BW'} kg × {s.reps}
                    {s.pending && <em> (offline, will sync)</em>}
                  </span>
                  {!s.pending && (
                    <button className="link" onClick={() => onDeleted(s.id)} aria-label="Delete set">
                      ✕
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
          <div className="logger">
            <label>
              kg
              <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="0" />
            </label>
            <label>
              reps
              <input inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} placeholder="10" />
            </label>
            <button className="primary" onClick={log} disabled={busy || reps === ''}>
              Log set {mine.length + 1}
            </button>
          </div>
        </>
      )}

      <div className="toggles">
        {exercise.howTo && (
          <button className={open === 'how' ? 'on' : ''} onClick={() => setOpen(open === 'how' ? null : 'how')}>
            How to do it
          </button>
        )}
        {exercise.formCheck && (
          <button className={open === 'form' ? 'on' : ''} onClick={() => setOpen(open === 'form' ? null : 'form')}>
            Form check
          </button>
        )}
      </div>
      {open === 'how' && (
        <ol className="steps">
          {lines(exercise.howTo).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ol>
      )}
      {open === 'form' && (
        <ul className="checks">
          {lines(exercise.formCheck).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Today() {
  const [data, setData] = useState(null);
  const [sets, setSets] = useState([]);
  const [error, setError] = useState(null);
  const [skipNote, setSkipNote] = useState('');
  const [pending, setPending] = useState(pendingCount());

  const load = useCallback(async () => {
    try {
      setError(null);
      if (navigator.onLine) await flushQueue();
      setPending(pendingCount());
      const today = await api.today();
      setData(today);
      if (today.activeSessionId) {
        const session = await api.session(today.activeSessionId);
        setSets(session.sets);
      } else {
        setSets([]);
      }
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div className="page">
        <p className="error">{error}</p>
        <button onClick={load}>Retry</button>
      </div>
    );
  }
  if (!data) return <div className="page muted">Loading…</div>;

  const { day, exercises, activeSessionId, skippedToday } = data;

  async function start() {
    await api.start();
    load();
  }

  async function skip() {
    await api.skip(skipNote || undefined);
    setSkipNote('');
    load();
  }

  if (day.kind === 'REST' && !activeSessionId) {
    return (
      <div className="page">
        <p className="eyebrow">Day {day.order}</p>
        <h1>Rest day 😴</h1>
        <p className="muted">Recover today. A light walk is fine.</p>
        <button className="primary block" onClick={start}>
          Got it, move to the next day
        </button>
      </div>
    );
  }

  return (
    <div className="page">
      <p className="eyebrow">
        Day {day.order} · {data.date}
      </p>
      <h1>{day.name}</h1>
      {pending > 0 && <p className="notice">{pending} set(s) waiting to sync.</p>}

      {!activeSessionId && (
        <div className="card ask">
          <h2>Working out today?</h2>
          {skippedToday && <p className="muted">You skipped earlier today. It’ll still be here tomorrow.</p>}
          <button className="primary block" onClick={start}>
            Yes, start workout
          </button>
          <input
            className="block"
            placeholder="Reason for skipping (optional)"
            value={skipNote}
            onChange={(e) => setSkipNote(e.target.value)}
          />
          <button className="block" onClick={skip}>
            No, move it to tomorrow
          </button>
        </div>
      )}

      {exercises.map((ex) => (
        <ExerciseCard
          key={ex.id}
          exercise={ex}
          sessionId={activeSessionId}
          sets={sets}
          onLogged={(s) => setSets((prev) => [...prev, s])}
          onDeleted={async (id) => {
            await api.deleteSet(id);
            setSets((prev) => prev.filter((s) => s.id !== id));
          }}
        />
      ))}
    </div>
  );
}
