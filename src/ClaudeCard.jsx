import { useCallback, useEffect, useState } from 'react';
import { Check, MessageSquare, Unplug } from 'lucide-react';
import { CopyUrl } from './Tour.jsx';

const AUTH = 'https://auth.killerkc12.in';
const EXAMPLES = [
  'What\'s today\'s workout?',
  'Bench 40 kg × 10, 10, 8',
  'Skipping today, busy at work',
  'How is my squat progressing?',
  'Swap close-grip bench for bench dips on Day 1',
];

const ago = (s) => {
  if (!s) return null;
  const mins = Math.round((Date.now() / 1000 - s) / 60);
  if (mins < 60) return mins <= 1 ? 'just now' : `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `${h} h ago`;
  return new Date(s * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

/** Settings card: how to connect Claude, whether it's connected, and a way to disconnect. */
export default function ClaudeCard() {
  const [conns, setConns] = useState(null); // null = loading, false = couldn't check
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${AUTH}/api/connections`, { credentials: 'include' });
      if (!r.ok) throw new Error(String(r.status));
      setConns(((await r.json()).connections || []).filter((c) => c.app === 'fittrack'));
    } catch {
      setConns(false);
    }
  }, []);

  useEffect(() => {
    load();
    // Coming back from Claude after connecting: check again.
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [load]);

  async function disconnect() {
    if (!window.confirm('Disconnect Claude from FitTrack? Claude will no longer see or log your workouts until you connect again.')) return;
    setBusy(true);
    try {
      const r = await fetch(`${AUTH}/api/connections`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'revoke', app: 'fittrack' }),
      });
      if (!r.ok) throw new Error();
      setConns([]);
    } catch {
      window.alert('Couldn\'t disconnect right now. You can also remove the connector in Claude\'s settings.');
    } finally {
      setBusy(false);
    }
  }

  const connected = Array.isArray(conns) && conns.length > 0;
  const lastUsed = connected ? Math.max(...conns.map((c) => c.lastUsed || 0)) : 0;

  return (
    <section className="card">
      <h3><MessageSquare size={18} className="accent-text" /> Claude</h3>
      {conns === null && <p className="muted small">Checking…</p>}

      {connected && (
        <>
          <p className="claude-status"><Check size={16} /> Connected{lastUsed ? ` · last used ${ago(lastUsed)}` : ''}</p>
          <p className="muted small">Ask Claude about your training or tell it what you lifted. Try:</p>
          <ul className="examples">{EXAMPLES.map((e) => <li key={e}>"{e}"</li>)}</ul>
          <button className="ghost block danger-text" disabled={busy} onClick={disconnect}><Unplug size={16} /> Disconnect Claude</button>
        </>
      )}

      {conns !== null && !connected && (
        <>
          <p className="muted small">
            Connect Claude to log sets by chatting, check today's workout, see your progress and change your plan.
            {conns === false ? ' (Couldn\'t check whether it\'s already connected.)' : ''}
          </p>
          <ol className="steps">
            <li><span>In Claude, open <b>Settings → Connectors</b>.</span></li>
            <li><span>Choose <b>Add custom connector</b>, name it <b>FitTrack</b> and paste this URL:</span></li>
          </ol>
          <CopyUrl />
          <ol className="steps" style={{ counterReset: 's 2' }}>
            <li><span>Tap <b>Connect</b>, sign in with your killerkc12 account and tap <b>Allow</b>.</span></li>
            <li><span>In a new chat, try "What's today's workout?"</span></li>
          </ol>
          <p className="muted small">Claude only gets FitTrack, not your other apps. You can disconnect here any time.</p>
        </>
      )}
    </section>
  );
}
