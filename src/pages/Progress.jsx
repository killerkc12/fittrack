import { useState } from 'react';
import { api } from '../api.js';
import { useLive } from '../useLive.js';
import { goTo } from '../nav.js';
import { Trash2 } from 'lucide-react';
import { todayISO, weightChange } from '../lib/fit.js';
import { setText, shortDate } from '../lib/format.js';

/** Minimal dependency-free line chart. */
export function LineChart({ points, label }) {
  if (points.length === 0) return null;
  const W = 340;
  const H = 180;
  const pad = 30;
  const ys = points.map((p) => p.y);
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const span = max - min || 1;
  const x = (i) => pad + (points.length === 1 ? (W - 2 * pad) / 2 : (i * (W - 2 * pad)) / (points.length - 1));
  const y = (v) => H - pad - ((v - min) / span) * (H - 2 * pad);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.y)}`).join(' ');

  const mid = (min + max) / 2;
  const area = `${d} L${x(points.length - 1)},${H - pad} L${x(0)},${H - pad} Z`;
  const fmt = (v) => String(Math.round(v * 10) / 10);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={label}>
      <defs>
        <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[max, mid, min].filter((v, i, a) => a.indexOf(v) === i).map((v) => (
        <g key={v}>
          <line x1={pad + 8} x2={W - 6} y1={y(v)} y2={y(v)} className="grid" />
          <text x={0} y={y(v) + 4} className="tick">{fmt(v)}</text>
        </g>
      ))}
      {points.length > 1 && <path d={area} fill="url(#fill)" />}
      <path d={d} className="line" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.y)} r={i === points.length - 1 ? 5 : 3.5} className="dot">
          <title>{`${p.label}: ${p.y}`}</title>
        </circle>
      ))}
      <text x={x(0)} y={H - 6} className="tick" textAnchor={points.length > 1 ? 'start' : 'middle'}>{points[0].label}</text>
      {points.length > 1 && (
        <text x={W - 6} y={H - 6} textAnchor="end" className="tick">{points.at(-1).label}</text>
      )}
    </svg>
  );
}

const METRICS = {
  best: { label: 'Best weight (kg)', get: (r) => r.best?.weightKg ?? 0 },
  e1rm: { label: 'Estimated 1RM (kg)', get: (r) => r.e1rm },
  volume: { label: 'Volume (kg)', get: (r) => Math.round(r.volumeKg) },
  reps: { label: 'Total reps', get: (r) => r.totalReps },
};

function BodyWeight() {
  const [date, setDate] = useState(todayISO());
  const [kg, setKg] = useState('');
  const [msg, setMsg] = useState('');
  const [series] = useLive(() => api.weights());
  if (!series) return <p className="muted">Loading…</p>;
  const change = weightChange(series, 30);

  async function save(e) {
    e.preventDefault();
    try {
      await api.addWeight(date, kg);
      setKg('');
      setMsg('');
    } catch (err) {
      setMsg(err.message);
    }
  }

  return (
    <>
      <form className="card weightform" onSubmit={save}>
        <label>
          Date
          <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Weight (kg)
          <input aria-label="Body weight in kg" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="72.5" />
        </label>
        <button className="primary" disabled={!kg}>Save</button>
      </form>
      {msg && <p className="error">{msg}</p>}
      {series.length === 0 ? (
        <p className="muted">Weigh yourself in the morning, before breakfast, a few times a week. The 7-day average smooths out daily swings.</p>
      ) : (
        <>
          <section className="card">
            <h3>7-day average (kg)</h3>
            {change && (
              <p className="muted">
                {change.kg === 0 ? 'No change' : `${change.kg > 0 ? '+' : ''}${change.kg} kg`} since {change.since}
              </p>
            )}
            <LineChart label="Body weight, 7-day average" points={series.map((p) => ({ label: shortDate(p.date).slice(4), y: p.avg7 }))} />
          </section>
          <section className="card">
            <table className="table">
              <thead>
                <tr><th>Date</th><th>Weight</th><th>7-day avg</th><th><span className="sr-only">Delete</span></th></tr>
              </thead>
              <tbody>
                {[...series].reverse().slice(0, 30).map((p) => (
                  <tr key={p.id}>
                    <td>{shortDate(p.date)}</td>
                    <td>{p.kg} kg</td>
                    <td>{p.avg7} kg</td>
                    <td><button className="icon-btn small" aria-label={`Delete weight on ${p.date}`} onClick={() => api.deleteWeight(p.id)}><Trash2 size={15} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </>
  );
}

function Lifts() {
  const [chosen, setName] = useState('');
  const [metric, setMetric] = useState('best');
  const [exercises] = useLive(() => api.exercises());
  const name = chosen || exercises?.[0]?.name || '';
  const [rows] = useLive(() => (name ? api.history(name) : []), [name]);
  if (!exercises) return <p className="muted">Loading…</p>;
  const m = METRICS[metric];
  if (exercises.length === 0) {
    return (
      <div className="empty">
        <p>Charts for each lift appear after your first workout: best weight, estimated 1-rep max and volume over time.</p>
        <button className="primary-soft" onClick={() => goTo('today')}>Go to today's workout</button>
      </div>
    );
  }
  return (
    <>
      <select className="block select" aria-label="Exercise" value={name} onChange={(e) => setName(e.target.value)}>
        {exercises.map((e) => (
          <option key={e.name}>{e.name}</option>
        ))}
      </select>
      <div className="seg scroll">
        {Object.entries(METRICS).map(([key, v]) => (
          <button key={key} className={metric === key ? 'on' : ''} onClick={() => setMetric(key)}>
            {v.label.split(' (')[0]}
          </button>
        ))}
      </div>
      {rows?.length > 0 && (
        <div className="stats stats3">
          <div className="stat"><strong>{setText(rows.at(-1).best)}</strong><span>last best</span></div>
          <div className="stat"><strong>{Math.max(...rows.map((r) => r.e1rm))}</strong><span>top est. 1RM</span></div>
          <div className="stat"><strong>{rows.length}</strong><span>{rows.length === 1 ? 'session' : 'sessions'}</span></div>
        </div>
      )}
      <section className="card">
        <h3>{m.label}</h3>
        <LineChart label={m.label} points={(rows ?? []).map((r) => ({ label: shortDate(r.date).slice(4), y: m.get(r) }))} />
      </section>
      <section className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Best</th>
              <th>Sets</th>
              <th>Volume</th>
            </tr>
          </thead>
          <tbody>
            {[...(rows ?? [])].reverse().map((r) => (
              <tr key={r.date}>
                <td>{shortDate(r.date)}</td>
                <td>{setText(r.best)}</td>
                <td>{r.sets}</td>
                <td>{Math.round(r.volumeKg)} kg</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

export default function Progress() {
  const [view, setView] = useState('lifts');
  return (
    <div className="page">
      <h1>Progress</h1>
      <div className="seg" role="tablist">
        <button role="tab" aria-selected={view === 'lifts'} className={view === 'lifts' ? 'on' : ''} onClick={() => setView('lifts')}>Lifts</button>
        <button role="tab" aria-selected={view === 'weight'} className={view === 'weight' ? 'on' : ''} onClick={() => setView('weight')}>Body weight</button>
      </div>
      {view === 'lifts' ? <Lifts /> : <BodyWeight />}
    </div>
  );
}
