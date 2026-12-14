import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useLive } from '../useLive.js';
import { GROUPS } from '../lib/library.js';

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
      onLogged(saved);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`card exercise ${exercise.isWarmup ? 'warmup' : ''}`}>
      <header>
        <h3>{exercise.name}{exercise.extra && <span className="tag">added</span>}</h3>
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
                  </span>
                  <button className="link" onClick={() => onDeleted(s.id)} aria-label={`Delete set ${s.setNumber}`}>
                    ✕
                  </button>
                </li>
              ))}
            </ol>
          )}
          <div className="logger">
            <label>
              kg
              <input aria-label={`${exercise.name} weight in kg`} inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="0" />
            </label>
            <label>
              reps
              <input aria-label={`${exercise.name} reps`} inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} placeholder="10" />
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

/** Pick an exercise from the library to add to today's workout. */
function AddExercise({ sessionId, current }) {
  const [lib, setLib] = useState([]);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open) api.library().then(setLib); }, [open]);
  if (!open) return <button className="block" onClick={() => setOpen(true)}>+ Add another exercise</button>;
  const choices = lib.filter((e) => e.group !== 'Warm-up' && !current.includes(e.name));
  return (
    <div className="card">
      <label className="field">
        Add an exercise to today
        <select defaultValue="" onChange={async (e) => { if (e.target.value) { await api.addExtra(sessionId, e.target.value); setOpen(false); } }}>
          <option value="" disabled>Choose…</option>
          {GROUPS.filter((g) => g !== 'Warm-up').map((g) => (
            <optgroup key={g} label={g}>
              {choices.filter((e) => e.group === g).map((e) => <option key={e.name}>{e.name}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <button className="link" onClick={() => setOpen(false)}>Cancel</button>
    </div>
  );
}

export default function Today() {
  const [skipNote, setSkipNote] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  const [both, error, load] = useLive(async () => {
    const today = await api.today();
    const session = today.activeSessionId ? await api.session(today.activeSessionId) : null;
    return { today, sets: session?.sets ?? [] };
  });
  const data = both?.today;
  const sets = both?.sets ?? [];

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
  }

  async function skip() {
    await api.skip(skipNote.trim() || undefined);
    setSkipNote('');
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
      {!online && <p className="notice">You're offline. Sets you log are saved on this phone and sync when you're back online.</p>}

      {!activeSessionId && (
        <div className="card ask">
          <h2>Working out today?</h2>
          {skippedToday && <p className="muted">You skipped earlier today. It’ll still be here tomorrow.</p>}
          <button className="primary block" onClick={start}>
            Yes, start workout
          </button>
          <input
            className="block"
            aria-label="Reason for skipping (optional)"
            maxLength={200}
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
          onLogged={() => {}}
          onDeleted={(id) => api.deleteSet(id)}
        />
      ))}

      {activeSessionId && <AddExercise sessionId={activeSessionId} current={exercises.map((e) => e.name)} />}
    </div>
  );
}
