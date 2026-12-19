// Workout photos, kept on this phone only (IndexedDB), one per workout, keyed by session id.
// Never uploaded: they're shrunk to a JPEG of about 200 KB and used for History and the share picture.
import { useEffect, useState } from 'react';

const DB = 'kasrat-photos';
const STORE = 'photos';
const EVENT = 'kasrat:photos';
const MAX_EDGE = 1440;

let dbPromise;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

/** Shrinks a picked photo (keeping its rotation) to a JPEG no longer than MAX_EDGE on its long side. */
export async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read the photo'))), 'image/jpeg', 0.82));
}

export async function getPhoto(sessionId) {
  if (!sessionId) return null;
  try { return (await tx('readonly', (s) => s.get(sessionId)))?.blob || null; } catch { return null; }
}

export async function savePhoto(sessionId, file, date) {
  const blob = await shrink(file);
  await tx('readwrite', (s) => s.put({ blob, date, savedAt: Date.now() }, sessionId));
  // Ask the browser not to clear these when the phone is low on space.
  navigator.storage?.persist?.().catch(() => {});
  window.dispatchEvent(new CustomEvent(EVENT, { detail: sessionId }));
  return blob;
}

export async function deletePhoto(sessionId) {
  await tx('readwrite', (s) => s.delete(sessionId));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: sessionId }));
}

/** The photo for one workout as { blob, url }, kept up to date when it's added, changed or removed. */
export function usePhoto(sessionId) {
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    let url = null;
    let alive = true;
    const load = async () => {
      const blob = await getPhoto(sessionId);
      if (!alive) return;
      if (url) URL.revokeObjectURL(url);
      url = blob ? URL.createObjectURL(blob) : null;
      setPhoto(blob ? { blob, url } : null);
    };
    load();
    const onChange = (e) => { if (e.detail === sessionId) load(); };
    window.addEventListener(EVENT, onChange);
    return () => { alive = false; window.removeEventListener(EVENT, onChange); if (url) URL.revokeObjectURL(url); };
  }, [sessionId]);
  return photo;
}
