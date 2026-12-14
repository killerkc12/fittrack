import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribe } from './store.js';

/** Runs `load` now and again whenever the user's data changes (here or on another device). */
export function useLive(load, deps = []) {
  const [value, setValue] = useState(null);
  const [error, setError] = useState(null);
  const latest = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(() => {
    const n = ++latest.current;
    Promise.resolve()
      .then(load)
      .then((v) => { if (n === latest.current) { setValue(v); setError(null); } })
      .catch((e) => { if (n === latest.current) setError(e.message); });
  }, deps);
  useEffect(() => { run(); return subscribe(run); }, [run]);
  return [value, error, run];
}
