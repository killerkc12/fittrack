import { useEffect, useState } from 'react';
import { api } from '../api.js';

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export default function Settings() {
  const [days, setDays] = useState([]);
  const [status, setStatus] = useState('');
  const [push, setPush] = useState({ enabled: false, publicKey: null });

  useEffect(() => {
    api.days().then(setDays);
    api.pushKey().then(setPush).catch(() => {});
  }, []);

  async function enableReminders() {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setStatus('Push is not supported here. On iPhone, add FitTrack to your Home Screen first.');
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus('Notifications were not allowed.');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(push.publicKey),
      });
      await api.subscribe(sub.toJSON());
      setStatus('Morning reminders are on.');
    } catch (err) {
      setStatus(`Could not enable reminders: ${err.message}`);
    }
  }

  async function jumpTo(order) {
    await api.setNext(order);
    setStatus(`Next workout set to Day ${order}.`);
  }

  return (
    <div className="page">
      <h1>Settings</h1>

      <section className="card">
        <h3>Morning reminder</h3>
        {push.enabled ? (
          <>
            <p className="muted">Get a notification each morning with today’s workout.</p>
            <button className="primary block" onClick={enableReminders}>
              Enable reminders on this device
            </button>
            <button className="block" onClick={() => api.testPush().then((r) => setStatus(`Sent ${r.sent} test push(es).`))}>
              Send a test notification
            </button>
          </>
        ) : (
          <p className="muted">Push is off on the server. Add VAPID keys to server/.env to turn it on.</p>
        )}
      </section>

      <section className="card">
        <h3>Change the next workout</h3>
        <p className="muted">Did a different day than planned? Point the rotation at the right one.</p>
        {days.map((d) => (
          <button key={d.id} className="block" onClick={() => jumpTo(d.order)}>
            Day {d.order} · {d.name}
          </button>
        ))}
      </section>

      {status && <p className="notice">{status}</p>}
    </div>
  );
}
