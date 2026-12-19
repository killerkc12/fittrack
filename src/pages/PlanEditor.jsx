import { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { useLive } from '../useLive.js';

const KIND_LABEL = { WORKOUT: 'Workout', CARDIO: 'Cardio', REST: 'Rest' };

/** One exercise's fields, for adding or editing. */
function ExerciseForm({ initial, library, onSave, onCancel, saveLabel }) {
  const [f, setF] = useState({ name: '', sets: '3', reps: '8–12', rest: '', notes: '', ...initial });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function submit(e) {
    e.preventDefault();
    // Picking a library exercise brings its how-to and form check along.
    const lib = library.find((x) => x.name.toLowerCase() === f.name.trim().toLowerCase());
    onSave({ ...f, name: f.name.trim(), ...(lib ? { howTo: lib.howTo ?? null, formCheck: lib.formCheck ?? null, notes: f.notes || lib.note || '' } : {}) });
  }

  return (
    <form className="planform" onSubmit={submit}>
      <label className="field">Exercise
        <input list="plan-library" value={f.name} onChange={set('name')} placeholder="Search or type a name" required maxLength={80} autoFocus />
      </label>
      <div className="row3">
        <label className="field">Sets<input value={f.sets} onChange={set('sets')} maxLength={20} /></label>
        <label className="field">Reps<input value={f.reps} onChange={set('reps')} maxLength={20} /></label>
        <label className="field">Rest<input value={f.rest ?? ''} onChange={set('rest')} placeholder="90 sec" maxLength={20} /></label>
      </div>
      <label className="field">Note (optional)<input value={f.notes ?? ''} onChange={set('notes')} maxLength={300} /></label>
      <div className="row2">
        <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="primary">{saveLabel}</button>
      </div>
    </form>
  );
}

export default function PlanEditor({ onClose }) {
  const [plan] = useLive(() => api.days());
  const [lib] = useLive(() => api.library());
  const [dayNo, setDayNo] = useState(1);
  const [editing, setEditing] = useState(null); // exercise id, or 'new'
  const [msg, setMsg] = useState('');
  if (!plan || !lib) return <div className="page muted">Loading…</div>;

  const day = plan.find((d) => d.order === dayNo) ?? plan[0];
  const run = async (change, done) => {
    try { await api.editPlan({ day: day.order, ...change }); setMsg(done); setEditing(null); } catch (err) { setMsg(err.message); }
  };

  return (
    <div className="page">
      <button className="ghost back" onClick={onClose}><ArrowLeft size={16} /> Settings</button>
      <h1>Workout plan</h1>
      <p className="muted small">Changes apply from your next workout. Past workouts keep what you logged. Claude uses this same plan.</p>

      <div className="chips" role="tablist" aria-label="Day">
        {plan.map((d) => (
          <button key={d.order} role="tab" aria-selected={d.order === day.order} className={d.order === day.order ? 'on' : ''} onClick={() => { setDayNo(d.order); setEditing(null); }}>
            {d.order} · {d.name}
          </button>
        ))}
      </div>

      <section className="card">
        <div className="row2">
          <label className="field">Day name
            <input key={`n${day.order}`} defaultValue={day.name} maxLength={80}
              onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== day.name && run({ op: 'update_day', name: e.target.value }, 'Day renamed.')} />
          </label>
          <label className="field">Type
            <select className="select" value={day.kind} onChange={(e) => run({ op: 'update_day', kind: e.target.value }, `Day ${day.order} is now a ${KIND_LABEL[e.target.value].toLowerCase()} day.`)}>
              {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>

        {day.exercises.length === 0 && <p className="muted small">No exercises{day.kind === 'REST' ? ' (rest day)' : ''}.</p>}
        <ol className="planlist">
          {day.exercises.map((ex, i) => (
            <li key={ex.id}>
              {editing === ex.id ? (
                <ExerciseForm initial={ex} library={lib} saveLabel="Save"
                  onCancel={() => setEditing(null)}
                  onSave={(f) => run({ op: 'update_exercise', exercise: ex.id, ...f }, `Saved ${f.name}.`)} />
              ) : (
                <div className="planrow">
                  <span className="planrow-main">
                    <span className="ex-name">{ex.name}</span>
                    <span className="ex-sub">{ex.sets} × {ex.reps}{ex.rest ? ` · rest ${ex.rest}` : ''}{ex.isWarmup ? ' · warm-up' : ''}</span>
                  </span>
                  <button className="icon-btn" aria-label={`Move ${ex.name} up`} disabled={i === 0} onClick={() => run({ op: 'move_exercise', exercise: ex.id, position: i }, '')}><ArrowUp size={16} /></button>
                  <button className="icon-btn" aria-label={`Move ${ex.name} down`} disabled={i === day.exercises.length - 1} onClick={() => run({ op: 'move_exercise', exercise: ex.id, position: i + 2 }, '')}><ArrowDown size={16} /></button>
                  <button className="icon-btn" aria-label={`Edit ${ex.name}`} onClick={() => setEditing(ex.id)}><Pencil size={16} /></button>
                  <button className="icon-btn danger-text" aria-label={`Remove ${ex.name}`}
                    onClick={() => window.confirm(`Remove ${ex.name} from Day ${day.order}?`) && run({ op: 'remove_exercise', exercise: ex.id }, `Removed ${ex.name}.`)}><Trash2 size={16} /></button>
                </div>
              )}
            </li>
          ))}
        </ol>

        {editing === 'new' ? (
          <ExerciseForm library={lib} saveLabel="Add" onCancel={() => setEditing(null)}
            onSave={(f) => run({ op: 'add_exercise', ...f }, `Added ${f.name} to Day ${day.order}.`)} />
        ) : (
          <button className="ghost block" onClick={() => setEditing('new')}><Plus size={16} /> Add exercise</button>
        )}
      </section>

      <datalist id="plan-library">{lib.map((e) => <option key={e.name} value={e.name} />)}</datalist>

      <button className="ghost block danger-text" onClick={async () => {
        if (!window.confirm('Go back to the starting plan? Your logged workouts are kept.')) return;
        await api.resetPlan();
        setMsg('Plan reset to the starting plan.');
      }}><RotateCcw size={16} /> Reset to the starting plan</button>

      {msg && <p className="toast" role="status" onClick={() => setMsg('')}>{msg}</p>}
    </div>
  );
}
