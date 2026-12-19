import { useEffect, useMemo, useState } from 'react';
import { Camera, Check, Copy, Download, Share2, X } from 'lucide-react';
import { cardBlob, cardFileName, drawCard, shareText } from './lib/shareCard.js';
import { usePhoto } from './lib/photos.js';
import WorkoutPhoto from './WorkoutPhoto.jsx';

/**
 * Share one workout: a picture made for social media and a text version. Uses the phone's share
 * sheet (Instagram, WhatsApp, X…) where it can take a picture; otherwise download and copy.
 */
export default function ShareSheet({ workout, sessionId, onClose }) {
  const photo = usePhoto(sessionId);
  const [withPhoto, setWithPhoto] = useState(true);
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState(null);
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState('');
  const text = useMemo(() => shareText(workout), [workout]);

  useEffect(() => {
    let objectUrl;
    let cancelled = false;
    (async () => {
      try {
        await document.fonts?.ready;
        let img = null;
        if (photo && withPhoto) { try { img = await createImageBitmap(photo.blob); } catch { img = null; } }
        const blob = await cardBlob(drawCard(workout, img));
        img?.close?.();
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
        setFile(new File([blob], cardFileName(workout.date, workout.dayName), { type: 'image/png' }));
      } catch {
        setMsg('Couldn\'t make the picture. You can still share the text.');
      }
    })();
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [workout, photo, withPhoto]);

  const canShareFile = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  const canShareText = typeof navigator.share === 'function';

  async function share(withPicture) {
    try {
      await navigator.share(withPicture ? { files: [file], text, title: `${workout.dayName} workout` } : { text });
      setMsg('Shared.');
    } catch (err) {
      if (err?.name !== 'AbortError') setMsg('Sharing didn\'t work here. Download the picture instead.');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMsg('Text copied. Paste it into your post.');
    } catch {
      setMsg('Couldn\'t copy. Long-press the text below to copy it.');
    }
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet share" role="dialog" aria-modal="true" aria-label="Share your workout" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden />
        <header className="sheet-head">
          <div>
            <h2>Share your workout</h2>
            <p className="muted small">Post it to Instagram, WhatsApp, X or anywhere else.</p>
          </div>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </header>

        <div className="share-preview">
          {url ? <img src={url} alt={`${workout.dayName} workout summary`} /> : <span className="muted small">Making your picture…</span>}
        </div>

        {sessionId && (photo ? (
          <label className="share-toggle">
            <input type="checkbox" checked={withPhoto} onChange={(e) => setWithPhoto(e.target.checked)} />
            <span>Include my photo</span>
          </label>
        ) : adding ? (
          <WorkoutPhoto sessionId={sessionId} date={workout.date} hint={false} />
        ) : (
          <button className="ghost block" onClick={() => setAdding(true)}><Camera size={17} /> Add a photo</button>
        ))}

        {canShareFile && (
          <button className="primary block big" onClick={() => share(true)}><Share2 size={18} /> Share picture</button>
        )}
        <div className="row2 share-row">
          {url && (
            <a className="btnlike" href={url} download={file?.name || 'kasrat-workout.png'} onClick={() => setMsg('Picture saved. Add it to a post or story.')}>
              <Download size={17} /> Download
            </a>
          )}
          {canShareText && !canShareFile ? (
            <button onClick={() => share(false)}><Share2 size={17} /> Share text</button>
          ) : (
            <button onClick={copy}><Copy size={17} /> Copy text</button>
          )}
        </div>

        <details className="share-text">
          <summary>Text version</summary>
          <pre>{text}</pre>
        </details>

        {msg && <p className="share-msg" role="status"><Check size={15} /> {msg}</p>}
      </div>
    </div>
  );
}
