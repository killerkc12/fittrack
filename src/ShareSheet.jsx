import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import { cardBlob, cardFileName, drawCard, shareText } from './lib/shareCard.js';

/**
 * Share one workout: a picture made for social media and a text version. Uses the phone's share
 * sheet (Instagram, WhatsApp, X…) where it can take a picture; otherwise download and copy.
 */
export default function ShareSheet({ workout, onClose }) {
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
        const blob = await cardBlob(drawCard(workout));
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
        setFile(new File([blob], cardFileName(workout.date, workout.dayName), { type: 'image/png' }));
      } catch {
        setMsg('Couldn\'t make the picture. You can still share the text.');
      }
    })();
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [workout]);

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

        {canShareFile && (
          <button className="primary block big" onClick={() => share(true)}><Share2 size={18} /> Share picture</button>
        )}
        <div className="row2 share-row">
          {url && (
            <a className="btnlike" href={url} download={file?.name || 'fittrack-workout.png'} onClick={() => setMsg('Picture saved. Add it to a post or story.')}>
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
