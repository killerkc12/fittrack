// Display helpers: readable dates, kg, set text and rest times.

const parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

/** "Thu 17 Dec" (adds the year when it isn't this year). */
export function shortDate(iso, today = new Date()) {
  const d = parse(iso);
  const opts = { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}) };
  return d.toLocaleDateString('en-GB', opts).replace(',', '');
}

/** "Friday, 18 December" */
export const longDate = (iso) => parse(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** "14–20 Dec" or "29 Dec – 4 Jan" */
export function weekRange(start, end) {
  const a = parse(start), b = parse(end);
  const m = (d) => d.toLocaleDateString('en-GB', { month: 'short' });
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${m(b)}` : `${a.getDate()} ${m(a)} – ${b.getDate()} ${m(b)}`;
}

/** 3120 -> "3,120"; 62.5 -> "62.5" */
export const kg = (n) => (Math.round(n * 10) / 10).toLocaleString('en-IN');

/** A rounded total, for volumes: 3142.5 -> "3,143". */
export const total = (n) => Math.round(n).toLocaleString('en-IN');

/** "1 set", "3 sets" */
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A set as "60 × 9", or "BW × 12" for bodyweight. */
export const setText = (s) => (s ? `${s.weightKg ? kg(s.weightKg) : 'BW'} × ${s.reps}` : '–');

/** Seconds from the plan's rest text: "2 min" -> 120, "90 sec" -> 90, "1–2 min" -> 90. Null if none. */
export function restSeconds(rest) {
  if (!rest) return null;
  const t = String(rest).toLowerCase();
  const nums = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (!nums.length) return null;
  const n = nums.length > 1 ? (nums[0] + nums[1]) / 2 : nums[0];
  return Math.round(/min/.test(t) ? n * 60 : n);
}

/** Planned set count from the plan's text ("4", "3–4", "1 × 2–3 min") -> 4, 4, 1. */
export function targetSets(sets) {
  const nums = (String(sets ?? '').match(/\d+/g) || []).map(Number);
  return nums.length ? Math.max(nums[0], nums[1] && !/min|sec/.test(String(sets)) ? nums[1] : 0) : 3;
}

/** "1:05" */
export const clock = (secs) => `${Math.floor(secs / 60)}:${String(Math.max(0, secs) % 60).padStart(2, '0')}`;
