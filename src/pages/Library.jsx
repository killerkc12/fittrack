import { useState } from 'react';
import { api } from '../api.js';
import { useLive } from '../useLive.js';
import { GROUPS } from '../lib/library.js';

const lines = (text) => (text ? text.split('\n').filter(Boolean) : []);
const SOURCE = { plan: 'In your plan', library: 'Swap-in', mine: 'Yours' };

function Entry({ e }) {
  const [open, setOpen] = useState(false);
  const more = e.howTo || e.formCheck;
  return (
    <li className="lib-item">
      <div className="lib-row">
        <div>
          <strong>{e.name}</strong>
          <span className={`tag tag-${e.source}`}>{SOURCE[e.source]}{e.day ? ` · ${e.day}` : ''}</span>
          {e.note && <p className="muted">{e.note}</p>}
        </div>
        {e.source === 'mine' && (
          <button className="link" aria-label={`Delete ${e.name}`} onClick={() => api.deleteCustom(e.id)}>✕</button>
        )}
      </div>
      {more && (
        <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide how-to' : 'How to do it'}</button>
      )}
      {open && (
        <>
          {e.howTo && <ol className="steps">{lines(e.howTo).map((l) => <li key={l}>{l}</li>)}</ol>}
          {e.formCheck && <ul className="checks">{lines(e.formCheck).map((l) => <li key={l}>{l}</li>)}</ul>}
        </>
      )}
    </li>
  );
}

export default function Library() {
  const [lib] = useLive(() => api.library());
  const [group, setGroup] = useState('All');
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ name: '', group: 'Chest', note: '' });
  const [msg, setMsg] = useState('');
  if (!lib) return <div className="page muted">Loading…</div>;

  const shown = lib.filter((e) => (group === 'All' || e.group === group) && e.name.toLowerCase().includes(q.trim().toLowerCase()));
  const groups = GROUPS.filter((g) => shown.some((e) => e.group === g)).concat(shown.some((e) => e.group === 'Other') ? ['Other'] : []);

  async function add(ev) {
    ev.preventDefault();
    try {
      await api.addCustom(form);
      setMsg(`Added ${form.name.trim()}. You can add it to a workout from Today.`);
      setForm({ ...form, name: '', note: '' });
    } catch (err) {
      setMsg(err.message);
    }
  }

  return (
    <div className="page">
      <h1>Exercise library</h1>
      <input className="block" type="search" aria-label="Search exercises" placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips" role="group" aria-label="Muscle group">
        {['All', ...GROUPS].map((g) => (
          <button key={g} aria-pressed={group === g} className={group === g ? 'on' : ''} onClick={() => setGroup(g)}>{g}</button>
        ))}
      </div>

      {groups.length === 0 && <p className="muted">No exercises match.</p>}
      {groups.map((g) => (
        <section className="card" key={g}>
          <h3>{g}</h3>
          <ul className="lib">{shown.filter((e) => e.group === g).map((e) => <Entry key={e.name} e={e} />)}</ul>
        </section>
      ))}

      <form className="card" onSubmit={add}>
        <h3>Add your own exercise</h3>
        <label className="field">Name<input value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Cable crossover" /></label>
        <label className="field">Muscle group
          <select value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })}>
            {[...GROUPS.filter((g) => g !== 'Warm-up'), 'Other'].map((g) => <option key={g}>{g}</option>)}
          </select>
        </label>
        <label className="field">Cue (optional)<input value={form.note} maxLength={200} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="What to focus on" /></label>
        <button className="primary block" disabled={!form.name.trim()}>Add to library</button>
        {msg && <p className="notice" role="status">{msg}</p>}
      </form>
    </div>
  );
}
