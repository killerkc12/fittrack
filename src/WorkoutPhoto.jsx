import { useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import { deletePhoto, savePhoto, usePhoto } from './lib/photos.js';

/**
 * The photo for one workout: shows it with Change / Remove, or offers to take one or pick one
 * from the gallery. Photos stay on this phone.
 */
export default function WorkoutPhoto({ sessionId, date, hint = true }) {
  const photo = usePhoto(sessionId);
  const camera = useRef(null);
  const gallery = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function picked(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setErr('');
    try { await savePhoto(sessionId, file, date); } catch { setErr('Couldn\'t use that photo. Try another one.'); }
    setBusy(false);
  }

  async function remove() {
    if (!window.confirm('Remove this workout photo?')) return;
    await deletePhoto(sessionId);
  }

  const inputs = (
    <>
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={picked} />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={picked} />
    </>
  );

  if (photo) {
    return (
      <div className="wphoto">
        {inputs}
        <img src={photo.url} alt="Your workout photo" />
        <div className="wphoto-actions">
          <button className="chip" disabled={busy} onClick={() => camera.current.click()}><Camera size={15} /> Retake</button>
          <button className="chip" disabled={busy} onClick={() => gallery.current.click()}><ImagePlus size={15} /> Change</button>
          <button className="chip" aria-label="Remove photo" onClick={remove}><Trash2 size={15} /></button>
        </div>
        {err && <p className="wphoto-err">{err}</p>}
      </div>
    );
  }

  return (
    <div className="wphoto empty">
      {inputs}
      <div className="wphoto-add">
        <button disabled={busy} onClick={() => camera.current.click()}><Camera size={18} /> {busy ? 'Saving…' : 'Take a photo'}</button>
        <button disabled={busy} onClick={() => gallery.current.click()}><ImagePlus size={18} /> From gallery</button>
      </div>
      {hint && <p className="muted small">Optional. It goes on your share picture and stays in History as a progress photo. Saved on this phone only.</p>}
      {err && <p className="wphoto-err">{err}</p>}
    </div>
  );
}
