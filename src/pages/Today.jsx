import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, CirclePlay, Info, Minus, Moon, Plus, Share2, SkipForward, Timer, Trash2, Trophy, WifiOff, X } from 'lucide-react';
import ShareSheet from '../ShareSheet.jsx';
import WorkoutPhoto from '../WorkoutPhoto.jsx';
import TodayWeight from '../TodayWeight.jsx';
import { api } from '../api.js';
import { useLive } from '../useLive.js';
import { GROUPS } from '../lib/library.js';
import { clock, longDate, plural, total, restSeconds, setText, targetSets } from '../lib/format.js';
import { scrollToTop } from '../nav.js';

const lines = (text) => (text ? text.split('\n').filter(Boolean) : []);
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/* Workouts finished on this phone (the summary card). Kept per viewer, best effort. */
const FINISHED_KEY = 'fittrack.finished';
const readFinished = () => { try { return JSON.parse(localStorage.getItem(FINISHED_KEY) || '[]'); } catch { return []; } };
const saveFinished = (ids) => { try { localStorage.setItem(FINISHED_KEY, JSON.stringify(ids.slice(-30))); } catch { /* private mode */ } };

export function WeekStrip({ days }) {
  if (!days) return null;
  return (
    <ol className="weekstrip" aria-label="This week">
      {days.map((d, i) => (
        <li key={d.date} className={`wk wk-${d.status}${d.isToday ? ' wk-today' : ''}`} title={d.label || undefined}>
          <span className="wk-letter">{DAY_LETTERS[i]}</span>
          <span className="wk-dot" aria-hidden>{d.status === 'done' ? <Check size={14} strokeWidth={3} /> : d.status === 'skipped' ? <X size={13} strokeWidth={3} /> : null}</span>
          <span className="sr-only">{d.date}: {d.status === 'none' ? (d.isFuture ? 'coming up' : 'nothing logged') : d.status}{d.label ? ` (${d.label})` : ''}</span>
        </li>
      ))}
    </ol>
  );
}

/** A number with big − / + buttons either side; the middle can still be typed into. */
function Stepper({ label, unit, value, onChange, step, decimal }) {
  const bump = (dir) => {
    const n = Math.max(0, (Number(value) || 0) + dir * step);
    onChange(String(Math.round(n * 100) / 100));
  };
  return (
    <div className="stepper">
      <span className="stepper-label">{label}</span>
      <div className="stepper-row">
        <button type="button" className="round" aria-label={`${label} minus ${step}`} onClick={() => bump(-1)}><Minus size={18} /></button>
        <input aria-label={label} inputMode={decimal ? 'decimal' : 'numeric'} value={value} onChange={(e) => onChange(e.target.value.replace(',', '.'))} placeholder="0" />
        <button type="button" className="round" aria-label={`${label} plus ${step}`} onClick={() => bump(1)}><Plus size={18} /></button>
      </div>
      <span className="stepper-unit">{unit}</span>
    </div>
  );
}

/** Bottom sheet with the how-to steps and form checks for one exercise. */
function InfoSheet({ exercise, onClose }) {
  const [tab, setTab] = useState(exercise.howTo ? 'how' : 'form');
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={exercise.name} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden />
        <header className="sheet-head">
          <div>
            <h2>{exercise.name}</h2>
            <p className="muted small">{exercise.sets} × {exercise.reps}{exercise.rest ? ` · rest ${exercise.rest}` : ''}</p>
          </div>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </header>
        {exercise.notes && <p className="sheet-note">{exercise.notes}</p>}
        {exercise.howTo && exercise.formCheck && (
          <div className="seg" role="tablist">
            <button role="tab" aria-selected={tab === 'how'} className={tab === 'how' ? 'on' : ''} onClick={() => setTab('how')}>How to do it</button>
            <button role="tab" aria-selected={tab === 'form'} className={tab === 'form' ? 'on' : ''} onClick={() => setTab('form')}>Form check</button>
          </div>
        )}
        {tab === 'how' && exercise.howTo && <ol className="steps">{lines(exercise.howTo).map((l) => <li key={l}>{l}</li>)}</ol>}
        {tab === 'form' && exercise.formCheck && <ul className="checks">{lines(exercise.formCheck).map((l) => <li key={l}><Check size={16} className="ok" />{l}</li>)}</ul>}
      </div>
    </div>
  );
}

function SetDots({ done, target }) {
  const n = Math.max(done, target);
  return (
    <span className="setdots" aria-label={`${done} of ${target} sets done`}>
      {Array.from({ length: n }, (_, i) => <i key={i} className={i < done ? 'on' : ''} />)}
    </span>
  );
}

