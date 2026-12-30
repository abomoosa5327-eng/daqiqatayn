/* شاشة العجلة */
import { $, COLORS, ar, calm } from './util.js';
import * as nav from './nav.js';
import { spinSound, stopSound } from './sound.js';
import { anyCard, pool, prepare } from './data.js';
import { showCard } from './card.js';

const canvas = $('wheel'), spinBtn = $('spinBtn');
let numbers = [], angle = 0, timers = [], spinning = false;

export async function openWheel() {
  numbers = [];
  const slots = Math.min(12, pool.total);                    // كتاب فيه أقل من ١٢ فائدة: عجلة بعددها
  while (numbers.length < slots) {
    const v = 1 + Math.floor(Math.random() * pool.total);
    if (!numbers.includes(v)) numbers.push(v);
  }
  prepare();
  draw();
  nav.open('wheelScreen', { onClose: stop, focus: spinBtn });
  document.fonts?.load('800 52px Almarai', '٠١').then(draw).catch(() => {});
  timers.push(setTimeout(spin, 420));
}

function draw() {
  const ctx = canvas.getContext('2d'), size = canvas.width, mid = size / 2, r = mid - 10, slice = (Math.PI * 2) / numbers.length;
  ctx.clearRect(0, 0, size, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  numbers.forEach((n, i) => {
    const start = i * slice - Math.PI / 2 - slice / 2;
    const last = i === numbers.length - 1 && i % COLORS.length === 0 && i;   // لا يتجاور لونان متشابهان عند الالتقاء
    ctx.beginPath(); ctx.moveTo(mid, mid); ctx.arc(mid, mid, r, start, start + slice); ctx.closePath();
    ctx.fillStyle = COLORS[last ? 4 : i % COLORS.length]; ctx.fill();
    ctx.strokeStyle = 'rgba(255,252,244,.9)'; ctx.lineWidth = 4; ctx.stroke();
  });
  ctx.fillStyle = '#FFFCF4';
  numbers.forEach((n, i) => {
    ctx.save();
    ctx.translate(mid, mid); ctx.rotate(i * slice); ctx.translate(0, -r * 0.76); ctx.rotate(-i * slice);
    ctx.font = `800 ${n > 9999 ? 43 : 50}px Almarai, Tajawal, sans-serif`;
    ctx.fillText(ar(n), 0, 0);
    ctx.restore();
  });
  ctx.beginPath(); ctx.arc(mid, mid, mid * 0.235, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFCF4'; ctx.fill();
  ctx.strokeStyle = '#C49A52'; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#0B3A6C';
  ctx.font = '400 43px Lalezar, Tajawal, sans-serif';
  ctx.fillText('دقيقتين', mid, mid);
}

function spin() {
  if (spinning || !numbers.length) return;
  spinning = true;
  spinBtn.disabled = true;
  spinBtn.textContent = 'العجلة تدور…';
  const seconds = calm() ? 0.6 : 4.2, slot = Math.floor(Math.random() * numbers.length);
  const turns = calm() ? 1 : 4 + Math.floor(Math.random() * 2);
  angle = (Math.ceil(angle / 360) + turns) * 360 + (360 - (slot * 360) / numbers.length) % 360;
  if (!calm()) spinSound(seconds);
  prepare();
  canvas.style.transition = `transform ${seconds}s cubic-bezier(.15,.82,.22,1)`;
  canvas.style.transform = `rotate(${angle}deg)`;
  timers = [setTimeout(() => {
    rest();
    stopSound();
    timers = [setTimeout(() => { if (nav.top() === 'wheelScreen') showCard(anyCard); }, 700)];
  }, seconds * 1000 + 150)];
}

function rest() {
  spinning = false;
  spinBtn.disabled = false;
  spinBtn.textContent = 'أدِر العجلة';
}
function stop() { timers.forEach(clearTimeout); timers = []; rest(); }

spinBtn.onclick = spin;
