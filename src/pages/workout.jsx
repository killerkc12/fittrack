// Pieces of the workout in progress shared by the Today list and focus mode: the set logger,
// the rest timer, the new-best celebration and the focus screen itself.
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Info, Minus, Plus, RotateCcw, Trophy, X } from 'lucide-react';
import { api } from '../api.js';
import { clock, restSeconds, setText, targetSets } from '../lib/format.js';
import { beep, unlockAudio } from '../lib/beep.js';

/** A number with big − / + buttons either side; the middle can still be typed into. */
export function Stepper({ label, unit, value, onChange, step, decimal, big }) {
  const bump = (dir) => {
    const n = Math.max(0, (Number(value) || 0) + dir * step);
    onChange(String(Math.round(n * 100) / 100));
  };
  return (
    <div className={`stepper${big ? ' big' : ''}`}>
      <span className="stepper-label">{label}</span>
      <div className="stepper-row">
        <button type="button" className="round" aria-label={`${label} minus ${step}`} onClick={() => bump(-1)}><Minus size={big ? 22 : 18} /></button>
        <input aria-label={label} inputMode={decimal ? 'decimal' : 'numeric'} value={value} onChange={(e) => onChange(e.target.value.replace(',', '.'))} placeholder="0" />
        <button type="button" className="round" aria-label={`${label} plus ${step}`} onClick={() => bump(1)}><Plus size={big ? 22 : 18} /></button>
      </div>
      <span className="stepper-unit">{unit}</span>
    </div>
  );
}

/**
 * Weight and reps for the next set of an exercise, pre-filled from the same set last time (or the
 * set just logged), and a log() that saves it.
 */
export function useSetLogger(exercise, sets, sessionId, onLogged) {
  const mine = sets.filter((s) => s.exerciseName === exercise.name);
  const target = targetSets(exercise.sets);
  const last = exercise.lastSets ?? [];
  const lastSame = last[mine.length] ?? null; // this set number, last time
  const template = lastSame ?? mine[mine.length - 1] ?? last[last.length - 1];
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const done = mine.length >= target;

  useEffect(() => {
    setWeight(template ? String(template.weightKg) : '');
    setReps(template ? String(template.reps) : '');
  }, [exercise.name, template?.weightKg, template?.reps, mine.length]);

  const canLog = reps !== '' && Number(reps) > 0;
  async function log() {
    if (!canLog) return;
    unlockAudio();
    const saved = await api.logSet(sessionId, {
      exerciseName: exercise.name,
      plannedExerciseId: exercise.id,
      weightKg: Number(weight) || 0,
      reps: Number(reps),
    });
    onLogged(exercise, mine.length + 1 >= target, saved);
  }
  const useLast = () => { if (lastSame) { setWeight(String(lastSame.weightKg)); setReps(String(lastSame.reps)); } };
  return { mine, target, last, lastSame, weight, setWeight, reps, setReps, done, canLog, log, useLast };
}

/** What comes after a logged set, for the rest timer: the next set of this exercise or the next exercise. */
export function nextUp(exercise, completed, setsAfter, working) {
  if (!completed) {
    const mine = setsAfter.filter((s) => s.exerciseName === exercise.name);
    const plan = exercise.lastSets?.[mine.length] ?? mine[mine.length - 1];
    return `Set ${mine.length + 1} of ${targetSets(exercise.sets)}${plan ? ` · ${setText(plan)}` : ''}`;
  }
  const i = working.findIndex((e) => e.id === exercise.id);
  const next = working.slice(i + 1).concat(working.slice(0, i)).find((e) => setsAfter.filter((s) => s.exerciseName === e.name).length < targetSets(e.sets));
  return next ? `Next: ${next.name}` : 'That was the last set. Finish when you’re ready.';
}

