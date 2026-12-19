// A shareable picture of one workout (1080×1350, the 4:5 size Instagram, WhatsApp and X show
// whole), drawn on a canvas, plus a short text version. Shared with the phone's own share sheet
// where it can take files; otherwise the picture is downloaded and the text copied.
import { kg as kgText, longDate, setText, total } from './format.js';

const W = 1080;
const H = 1350;
const C = { bg: '#0b0f16', bg2: '#141b26', card: '#18202d', line: '#263142', text: '#eef2f7', muted: '#93a1b5', accent: '#ff8a3d', ink: '#1a0f05' };
const FONT = "Inter, 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif";

/** Exercises in the order they were done, each with its sets. */
export function groupSets(sets) {
  const out = new Map();
  for (const s of [...sets].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))) {
    if (!out.has(s.exerciseName)) out.set(s.exerciseName, []);
    out.get(s.exerciseName).push(s);
  }
  return [...out].map(([name, list]) => ({ name, sets: list }));
}

/** "30 × 15 ×4" when every set is the same, else "30 × 15, 35 × 12, 40 × 8". */
export function setsLine(list) {
  const texts = list.map(setText);
  return texts.every((t) => t === texts[0]) && texts.length > 1 ? `${texts[0]}  ×${texts.length}` : texts.join(', ');
}