/** One exercise in a workout in progress: a row that opens into the set logger. */
function ExerciseItem({ exercise, index, sessionId, sets, open, onToggle, onInfo, onLogged }) {
  const mine = sets.filter((s) => s.exerciseName === exercise.name);
  const target = targetSets(exercise.sets);
  const last = exercise.lastSets ?? [];
  const template = last[mine.length] ?? mine[mine.length - 1] ?? last[last.length - 1];
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const done = mine.length >= target;

  useEffect(() => {
    setWeight(template ? String(template.weightKg) : '');
    setReps(template ? String(template.reps) : '');
  }, [template?.weightKg, template?.reps, mine.length]);

  async function log() {
    if (reps === '' || Number(reps) <= 0) return;
    const saved = await api.logSet(sessionId, {
      exerciseName: exercise.name,
      plannedExerciseId: exercise.id,
      weightKg: Number(weight) || 0,
      reps: Number(reps),
    });
    onLogged(exercise, mine.length + 1 >= target, saved);
  }

  if (exercise.isWarmup) {
    return (
      <li className="ex ex-warmup">
        <div className="ex-head static">
          <span className="ex-num"><CirclePlay size={16} /></span>
          <span className="ex-main">
            <span className="ex-name">{exercise.name.replace(/^Warm-up:\s*/, '')}</span>
            <span className="ex-sub">Warm-up · {exercise.sets} × {exercise.reps}</span>
          </span>
          <button className="icon-btn" aria-label={`How to do ${exercise.name}`} onClick={() => onInfo(exercise)}><Info size={18} /></button>
        </div>
      </li>
    );
  }

  return (
    <li className={`ex${open ? ' open' : ''}${done ? ' done' : ''}`}>
      <button className="ex-head" aria-expanded={open} onClick={onToggle}>
        <span className="ex-num">{done ? <Check size={16} strokeWidth={3} /> : index}</span>
        <span className="ex-main">
          <span className="ex-name">{exercise.name}{exercise.extra && <span className="tag">added</span>}</span>
          <span className="ex-sub">{exercise.sets} × {exercise.reps}{exercise.rest ? ` · rest ${exercise.rest}` : ''}</span>
        </span>
        <SetDots done={mine.length} target={target} />
        <ChevronDown size={18} className="chev" />
      </button>

      {open && (
        <div className="ex-body">
          {exercise.notes && <p className="cue">{exercise.notes}</p>}

          {(mine.length > 0 || last.length > 0) && (
            <table className="setlist">
              <thead><tr><th>Set</th><th>Last time</th><th>Today</th><th><span className="sr-only">Delete</span></th></tr></thead>
              <tbody>
                {Array.from({ length: Math.max(target, mine.length, last.length) }, (_, i) => {
                  const s = mine[i];
                  const isNext = i === mine.length;
                  return (
                    <tr key={i} className={s ? 'logged' : isNext ? 'next' : ''}>
                      <td>{i + 1}</td>
                      <td className="muted">{last[i] ? setText(last[i]) : '–'}</td>
                      <td>{s ? <strong>{setText(s)}</strong> : isNext ? <span className="accent-text">up next</span> : ''}</td>
                      <td>{s && <button className="icon-btn small" aria-label={`Delete set ${i + 1}`} onClick={() => api.deleteSet(s.id)}><Trash2 size={15} /></button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          <div className="logger">
            <Stepper label="Weight" unit="kg" value={weight} onChange={setWeight} step={2.5} decimal />
            <Stepper label="Reps" unit="reps" value={reps} onChange={setReps} step={1} />
          </div>
          <button className="primary big block" onClick={log} disabled={reps === '' || Number(reps) <= 0}>
            <Check size={20} strokeWidth={3} /> Log set {mine.length + 1}{done ? ' (extra)' : ` of ${target}`}
          </button>
          <button className="ghost block" onClick={() => onInfo(exercise)}><Info size={16} /> How to do it &amp; form check</button>
        </div>
      )}
    </li>
  );
}

/** Pick an exercise from the library to add to today's workout. */
function AddExercise({ sessionId, current }) {
  const [lib, setLib] = useState([]);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open) api.library().then(setLib); }, [open]);
  if (!open) return <button className="ghost block dashed" onClick={() => setOpen(true)}><Plus size={18} /> Add an exercise</button>;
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

/** Floating rest countdown shown after each logged set. */
function RestTimer({ rest, onChange }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const left = Math.ceil((rest.endsAt - now) / 1000);
  useEffect(() => {
    if (left <= 0 && !rest.buzzed) {
      try { navigator.vibrate?.([200, 100, 200]); } catch { /* not supported */ }
      onChange({ ...rest, buzzed: true });
    }
    if (left < -8) onChange(null);
  }, [left]);
  const pct = Math.min(100, Math.max(0, 100 - (left / rest.total) * 100));
  return (
    <div className={`resttimer${left <= 0 ? ' over' : ''}`} role="timer" aria-live="polite">
      <div className="rest-bar" style={{ width: `${pct}%` }} />
      <Timer size={18} />
      <span className="rest-text">{left > 0 ? <>Rest <strong>{clock(left)}</strong></> : <strong>Rest over, next set!</strong>}</span>
      {left > 0 && <button onClick={() => onChange({ ...rest, endsAt: rest.endsAt + 30000, total: rest.total + 30 })}>+30s</button>}
      <button onClick={() => onChange(null)}>{left > 0 ? 'Skip' : 'OK'}</button>
    </div>
  );
}

function Summary({ summary, onClose, workout, sessionId }) {
  const [sharing, setSharing] = useState(false);
  return (
    <section className="card summary">
      <div className="summary-icon"><Trophy size={26} /></div>
      <h2>Workout done. Nice work!</h2>
      <div className="stats3">
        <div><strong>{summary.sets}</strong><span>sets</span></div>
        <div><strong>{total(summary.volumeKg)}</strong><span>kg lifted</span></div>
        <div><strong>{summary.minutes || '–'}</strong><span>minutes</span></div>
      </div>
      {summary.personalBests.length > 0 && (
        <ul className="pbs">
          {summary.personalBests.map((p) => <li key={p.name}><Trophy size={14} /> New best on <strong>{p.name}</strong>: {setText(p)}</li>)}
        </ul>
      )}
      <TodayWeight date={workout.date} />
      <WorkoutPhoto sessionId={sessionId} date={workout.date} />
      <button className="primary block big" onClick={() => setSharing(true)}><Share2 size={18} /> Share workout</button>
      <button className="ghost block" onClick={onClose}>Keep logging</button>
      {sharing && <ShareSheet workout={workout} sessionId={sessionId} onClose={() => setSharing(false)} />}
    </section>
  );
}

export default function Today() {
  const [online, setOnline] = useState(navigator.onLine);
  const [openId, setOpenId] = useState(null);
  const [info, setInfo] = useState(null);
  const [rest, setRest] = useState(null);
  const [skipping, setSkipping] = useState(false);
  const [skipNote, setSkipNote] = useState('');
  const [finished, setFinished] = useState(readFinished);
  const [, tick] = useState(0);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    const t = setInterval(() => tick((n) => n + 1), 30000); // keeps the workout clock moving
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); clearInterval(t); };
  }, []);

  const [both, error, load] = useLive(async () => {
    const today = await api.today();
    const session = today.activeSessionId ? await api.session(today.activeSessionId) : null;
    return { today, session, week: await api.week(), summary: session ? await api.summary(session.id) : null };
  });
  const data = both?.today;
  const sets = both?.session?.sets ?? [];

  const working = useMemo(() => (data?.exercises ?? []).filter((e) => !e.isWarmup), [data]);
  const targets = working.reduce((n, e) => n + targetSets(e.sets), 0);
  const doneSets = working.reduce((n, e) => n + Math.min(targetSets(e.sets), sets.filter((s) => s.exerciseName === e.name).length), 0);
  const firstOpen = working.find((e) => sets.filter((s) => s.exerciseName === e.name).length < targetSets(e.sets))?.id ?? null;
  const shownOpen = openId === undefined ? null : openId ?? firstOpen;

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
  const isFinished = activeSessionId && finished.includes(activeSessionId);
  const startedAt = both.session?.createdAt;
  const minutes = startedAt ? Math.max(0, Math.round((Date.now() - startedAt) / 60000)) : 0;

  function onLogged(ex, completed) {
    const secs = restSeconds(ex.rest);
    if (secs) setRest({ endsAt: Date.now() + secs * 1000, total: secs, buzzed: false });
    if (completed) {
      const i = working.findIndex((e) => e.id === ex.id);
      const next = working.slice(i + 1).concat(working.slice(0, i)).find((e) => sets.filter((s) => s.exerciseName === e.name).length < targetSets(e.sets));
      setOpenId(next ? next.id : undefined);
    }
  }
  function finish() {
    const ids = [...finished, activeSessionId];
    setFinished(ids);
    saveFinished(ids);
    setRest(null);
    setOpenId(undefined);
    scrollToTop(true);
  }
  function reopen() {
    const ids = finished.filter((id) => id !== activeSessionId);
    setFinished(ids);
    saveFinished(ids);
  }

  const header = (
    <header className="today-head">
      <p className="eyebrow">{longDate(data.date)}</p>
      <h1>{day.kind === 'REST' ? 'Rest day' : day.name}</h1>
      <WeekStrip days={both.week} />
      {!online && <p className="notice"><WifiOff size={16} /> You're offline. Sets save on this phone and sync later.</p>}
    </header>
  );

  if (day.kind === 'REST' && !activeSessionId) {
    return (
      <div className="page">
        {header}
        <section className="card hero-card">
          <div className="hero-icon"><Moon size={28} /></div>
          <h2>Recover today</h2>
          <p className="muted">Muscles grow while you rest. A light walk or some stretching is fine.</p>
          <button className="primary big block" onClick={() => api.start()}>Done, move to the next day</button>
        </section>
      </div>
    );
  }

  return (
    <div className={`page${rest ? ' has-timer' : ''}`}>
      {header}

      {!activeSessionId && (
        <section className="card hero-card">
          <p className="muted">Day {day.order} of 7 · {plural(working.length, 'exercise')} · {plural(targets, 'set')}</p>
          {skippedToday && <p className="muted small">You skipped earlier today. It’ll still be here tomorrow.</p>}
          <button className="primary big block" onClick={() => api.start()}><CirclePlay size={22} /> Start workout</button>
          {!skipping ? (
            <button className="ghost block" onClick={() => setSkipping(true)}><SkipForward size={16} /> Can't train today</button>
          ) : (
            <div className="skipbox">
              <input aria-label="Reason for skipping (optional)" maxLength={200} placeholder="Reason (optional), e.g. late at work" value={skipNote} onChange={(e) => setSkipNote(e.target.value)} />
              <div className="row2">
                <button onClick={() => setSkipping(false)}>Cancel</button>
                <button className="danger" onClick={async () => { await api.skip(skipNote.trim() || undefined); setSkipNote(''); setSkipping(false); }}>Move to tomorrow</button>
              </div>
            </div>
          )}
        </section>
      )}

      {activeSessionId && !isFinished && (
        <div className="progressbar-wrap">
          <div className="progress-meta">
            <span><strong>{doneSets}</strong> of {targets} sets</span>
            <span className="muted">{minutes} min</span>
          </div>
          <div className="progressbar"><div style={{ width: `${targets ? (doneSets / targets) * 100 : 0}%` }} /></div>
        </div>
      )}

      {isFinished && both.summary && (
        <Summary summary={both.summary} onClose={reopen} sessionId={activeSessionId}
          workout={{ dayName: day.name, date: both.session?.date || data.date, summary: both.summary, sets }} />
      )}

      <h2 className="section-title">{activeSessionId ? 'Exercises' : "Today's plan"}</h2>
      {activeSessionId ? (
        <ol className="exlist">
          {exercises.map((ex) => (
            <ExerciseItem
              key={ex.id}
              exercise={ex}
              index={working.indexOf(ex) + 1}
              sessionId={activeSessionId}
              sets={sets}
              open={!isFinished && shownOpen === ex.id}
              onToggle={() => setOpenId(shownOpen === ex.id ? undefined : ex.id)}
              onInfo={setInfo}
              onLogged={onLogged}
            />
          ))}
        </ol>
      ) : (
        <ol className="exlist">
          {exercises.map((ex) => (
            <li key={ex.id} className={`ex${ex.isWarmup ? ' ex-warmup' : ''}`}>
              <button className="ex-head" onClick={() => setInfo(ex)}>
                <span className="ex-num">{ex.isWarmup ? <CirclePlay size={16} /> : working.indexOf(ex) + 1}</span>
                <span className="ex-main">
                  <span className="ex-name">{ex.name.replace(/^Warm-up:\s*/, '')}</span>
                  <span className="ex-sub">
                    {ex.isWarmup ? 'Warm-up · ' : ''}{ex.sets} × {ex.reps}
                    {ex.lastSets?.length ? ` · last ${setText(ex.lastSets[0])}` : ''}
                  </span>
                </span>
                <Info size={18} className="muted" />
              </button>
            </li>
          ))}
        </ol>
      )}

      {activeSessionId && (
        <>
          <AddExercise sessionId={activeSessionId} current={exercises.map((e) => e.name)} />
          {!isFinished && doneSets > 0 && (
            <button className="primary-soft big block" onClick={finish}><Trophy size={18} /> Finish workout</button>
          )}
        </>
      )}

      {rest && <RestTimer rest={rest} onChange={setRest} />}
      {info && <InfoSheet exercise={info} onClose={() => setInfo(null)} />}
    </div>
  );
}
