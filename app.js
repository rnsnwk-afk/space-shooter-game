import { $, icon } from './kit.js';
import { flight, W, SECTORS, PERKS } from './rules.js';
import { SKY, sky, ship, foe, boss, kit, perk } from './art.js';
import { surface, loop, sparks, screen, clear, covered, saves, keys, away, buzz, clamp } from './play.js';
import { hud } from './hud.js';
import { tone, noise, chord } from './sound.js';

const canvas = $('canvas'), s = surface(canvas, 1.75), fx = sparks(380), save = saves('raid', { best: 0, far: 0 }), art = kit();
let g = flight(1), mode = 'menu', view, backs = {}, roll = 0, shake = 0, flash = 0, say = null, waves = [], from = 0, blend = 1, beat = 0;

function layout() {
  const k = Math.min(s.w / W, s.h / 560), w = W * k;
  view = { k, x: (s.w - w) / 2, H: s.h / k };
  g.H = view.H; g.ty = Math.min(g.ty, g.H - 30); backs = {};
}
const back = (i) => (backs[i] ||= sky(i, Math.ceil(s.w / view.k), Math.ceil(view.H)));
function heaven(c, i, a) {
  const b = back(i), w = s.w / view.k, h = view.H, x = -view.x / view.k;
  c.globalAlpha = a; c.drawImage(b.back, x, 0, w, h + 1);
  const lay = (img, v, side = 0, q = 1) => { const y = Math.round((roll * v) % h), dx = (200 - g.x) * side; c.globalAlpha = a * q; c.drawImage(img, x + dx, y, w, h); c.drawImage(img, x + dx, y - h, w, h + 0.6); };
  lay(b.stars, 26); lay(b.far, 44, 0.03, 0.5);
  const py = ((roll * 14 + h * 0.62) % (h + 460)) - 230; c.globalAlpha = a; c.drawImage(b.planet, i % 2 ? 10 : 210, py, 200, 200);
  lay(b.near, 90, 0.07, 0.36); c.globalAlpha = 1;
}
const at = (c, x, y, f) => { c.save(); c.translate(x, y); f(); c.restore(); };
const pic = (c, img, x, y, k = 1) => c.drawImage(img, x - (img.w * k) / 2, y - (img.h * k) / 2, img.w * k, img.h * k);

