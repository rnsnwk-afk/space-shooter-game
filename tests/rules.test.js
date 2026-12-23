import test from 'node:test';
import assert from 'node:assert/strict';
import { flight, PERKS, W } from '../rules.js';

/** Простой пилот: ищет рядом место, где пули пройдут дальше всего, и держится под врагами. */
export function pilot(seed, { seconds = 700, dodge = true, sectors = 5 } = {}) {
  const g = flight(seed), log = {};
  for (let t = 0; t < seconds && g.state !== 'lost' && g.sector < sectors; t += 1 / 60) {
    if (g.state === 'pick') { const o = g.offer(); g.take(['guns', 'power', 'rate', 'heart', 'shield', 'missile', 'wing', 'nova', 'magnet'].find((k) => o.includes(k))); }
    if (dodge) {
      let best = null; const aim = g.boss || g.foes.filter((f) => f.y < g.y - 80).sort((a, b) => b.y - a.y)[0] || g.items[0];
      for (let i = 0; i < 17; i++) {
        const a = i * 0.7854, l = i ? (i < 9 ? 24 : 60) : 0, x = Math.max(14, Math.min(W - 14, g.x + Math.cos(a) * l)), y = Math.max(g.H * 0.45, Math.min(g.H - 40, g.y + Math.sin(a) * l)); let bad = Math.abs(y - g.H * 0.8) * 0.02 + (aim ? Math.abs(aim.x - x) * 0.03 : Math.abs(x - 200) * 0.01);
        for (const b of g.bullets) for (const k of [0.08, 0.2, 0.36, 0.55]) { const d = Math.hypot(b.x + b.vx * k - x, b.y + b.vy * k - y); if (d < 30) bad += (30 - d) * (1 - k); }
        for (const f of g.foes) for (const k of [0.1, 0.3, 0.55]) { const d = Math.hypot(f.x + f.vx * k - x, f.y + (f.vy || 80) * k - y); if (d < f.r + 34) bad += (f.r + 34 - d) * (1.3 - k); }
        if (!best || bad < best[0]) best = [bad, x, y];
      }
      g.move((best[1] - g.tx) * 0.35, (best[2] - g.ty) * 0.35);
      if (g.nova >= 1 && (g.bullets.length > 26 || g.boss)) g.burst();
    }
    g.step(1 / 60);
    for (const e of g.events) log[e.type] = (log[e.type] || 0) + 1;
    g.events.length = 0;
  }
  return { g, log };
}
test('корабль не выходит за край', () => { const g = flight(1); g.move(-999, 999); for (let i = 0; i < 60; i++) g.step(1 / 60); assert.ok(g.x >= 13 && g.y <= g.H); });
test('внимательный пилот проходит первый сектор, без манёвров погибают', () => {
  const list = [1, 2, 3, 4, 5, 6].map((s) => pilot(s, { sectors: 3 }));
  assert.ok(list.filter(({ g }) => g.sector >= 1).length >= 5, list.map(({ g }) => g.sector).join());
  assert.ok([1, 2, 3].some((s) => pilot(s, { dodge: false }).g.state === 'lost'));
});
test('первого босса побеждают за разумное время', () => { const { g } = pilot(2, { sectors: 1 }); assert.ok(g.time > 30 && g.time < 110, `${g.time}`); });
test('на выбор три разных улучшения, не выше предела', () => { const g = flight(3); for (let i = 0; i < 26; i++) { const o = g.offer(); assert.equal(new Set(o).size, o.length); for (const k of o) assert.ok(g.perks[k] < PERKS[k].max); if (o[0]) g.perks[o[0]]++; } });
test('волна убирает пули и тратит заряд', () => { const g = flight(1); assert.equal(g.burst(), false); g.nova = 1; g.bullets = [{ x: 9, y: 9, vx: 0, vy: 0, r: 5, t: 0 }]; assert.ok(g.burst()); assert.equal(g.bullets.length, 0); assert.equal(g.nova, 0); });
test('после удара корабль недолго неуязвим, щит бережёт жизнь', () => { const g = flight(1); const shot = () => { g.bullets = [{ x: g.x, y: g.y, vx: 0, vy: 0, r: 6, t: 0 }]; g.step(1 / 60); }; shot(); assert.equal(g.hp, 3); shot(); assert.equal(g.hp, 3); g.safe = 0; g.shield = 1; shot(); assert.equal(g.hp, 3); assert.equal(g.shield, 0); });
test('после пятого босса игра продолжается', () => { const g = flight(1); g.sector = 4; g.state = 'pick'; g.take('guns'); assert.equal(g.sector, 5); assert.equal(g.loop(), 1); assert.ok(g.plan.length > 20); });
