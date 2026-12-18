import { useState } from 'react';
import { ChevronDown, Search, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { useLive } from '../useLive.js';
import { GROUPS } from '../lib/library.js';

const lines = (text) => (text ? text.split('\n').filter(Boolean) : []);
const SOURCE = { plan: 'In plan', library: 'Swap-in', mine: 'Yours' };

function Entry({ e }) {
  const [open, setOpen] = useState(false);
  const more = e.howTo || e.formCheck || e.note;
  return (
    <li className={`lib-item${open ? ' open' : ''}`}>
      <button className="lib-row" aria-expanded={more ? open : undefined} onClick={() => more && setOpen(!open)}>
        <span className="lib-name">{e.name}</span>
        <span className={`tag tag-${e.source}`}>{SOURCE[e.source]}</span>
        {more && <ChevronDown size={16} className="chev" />}
      </button>
      {open && (
        <div className="lib-body">
          {e.note && <p className="cue">{e.note}</p>}
          {e.howTo && <><h4>How to do it</h4><ol className="steps">{lines(e.howTo).map((l) => <li key={l}>{l}</li>)}</ol></>}
          {e.formCheck && <><h4>Form check</h4><ul className="checks plain">{lines(e.formCheck).map((l) => <li key={l}>{l}</li>)}</ul></>}
          {e.source === 'mine' && (
            <button className="ghost danger-text" onClick={() => api.deleteCustom(e.id)}><Trash2 size={15} /> Delete this exercise</button>
          )}
        </div>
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
  const [adding, setAdding] = useState(false);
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
      <h1>Exercises</h1>
      <div className="searchbox"><Search size={18} /><input type="search" aria-label="Search exercises" placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="chips" role="group" aria-label="Muscle group">
        {['All', ...GROUPS].map((g) => (
          <button key={g} aria-pressed={group === g} className={group === g ? 'on' : ''} onClick={() => setGroup(g)}>{g}</button>
        ))}
      </div>

      {groups.length === 0 && <p className="muted">No exercises match.</p>}
      {groups.map((g) => (
        <section key={g}>
          <h2 className="section-title">{g} <span className="muted small">{shown.filter((e) => e.group === g).length}</span></h2>
          <ul className="lib card flush">{shown.filter((e) => e.group === g).map((e) => <Entry key={e.name} e={e} />)}</ul>
        </section>
      ))}

      {!adding ? (
        <button className="ghost block dashed" onClick={() => setAdding(true)}>+ Add your own exercise</button>
      ) : (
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
        <button type="button" className="link" onClick={() => setAdding(false)}>Close</button>
      </form>
      )}
    </div>
  );
}