const BOOM = ['#fff', '#ffd23f', '#ff7a2f'];
const DO = {
  shoot: () => { if (Math.random() < 0.6) tone(900, 420, 0.05, { type: 'square', loud: 0.022 }); },
  spark: (e) => fx.burst(e.x, e.y, 2, ['#fff27a', '#fff'], { speed: 130, size: 2.4, life: 0.2 }),
  kill(e) { const q = SKY[g.sector % 5]; fx.burst(e.x, e.y, 9 + e.r / 2, [...BOOM, q[7]], { speed: 170 + e.r * 4, size: 5, life: 0.5 }); fx.burst(e.x, e.y, 5, [q[7], q[8]], { shape: 'chip', speed: 200, size: 8, life: 0.7 }); fx.add({ x: e.x, y: e.y, shape: 'ring', size: e.r * 0.5, life: 0.35 }); noise(0.18 + e.r / 160, 1300, 140, { loud: 0.22 + e.r / 160 }); shake = Math.max(shake, e.r / 60); },
  boom: (e) => { fx.burst(e.x, e.y, 9, BOOM, { speed: 150, size: 4, life: 0.35 }); noise(0.12, 900, 150, { loud: 0.22 }); },
  fade: (e) => fx.burst(e.x, e.y, 2, ['#fff', '#ff8fc0'], { speed: 60, size: 3, life: 0.35 }),
  graze: (e) => fx.burst(e.x, e.y, 2, ['#2ee6d6'], { speed: 70, size: 2.5, life: 0.3 }),
  gem: () => tone(1100 + Math.random() * 200, 1700, 0.08, { loud: 0.14 }),
  heart() { chord([523, 784, 1047], 0.06, 0.2, { type: 'triangle', loud: 0.25 }); fx.burst(g.x, g.y, 16, ['#ff3d63', '#fff'], { speed: 160 }); },
  shieldup: () => chord([392, 587], 0.06, 0.16, { type: 'triangle', loud: 0.16 }),
  shield() { tone(500, 200, 0.2, { type: 'triangle', loud: 0.3 }); fx.burst(g.x, g.y, 20, ['#8fe0ff', '#fff'], { speed: 220 }); buzz(25); },
  wound(e) { fx.burst(e.x, e.y, 26, ['#ff5a4d', ...BOOM], { speed: 260, size: 5 }); noise(0.35, 1500, 90, { loud: 0.7 }); tone(220, 60, 0.35, { type: 'square', loud: 0.16 }); shake = 1; flash = 0.5; buzz(70); },
  nova(e) { waves.push({ x: e.x, y: e.y, age: 0 }); noise(0.7, 3000, 80, { loud: 0.7 }); tone(100, 900, 0.5, { type: 'sawtooth', loud: 0.12 }); shake = 0.9; flash = 0.6; buzz(50); },
  boss(e) { say = { title: e.name, sub: 'Берегитесь', age: 0 }; for (const w of [0, 0.35, 0.7]) tone(330, 220, 0.25, { type: 'sawtooth', loud: 0.14, wait: w }); },
  volley: () => tone(260, 130, 0.16, { type: 'triangle', loud: 0.16 }),
  bossdead(e) { for (let i = 0; i < 9; i++) setTimeout(() => { if (mode !== 'play') return; const x = e.x + (Math.random() - 0.5) * 110, y = e.y + (Math.random() - 0.5) * 80; fx.burst(x, y, 26, [...BOOM, SKY[g.sector % 5][7]], { speed: 300, size: 6, life: 0.8 }); fx.add({ x, y, shape: 'ring', size: 24, life: 0.5 }); noise(0.35, 1200, 80, { loud: 0.55 }); shake = 1; }, i * 130); flash = 1; buzz(120); setTimeout(() => chord([523, 659, 784, 1047, 1319], 0.1, 0.4, { type: 'triangle', loud: 0.3 }), 1000); },
  sector: () => intro(), pick: () => choose(),
  lost(e) { for (let i = 0; i < 4; i++) fx.burst(e.x, e.y, 26, ['#ffd23f', '#ff5a4d', '#fff', '#2f9fe0'], { speed: 120 + i * 90, size: 6, life: 1.1 }); noise(0.9, 1400, 50, { loud: 0.9 }); shake = 1.4; setTimeout(finish, 1300); },
};
const intro = () => { say = { title: SECTORS[g.sector % 5], sub: `Сектор ${g.sector + 1}`, age: 0 }; };
const LINE = [[55, 82], [55, 98], [49, 73], [65, 98]];
function music(dt) { beat += dt * (g.boss ? 9.2 : 7.8); const i = Math.floor(beat); if (i === music.i) return; music.i = i; const [a, b] = LINE[(i >> 4) % 4]; tone(i % 4 === 3 ? b : a * (i & 1 ? 2 : 1), undefined, 0.1, { type: 'sawtooth', loud: 0.03 }); if (i % 4 === 0) tone(120, 40, 0.12, { loud: 0.26 }); if (i % 2) noise(0.03, 7000, 6000, { loud: 0.05, type: 'highpass' }); if (g.boss && i % 4 === 2) tone(a * 6, a * 5.6, 0.18, { type: 'triangle', loud: 0.05 }); }

