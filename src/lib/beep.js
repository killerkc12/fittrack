// A short double beep for the end of a rest. iPhones only allow sound that a tap started, so
// unlockAudio() runs when a set is logged, and beep() plays later from that same audio context.
let ctx = null;

export function unlockAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* no audio */ }
}

export function beep() {
  try {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const [at, freq] of [[0, 880], [0.22, 1175]]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t + at);
      gain.gain.exponentialRampToValueAtTime(0.25, t + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + at);
      osc.stop(t + at + 0.2);
    }
  } catch { /* no audio */ }
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* not on iPhone */ }
}
