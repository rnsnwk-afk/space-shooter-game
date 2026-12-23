// Правила полёта: корабль, враги, боссы, улучшения. Ширина поля всегда 400, высота зависит от экрана.
import { random } from './rng.js';

export const W = 400;
export const SECTORS = ['Тихая бухта', 'Розовая туманность', 'Кольца', 'Зелёный шторм', 'Логово'];
export const BOSSES = ['Медуза', 'Краб', 'Глаз', 'Скат', 'Королева'];

export const PERKS = {
  guns: { name: 'Ещё ствол', note: 'Залп становится шире', max: 4 },
  rate: { name: 'Быстрый огонь', note: 'Стреляет на четверть чаще', max: 4 },
  power: { name: 'Тяжёлый снаряд', note: 'Урон больше на треть', max: 4 },
  missile: { name: 'Ракеты', note: 'Сами находят цель', max: 3 },
  wing: { name: 'Напарник', note: 'Маленький корабль стреляет рядом', max: 2 },
  shield: { name: 'Щит', note: 'Держит удар и сам чинится', max: 3 },
  magnet: { name: 'Магнит', note: 'Кристаллы летят к вам', max: 2 },
  heart: { name: 'Прочный корпус', note: 'Ещё одна жизнь и ремонт', max: 3 },
  nova: { name: 'Большая волна', note: 'Волна копится быстрее и бьёт сильнее', max: 3 },
};
const FOES = {
  drone: { hp: 3, r: 15, pay: 10 }, dart: { hp: 3, r: 14, pay: 15 }, tank: { hp: 15, r: 23, pay: 35 }, spin: { hp: 9, r: 18, pay: 30 }, mine: { hp: 5, r: 15, pay: 12 }, mini: { hp: 1.5, r: 9, pay: 6 },
};