const run = loop({
  step: 1 / 120,
  update(dt) {
    if (mode === 'menu') { robot(); g.hp = g.top; g.nova = 0; g.perks.guns = 2; g.perks.rate = 2; if (g.boss) { g.boss = null; g.plan = []; g.take(null); g.events.length = 0; from = (g.sector + 4) % 5; blend = 0; } } else { music(dt); const v = 330 * dt; if (down.l || down.r || down.u || down.d) g.move(((down.r ? 1 : 0) - (down.l ? 1 : 0)) * v, ((down.d ? 1 : 0) - (down.u ? 1 : 0)) * v); }
    g.step(dt); roll += dt * (g.state === 'won' ? 4 : 1);
    for (const e of g.events) { if (mode === 'play' || ['kill', 'spark'].includes(e.type)) DO[e.type]?.(e); if (g.state === 'pick') break; }
    g.events.length = 0;
  },
  draw(dt, now) {
    if (s.begin() || !view) { layout(); s.begin(); }
    const c = s.ctx; blend = Math.min(1, blend + dt * 0.8);
    c.translate(view.x, 0); c.scale(view.k, view.k);
    const i = g.sector % 5, q = SKY[i];
    heaven(c, i, 1); if (blend < 1) heaven(c, from, 1 - blend);
    shake *= Math.exp(-dt * 7); c.save(); c.translate((Math.random() - 0.5) * shake * 18, (Math.random() - 0.5) * shake * 18);
    for (const m of g.items) { const k = 1 + Math.sin(now * 6 + m.x) * 0.1; pic(c, art[m.kind], m.x, m.y, k); }
    for (const b of g.shots) pic(c, art.shot, b.x, b.y, 1 + b.big * 0.16);
    for (const m of g.rockets) { if (run.on && Math.random() < 0.5) fx.add({ x: m.x, y: m.y, shape: 'smoke', size: 4, life: 0.35, color: '#fff' }); at(c, m.x, m.y, () => { c.rotate(m.a + Math.PI / 2); c.fillStyle = '#0b1230'; c.beginPath(); c.roundRect(-4.5, -9, 9, 17, 4); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-3, -7.5, 6, 13, 3); c.fill(); c.fillStyle = '#ff3d63'; c.fillRect(-3, 1, 6, 4); }); }
    for (const f of g.foes) at(c, f.x, f.y, () => foe(c, f, q, g.time, g.x, g.y));
    if (g.boss) at(c, g.boss.x, g.boss.y, () => boss(c, g.boss, q, g.time, g.x, g.y));
    if (g.state !== 'lost') {
      for (let k = 0; k < g.perks.wing; k++) at(c, ...g.wing(k), () => ship(c, g.tilt, now, 0.7, true));
      if (!(g.safe > 0 && mode === 'play' && Math.floor(now * 14) % 2)) at(c, g.x, g.y, () => ship(c, g.tilt, now, g.state === 'won' ? 2.4 : 1));
      if (g.shield) { c.strokeStyle = '#8fe0ff'; c.lineWidth = 3; c.globalAlpha = 0.65 + Math.sin(now * 5) * 0.2; c.beginPath(); c.arc(g.x, g.y, 36, 0, 7); c.stroke(); if (g.shield > 1) { c.beginPath(); c.arc(g.x, g.y, 42, 0, 7); c.stroke(); } c.globalAlpha = 1; }
    }
    if (run.on) fx.step(dt); fx.draw(c);
    for (const w of waves) { w.age += dt * 1.5; c.globalAlpha = Math.max(0, 1 - w.age); c.lineWidth = 26 * (1 - w.age) + 2; c.strokeStyle = '#2ee6d6'; c.beginPath(); c.arc(w.x, w.y, w.age * 620, 0, 7); c.stroke(); c.lineWidth = 6; c.strokeStyle = '#fff'; c.beginPath(); c.arc(w.x, w.y, w.age * 660, 0, 7); c.stroke(); } waves = waves.filter((w) => w.age < 1); c.globalAlpha = 1;
    for (const b of g.bullets) pic(c, art.bullets[b.color], b.x, b.y, (b.r / 12) * 1.12);
    c.restore();
    if (g.boss && mode === 'play') { const b = g.boss, w = 240, x = 80, y = 74 / view.k; c.fillStyle = '#0b1230'; c.beginPath(); c.roundRect(x - 3, y - 3, w + 6, 16, 8); c.fill(); c.fillStyle = q[7]; c.beginPath(); c.roundRect(x, y, Math.max(8, w * clamp(b.hp / b.max, 0, 1)), 10, 5); c.fill(); }
    if (say) { say.age += dt; const a = say.age, k = a < 0.35 ? 1 + 2 * (a / 0.35 - 1) ** 3 + (a / 0.35 - 1) ** 2 : 1, size = Math.min(44, 620 / say.title.length) * k; c.globalAlpha = clamp((2.2 - a) * 3, 0, 1); c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `800 ${size}px Unbounded, sans-serif`; c.lineWidth = size * 0.24; c.strokeStyle = '#0b1230'; c.strokeText(say.title, 200, view.H * 0.4); c.fillStyle = '#fff'; c.fillText(say.title, 200, view.H * 0.4); c.font = '700 18px Onest, sans-serif'; c.lineWidth = 6; c.strokeText(say.sub, 200, view.H * 0.4 + 30); c.fillStyle = '#ffd23f'; c.fillText(say.sub, 200, view.H * 0.4 + 30); c.globalAlpha = 1; if (a > 2.2) say = null; }
    if (flash > 0) { flash -= dt * 2.4; c.globalAlpha = Math.max(0, flash) * 0.6; c.fillStyle = '#fff'; c.fillRect(-view.x / view.k, 0, s.w / view.k, view.H); c.globalAlpha = 1; }
    if (mode === 'play') panel();
  },
}).run();
function robot() { const f = g.foes.filter((e) => e.y < g.y - 60).sort((a, b) => b.y - a.y)[0]; g.move(clamp((f ? f.x : 200 + Math.sin(g.time) * 90) - g.tx, -3, 3), clamp(g.H * 0.62 - g.ty, -3, 3)); g.safe = 1; }

