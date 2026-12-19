import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Dumbbell, ListChecks, MessageSquare, SkipForward, X } from 'lucide-react';

export const CONNECTOR_URL = 'https://auth.killerkc12.in/mcp/fittrack';

export function CopyUrl() {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="tour-url" onClick={async () => {
      try { await navigator.clipboard.writeText(CONNECTOR_URL); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
    }}>
      <code>{CONNECTOR_URL}</code>{copied ? <Check size={16} className="ok" /> : <Copy size={16} />}
    </button>
  );
}

const SLIDES = [
  {
    Icon: Dumbbell,
    title: 'Today\'s workout, ready when you are',
    points: [
      'Today shows the next workout in your plan. Tap Start, then tap an exercise to log each set.',
      'Weight and reps fill in from last time, so most sets are one tap.',
      'A rest timer starts after each set. How to do it and Form check are one tap away.',
    ],
  },
  {
    Icon: SkipForward,
    title: 'Miss a day? Nothing is lost',
    points: [
      'Your plan is a rotation, not a calendar. It moves on only when you train.',
      'Skip today and the same workout is waiting tomorrow.',
      'Trained out of order? Pick the next workout in Settings.',
    ],
  },
  {
    Icon: ListChecks,
    title: 'Make the plan yours',
    points: [
      'Change exercises, sets and reps for any day in Settings → Edit your plan.',
      'The Exercises tab has every exercise with steps and a form checklist, and you can add your own.',
      'History and Progress fill up as you log: weekly totals, personal bests and charts per lift.',
    ],
  },
  {
    Icon: MessageSquare,
    title: 'Log by chatting with Claude',
    points: [
      'Say "bench 40 kg × 10, 10, 8" or "skip today" and it lands here at once.',
      'In Claude: Settings → Connectors → Add custom connector, and paste:',
    ],
    extra: <CopyUrl />,
  },
];

/** A short welcome, shown once (and again from Settings). Every step can be skipped. */
export default function Tour({ onDone }) {
  const [i, setI] = useState(0);
  const touch = useRef(null);
  const last = i === SLIDES.length - 1;
  const s = SLIDES[i];

  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') onDone();
      if (e.key === 'ArrowRight') setI((n) => Math.min(n + 1, SLIDES.length - 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onDone]);

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="Welcome to FitTrack"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (dx < -50 && !last) setI(i + 1);
        if (dx > 50 && i > 0) setI(i - 1);
      }}>
      <div className="tour-top">
        {i > 0 ? <button className="icon-btn" aria-label="Back" onClick={() => setI(i - 1)}><ArrowLeft size={20} /></button> : <span />}
        <button className="ghost" onClick={onDone}>Skip<X size={16} /></button>
      </div>
      <div className="tour-body" key={i}>
        <span className="tour-icon" aria-hidden><s.Icon size={30} /></span>
        <p className="eyebrow">{i + 1} of {SLIDES.length}</p>
        <h2>{s.title}</h2>
        <ul className="tour-points">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
        {s.extra}
      </div>
      <div className="tour-foot">
        <div className="tour-dots" aria-hidden>
          {SLIDES.map((_, n) => <span key={n} className={n === i ? 'on' : ''} />)}
        </div>
        <button className="primary block" autoFocus onClick={() => (last ? onDone() : setI(i + 1))}>
          {last ? 'Start training' : 'Next'}
        </button>
      </div>
    </div>
  );
}