export function flight(seed = 1, high = 720) {
  const r = random(seed);
  const g = { H: high, x: W / 2, y: high * 0.78, tx: W / 2, ty: high * 0.78, r: 7, hp: 4, top: 4, safe: 0, sector: 0, score: 0, gems: 0, combo: 1, comboT: 0, nova: 0.4, perks: Object.fromEntries(Object.keys(PERKS).map((k) => [k, 0])), shots: [], foes: [], bullets: [], items: [], rockets: [], boss: null, time: 0, clock: 0, plan: [], gun: 0, rocketT: 0, shield: 0, shieldT: 0, state: 'fly', events: [], kills: 0, tilt: 0 };
  const say = (type, d) => g.events.push({ type, ...d });
  const hard = () => 1 + g.sector * 0.36 + g.loop() * 1.6;
  g.loop = () => Math.floor(g.sector / 5);

  /** Волны одного сектора: что, когда и каким строем. */
  function build() {
    g.plan = []; g.clock = 0;
    const kinds = [['drone', 'dart'], ['drone', 'dart', 'mine'], ['drone', 'spin', 'dart', 'tank'], ['mine', 'tank', 'dart', 'spin'], ['tank', 'spin', 'dart', 'drone', 'mine']][g.sector % 5];
    let t = 1.2;
    for (let i = 0; i < 9 + Math.min(4, g.sector); i++) {
      const kind = i < 2 && !g.sector ? 'drone' : r.pick(kinds), shape = r.int(0, 3), n = { drone: 6, dart: 4, tank: 2, spin: 3, mine: 5, mini: 6 }[kind] + (g.sector > 1 && kind === 'drone' ? 2 : 0), side = r.chance(0.5) ? 1 : -1;
      for (let k = 0; k < n; k++) {
        const q = n > 1 ? k / (n - 1) : 0.5, x = shape === 0 ? 50 + q * 300 : shape === 1 ? 200 + side * (150 - q * 300) : shape === 2 ? 200 + (k % 2 ? 1 : -1) * (30 + k * 22) : 60 + r() * 280;
        g.plan.push({ at: t + (shape === 0 ? Math.abs(q - 0.5) * 0.6 : k * 0.28), kind, x, gem: k === n - 1 });
      }
      t += 2.9 + (kind === 'tank' ? 1.3 : 0) - Math.min(0.7, g.sector * 0.12);
    }
    g.plan.push({ at: t + 2.2, boss: true });
    g.plan.sort((a, b) => a.at - b.at);
  }
  g.length = () => g.plan.at(-1)?.at ?? 1;

  const foe = (kind, x, y, extra = {}) => { const k = FOES[kind], hp = k.hp * hard(); const f = { kind, x, y, x0: x, r: k.r, hp, max: hp, pay: k.pay, t: 0, vx: 0, vy: 0, shoot: r.range(0.9, 2.2), hit: -9, turn: 0, ...extra }; g.foes.push(f); return f; };
  const bullet = (x, y, a, v, size = 6, color = 0) => { if (g.bullets.length < 340) g.bullets.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: size, color, t: 0 }); };
  const aim = (x, y) => Math.atan2(g.y - y, g.x - x);

  g.move = (dx, dy) => { g.tx = Math.max(14, Math.min(W - 14, g.tx + dx)); g.ty = Math.max(g.H * 0.16, Math.min(g.H - 26, g.ty + dy)); };
  g.burst = () => { if (g.nova < 1 || g.state !== 'fly') return false; g.nova = 0; for (const b of g.bullets) say('fade', { x: b.x, y: b.y }); g.bullets = []; g.safe = Math.max(g.safe, 1); const n = 14 * (1 + g.perks.nova * 0.6) * (1 + g.sector * 0.25); for (const f of [...g.foes]) hurt(f, n); if (g.boss) hurt(g.boss, n * 2.2); say('nova', { x: g.x, y: g.y }); return true; };

  function hurt(f, n) {
    if (f.hp <= 0 || f.calm > 0) return;
    f.hp -= n; f.hit = g.time;
    if (f.hp > 0) return;
    g.kills++; g.combo = Math.min(20, g.combo + 1); g.comboT = 2.6; g.nova = Math.min(1, g.nova + 0.02 * (1 + g.perks.nova * 0.5));
    if (f.boss) { g.score += 3000 * (1 + g.sector); say('bossdead', { x: f.x, y: f.y }); for (const b of g.bullets) say('fade', { x: b.x, y: b.y }); g.bullets = []; g.foes = []; g.boss = null; for (let i = 0; i < 18; i++) g.items.push({ kind: 'gem', x: f.x + r.range(-60, 60), y: f.y + r.range(-40, 40), vy: r.range(20, 90), t: 0 }); g.state = 'won'; g.wonT = 3; return; }
    g.score += f.pay * g.combo;
    say('kill', { x: f.x, y: f.y, r: f.r, kind: f.kind });
    if (f.gem || r.chance(0.16)) g.items.push({ kind: 'gem', x: f.x, y: f.y, vy: 60, t: 0 });
    if (f.kind === 'tank' && r.chance(0.4) || r.chance(g.hp < 2 ? 0.05 : 0.02)) g.items.push({ kind: 'heart', x: f.x, y: f.y, vy: 55, t: 0 });
    if (f.kind === 'mine') for (let i = 0; i < 6; i++) bullet(f.x, f.y, i * 1.047 + 0.3, 95, 5, 1);
    if (f.kind === 'spin') for (const s of [-1, 1]) foe('mini', f.x + s * 12, f.y, { vx: s * 60 });
  }
  function wound() {
    if (g.safe > 0 || g.state !== 'fly') return;
    if (g.shield > 0) { g.shield--; g.safe = 0.9; g.shieldT = 0; say('shield'); return; }
    g.hp--; g.safe = 2.2; g.combo = 1; say('wound', { x: g.x, y: g.y });
    for (const b of g.bullets) if (Math.hypot(b.x - g.x, b.y - g.y) < 130) b.dead = true;
    if (g.hp <= 0) { g.state = 'lost'; say('lost', { x: g.x, y: g.y }); }
  }

  // ---- боссы: у каждого свои приёмы, с каждой третью жизни они злее ----
  function bossUp(b, dt) {
    b.t += dt;
    const f = b.sort, rage = 1 + (b.hp < b.max * 0.66) * 0.22 + (b.hp < b.max * 0.33) * 0.28, every = (key, s) => { b[key] = (b[key] ?? s * 0.6) - dt * rage; if (b[key] > 0) return false; b[key] += s; return true; };
    if (b.calm > 0) { b.calm -= dt; b.y += (g.H * 0.19 - b.y) * Math.min(1, dt * 2.4); return; }
    b.x = 200 + Math.sin(b.t * 0.55 * rage) * (f === 2 ? 50 : 105); b.y = g.H * 0.19 + Math.sin(b.t * 1.1) * 16;
    const v = 112 + g.sector * 9;
    if (f === 0) { if (every('a', 2.1)) { const n = 10, o = r() * 1; for (let i = 0; i < n; i++) bullet(b.x, b.y, o + (i / n) * 6.283, v, 7, 0); say('volley'); } if (every('b', 1.25)) for (const d of rage > 1.4 ? [-0.24, 0, 0.24] : [0]) bullet(b.x, b.y + 20, aim(b.x, b.y) + d, v * 1.25, 6, 1); }
    if (f === 1) { if (every('a', 0.62)) { const s = (b.arm = -(b.arm || 1)); for (const d of [-0.12, 0.12]) bullet(b.x + s * 66, b.y + 24, aim(b.x + s * 66, b.y + 24) + d, v * 1.35, 6, 1); } if (every('b', 3.2)) { const gap = 50 + r() * 300; for (let x = 12; x < 400; x += 26) if (Math.abs(x - gap) > 46) bullet(x, -8, Math.PI / 2, v * 0.86, 7, 0); say('volley'); } }
    if (f === 2) { b.arm = (b.arm || 0) + dt * 1.25 * rage; if (every('a', 0.17)) for (const s of [0, 2.094, 4.189]) bullet(b.x, b.y, b.arm + s, v * 0.92, 6, (b.t % 8) < 4 ? 0 : 1); if (every('b', 2.7)) for (let i = -2; i < 3; i++) bullet(b.x, b.y, aim(b.x, b.y) + i * 0.13, v * 1.5, 7, 1); }
    if (f === 3) { b.x = 200 + Math.sin(b.t * 1.05 * rage) * 135; if (every('a', 0.3)) for (const s of [-1, 1]) bullet(b.x + s * 60, b.y + 10, Math.PI / 2 + Math.sin(b.t * 2.4) * 0.5 * s, v * 1.2, 6, 0); if (every('b', 4)) for (const x of [70, 200, 330]) if (g.foes.length < 9) foe('dart', x, -20); }
    if (f === 4) { b.arm = (b.arm || 0) + dt * 0.9 * rage; const phase = Math.floor(b.t / 6) % 3; if (phase === 0 && every('a', 0.24)) for (let i = 0; i < 4; i++) bullet(b.x, b.y, b.arm + i * 1.571, v, 6, 0); if (phase === 1 && every('b', 1.25)) { for (let i = 0; i < 16; i++) bullet(b.x, b.y, b.arm + i * 0.3927, v * 0.95, 7, i & 1); say('volley'); } if (phase === 2 && every('c', 0.5)) for (const s of [-55, 55]) bullet(b.x + s, b.y + 20, aim(b.x + s, b.y + 20), v * 1.5, 6, 1); if (every('d', 7) && g.foes.length < 6) for (const x of [60, 340]) foe('spin', x, -20); }
  }

  g.step = (dt) => {
    if (g.state === 'lost' || g.state === 'pick') return;
    const { perks: p } = g;
    g.time += dt; g.clock += dt; g.safe -= dt; g.comboT -= dt; if (g.comboT < 0) g.combo = 1;
    const ox = g.x; g.x += (g.tx - g.x) * Math.min(1, dt * 26); g.y += (g.ty - g.y) * Math.min(1, dt * 26); g.tilt += (Math.max(-1, Math.min(1, (g.x - ox) / dt / 420)) - g.tilt) * Math.min(1, dt * 10);
    if (g.state === 'won') { g.wonT -= dt; g.tx += (200 - g.tx) * dt; if (g.wonT < 0) { g.state = 'pick'; say('pick'); return; } }
    // появление врагов
    while (g.plan.length && g.plan[0].at <= g.clock && g.state === 'fly') {
      const e = g.plan[0];
      if (e.boss) { if (g.foes.length && g.clock < e.at + 6) break; const hp = [130, 260, 430, 640, 950][g.sector % 5] * (1 + g.loop() * 2.2); g.boss = { boss: true, sort: g.sector % 5, x: 200, y: -90, r: 50, hp, max: hp, t: 0, calm: 1.8, hit: -9 }; say('boss', { name: BOSSES[g.sector % 5] }); g.plan.shift(); break; }
      foe(e.kind, e.x, -24, { gem: e.gem }); g.plan.shift();
    }
    // стрельба
    g.gun -= dt;
    if (g.gun <= 0 && g.state === 'fly') {
      g.gun = 0.17 / (1 + p.rate * 0.25);
      const n = 1 + p.guns, hit = 1 + p.power * 0.34;
      for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2; g.shots.push({ x: g.x + o * 10, y: g.y - 18 + Math.abs(o) * 5, vx: o * 26, vy: -760, hit, big: p.power }); }
      for (let i = 0; i < p.wing; i++) { const [x, y] = g.wing(i); g.shots.push({ x, y: y - 8, vx: 0, vy: -760, hit: hit * 0.6, big: 0 }); }
      say('shoot');
    }
    if (p.missile && g.state === 'fly') { g.rocketT -= dt; if (g.rocketT <= 0) { g.rocketT = 1.7 - p.missile * 0.3; for (let i = 0; i < p.missile; i++) g.rockets.push({ x: g.x + (i % 2 ? 1 : -1) * 16, y: g.y, a: -Math.PI / 2 + (i % 2 ? 0.9 : -0.9), v: 170, t: 0 }); } }
    if (p.shield) { g.shieldT += dt; if (g.shield < 1 + (p.shield > 2) && g.shieldT > 15 - p.shield * 3) { g.shield++; g.shieldT = 0; say('shieldup'); } }
    // враги
    for (const f of g.foes) {
      f.t += dt; f.shoot -= dt; f.turn += dt;
      if (f.kind === 'drone') { f.y += 92 * dt; f.x = f.x0 + Math.sin(f.t * 2.1) * 34; if (f.shoot < 0 && g.sector > 0) { f.shoot = 99; bullet(f.x, f.y, aim(f.x, f.y), 125, 5); } }
      if (f.kind === 'dart') { if (f.t < 1) f.y += (150 - f.t * 110) * dt; else if (!f.go) { f.go = true; const a = aim(f.x, f.y); f.vx = Math.cos(a) * 60; f.vy = Math.sin(a) * 60; } else { const k = 1 + dt * (g.sector ? 1.9 : 1.4); f.vx *= k; f.vy *= k; f.x += f.vx * dt; f.y += f.vy * dt; } }
      if (f.kind === 'tank') { f.y += (f.y < 130 ? 80 : 16) * dt; f.x = f.x0 + Math.sin(f.t * 0.8) * 26; if (f.shoot < 0) { f.shoot = 2.3; for (const d of [-0.25, 0, 0.25]) bullet(f.x, f.y + 12, aim(f.x, f.y) + d, 120, 6, 1); } }
      if (f.kind === 'spin') { f.y += 55 * dt; f.x = f.x0 + Math.sin(f.t * 1.4) * 60; if (f.shoot < 0) { f.shoot = 2.6; for (let i = 0; i < 6; i++) bullet(f.x, f.y, f.turn + i * 1.047, 98, 5); } }
      if (f.kind === 'mine') f.y += 58 * dt;
      if (f.kind === 'mini') { f.y += 130 * dt; f.x += f.vx * dt; }
      if (Math.hypot(f.x - g.x, f.y - g.y) < f.r + g.r && f.y > 0) { hurt(f, 12); wound(); }
      if (f.y > g.H + 40 || f.x < -60 || f.x > 460) f.gone = true;
    }
    if (g.boss) { bossUp(g.boss, dt); if (g.boss && Math.hypot(g.boss.x - g.x, g.boss.y - g.y) < g.boss.r) wound(); }
    // снаряды и ракеты
    const targets = () => (g.boss ? [...g.foes, g.boss] : g.foes);
    let list = targets();
    for (const s of g.shots) { s.x += s.vx * dt; s.y += s.vy * dt; if (s.y < -20) { s.dead = true; continue; } for (const f of list) if (f.hp > 0 && Math.abs(s.x - f.x) < f.r + 4 && Math.abs(s.y - f.y) < f.r + 8) { s.dead = true; if (f.y > -10) { hurt(f, s.hit); say('spark', { x: s.x, y: f.y + f.r * 0.6 }); } break; } }
    for (const m of g.rockets) { m.t += dt; m.v = Math.min(420, m.v + 420 * dt); let near = null, best = 1e9; for (const f of list) { const d = Math.hypot(f.x - m.x, f.y - m.y); if (f.hp > 0 && f.y > -10 && d < best) { best = d; near = f; } } if (near) { const a = Math.atan2(near.y - m.y, near.x - m.x) - m.a; m.a += Math.max(-7 * dt, Math.min(7 * dt, Math.atan2(Math.sin(a), Math.cos(a)))); } m.x += Math.cos(m.a) * m.v * dt; m.y += Math.sin(m.a) * m.v * dt; if (near && best < near.r + 8) { m.dead = true; hurt(near, 4 * (1 + p.power * 0.3)); say('boom', { x: m.x, y: m.y }); } if (m.t > 4 || m.y < -40) m.dead = true; }
    for (const b of g.bullets) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.x < -20 || b.x > 420 || b.y > g.H + 20 || b.y < -40) b.dead = true; else { const d = Math.hypot(b.x - g.x, b.y - g.y); if (d < b.r * 0.72 + g.r * 0.72) { b.dead = true; wound(); } else if (d < 26 && !b.near) { b.near = true; g.nova = Math.min(1, g.nova + 0.012); g.score += 5; say('graze', { x: b.x, y: b.y }); } } }
    for (const i of g.items) { i.t += dt; const dx = g.x - i.x, dy = g.y - i.y, d = Math.hypot(dx, dy) || 1, pull = g.state === 'won' ? 900 : 62 + p.magnet * 85; if (d < pull) { const v = (g.state === 'won' ? 520 : 330) * dt; i.x += (dx / d) * Math.min(d, v); i.y += (dy / d) * Math.min(d, v); } else i.y += i.vy * dt; if (d < 20) { i.dead = true; if (i.kind === 'gem') { g.gems++; g.score += 40; g.nova = Math.min(1, g.nova + 0.035); } else g.hp = Math.min(g.top, g.hp + 1); say(i.kind, { x: i.x, y: i.y }); } if (i.y > g.H + 20) i.dead = true; }
    g.foes = g.foes.filter((f) => f.hp > 0 && !f.gone); g.shots = g.shots.filter((s) => !s.dead); g.rockets = g.rockets.filter((m) => !m.dead); g.bullets = g.bullets.filter((b) => !b.dead); g.items = g.items.filter((i) => !i.dead);
  };
  g.wing = (i) => [g.x + (i ? 1 : -1) * 34, g.y + 14 + Math.sin(g.time * 3 + i * 2) * 4];
  /** Три разных улучшения на выбор. */
  g.offer = () => { const list = Object.keys(PERKS).filter((k) => g.perks[k] < PERKS[k].max); const pick = r.shuffle(list).slice(0, 3); if (g.hp < g.top && !pick.includes('heart') && g.perks.heart < PERKS.heart.max && r.chance(0.5)) pick[2] = 'heart'; return pick; };
  g.take = (k) => { if (k) { g.perks[k]++; if (k === 'heart') { g.top++; g.hp = g.top; } if (k === 'shield') g.shield = 1; } g.sector++; g.hp = Math.min(g.top, g.hp + 1); g.state = 'fly'; g.items = []; g.safe = 2; build(); say('sector', { n: g.sector }); };
  build();
  return g;
}