const last = {}, set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
function panel() {
  set('s', Math.floor(g.score), (v) => { $('.pts').textContent = v.toLocaleString('ru-RU'); });
  set('h', `${g.hp}/${g.top}`, () => { $('.hp').innerHTML = Array.from({ length: g.top }, (_, i) => `<i class="${i < g.hp ? '' : 'off'}"></i>`).join(''); $('.hp').setAttribute('aria-label', `Жизни: ${g.hp}`); });
  set('c', g.combo > 1 ? `×${g.combo}` : '', (v) => { $('.combo').textContent = v; });
  set('n', g.nova.toFixed(2), (v) => { const b = $('#nova'); b.style.setProperty('--n', v); b.classList.toggle('full', g.nova >= 1); });
  set('p', g.boss || g.state === 'won' ? 100 : Math.round((g.clock / g.length()) * 100), (v) => { $('.way i').style.width = `${v}%`; });
}

// ---- управление: корабль повторяет движение пальца, но сам под пальцем не прячется ----
const fingers = new Map();
canvas.addEventListener('pointerdown', (e) => { if (mode !== 'play') return; e.preventDefault(); canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); });
canvas.addEventListener('pointermove', (e) => { const p = fingers.get(e.pointerId); if (!p || !run.on) return; g.move(((e.clientX - p[0]) / view.k) * 1.25, ((e.clientY - p[1]) / view.k) * 1.25); p[0] = e.clientX; p[1] = e.clientY; });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => fingers.delete(e.pointerId));
const nova = () => { if (mode === 'play' && run.on) g.burst(); };
$('#nova').addEventListener('pointerdown', (e) => { e.preventDefault(); nova(); });
const down = keys({ ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'n', Escape: 'p', KeyP: 'p' }, { press(k) { if (k === 'n') nova(); if (k === 'p' && mode === 'play' && g.state !== 'pick') covered() ? resume() : pause(); } });

// ---- экраны ----
function begin() { g = flight(Math.random()); if (!view) layout(); g.H = view.H; mode = 'play'; from = 0; blend = 1; fx.list.length = 0; waves = []; for (const k in last) delete last[k]; clear(); run.on = true; document.body.dataset.live = 1; intro(); chord([330, 440, 554, 659], 0.07, 0.25, { type: 'triangle' }); }
function pause() { if (mode !== 'play' || covered() || g.state === 'lost') return; run.on = false; screen('pause', { title: 'Пауза', actions: [{ label: 'Продолжить', main: true, icon: 'play', run: resume }, { label: 'Начать заново', run: begin }, { label: 'В меню', run: menu }] }); }
function resume() { clear(); run.on = true; }
function choose() {
  run.on = false; const list = g.offer();
  if (!list.length) { g.take(null); g.events.length = 0; run.on = true; return intro(); }
  const el = screen('pick', { title: 'Выберите улучшение', body: `<div class="perks">${list.map((k) => `<button type="button" data-k="${k}"><canvas width="120" height="120"></canvas><b>${PERKS[k].name}</b><small>${PERKS[k].note}</small><i>${'●'.repeat(g.perks[k])}${'○'.repeat(PERKS[k].max - g.perks[k])}</i></button>`).join('')}</div>` });
  el.querySelectorAll('canvas').forEach((v, i) => { const c = v.getContext('2d'); c.translate(60, 60); c.scale(2, 2); perk(c, list[i]); });
  el.onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; el.onclick = null; from = g.sector % 5; blend = 0; g.take(b.dataset.k); g.events.length = 0; chord([523, 784, 1047], 0.07, 0.25, { type: 'triangle' }); clear(); run.on = true; intro(); };
}
function finish() {
  if (mode !== 'play') return;
  const score = Math.floor(g.score), fresh = score > save.data.best;
  save.put({ best: Math.max(score, save.data.best), far: Math.max(save.data.far, g.sector + 1) });
  if (fresh) chord([523, 659, 784, 1047], 0.1, 0.4, { type: 'triangle', loud: 0.3 });
  screen('end', { title: score.toLocaleString('ru-RU'), text: `${fresh ? 'Новый рекорд! ' : `Рекорд ${save.data.best.toLocaleString('ru-RU')}. `}Вы дошли до сектора ${g.sector + 1} и сбили врагов: ${g.kills}.`, actions: [{ label: 'Ещё раз', main: true, run: begin }, { label: 'В меню', run: menu }] });
}
function menu() { mode = 'menu'; g = flight(3); if (view) g.H = view.H; say = null; from = 0; blend = 1; run.on = true; fx.list.length = 0; delete document.body.dataset.live; screen('menu', { title: 'Рейд', text: `Ведите пальцем, корабль стреляет сам.${save.data.best ? ` Рекорд ${save.data.best.toLocaleString('ru-RU')}, сектор ${save.data.far}.` : ''}`, actions: [{ label: 'Лететь', main: true, run: begin }] }); }
hud(pause); away(pause); menu();
