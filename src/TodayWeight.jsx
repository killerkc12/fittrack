import { useState } from 'react';
import { Pencil, Scale } from 'lucide-react';
import { api } from './api.js';
import { useLive } from './useLive.js';
import { kg as kgText } from './lib/format.js';

/**
 * Optional body weight for the workout's day, saved to the same log as Progress → Body weight.
 * Shows the change since the last time you weighed in.
 */
export default function TodayWeight({ date }) {
  const [series] = useLive(() => api.weights());
  const [value, setValue] = useState('');
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState('');
  if (!series) return null;

  const entry = series.find((w) => w.date === date);
  const before = [...series].reverse().find((w) => w.date < date);

  async function save(e) {
    e.preventDefault();
    try {
      await api.addWeight(date, value);
      setValue('');
      setEditing(false);
      setErr('');
    } catch (ex) {
      setErr(ex.message);
    }
  }

  if (entry && !editing) {
    const diff = before ? Math.round((entry.kg - before.kg) * 10) / 10 : null;
    return (
      <div className="tweight saved">
        <Scale size={18} />
        <span>Today's weight <strong>{kgText(entry.kg)} kg</strong>
          {diff !== null && <span className="muted"> · {diff === 0 ? 'same as last time' : `${diff > 0 ? '+' : '−'}${kgText(Math.abs(diff))} kg vs last time`}</span>}
        </span>
        <button className="icon-btn" aria-label="Change today's weight" onClick={() => { setValue(String(entry.kg)); setEditing(true); }}><Pencil size={16} /></button>
      </div>
    );
  }

  return (
    <form className="tweight" onSubmit={save}>
      <Scale size={18} />
      <label className="tweight-label" htmlFor="tweight-in">Today's weight <span className="muted">(optional)</span></label>
      <div className="tweight-in">
        <input id="tweight-in" inputMode="decimal" placeholder={before ? kgText(before.kg) : '72.5'} value={value} onChange={(e) => setValue(e.target.value)} />
        <span className="muted">kg</span>
        <button className="primary" disabled={!value}>Save</button>
      </div>
      {err && <p className="wphoto-err">{err}</p>}
    </form>
  );
}
