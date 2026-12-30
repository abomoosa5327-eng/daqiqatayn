/* فاصل تنشيطي: إكس-أو، وأربعة في خط */
import { $, ar, calm } from './util.js';
import * as nav from './nav.js';
import { drawSound, tap, winSound } from './sound.js';

const board = $('gamesBoard'), status = $('gamesStatus'), screen = $('games');
const GAMES = { xo: { cols: 3, rows: 3, need: 3 }, four: { cols: 7, rows: 6, need: 4 } };
const SHAPES = [, '<path d="M5 5l14 14M19 5 5 19" stroke-linecap="round"/>', '<circle cx="12" cy="12" r="7.6"/>']
  .map((s) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" aria-hidden="true">${s}</svg>`);
let game = 'xo', cells = [], turn = 1, over = 0;             // over: ‏1 أو 2 الفائز، 3 تعادل
let party = [];

export function openGames() {
  setup('xo');
  nav.open('games', { onClose: endParty });
}

function setup(name) {
  endParty();
  game = name;
  turn = 1;
  over = 0;
  const { cols, rows } = GAMES[game];
  cells = Array(cols * rows).fill(0);
  board.className = `gboard g-${game}`;
  board.innerHTML = cells.map((_, i) => `<button type="button" class="gcell" data-i="${i}" aria-label="خانة ${ar(i + 1)}"></button>`).join('');
  for (const [id, key] of [['gameXo', 'xo'], ['gameFour', 'four']]) {
    $(id).classList.toggle('on', key === game);
    $(id).setAttribute('aria-selected', key === game);
  }
  show();
}

function show() {
  status.textContent = over === 3 ? 'تعادل' : over ? `فاز ${over === 1 ? 'اللاعب الأول' : 'اللاعب الثاني'}` : `دور اللاعب ${ar(turn)}`;
  screen.dataset.state = over === 3 ? 'draw' : over ? `won${over}` : `turn${turn}`;
}

function wins(at) {
  const { cols, rows, need } = GAMES[game], r = Math.floor(at / cols), c = at % cols;
  const run = (dr, dc) => {
    let n = 0;
    for (let y = r + dr, x = c + dc; y >= 0 && y < rows && x >= 0 && x < cols && cells[y * cols + x] === turn; y += dr, x += dc) n++;
    return n;
  };
  return [[0, 1], [1, 0], [1, 1], [1, -1]].some(([dr, dc]) => 1 + run(dr, dc) + run(-dr, -dc) >= need);
}

board.addEventListener('click', (e) => {
  const cell = e.target.closest('.gcell');
  if (!cell || over || cells[cell.dataset.i]) return;
  const i = +cell.dataset.i;
  cells[i] = turn;
  cell.classList.add(`p${turn}`);
  cell.innerHTML = SHAPES[turn];
  cell.setAttribute('aria-label', `خانة ${ar(i + 1)}، اللاعب ${ar(turn)}`);
  tap();
  if (wins(i)) over = turn;
  else if (cells.every(Boolean)) over = 3;
  else turn = 3 - turn;
  show();
  if (over === 3) drawSound();
  else if (over) celebrate();
});

function celebrate() {
  winSound();
  const badge = Object.assign(document.createElement('div'), { className: 'gwin-badge', textContent: status.textContent });
  const confetti = Object.assign(document.createElement('div'), { className: 'gcelebrate' });
  if (!calm()) {
    const colors = ['#C9A45C', '#1E5B3A', '#E4C77B', '#0B3B5A', '#F0DFB4', '#2E7D52', '#D4573B', '#6C4BA6'], rnd = (a, b) => a + Math.random() * b;
    confetti.innerHTML = Array.from({ length: 80 }, (_, i) => {
      const w = rnd(9, 9);
      return `<i style="left:${rnd(0, 100)}%;background:${colors[i % 8]};width:${w}px;height:${w + 5}px;${i % 5 ? '' : 'border-radius:50%;'}animation-delay:${rnd(0, 0.9)}s;animation-duration:${rnd(1.8, 1.3)}s"></i>`;
    }).join('');
  }
  confetti.setAttribute('aria-hidden', 'true');
  badge.setAttribute('aria-hidden', 'true');
  screen.append(confetti, badge);
  party = [confetti, badge, setTimeout(endParty, 3400)];
}
function endParty() {
  clearTimeout(party[2]);
  party[0]?.remove();
  party[1]?.remove();
  party = [];
}

$('gameXo').onclick = () => { tap(); setup('xo'); };
$('gameFour').onclick = () => { tap(); setup('four'); };
$('gamesReset').onclick = () => { tap(); setup(game); };
