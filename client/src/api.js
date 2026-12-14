// Small fetch wrapper. Set logging is queued in localStorage when offline
// (gym Wi-Fi is often bad) and flushed when the connection comes back.

const QUEUE_KEY = 'fittrack.pendingSets';

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

function readQueue() {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY)) ?? [];
  } catch {
    return [];
  }
}

function writeQueue(q) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  } catch {
    /* storage unavailable */
  }
}

export const pendingCount = () => readQueue().length;

export async function flushQueue() {
  const q = readQueue();
  const left = [];
  for (const item of q) {
    try {
      await request(`/sessions/${item.sessionId}/sets`, { method: 'POST', body: item.set });
    } catch {
      left.push(item);
    }
  }
  writeQueue(left);
  return q.length - left.length;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => flushQueue());
}

export const api = {
  today: () => request('/today'),
  start: () => request('/today/start', { method: 'POST' }),
  skip: (notes) => request('/today/skip', { method: 'POST', body: { notes } }),
  setNext: (order) => request('/state/next', { method: 'PUT', body: { order } }),
  days: () => request('/days'),
  sessions: (params = {}) => request(`/sessions?${new URLSearchParams(params)}`),
  session: (id) => request(`/sessions/${id}`),
  deleteSet: (id) => request(`/sets/${id}`, { method: 'DELETE' }),
  exercises: () => request('/exercises'),
  history: (name) => request(`/exercises/history?${new URLSearchParams({ name })}`),
  weekly: (start) => request(`/reports/weekly${start ? `?start=${start}` : ''}`),
  pushKey: () => request('/push/public-key'),
  subscribe: (sub) => request('/push/subscribe', { method: 'POST', body: sub }),
  testPush: () => request('/push/test', { method: 'POST' }),

  /** Log a set; if offline, queue it and return a local placeholder. */
  async logSet(sessionId, set) {
    try {
      return await request(`/sessions/${sessionId}/sets`, { method: 'POST', body: set });
    } catch (err) {
      if (navigator.onLine) throw err;
      writeQueue([...readQueue(), { sessionId, set }]);
      return { ...set, id: `pending-${Date.now()}`, pending: true };
    }
  },
};