/** Starts a rest for an exercise (null when it has no rest time). */
export function restFor(exercise, next) {
  const secs = restSeconds(exercise.rest);
  return secs ? { endsAt: Date.now() + secs * 1000, total: secs, buzzed: false, next } : null;
}

/** Rest countdown after each logged set: a ring, +30s / −15s, skip, and what's next. */
export function RestTimer({ rest, onChange, large }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const left = Math.ceil((rest.endsAt - now) / 1000);
  useEffect(() => {
    if (left <= 0 && !rest.buzzed) { beep(); onChange({ ...rest, buzzed: true }); }
    if (left < -12) onChange(null);
  }, [left]);
  const frac = Math.min(1, Math.max(0, left / rest.total));
  const r = large ? 88 : 26;
  const size = (r + 8) * 2;
  const circ = 2 * Math.PI * r;
  const over = left <= 0;
  const add = (secs) => onChange({ ...rest, endsAt: Math.max(Date.now() + 1000, rest.endsAt + secs * 1000), total: Math.max(rest.total + secs, 5), buzzed: false });
  return (
    <div className={`resttimer${large ? ' large' : ''}${over ? ' over' : ''}`} role="timer" aria-live="polite" aria-label={over ? 'Rest over' : `Rest, ${left} seconds left`}>
      <div className="rest-ring">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} className="rest-track" />
          <circle cx={size / 2} cy={size / 2} r={r} className="rest-arc" strokeDasharray={circ} strokeDashoffset={circ * (1 - frac)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        </svg>
        <span className="rest-time">{over ? 'Go' : clock(left)}</span>
      </div>
      <div className="rest-info">
        <strong>{over ? 'Rest over' : 'Rest'}</strong>
        {rest.next && <span className="rest-next">{rest.next}</span>}
        <div className="rest-actions">
          {!over && <button type="button" onClick={() => add(-15)} aria-label="15 seconds less">−15s</button>}
          {!over && <button type="button" onClick={() => add(30)} aria-label="30 seconds more">+30s</button>}
          <button type="button" className="rest-skip" onClick={() => onChange(null)}>{over ? 'OK' : 'Skip'}</button>
        </div>
      </div>
    </div>
  );
}

/** A short "new best" moment after a heavier set. */
export function Celebration({ best, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 3500); return () => clearTimeout(t); }, [best]);
  return (
    <div className="celebrate" role="status" onClick={onDone}>
      <span className="burst" aria-hidden>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--a': `${i * 30}deg` }} />)}</span>
      <Trophy size={26} />
      <div>
        <strong>New personal best!</strong>
        <span>{best.exerciseName}: {setText(best)}</span>
      </div>
    </div>
  );
}

