/* أصوات خفيفة تُولَّد في المتصفح بلا ملفات */
let ctx = null;

function ready() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = null; }
  return ctx;
}

function tone(freq, delay, dur, gain, type = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.03);
}

const play = (fn) => (...args) => { if (ready()) fn(...args); };

export const tap = play(() => { tone(540, 0, 0.09, 0.05); tone(810, 0.03, 0.08, 0.022); });
export const cardSound = play(() => { tone(587, 0, 0.42, 0.045); tone(880, 0.07, 0.45, 0.028); });
export const stopSound = play(() => { tone(784, 0, 0.3, 0.05); tone(1175, 0.05, 0.32, 0.025); });
export const drawSound = play(() => { tone(523.25, 0.02, 0.28, 0.05); tone(523.25, 0.28, 0.34, 0.045); });
export const spinSound = play((seconds) => {
  for (let t = 0.02, step = 0.055; t < seconds; step *= 1.155, t += step) tone(1150, t, 0.045, 0.018, 'triangle');
});
export const winSound = play(() => {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    tone(f, 0.02 + i * 0.095, 0.42, 0.075, 'triangle');
    tone(f * 2, 0.02 + i * 0.095, 0.3, 0.022);
  });
  for (let j = 0; j < 5; j++) tone(1568 + j * 180, 0.44 + j * 0.045, 0.22, 0.014);
});