/** The caption that goes with the picture (and is what's shared when files can't be). */
export function shareText({ dayName, date, summary, sets }) {
  const lines = [`🏋️ ${dayName} · ${longDate(date)}`, `${summary.sets} sets · ${total(summary.volumeKg)} kg lifted${summary.minutes ? ` · ${summary.minutes} min` : ''}`];
  for (const p of summary.personalBests) lines.push(`🏆 New best: ${p.name} ${setText(p)}`);
  lines.push('');
  for (const g of groupSets(sets)) lines.push(`• ${g.name}: ${setsLine(g.sets)}`);
  lines.push('', 'Tracked with Kasrat · kasrat.killerkc12.in');
  return lines.join('\n');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Cuts text to fit `max` pixels, with an ellipsis. */
function fit(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Draws `img` to fill the box, cropped from the middle (a bit above it for faces). */
function cover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.width - sw) / 2;
  const sy = Math.max(0, (img.height - sh) * 0.35);
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function brand(ctx, pad, y, date, onPhoto) {
  roundRect(ctx, pad, y - 32, 64, 64, 18);
  ctx.fillStyle = C.accent;
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.font = `800 28px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KS', pad + 32, y + 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.text;
  ctx.font = `700 34px ${FONT}`;
  if (onPhoto) { ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 16; }
  ctx.fillText('Kasrat', pad + 84, y + 1);
  ctx.textAlign = 'right';
  ctx.fillStyle = onPhoto ? C.text : C.muted;
  ctx.font = `500 30px ${FONT}`;
  ctx.fillText(longDate(date), W - pad, y + 1);
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/**
 * Draws the card; returns the canvas. With `photo` (an image or ImageBitmap) the top of the card
 * is the photo with the workout name over it, and the rest is packed tighter below.
 */
export function drawCard({ dayName, date, summary, sets }, photo = null) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const pad = 84;

  // Background with a warm glow in the corner.
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W, 0, 0, W, 0, 900);
  glow.addColorStop(0, 'rgba(255,138,61,0.28)');
  glow.addColorStop(1, 'rgba(255,138,61,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  let statsTop;
  let statsH;
  if (photo) {
    const ph = 700;
    cover(ctx, photo, 0, 0, W, ph);
    // Darken the top for the brand and the bottom for the title, fading into the card.
    const top = ctx.createLinearGradient(0, 0, 0, 220);
    top.addColorStop(0, 'rgba(11,15,22,0.6)');
    top.addColorStop(1, 'rgba(11,15,22,0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, W, 220);
    const fade = ctx.createLinearGradient(0, ph - 340, 0, ph);
    fade.addColorStop(0, 'rgba(11,15,22,0)');
    fade.addColorStop(0.65, 'rgba(11,15,22,0.78)');
    fade.addColorStop(1, C.bg);
    ctx.fillStyle = fade;
    ctx.fillRect(0, ph - 340, W, 340);
    brand(ctx, pad, 100, date, true);
    ctx.fillStyle = C.accent;
    ctx.font = `700 28px ${FONT}`;
    ctx.fillText('WORKOUT DONE', pad, ph - 178);
    ctx.fillStyle = C.text;
    ctx.font = `800 76px ${FONT}`;
    ctx.fillText(fit(ctx, dayName, W - pad * 2), pad, ph - 96);
    // Stats as one line: big numbers, small labels.
    let x = pad;
    const parts = [[String(summary.sets), 'sets'], [total(summary.volumeKg), 'kg lifted']];
    if (summary.minutes) parts.push([String(summary.minutes), 'min']);
    parts.forEach(([v, label], i) => {
      if (i > 0) { ctx.fillStyle = C.line; ctx.fillRect(x + 4, ph - 62, 3, 40); x += 34; }
      ctx.fillStyle = C.text;
      ctx.font = `800 48px ${FONT}`;
      ctx.fillText(v, x, ph - 24);
      x += ctx.measureText(v).width + 12;
      ctx.fillStyle = C.muted;
      ctx.font = `500 28px ${FONT}`;
      ctx.fillText(label, x, ph - 24);
      x += ctx.measureText(label).width + 22;
    });
    statsTop = ph;
    statsH = -10;
  } else {
    brand(ctx, pad, 116, date, false);
    ctx.fillStyle = C.accent;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText('WORKOUT DONE', pad, 240);
    ctx.fillStyle = C.text;
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText(fit(ctx, dayName, W - pad * 2), pad, 330);
    statsTop = 380;
    statsH = 150;
  }

  // Stats.
  const stats = [
    [String(summary.sets), 'sets'],
    [total(summary.volumeKg), 'kg lifted'],
    [summary.minutes ? String(summary.minutes) : '–', 'minutes'],
  ];
  const gap = 24;
  const sw = (W - pad * 2 - gap * 2) / 3;
  if (!photo) stats.forEach(([v, label], i) => {
    const x = pad + i * (sw + gap);
    roundRect(ctx, x, statsTop, sw, statsH, 28);
    ctx.fillStyle = C.card;
    ctx.fill();
    ctx.fillStyle = C.text;
    ctx.font = `800 ${photo ? 58 : 66}px ${FONT}`;
    ctx.fillText(fit(ctx, v, sw - 56), x + 30, statsTop + (photo ? 68 : 80));
    ctx.fillStyle = C.muted;
    ctx.font = `500 ${photo ? 26 : 28}px ${FONT}`;
    ctx.fillText(label, x + 30, statsTop + (photo ? 106 : 124));
  });

  // Personal bests.
  let y = statsTop + statsH + 36;
  const pbH = photo ? 62 : 70;
  for (const p of summary.personalBests.slice(0, photo ? 1 : 2)) {
    roundRect(ctx, pad, y, W - pad * 2, pbH, 22);
    ctx.fillStyle = 'rgba(255,138,61,0.14)';
    ctx.fill();
    ctx.fillStyle = C.accent;
    ctx.font = `700 ${photo ? 28 : 30}px ${FONT}`;
    ctx.fillText(fit(ctx, `🏆  New best: ${p.name} · ${setText(p)}`, W - pad * 2 - 56), pad + 28, y + pbH / 2 + 11);
    y += pbH + 14;
  }

  // Exercises: name on the left, one pill per set on the right.
  const groups = groupSets(sets);
  y += photo ? 24 : 30;
  ctx.fillStyle = C.muted;
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText('EXERCISES', pad, y);
  ctx.textAlign = 'right';
  ctx.font = `500 24px ${FONT}`;
  ctx.fillText('kg × reps', W - pad, y);
  ctx.textAlign = 'left';
  y += 22;
  const bottom = H - 140;
  const rowH = photo ? 64 : 74;
  const room = Math.max(1, Math.floor((bottom - y) / rowH));
  const shown = groups.length > room ? groups.slice(0, room - 1) : groups;
  const inner = W - pad * 2;
  for (const [i, g] of shown.entries()) {
    const top = y + i * rowH;
    if (i > 0) { ctx.fillStyle = C.line; ctx.fillRect(pad, top, inner, 2); }
    const mid = top + rowH / 2 + 2;
    // Pills, right to left; identical sets fold into one pill with a count.
    ctx.font = `600 25px ${FONT}`;
    const texts = g.sets.map((x) => `${Number(x.weightKg) ? kgText(x.weightKg) : 'BW'}×${x.reps}`);
    let pills = texts.map((t) => ({ t, hot: false }));
    const widthOf = (list) => list.reduce((a, p) => a + ctx.measureText(p.t).width + 32 + 10, -10);
    if (widthOf(pills) > inner * 0.58 && texts.every((t) => t === texts[0])) pills = [{ t: `${texts[0]}  ×${texts.length}`, hot: false }];
    while (pills.length > 1 && widthOf(pills) > inner * 0.58) pills = [...pills.slice(0, -2), { t: `+${texts.length - pills.length + 2}`, hot: false }];
    let x = W - pad;
    for (const p of [...pills].reverse()) {
      const w = ctx.measureText(p.t).width + 32;
      x -= w;
      roundRect(ctx, x, mid - 23, w, 46, 23);
      ctx.fillStyle = p.hot ? 'rgba(255,138,61,0.18)' : 'rgba(255,255,255,0.07)';
      ctx.fill();
      ctx.fillStyle = p.hot ? C.accent : C.text;
      ctx.fillText(p.t, x + 16, mid + 9);
      x -= 10;
    }
    // Name, in what's left.
    ctx.fillStyle = C.text;
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText(fit(ctx, g.name, x - pad - 20), pad, mid + 10);
  }
  y += shown.length * rowH;
  if (shown.length < groups.length) {
    ctx.fillStyle = C.muted;
    ctx.font = `500 28px ${FONT}`;
    ctx.fillText(`+ ${groups.length - shown.length} more exercise${groups.length - shown.length === 1 ? '' : 's'}`, pad, y + 40);
  }

  // Footer.
  ctx.fillStyle = C.line;
  ctx.fillRect(pad, H - 120, W - pad * 2, 2);
  ctx.fillStyle = C.muted;
  ctx.font = `500 28px ${FONT}`;
  ctx.fillText('Tracked with Kasrat', pad, H - 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.accent;
  ctx.font = `600 28px ${FONT}`;
  ctx.fillText('kasrat.killerkc12.in', W - pad, H - 66);
  return canvas;
}

export const cardBlob = (canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture'))), 'image/png'));

/** File name like "kasrat-2026-12-19-chest-triceps.png". */
export const cardFileName = (date, dayName) => `kasrat-${date}-${String(dayName).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.png`;