/** Full-screen logging, one exercise at a time. Swipe or use the arrows to move between exercises. */
export function FocusMode({ working, sets, sessionId, startId, onLogged, onInfo, onFinish, onClose, rest, setRest }) {
  const startIndex = Math.max(0, working.findIndex((e) => e.id === startId));
  const [index, setIndex] = useState(startIndex);
  const ex = working[Math.min(index, working.length - 1)];
  const L = useSetLogger(ex, sets, sessionId, (e, completed, saved) => {
    onLogged(e, completed, saved);
    if (completed) {
      const i = working.findIndex((w) => w.id === e.id);
      const after = [...sets, saved];
      const next = working.slice(i + 1).concat(working.slice(0, i)).find((w) => after.filter((s) => s.exerciseName === w.name).length < targetSets(w.sets));
      if (next) setTimeout(() => setIndex(working.findIndex((w) => w.id === next.id)), 600);
    }
  });
  const allDone = working.every((w) => sets.filter((s) => s.exerciseName === w.name).length >= targetSets(w.sets));
  const go = (d) => setIndex((i) => (i + d + working.length) % working.length);

  // Swipe left/right to change exercise
  const touch = useRef(null);
  const onTouchStart = (e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touch.current.x, dy = t.clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && !e.target.closest('input')) go(dx < 0 ? 1 : -1);
  };

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', esc);
    document.body.classList.add('focus-open');
    return () => { window.removeEventListener('keydown', esc); document.body.classList.remove('focus-open'); };
  }, []);

  const setNo = L.mine.length + 1;
  return (
    <div className="focus" role="dialog" aria-modal="true" aria-label={`Focus mode: ${ex.name}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <header className="focus-top">
        <button type="button" className="icon-btn" aria-label="Close focus mode" onClick={onClose}><X size={22} /></button>
        <div className="focus-dots" aria-label={`Exercise ${index + 1} of ${working.length}`}>
          {working.map((w, i) => {
            const n = sets.filter((s) => s.exerciseName === w.name).length;
            return <button key={w.id} type="button" aria-label={`${w.name}${n >= targetSets(w.sets) ? ', done' : ''}`} className={`${i === index ? 'on' : ''}${n >= targetSets(w.sets) ? ' done' : ''}`} onClick={() => setIndex(i)} />;
          })}
        </div>
        <button type="button" className="icon-btn" aria-label={`How to do ${ex.name}`} onClick={() => onInfo(ex)}><Info size={20} /></button>
      </header>

      <div className="focus-body">
        <p className="eyebrow">Exercise {index + 1} of {working.length}{ex.rest ? ` · rest ${ex.rest}` : ''}</p>
        <h1 className="focus-name">{ex.name}</h1>
        <p className="muted">{ex.sets} sets × {ex.reps} reps</p>

        <ol className="focus-sets" aria-label="Sets">
          {Array.from({ length: Math.max(L.target, L.mine.length) }, (_, i) => {
            const s = L.mine[i];
            const isNext = i === L.mine.length;
            return (
              <li key={i} className={s ? 'logged' : isNext ? 'next' : ''}>
                <span>Set {i + 1}</span>
                <strong>{s ? setText(s) : isNext ? 'now' : '–'}</strong>
                {s && <button type="button" className="icon-btn small" aria-label={`Delete set ${i + 1}`} onClick={() => api.deleteSet(s.id)}><X size={14} /></button>}
              </li>
            );
          })}
        </ol>

        {allDone ? (
          <div className="focus-done">
            <Trophy size={34} />
            <h2>All sets done</h2>
            <p className="muted">Great session. Finish to see your summary, or keep going with extra sets.</p>
            <button className="primary big block" onClick={onFinish}><Trophy size={20} /> Finish workout</button>
          </div>
        ) : null}

        <div className="focus-last">
          {L.lastSame ? (
            <>
              <span className="muted">Last time, set {setNo}: <strong>{setText(L.lastSame)}</strong></span>
              <button type="button" className="chip-btn" onClick={L.useLast}><RotateCcw size={14} /> Same as last time</button>
            </>
          ) : <span className="muted">No earlier set {setNo} for this exercise yet.</span>}
        </div>

        <div className="logger focus-logger">
          <Stepper label="Weight" unit="kg" value={L.weight} onChange={L.setWeight} step={2.5} decimal big />
          <Stepper label="Reps" unit="reps" value={L.reps} onChange={L.setReps} step={1} big />
        </div>
        <button className="primary big block focus-log" onClick={L.log} disabled={!L.canLog}>
          <Check size={22} strokeWidth={3} /> Log set {setNo}{L.done ? ' (extra)' : ` of ${L.target}`}
        </button>
      </div>

      <nav className="focus-nav">
        <button type="button" onClick={() => go(-1)} aria-label="Previous exercise"><ChevronLeft size={20} /> {working[(index - 1 + working.length) % working.length].name}</button>
        <button type="button" onClick={() => go(1)} aria-label="Next exercise">{working[(index + 1) % working.length].name} <ChevronRight size={20} /></button>
      </nav>

      {rest && <RestTimer rest={rest} onChange={setRest} large />}
    </div>
  );
}
