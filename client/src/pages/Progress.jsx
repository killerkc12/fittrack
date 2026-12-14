import { useEffect, useState } from 'react';
import { api } from '../api.js';

/** Minimal dependency-free line chart. */
function LineChart({ points, label }) {
  if (points.length === 0) return null;
  const W = 340;
  const H = 180;
  const pad = 28;
  const ys = points.map((p) => p.y);
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const span = max - min || 1;
  const x = (i) => pad + (points.length === 1 ? (W - 2 * pad) / 2 : (i * (W - 2 * pad)) / (points.length - 1));
  const y = (v) => H - pad - ((v - min) / span) * (H - 2 * pad);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.y)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={label}>
      <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} className="axis" />
      <text x={4} y={y(max) + 4} className="tick">{max}</text>
      {max !== min && <text x={4} y={y(min) + 4} className="tick">{min}</text>}
      <path d={d} className="line" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.y)} r={4} className="dot">
          <title>{`${p.label}: ${p.y}`}</title>
        </circle>
      ))}
      <text x={pad} y={H - 8} className="tick">{points[0].label}</text>
      {points.length > 1 && (
        <text x={W - pad} y={H - 8} textAnchor="end" className="tick">{points.at(-1).label}</text>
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

export default function Progress() {
  const [exercises, setExercises] = useState([]);
  const [name, setName] = useState('');
  const [rows, setRows] = useState([]);
  const [metric, setMetric] = useState('best');

  useEffect(() => {
    api.exercises().then((list) => {
      setExercises(list);
      if (list[0]) setName(list[0].name);
    });
  }, []);

  useEffect(() => {
    if (name) api.history(name).then(setRows);
  }, [name]);

  const m = METRICS[metric];

  return (
    <div className="page">
      <h1>Progress</h1>
      {exercises.length === 0 ? (
        <p className="muted">Log a few sets and your charts will show up here.</p>
      ) : (
        <>
          <select className="block" value={name} onChange={(e) => setName(e.target.value)}>
            {exercises.map((e) => (
              <option key={e.name}>{e.name}</option>
            ))}
          </select>
          <div className="segmented">
            {Object.entries(METRICS).map(([key, v]) => (
              <button key={key} className={metric === key ? 'on' : ''} onClick={() => setMetric(key)}>
                {v.label.split(' (')[0]}
              </button>
            ))}
          </div>
          <section className="card">
            <h3>{m.label}</h3>
            <LineChart label={m.label} points={rows.map((r) => ({ label: r.date.slice(5), y: m.get(r) }))} />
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
                {[...rows].reverse().map((r) => (
                  <tr key={r.date}>
                    <td>{r.date}</td>
                    <td>{r.best ? `${r.best.weightKg || 'BW'}×${r.best.reps}` : '–'}</td>
                    <td>{r.sets}</td>
                    <td>{Math.round(r.volumeKg)} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
