import { useState } from 'react';
import { ChevronLeft, ChevronRight, Moon, Share2, SkipForward, Trophy } from 'lucide-react';
import ShareSheet from '../ShareSheet.jsx';
import WorkoutPhoto from '../WorkoutPhoto.jsx';
import { usePhoto } from '../lib/photos.js';
import { workoutSummary } from '../lib/fit.js';
import { api } from '../api.js';
import { useLive } from '../useLive.js';
import { goTo } from '../nav.js';
import { addDays, startOfWeek, todayISO } from '../lib/fit.js';
import { plural, setText, shortDate, total, weekRange } from '../lib/format.js';

function groupByExercise(sets) {
  const map = new Map();
  for (const s of sets) {
    if (!map.has(s.exerciseName)) map.set(s.exerciseName, []);
    map.get(s.exerciseName).push(s);
  }
  return [...map.entries()];
}

function SessionCard({ s, allSets }) {
  const [open, setOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const photo = usePhoto(s.status === 'DONE' ? s.id : null);
  const groups = groupByExercise(s.sets ?? []);
  const vol = (s.sets ?? []).reduce((n, x) => n + (Number(x.weightKg) || 0) * x.reps, 0);
  if (s.status !== 'DONE') {
    return (
      <li className="hist hist-quiet">
        <span className={`hist-icon ${s.status === 'SKIPPED' ? 'skip' : 'rest'}`}>{s.status === 'SKIPPED' ? <SkipForward size={16} /> : <Moon size={16} />}</span>
        <div className="hist-main">
          <span className="hist-title">{s.status === 'SKIPPED' ? `Skipped ${s.day?.name}` : 'Rest day'}</span>
          <span className="hist-sub">{shortDate(s.date)}{s.notes ? ` · ${s.notes}` : ''}</span>
        </div>
      </li>
    );
  }
  return (
    <li className="hist">
      <button className="hist-row" aria-expanded={open} onClick={() => setOpen(!open)}>
        {photo ? (
          <img className="hist-thumb" src={photo.url} alt="" />
        ) : (
          <span className="hist-date"><strong>{shortDate(s.date).split(' ')[1]}</strong><span>{shortDate(s.date).split(' ')[0]}</span></span>
        )}
        <div className="hist-main">
          <span className="hist-title">{s.day?.name}</span>
          <span className="hist-sub">{photo ? `${shortDate(s.date)} · ` : ''}{plural(groups.length, 'exercise')} · {plural(s.sets?.length ?? 0, 'set')} · {total(vol)} kg</span>
        </div>
        <ChevronRight size={18} className={`chev${open ? ' turned' : ''}`} />
      </button>
      {open && (
        <ul className="hist-detail">
          <li className="hist-photo"><WorkoutPhoto sessionId={s.id} date={s.date} hint={false} /></li>
          {groups.length === 0 && <li className="muted">Nothing logged.</li>}
          {groups.map(([name, sets]) => (
            <li key={name}><span>{name}</span><span className="muted">{sets.map(setText).join(', ')}</span></li>
          ))}
          {groups.length > 0 && (
            <li className="hist-share"><button className="ghost" onClick={() => setSharing(true)}><Share2 size={16} /> Share this workout</button></li>
          )}
        </ul>
      )}
      {sharing && (
        <ShareSheet onClose={() => setSharing(false)} sessionId={s.id}
          workout={{ dayName: s.day?.name || 'Workout', date: s.date, sets: s.sets, summary: workoutSummary(s.id, allSets) }} />
      )}
    </li>
  );
}

export default function History() {
  const [start, setStart] = useState(() => startOfWeek(todayISO()));
  const [report] = useLive(() => api.weekly(start), [start]);
  const [sessions] = useLive(() => api.sessions());
  if (!report || !sessions) return <div className="page muted">Loading…</div>;

  const inWeek = sessions.filter((s) => s.date >= report.start && s.date <= report.end);
  const allSets = sessions.flatMap((x) => x.sets ?? []);
  const isThisWeek = report.start >= startOfWeek(todayISO());

  return (
    <div className="page">
      <h1>History</h1>
      <div className="weeknav">
        <button className="icon-btn boxed" aria-label="Previous week" onClick={() => setStart(addDays(report.start, -7))}><ChevronLeft size={20} /></button>
        <div className="weeknav-label">
          <strong>{isThisWeek ? 'This week' : weekRange(report.start, report.end)}</strong>
          {isThisWeek && <span className="muted small">{weekRange(report.start, report.end)}</span>}
        </div>
        <button className="icon-btn boxed" aria-label="Next week" disabled={isThisWeek} onClick={() => setStart(addDays(report.start, 7))}><ChevronRight size={20} /></button>
      </div>

      <div className="stats">
        <div className="stat"><strong>{report.workoutsDone}</strong><span>{report.workoutsDone === 1 ? 'workout' : 'workouts'}</span></div>
        <div className="stat"><strong>{report.totalSets}</strong><span>{report.totalSets === 1 ? 'set' : 'sets'}</span></div>
        <div className="stat"><strong>{total(report.totalVolumeKg)}</strong><span>kg lifted</span></div>
        <div className="stat"><strong>{report.skipped.length}</strong><span>skipped</span></div>
      </div>

      <h2 className="section-title">Workouts</h2>
      {inWeek.length === 0 ? (
        <div className="empty">
          {sessions.length === 0 ? (
            <p>Your workouts will show up here: each day's sets, weekly totals and personal bests.</p>
          ) : (
            <p>Nothing logged this week{isThisWeek ? ' yet.' : '.'}</p>
          )}
          {isThisWeek && <button className="primary-soft" onClick={() => goTo('today')}>Go to today's workout</button>}
        </div>
      ) : (
        <ul className="histlist">{inWeek.map((s) => <SessionCard key={s.id} s={s} allSets={allSets} />)}</ul>
      )}

      {report.exercises.length > 0 && (
        <>
          <h2 className="section-title">Best sets vs last week</h2>
          <ul className="card compare">
            {report.exercises.map((e) => {
              const up = e.previousBest && e.best.weightKg > e.previousBest.weightKg;
              return (
                <li key={e.name}>
                  <div className="compare-name">
                    {e.name}
                    {e.isPersonalBest && <span className="pb"><Trophy size={12} /> PB</span>}
                  </div>
                  <div className="compare-vals">
                    <span className="muted">{setText(e.previousBest)}</span>
                    <span className="arrow">→</span>
                    <strong className={up ? 'ok' : ''}>{setText(e.best)}</strong>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
