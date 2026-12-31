'use strict';
// ===== Мир: физика, игрок, сущности, босс =====
const PH = { g: .27, jump: 5.9, run: 1.85, acc: .19, air: .15, fall: 5.2, wallSlide: 1.1 };
const MAXHP = 5;

// ---------- Конструктор уровней: координаты в тайлах, y — СНИЗУ ВВЕРХ ----------
class LV {
  constructor(w, h, theme, name) { Object.assign(this, { w, h, theme, name, ents: [], decor: [], rooms: [], loot: {}, bounce: [], plats: [], lights: [], spawn: [3, 3] }); this.grid = Array.from({ length: h }, () => Array(w).fill(' ')); }
  put(c, x, y) { const r = this.h - 1 - y; if (x >= 0 && x < this.w && r >= 0 && r < this.h) this.grid[r][x] = c; }
  f(c, x, y, w, h = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(c, x + i, y + j); return this; }
  s(x, y, w, h = 1) { return this.f('#', x, y, w, h); }
  p(x, y, w) { return this.f('=', x, y, w); }
  lad(x, y, h) { return this.f('H', x, y, 1, h); }
  G(x, y, loot) { this.put('G', x, y); if (loot) this.loot[x + ',' + (this.h - 1 - y)] = loot; return this; }
  room(x, y, w, h) { this.f(' ', x, y, w, h); this.rooms.push([x, y, w, h]); return this; }
  d(n, x, y) { this.decor.push([n, x, y]); return this; }
  e(type, x, y, o = {}) { this.ents.push({ type, x: x * T + 8, y: (this.h - y) * T, ...o }); return this; }
  c(x, y, n = 1, dx = 1, dy = 0) { for (let i = 0; i < n; i++) this.e('candy', x + i * dx, y + i * dy); return this; }
  // движущаяся платформа: ось, размах в тайлах, скорость, фаза
  mv(x, y, w, ax, range, sp = .012, ph = 0) { this.ents.push({ type: 'plat', x: x * T + w * 8, y: (this.h - 1 - y) * T, w: w * T, ax, range: range * T, sp, ph }); return this; }
}
const tileAt = (lv, x, y) => x < 0 || x >= lv.w ? '#' : y < 0 || y >= lv.h ? ' ' : lv.grid[y][x];
const solid = (lv, x, y) => SOLID.has(tileAt(lv, x, y));
const isOne = c => c === '=' || c === 'c';

function moveX(lv, e, dx) {
  e.x += dx; const d = sign(dx); if (!d) return 0;
  const tx = Math.floor((d > 0 ? e.x + e.w / 2 - .001 : e.x - e.w / 2) / T);
  for (let ty = Math.floor((e.y - e.h) / T); ty <= Math.floor((e.y - .01) / T); ty++) if (solid(lv, tx, ty)) { e.x = d > 0 ? tx * T - e.w / 2 : (tx + 1) * T + e.w / 2; return tx < 0 || tx >= lv.w ? 2 : 1; }
  return 0;
}
function moveY(lv, e, dy, drop) { // возвращает 'g' — земля, 'h' — потолок
  const prev = e.y; e.y += dy; const a = Math.floor((e.x - e.w / 2 + .01) / T), b = Math.floor((e.x + e.w / 2 - .01) / T);
  if (dy > 0) { const ty = Math.floor((e.y - .001) / T); for (let tx = a; tx <= b; tx++) { const c = tileAt(lv, tx, ty); if (tx >= 0 && tx < lv.w && (SOLID.has(c) || (isOne(c) && !drop && prev <= ty * T + .01))) { e.y = ty * T; e.gt = c; e.gx = tx; e.gy = ty; if (c === 'c' || c === '<' || c === '>' || c === 'I') { const m = tileAt(lv, Math.floor(e.x / T), ty); if (m !== ' ') { e.gt = m; } } return 'g'; } } }
  else if (dy < 0) { const ty = Math.floor((e.y - e.h) / T); let best = null; for (let tx = a; tx <= b; tx++) if (tx >= 0 && tx < lv.w && solid(lv, tx, ty)) { const q = Math.abs(tx * T + 8 - e.x); if (best === null || q < best[0]) best = [q, tx]; } if (best) { e.y = (ty + 1) * T + e.h; e.hx = best[1]; e.hy = ty; return 'h'; } }
  return '';
}

function newPlayer(x, y) { return { x, y, w: 10, h: 19, vx: 0, vy: 0, dir: 1, ground: false, coy: 0, buf: 0, lock: 0, wall: 0, wcoy: 0, lastWall: 0, climb: false, ladCd: 0, jWas: false, cut: false, hp: MAXHP, inv: 0, cd: 0, th: 0, anim: 0, prevY: y, star: 0, mitt: false, dropT: 0, sq: 0 }; }

// Один шаг движения игрока. Используется и в игре, и в проверке проходимости.
function stepPlayer(p, i, lv, on = () => { }) {
  p.prevY = p.y; const cx = Math.floor(p.x / T), cy = Math.floor((p.y - 8) / T), lad = tileAt(lv, cx, cy) === 'H' || (i.u && tileAt(lv, cx, Math.floor((p.y - 16) / T)) === 'H');
  const J = i.j || (i.u && !lad && !p.climb && !p.ladCd), jp = J && !p.jWas; p.jWas = J || (i.u && p.climb);
  p.buf = jp ? 8 : Math.max(0, p.buf - 1); if (p.ladCd) p.ladCd--; if (p.lock) p.lock--; if (p.dropT) p.dropT--;
  const ax = (i.r ? 1 : 0) - (i.l ? 1 : 0);
  if (!p.climb && !p.ladCd && lad && (i.u || (i.d && !p.ground))) { p.climb = true; p.vx = p.vy = 0; }
  if (p.climb) {
    p.x += clamp(cx * T + 8 - p.x, -2, 2); p.vy = (i.d ? 1.6 : 0) - (i.u ? 1.45 : 0); if (ax) p.dir = ax; p.lastWall = 0;
    if (jp) { p.climb = false; p.ladCd = 14; p.vy = -4.9; p.vx = ax * PH.run; p.cut = true; p.buf = 0; on('jump'); }
    else {
      const r = moveY(lv, p, p.vy, true); if (p.vy) p.anim += .12; if (r === 'g') { p.climb = false; p.ground = true; }
      const c = tileAt(lv, cx, Math.floor((p.y - 8) / T)); if (c !== 'H') { p.climb = false; p.ladCd = 10; if (p.vy < 0) p.vy = -3.6; p.cut = false; }
      if (p.climb) { p.coy = 0; p.ground = false; return; }
    }
  }
  const under = p.ground ? p.gt : '', ice = under === 'I';
  if (!p.lock) {
    const t = ax * PH.run, a = p.ground ? (ice ? .045 : PH.acc) : PH.air, fr = p.ground ? (ice ? .02 : .26) : .09;
    if (ax) { p.vx += clamp(t - p.vx, -a - (sign(p.vx) !== ax ? (ice ? .03 : .12) : 0), a + (sign(p.vx) !== ax ? (ice ? .03 : .12) : 0)); p.dir = ax; } else p.vx -= clamp(p.vx, -fr, fr);
  }
  if (p.ground) { p.coy = 7; p.lastWall = 0; } else if (p.coy) p.coy--;
  if (p.wcoy) p.wcoy--;
  // спрыгнуть вниз сквозь платформу
  if (p.ground && i.d && isOne(p.gt) && (p.buf || tileAt(lv, cx, p.gy + 1) === 'H') && !p.ride) { p.dropT = 8; p.buf = 0; p.coy = 0; p.ground = false; p.y += 1; }
  else if (p.ride && i.d && p.buf) { p.dropT = 10; p.buf = 0; p.coy = 0; p.ride = null; p.ground = false; }
  else if (p.buf && p.coy) { p.vy = -PH.jump; p.buf = p.coy = 0; p.ground = false; p.cut = true; p.ride = null; on('jump'); }
  else if (p.buf && p.wcoy) { const same = p.lastWall === p.wdir; p.vy = same ? -3 : -5.5; p.vx = -p.wdir * 2.5; p.dir = -p.wdir; p.lock = 9; p.lastWall = p.wdir; p.wcoy = p.buf = 0; p.cut = true; on('wjump'); }
  if (p.cut && !J && p.vy < -1.6) { p.vy *= .5; p.cut = false; } if (p.vy >= 0) p.cut = false;
  p.vy = Math.min(PH.fall, p.vy + PH.g * (p.vy > -1 && p.vy < 1 && J ? .7 : 1));
  if (under === '<') moveX(lv, p, -.85); if (under === '>') moveX(lv, p, .85);
  const hx = moveX(lv, p, p.vx); if (hx) { p.vx = 0; }
  p.wall = 0;
  if (!p.ground && hx === 1 && ax && p.vy > -2) { const ty = Math.floor((p.y - 10) / T), tx = Math.floor((p.x + ax * (p.w / 2 + 2)) / T); if (solid(lv, tx, ty)) { p.wall = ax; p.wdir = ax; p.wcoy = 7; if (p.vy > PH.wallSlide) p.vy = PH.wallSlide; } }
  const was = p.ground, vy = p.vy, r = moveY(lv, p, p.vy, p.dropT > 0); p.ground = false;
  if (r === 'g') { p.ground = true; p.vy = 0; p.ride = null; if (!was && vy > 2) on('land', vy); }
  else if (r === 'h') { p.vy = .4; on('bump'); }
  // движущиеся платформы
  if (!p.ground) { let got = null; if (p.vy >= 0 && !p.dropT) for (const q of lv.plats) { if (Math.abs(p.x - q.x) < q.w / 2 + 4 && p.prevY <= Math.max(q.y, q.py) + 3 && p.y >= q.y - 1) { got = q; break; } } if (got) { p.y = got.y; p.vy = 0; p.ground = true; p.gt = '='; p.gy = 99999; if (p.ride !== got && vy > 2) on('land', vy); p.ride = got; } else p.ride = null; }
  if (p.vy > 0 || p.ground) for (const b of lv.bounce) if (Math.abs(p.x - b.x) < b.w / 2 + 4 && p.y >= b.top && p.prevY <= b.top + 7) { p.y = b.top; p.vy = -b.pw; p.ground = false; p.ride = null; p.cut = false; p.lastWall = 0; p.coy = 0; b.t = 14; on('spring', b); break; }
}

// ---------- Состояние мира ----------
const G = { VW: 384, VH: 240, best: null };
let W = null;
function startWorld(lv, cp) {
  buildLevelArt(lv);
  W = { lv, bd: buildBackdrop(lv.theme), t: 0, ents: [], parts: [], floats: [], cam: { x: 0, y: 0 }, shake: 0, hurtFlash: 0, state: 'play', st: 0, candy: 0, free: [], deaths: 0, time: 0, crumble: {}, bumps: [], hint: null, boss: null, flood: null, start: lv.spawn, cp: null, msg: null };
  lv.ents.forEach(o => spawn(o.type, o.x, o.y, o));
  W.lv.plats = W.ents.filter(e => e.type === 'plat'); W.lv.bounce = W.ents.filter(e => e.pw);
  W.cages = W.ents.filter(e => e.type === 'cage');
  const s = [lv.spawn[0] * T + 8, (lv.h - lv.spawn[1]) * T]; W.spawn = cp || s; W.p = newPlayer(...W.spawn);
  if (lv.flood) W.flood = { on: false, y: lv.h * T + 40, ...lv.flood };
  camera(true); return W;
}
const DEF = {
  candy: { w: 12, h: 12, item: 1 }, heart: { w: 11, h: 11, item: 1 }, star: { w: 14, h: 14, item: 1 }, mitt: { w: 12, h: 12, item: 1 }, cocoa: { w: 12, h: 12, item: 1 },
  kid: { w: 12, h: 18, foe: 1, stomp: 1, vx: -.55 }, thr: { w: 12, h: 18, foe: 1, stomp: 1 }, sled: { w: 20, h: 20, foe: 1, stomp: 1, vx: -.6 }, bal: { w: 14, h: 30, foe: 1, stomp: 1 }, coal: { w: 12, h: 11, foe: 1 },
  lump: { w: 6, h: 6 }, ball: { w: 6, h: 6 }, wave: { w: 12, h: 12 }, icicle: { w: 8, h: 18 }, cage: { w: 24, h: 30 }, tree: { w: 18, h: 32 }, exit: { w: 14, h: 30 }, sign: { w: 16, h: 14 }, spring: { w: 16, h: 11, pw: 7.7 }, bauble: { w: 16, h: 15, pw: 6.7 }, plat: { h: 8 }, torch: { w: 8, h: 16 }, joy: { w: 12, h: 18 }, friend: { w: 14, h: 20 }, boss: { w: 40, h: 56 }, santa: { w: 28, h: 36 }
};
function spawn(type, x, y, o = {}) {
  const e = { ...o, type, x, y, vx: o.vx ?? DEF[type].vx ?? 0, vy: o.vy ?? 0, t: o.t ?? Math.floor(hash(x | 0, y | 0) * 100), ox: x, oy: y, dir: o.dir ?? -1, w: o.w ?? DEF[type].w, h: DEF[type].h, foe: DEF[type].foe, stomp: DEF[type].stomp, item: DEF[type].item, pw: DEF[type].pw };
  if (e.pw) e.top = y - e.h; if (type === 'plat') { e.py = y; } if (type === 'spring') { e.t = 0; } if (type === 'bauble') { e.t = 0; }
  W.ents.push(e); return e;
}
const overlap = (a, b, m = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && a.y > b.y - b.h - m && a.y - a.h < b.y + m;
function puff(x, y, n, cols, sp = 1.6, g = .08) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = Math.random() * sp; W.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * .4, l: 18 + Math.random() * 22, c: cols[i % cols.length], s: Math.random() < .5 ? 2 : 1, g }); } }
const SNOWC = ['#ffffff', '#cfe3ff', '#8db4ee'], COALC = ['#37324a', '#4a4462', '#ff7327'], CONF = [PAL.r, PAL.y, PAL.g, PAL.c, PAL.m, '#ffffff'];
function floatText(s, x, y, c = '#ffffff') { W.floats.push({ s, x, y, t: 0, c }); }
function getCandy(n, x, y) { const a = Math.floor(W.candy / 25); W.candy += n; if (Math.floor(W.candy / 25) > a && W.p.hp < MAXHP) { W.p.hp++; AU.fx('heart'); floatText('+♥'.replace('♥', '1 ЖИЗНЬ'), x, y - 14, '#ff8fa0'); } }

function hurt(dir, big) {
  const p = W.p; if (p.inv || p.star || W.state !== 'play') return false; p.hp--; p.inv = 90; p.mitt = false; p.climb = false; p.ladCd = 12; W.shake = 8; AU.fx('hurt'); puff(p.x, p.y - 10, 10, [PAL.r, '#fff', PAL.y]);
  if (!big) { p.vx = dir * 2.3; p.vy = -3.2; p.lock = 12; p.cut = false; } if (p.hp <= 0) die(); return true;
}
function die() { if (W.state !== 'play') return; W.state = 'dead'; W.st = 0; W.deaths++; W.p.hp = 0; W.p.vy = -5; AU.fx('die'); }
function respawn() {
  const [x, y] = W.spawn; W.p = newPlayer(x, y); W.p.inv = 60; W.state = 'play'; W.ents = W.ents.filter(e => !['lump', 'ball', 'wave', 'joy'].includes(e.type));
  if (W.flood) { W.flood.y = Math.max(W.flood.y, y + 130); if (!W.flood.passed) W.flood.on = W.flood.on && y < (W.lv.h - W.flood.trig) * T; }
  if (W.boss) resetBoss(); camera(true);
}
function camera(snap) {
  const c = W.cam, p = W.p, lw = W.lv.w * T, lh = W.lv.h * T; let tx = p.x - G.VW / 2 + p.dir * 18, ty = p.y - G.VH * .58 + (p.look || 0);
  if (W.boss) { tx = lw / 2 - G.VW / 2; if (G.VW < lw) tx = clamp(p.x - G.VW / 2, 0, lw - G.VW); }
  tx = lw <= G.VW ? (lw - G.VW) / 2 : clamp(tx, 0, lw - G.VW); const ov = G.touch && !G.panel ? 54 : 0; ty = lh <= G.VH ? lh - G.VH + ov : clamp(ty + ov * .5, 0, lh - G.VH + ov); // место под кнопки
  if (snap) { c.x = tx; c.y = ty; } else { c.x += (tx - c.x) * .09; const f = p.ground || p.climb ? .09 : Math.abs(ty - c.y) > G.VH * .22 ? .14 : .035; c.y += (ty - c.y) * f; }
}

function defeat(e, dir = 0) {
  e.dead = true; W.p.score = (W.p.score || 0) + 1;
  if (e.type === 'coal') { puff(e.x, e.y - 6, 14, COALC, 2); AU.fx('brk'); spawn('candy', e.x, e.y - 4, { loose: 1, vy: -2.5 }); return; }
  puff(e.x, e.y - 10, 12, SNOWC, 2); if (e.type === 'bal') puff(e.x, e.y - 34, 10, [PAL.r, PAL.R], 2);
  const s = { kid: 'kid_happy', thr: 'kid_happy2', sled: 'kid_happy', bal: 'kid_happy2' }[e.type]; spawn('joy', e.x, e.y, { s, vy: -2.4, t: 0, gift: ['gift', 'gift2', 'gift3', 'gift4'][Math.floor(hash(e.x | 0, W.t) * 4)] });
}
function bumpTile(x, y) {
  const lv = W.lv, c = tileAt(lv, x, y); if (c === 'G') { lv.grid[y][x] = 'g'; W.bumps.push({ x, y, t: 0 }); AU.fx('block'); const l = lv.loot[x + ',' + y], cx = x * T + 8; if (l) { spawn(l, cx, y * T, { loose: 1, vy: -3.4, t: 0 }); } else { for (let i = -1; i <= 1; i++) { W.parts.push({ x: cx + i * 9, y: y * T - 6, vx: i * .5, vy: -3, l: 32, g: .16, spr: 'candy0' }); } getCandy(3, cx, y * T); AU.fx('candy'); } bumpFoes(x, y); }
  else if (c === 'b') breakTile(x, y);
  else AU.fx('block');
}
function breakTile(x, y) { W.lv.grid[y][x] = ' '; puff(x * T + 8, y * T + 8, 14, SNOWC, 2.4, .14); AU.fx('brk'); bumpFoes(x, y); }
function bumpFoes(x, y) { for (const e of W.ents) if (e.foe && !e.dead && Math.abs(e.x - x * T - 8) < 16 && Math.abs(e.y - y * T) < 4) defeat(e); }
function freeCage(e) {
  if (e.open) return; e.open = true; e.t = 0; AU.fx('free'); puff(e.x, e.y - 16, 26, CONF, 3); W.shake = 4; W.free.push(e.id); W.p.hp = Math.min(MAXHP, W.p.hp + 1);
  const L = { sm: ['СПАСИБО! Я УЖЕ ТАЯЛ ОТ СТРАХА', 'СВОБОДА! ГДЕ МОЯ МОРКОВКА?', 'УРА! СЛЕПИ МНЕ ДРУГА!'], el: ['СПАСИБО, БРАТ! БЕГУ К САНЯМ', 'НАКОНЕЦ-ТО! ПОДАРКИ ЖДУТ', 'ТЫ ЛУЧШИЙ ЭЛЬФ В СМЕНЕ!'] }[e.who === 'snowman' ? 'sm' : 'el']; const f = spawn('friend', e.x, e.y - 3, { who: e.who, t: 0, say: L[W.free.length % 3] }); f.dir = sign(W.p.x - e.x) || 1;
  if (W.onFree) W.onFree(e);
}

// ---------- Обновление мира ----------
function update(i) {
  const w = W, p = w.p, lv = w.lv; w.t++; w.st++; if (w.shake) w.shake--;
  for (const f of w.floats) f.t++; w.floats = w.floats.filter(f => f.t < 60);
  for (const q of w.parts) { q.x += q.vx; q.y += q.vy; q.vy += q.g; q.l--; } w.parts = w.parts.filter(q => q.l > 0); if (w.parts.length > 400) w.parts.splice(0, 100);
  for (const b of w.bumps) b.t++; w.bumps = w.bumps.filter(b => b.t < 10);
  if (w.state === 'dead') { p.vy += .25; p.y += p.vy; if (w.st > 70) respawn(); return; }
  if (w.state === 'win') { updateEnts(); return; }
  w.time++;
  for (const q of lv.plats) { q.t++; q.py = q.y; const px = q.x, s = Math.sin(q.t * q.sp + q.ph); if (q.ax === 'x') q.x = q.ox + (s + 1) / 2 * q.range; else q.y = q.oy - (s + 1) / 2 * q.range; q.dx = q.x - px; q.dy = q.y - q.py; }
  if (p.ride) { moveX(lv, p, p.ride.dx); p.y = p.ride.y; }
  const frozen = w.freeze; stepPlayer(p, frozen ? {} : i, lv, (k, a) => {
    if (k === 'jump') { AU.fx('jump'); p.sq = -6; puff(p.x, p.y, 4, SNOWC, .9); } else if (k === 'wjump') { AU.fx('wjump'); puff(p.x + p.wdir * 6, p.y - 8, 6, SNOWC, 1.2); } else if (k === 'spring') { AU.fx('spring'); puff(p.x, p.y, 6, SNOWC, 1.4); } else if (k === 'land') { p.sq = 6; puff(p.x, p.y, 4, SNOWC, .9); } else if (k === 'bump') bumpTile(p.hx, p.hy);
  });
  if (p.sq) p.sq -= sign(p.sq); if (p.inv) p.inv--; if (p.cd) p.cd--; if (p.th) p.th--; if (p.star) { p.star--; if (w.t % 3 === 0) puff(p.x, p.y - 10, 1, CONF, 1); }
  p.look = lerp(p.look || 0, i.d && p.ground ? 60 : i.u && p.ground ? -50 : 0, .06);
  if (p.ground) p.anim += Math.abs(p.vx) * .085; if (p.ground && Math.abs(p.vx) > 1.5 && w.t % 9 === 0) puff(p.x - p.dir * 5, p.y - 1, 1, SNOWC, .6); if (p.wall && p.vy > 0 && w.t % 4 === 0) puff(p.x + p.wall * 5, p.y - 4, 1, SNOWC, .5);
  if (i.f && !p.cd && !frozen && !p.climb) { p.cd = 15; p.th = 12; AU.fx('throw'); const d = p.wall ? -p.wall : p.dir, v = i.u ? -4.4 : -1.1; for (const k of p.mitt ? [-.9, 0, .9] : [0]) spawn('ball', p.x + d * 9, p.y - 9, { vx: d * (i.u ? 2.2 : 4.2), vy: v + k, dir: d, t: 0 }); }
  // осыпающиеся льдины
  if (p.ground && p.gt === 'c') { const k = p.gx + ',' + p.gy; for (let tx = Math.floor((p.x - 5) / T); tx <= Math.floor((p.x + 5) / T); tx++) { const k = tx + ',' + p.gy; if (tileAt(lv, tx, p.gy) === 'c' && !w.crumble[k]) { w.crumble[k] = 1; AU.fx('crack'); } } }
  for (const k in w.crumble) { const n = ++w.crumble[k], [x, y] = k.split(',').map(Number); if (n === 34) { lv.grid[y][x] = ' '; puff(x * T + 8, y * T + 4, 8, SNOWC, 1.4, .14); } if (n > 200 && !(Math.abs(p.x - x * T - 8) < 14 && p.y > y * T && p.y - p.h < y * T + 16)) { lv.grid[y][x] = 'c'; delete w.crumble[k]; } }
  // шипы
  for (let ty = Math.floor((p.y - p.h + 3) / T); ty <= Math.floor((p.y - .5) / T); ty++) for (let tx = Math.floor((p.x - 3) / T); tx <= Math.floor((p.x + 3) / T); tx++) if (tx >= 0 && tx < lv.w && tileAt(lv, tx, ty) === '^' && p.y > ty * T + 6) { if (hurt(-p.dir, 1)) { p.vy = -5.2; p.cut = false; p.vx = -p.dir; } }
  if (p.y > lv.h * T + 24) { p.hp = Math.min(p.hp, 1); p.inv = 0; p.star = 0; die(); }
  // поднимающееся какао
  const F = w.flood; if (F) {
    const trig = (lv.h - F.trig) * T, end = (lv.h - F.end) * T; if (!F.on && !F.passed && p.y < trig) { F.on = true; F.y = Math.min(F.y, p.y + 190); w.msg = { s: 'КАКАО ПОДНИМАЕТСЯ! НАВЕРХ!', t: 150 }; w.shake = 20; AU.fx('boom'); }
    if (F.on) { const gap = F.y - p.y; F.y -= gap > 210 ? 1.6 : F.speed; if (F.y < end) { F.on = false; F.passed = true; } if (w.t % 5 === 0) w.parts.push({ x: w.cam.x + Math.random() * G.VW, y: F.y, vx: 0, vy: -.7, l: 26, c: '#e9b27a', s: 2, g: 0 }); }
    if (p.y > F.y + 5) { if (p.inv && p.hp > 0) p.vy = -6.4; else if (hurt(0, 1)) p.vy = -7; p.cut = false; p.climb = false; }
  }
  if (w.msg && --w.msg.t <= 0) w.msg = null;
  updateEnts(); camera();
}
function near(e, m = 90) { const c = W.cam; return e.x > c.x - m && e.x < c.x + G.VW + m && e.y > c.y - m && e.y < c.y + G.VH + m; }
function updateEnts() {
  const w = W, p = w.p; w.hint = null;
  for (const e of w.ents) { if (e.dead) continue; if (e.foe && !near(e)) continue; if (e.type !== 'plat') e.t++; const u = UPD[e.type]; if (u) u(e, w, p); if (e.foe && !e.dead && w.state === 'play' && overlap(p, e, -1)) touchFoe(e, p); }
  w.ents = w.ents.filter(e => !e.dead);
}
function touchFoe(e, p) {
  if (p.star) { defeat(e); AU.fx('stomp'); return; }
  if (e.stomp && p.vy > 0 && p.prevY <= e.y - e.h + 9) { p.vy = p.jWas ? -5.7 : -4.2; p.cut = p.jWas; p.lastWall = 0; AU.fx('stomp'); defeat(e); return; }
  hurt(sign(p.x - e.x) || 1);
}
const grav = (e, w, b = 0) => { e.vy = Math.min(5, e.vy + .25); const r = moveY(w.lv, e, e.vy); e.ground = r === 'g'; if (r) e.vy = b && r === 'g' && e.vy > 1 ? -e.vy * b : 0; return r; };
const ledge = (e, w, d) => { const x = Math.floor((e.x + d * (e.w / 2 + 2)) / T), y = Math.floor((e.y + 4) / T), c = tileAt(w.lv, x, y); return !SOLID.has(c) && !isOne(c); };
function patrol(e, w, sp) { grav(e, w); if (e.y > w.lv.h * T + 40) { e.dead = true; return; } if (e.ground) { if (ledge(e, w, e.dir) || moveX(w.lv, e, e.dir * sp)) e.dir *= -1; } }
const pick = (e, w, p, fn) => { if (e.loose) { grav(e, w, .4); if (e.t < 14) return; } if (w.state === 'play' && overlap(p, e, 2)) { e.dead = true; fn(); } };
const UPD = {
  candy: (e, w, p) => pick(e, w, p, () => { getCandy(1, e.x, e.y); AU.fx('candy'); puff(e.x, e.y - 6, 5, [PAL.y, '#fff'], 1.2); }),
  heart: (e, w, p) => pick(e, w, p, () => { p.hp = Math.min(MAXHP, p.hp + 1); AU.fx('heart'); puff(e.x, e.y - 6, 8, [PAL.r, PAL.m]); }),
  cocoa: (e, w, p) => pick(e, w, p, () => { p.hp = MAXHP; AU.fx('heart'); floatText('СОГРЕЛСЯ!', e.x, e.y - 14, '#ffcf7a'); puff(e.x, e.y - 6, 10, [PAL.r, '#fff']); }),
  star: (e, w, p) => pick(e, w, p, () => { p.star = 480; AU.fx('check'); floatText('НЕУЯЗВИМОСТЬ!', e.x, e.y - 14, '#ffd93f'); }),
  mitt: (e, w, p) => pick(e, w, p, () => { p.mitt = true; AU.fx('check'); floatText('ТРОЙНОЙ БРОСОК!', e.x, e.y - 14, '#ff8fa0'); }),
  kid: (e, w) => patrol(e, w, .55),
  thr: (e, w, p) => { grav(e, w); e.dir = sign(p.x - e.x) || 1; e.cd = (e.cd ?? 60) - 1; const d = Math.abs(p.x - e.x); if (e.cd <= 0 && d < 170 && Math.abs(p.y - e.y) < 110) { e.cd = 120; e.wind = 34; } if (e.wind) { e.wind--; if (e.wind === 12) { const dx = p.x - e.x, dy = Math.min(40, p.y - e.y), t = 44; spawn('lump', e.x + e.dir * 6, e.y - 18, { vx: clamp(dx / t, -2.6, 2.6), vy: clamp(dy / t - .13 * t / 2, -5, -1.5), t: 0 }); AU.fx('cough'); } } },
  sled: (e, w, p) => { if (e.st > 0) { e.st--; grav(e, w); return; } const see = Math.abs(p.y - e.y) < 26 && Math.abs(p.x - e.x) < 150; if (see && !e.go && e.ground) { e.dir = sign(p.x - e.x) || 1; e.go = 90; e.st = 18; e.vy = -1.8; } if (e.go) { e.go--; grav(e, w); if (w.t % 3 === 0) puff(e.x - e.dir * 11, e.y - 2, 1, SNOWC, .8); if (e.ground && (ledge(e, w, e.dir) || moveX(w.lv, e, e.dir * 2.35))) { e.dir *= -1; e.st = 30; e.go = 0; } } else patrol(e, w, .4); },
  bal: (e, w, p) => { e.y = e.oy + Math.sin(e.t * .025) * (e.amp ?? 34); e.x = e.ox + Math.sin(e.t * .011) * (e.ampx ?? 22); e.dir = sign(p.x - e.x) || 1; if (e.t % 130 === 0 && Math.abs(p.x - e.x) < 100 && p.y > e.y) { spawn('lump', e.x, e.y + 6, { vx: 0, vy: .5, t: 0 }); AU.fx('cough'); } },
  coal: (e, w, p) => { grav(e, w); if (e.ground) { if (e.t % 64 === 0) { e.dir = sign(p.x - e.x) || 1; e.vy = -3.3; e.ground = false; e.hop = ledge(e, w, e.dir) ? 0 : 1; } } else if (e.hop) { if (moveX(w.lv, e, e.dir * 1.05)) e.hop = 0; } if (e.t % 14 === 0) w.parts.push({ x: e.x + Math.random() * 8 - 4, y: e.y - 10, vx: 0, vy: -.5, l: 22, c: PAL.e, s: 1, g: 0 }); },
  lump: (e, w, p) => { e.vy += .13; e.x += e.vx; e.y += e.vy; if (solid(w.lv, Math.floor(e.x / T), Math.floor((e.y - 3) / T)) || e.y > w.lv.h * T + 20 || e.t > 400) { e.dead = true; puff(e.x, e.y - 3, 7, COALC, 1.4); AU.fx('splat'); return; } if (w.state === 'play' && overlap(p, e, -1)) { e.dead = true; puff(e.x, e.y, 6, COALC); hurt(sign(e.vx) || 1); } },
  ball: (e, w) => {
    e.vy += .11; e.x += e.vx; e.y += e.vy; const tx = Math.floor(e.x / T), ty = Math.floor((e.y - 3) / T), boom = () => { e.dead = true; puff(e.x, e.y - 3, 8, SNOWC, 1.5); AU.fx('splat'); };
    if (w.t % 2) w.parts.push({ x: e.x, y: e.y - 3, vx: 0, vy: 0, l: 9, c: '#fff', s: 1, g: 0 });
    if (e.t > 120) { e.dead = true; return; } if (solid(w.lv, tx, ty)) { const c = tileAt(w.lv, tx, ty); boom(); if (c === 'b') breakTile(tx, ty); return; }
    for (const o of w.ents) { if (o.dead) continue; if (o.foe && overlap(e, o, 2)) { boom(); defeat(o); return; } if (o.type === 'lump' && overlap(e, o, 3)) { boom(); o.dead = true; puff(o.x, o.y, 6, COALC); return; } if (o.type === 'cage' && !o.open && overlap(e, o)) { boom(); freeCage(o); return; } if (o.type === 'icicle' && !o.off && overlap(e, o)) { boom(); o.off = 240; puff(o.x, o.y - 9, 8, SNOWC, 1.5); return; } if (o.type === 'boss' && bossBall(o, e)) { boom(); return; } }
  },
  icicle: (e, w, p) => { if (e.off) { if (--e.off === 0) { e.y = e.oy; e.vy = 0; e.sh = 0; e.fall = 0; } return; } if (!e.fall) { if (!e.sh && Math.abs(p.x - e.x) < 20 && p.y > e.y && p.y - e.y < 170) { e.sh = 1; AU.fx('crack'); } if (e.sh && ++e.sh > 26) { e.fall = 1; } } else { e.vy = Math.min(5, e.vy + .24); e.y += e.vy; const c = tileAt(w.lv, Math.floor(e.x / T), Math.floor(e.y / T)); if (SOLID.has(c) || isOne(c) || e.y > w.lv.h * T) { e.off = 200; puff(e.x, e.y - 8, 12, SNOWC, 1.8); AU.fx('brk'); return; } } if (w.state === 'play' && overlap(p, e, -1)) { hurt(sign(p.x - e.x) || 1); if (e.fall) { e.off = 200; puff(e.x, e.y - 8, 10, SNOWC); } } },
  cage: (e, w, p) => { if (!e.open && p.vy > 0 && overlap(p, e) && p.prevY <= e.y - e.h + 9) { p.vy = -4.6; freeCage(e); } else if (!e.open && overlap(p, e, 16)) w.hint = { x: e.x, y: e.y - 42, s: 'X — СНЕЖКОМ ПО ЗАМКУ!' }; },
  tree: (e, w, p) => { if (!e.on && overlap(p, e, 2)) { w.ents.forEach(o => { if (o.type === 'tree') o.on = false; }); e.on = true; w.spawn = [e.x, e.y]; AU.fx('check'); floatText('ЁЛОЧКА, ГОРИ!', e.x, e.y - 40, '#ffd93f'); puff(e.x, e.y - 20, 20, CONF, 2.4); p.hp = Math.min(MAXHP, p.hp + 1); } },
  exit: (e, w, p) => { if (w.state === 'play' && overlap(p, e, -2)) { w.state = 'win'; w.st = 0; AU.stop(); AU.fx('win'); puff(e.x, e.y - 20, 40, CONF, 3); if (w.onWin) w.onWin(); } },
  sign: (e, w, p) => { if (Math.abs(p.x - e.x) < 26 && Math.abs(p.y - e.y) < 24) w.hint = { x: e.x, y: e.y - 20, s: G.touch && e.ts ? e.ts : e.s }; },
  spring: e => { if (e.t > 0) e.t -= 2; if (e.t < 0) e.t = 0; }, bauble: e => { if (e.t > 0) e.t -= 2; if (e.t < 0) e.t = 0; },
  joy: (e, w) => { if (grav(e, w) === 'g' && e.t < 60) e.vy = -2.3; if (e.t % 8 === 0) puff(e.x, e.y - 24, 2, CONF, 1.3); if (e.t > 74) { e.dead = true; puff(e.x, e.y - 10, 16, SNOWC, 1.8); spawn('candy', e.x, e.y - 4, { loose: 1, vy: -2.5, t: 0 }); } },
  friend: (e, w) => { if (grav(e, w) === 'g' && e.t < 260) e.vy = -2.6; },
  wave: (e, w, p) => { e.x += e.vx; if (e.t % 2 === 0) puff(e.x, e.y - 4, 2, SNOWC, 1.2); if (solid(w.lv, Math.floor(e.x / T), Math.floor((e.y - 4) / T)) || e.t > 150 || e.x < 0 || e.x > w.lv.w * T) { e.dead = true; return; } if (w.state === 'play' && overlap(p, e, -2)) hurt(sign(e.vx)); },
  boss: (e, w, p) => updBoss(e, w, p)
};

// ---------- Босс: «Щелкун-3000» ----------
function resetBoss() { const b = W.boss; Object.assign(b, { x: b.ox, y: -40, hp: 12, st: 'drop', tm: 0, vx: 0, vy: 0, inv: 0, mouth: 0, dir: -1, n: 0 }); W.ents = W.ents.filter(e => !e.foe && e.type !== 'lump' && e.type !== 'heart'); }
function startBoss() { const b = spawn('boss', W.lv.w * T * .72, -40, { t: 0 }); b.ox = b.x; W.boss = b; b.hp = 12; resetBoss(); }
function bossHit(b, n) {
  if (b.inv || b.st === 'dead' || b.st === 'drop') return; b.hp -= n; b.inv = 80; W.shake = 10; AU.fx('boss'); puff(b.x, b.y - 50, 20, COALC.concat(CONF), 3); floatText('-' + n, b.x, b.y - 74, '#ffd93f');
  if (b.hp <= 0) { b.st = 'dead'; b.tm = 0; W.state = 'win'; W.st = 0; AU.stop(); W.ents.forEach(e => { if (e.foe) defeat(e); if (e.type === 'lump' || e.type === 'wave') e.dead = true; }); if (W.onWin) W.onWin(); } else { b.st = 'leap'; b.tm = 0; b.mouth = 0; b.far = 1; }
}
function bossBall(b, e) { // снежок попал?
  if (b.st === 'dead' || !overlap(e, { x: b.x, y: b.y, w: 42, h: 62 })) return false; const hy = b.y - e.y;
  if (hy > 56 || (b.mouth > 3 && hy > 20 && hy < 50) || b.st === 'stun') { bossHit(b, 1); } else { AU.fx('clink'); puff(e.x, e.y, 4, ['#fff', PAL.y]); } return true;
}
function updBoss(b, w, p) {
  b.tm++; if (b.inv) b.inv--; const ph = b.hp > 8 ? 0 : b.hp > 4 ? 1 : 2, set = s => { b.st = s; b.tm = 0; }, g = () => { b.vy = Math.min(6, b.vy + .28); const q = { x: b.x, y: b.y, w: 34, h: 40, }; const r = moveY(w.lv, q, b.vy, true); b.y = q.y; if (r === 'g') { b.vy = 0; return true; } return false; };
  const L = 30, R = w.lv.w * T - 30;
  if (b.st === 'dead') { g(); if (b.tm < 110 && b.tm % 7 === 0) { puff(b.x + Math.random() * 40 - 20, b.y - Math.random() * 50, 12, [PAL.e, PAL.y, '#fff', PAL.k], 2.6); AU.fx('boom'); w.shake = 6; } return; }
  if (b.st === 'drop') { if (g()) { w.shake = 18; AU.fx('boom'); puff(b.x, b.y, 24, SNOWC, 3); set('idle'); } }
  else if (b.st === 'idle') { g(); b.dir = sign(p.x - b.x) || 1; if (b.tm > [60, 46, 32][ph]) { b.n++; const seq = [['volley', 'leap', 'volley', 'charge'], ['volley', 'charge', 'rain', 'leap'], ['charge', 'rain', 'leap', 'volley', 'leap']][ph]; b.far = 0; set(seq[b.n % seq.length]); if (ph > 0 && b.n % 4 === 1 && w.ents.filter(e => e.foe).length < 2) { spawn('kid', b.x < R / 2 ? R : L, -10, { t: 0 }); } } }
  else if (b.st === 'volley') { g(); b.dir = sign(p.x - b.x) || 1; b.mouth = b.tm < 20 ? b.tm / 2.5 : b.tm < 105 ? 8 : Math.max(0, 8 - (b.tm - 105) / 2); if (b.tm > 30 && b.tm < 100 && b.tm % [22, 18, 14][ph] === 0) { const t = 50, dx = p.x - b.x + (Math.random() - .5) * 50; spawn('lump', b.x + b.dir * 16, b.y - 30, { vx: clamp(dx / t, -3.4, 3.4), vy: -3.3 - Math.random(), t: 0 }); AU.fx('cough'); } if (b.tm > 124) { b.mouth = 0; set('idle'); } }
  else if (b.st === 'leap') { if (b.tm < 24) { g(); b.sq = 1; b.tx = clamp(b.far ? (b.x < (L + R) / 2 ? R - 20 : L + 20) : p.x, L, R); } else if (b.tm === 24) { b.sq = 0; b.vy = -7.6; b.vx = (b.tx - b.x) / 54; AU.fx('spring'); } else { b.x = clamp(b.x + b.vx, L, R); const v = b.vy; if (g() && v > 0) { w.shake = 14; AU.fx('boom'); puff(b.x, b.y, 20, SNOWC, 3); for (const d of [-1, 1]) spawn('wave', b.x + d * 22, b.y, { vx: d * (2 + ph * .3), t: 0 }); b.mouth = 0; set('idle'); } } }
  else if (b.st === 'charge') { g(); if (b.tm < 34) { b.dir = sign(p.x - b.x) || 1; b.vx = 0; if (b.tm % 6 === 0) puff(b.x - b.dir * 18, b.y - 2, 3, SNOWC, 1.4); } else { b.vx = lerp(b.vx, b.dir * (2.7 + ph * .35), .1); b.x += b.vx; if (w.t % 3 === 0) puff(b.x - b.dir * 18, b.y - 2, 2, SNOWC, 1.4); if (b.x < L || b.x > R) { b.x = clamp(b.x, L, R); w.shake = 14; AU.fx('boom'); puff(b.x + b.dir * 20, b.y - 24, 16, SNOWC, 3); set('stun'); } } }
  else if (b.st === 'stun') { g(); b.mouth = 6; if (b.tm > [110, 90, 74][ph]) { b.mouth = 0; set('idle'); } }
  else if (b.st === 'rain') { g(); b.mouth = 8; if (b.tm < 90 && b.tm % [15, 12, 9][ph] === 0) { const x = Math.random() < .4 ? p.x : L + Math.random() * (R - L); spawn('lump', x, -20, { vx: 0, vy: .3, t: 0 }); } if (b.tm > 120) { b.mouth = 0; set('idle'); } }
  if (w.state !== 'play') return; const box = { x: b.x, y: b.y, w: 34, h: 60 };
  if (overlap(p, box)) { if (p.vy > 0 && p.prevY <= b.y - 48) { p.vy = -6; p.cut = false; if (!b.inv) { bossHit(b, 2); } } else if (!b.inv || b.st === 'charge') hurt(sign(p.x - b.x) || 1); }
  const per = Math.max(520, 1500 - (G.friends || 0) * 65); if (w.time % per === per - 1) { const x = 60 + Math.random() * (w.lv.w * T - 120); spawn('heart', x, 20, { loose: 1, vy: 0, t: 0 }); w.msg = { s: 'ДРУЗЬЯ ПЕРЕДАЮТ СЕРДЕЧКО!', t: 110 }; }
}

// ---------- Отрисовка ----------
function D(g, s, x, y, flip, flash) { g.drawImage(flash ? (flip ? s.fl : s.f) : (flip ? s.l : s.r), Math.round(x - s.w / 2), Math.round(y - s.h)); }
const DRAW = {
  candy: (g, e, w) => D(g, (w.t + e.ox >> 3) % 4 === 1 ? SP.candy1 : SP.candy0, e.x, e.y - 1 + (e.loose ? 0 : Math.sin(w.t * .07 + e.ox) * 1.5)), heart: (g, e, w) => D(g, SP.heart, e.x, e.y + Math.sin(w.t * .08) * 1.5), star: (g, e, w) => { glow(g, e.x, e.y - 7, 16, PAL.y, .12); D(g, SP.star, e.x, e.y + Math.sin(w.t * .08) * 1.5); }, mitt: (g, e, w) => D(g, SP.mitten, e.x, e.y + Math.sin(w.t * .08) * 1.5), cocoa: (g, e, w) => D(g, SP.cocoa, e.x, e.y + Math.sin(w.t * .08)),
  kid: (g, e) => D(g, (e.t >> 3) % 2 ? SP.kid1 : SP.kid0, e.x, e.y, e.dir < 0), thr: (g, e) => D(g, e.wind > 12 ? SP.thr2 : e.wind ? SP.thr1 : SP.thr0, e.x, e.y, e.dir < 0),
  sled: (g, e, w) => { const b = e.go && !e.st ? w.t >> 1 & 1 : 0; D(g, SP.skid, e.x - e.dir * 2, e.y - 5 - b, e.dir < 0); D(g, SP.sled, e.x, e.y - b, e.dir < 0); if (e.go && e.st) text(g, '!', e.x, e.y - 32, PAL.y, { a: 'c', ol: PAL.K }); },
  bal: (g, e) => { g.fillStyle = PAL.K; g.fillRect(e.x | 0, e.y - 30 | 0, 1, 16); D(g, SP.balloon, e.x, e.y - 24); D(g, SP.bkid, e.x, e.y, e.dir < 0); },
  coal: (g, e) => { glow(g, e.x, e.y - 6, 13, PAL.e, .08); D(g, e.ground && e.t % 64 > 50 ? SP.coal1 : SP.coal0, e.x, e.y, e.dir < 0); }, lump: (g, e) => D(g, SP.lump, e.x, e.y + 1, e.t >> 2 & 1), ball: (g, e) => D(g, SP.ball, e.x, e.y + 1),
  icicle: (g, e) => { if (e.off) { if (e.off < 40) { g.globalAlpha = 1 - e.off / 40; D(g, SP.icicle, e.x, e.oy); g.globalAlpha = 1; } return; } D(g, SP.icicle, e.x + (e.sh && !e.fall ? (e.sh >> 1 & 1) * 2 - 1 : 0), e.y + 2); },
  cage: (g, e, w) => { if (e.open) { g.fillStyle = PAL.K; g.fillRect(e.x - 14, e.y - 5, 28, 5); g.fillStyle = PAL.x; g.fillRect(e.x - 13, e.y - 4, 26, 3); return; } const s = SP[e.who === 'snowman' ? 'snowman' : 'elf_' + e.who]; D(g, s, e.x + ((w.t >> 5) % 5 === 0 ? (w.t >> 2 & 1) * 2 - 1 : 0), e.y - 4, e.who !== 'snowman' && W.p.x < e.x); D(g, SP.cage, e.x, e.y); if ((w.t >> 5) % 4 === 0) { panel(g, e.x + 8, e.y - 46, 13, 15, '#ffffff', '#ffffff'); text(g, '!', e.x + 15, e.y - 42, PAL.r, { a: 'c' }); } },
  friend: (g, e, w) => { const up = !e.ground && e.t < 260 || e.t % 40 < 12; D(g, SP[e.who === 'snowman' ? (up ? 'snowman_up' : 'snowman') : 'elf_' + e.who + (up ? '_up' : '')], e.x, e.y, e.dir < 0 && e.who !== 'snowman'); if (e.t < 170) W.bubble = { x: e.x, y: e.y - 30, s: e.say }; },
  tree: (g, e, w) => { if (e.on) glow(g, e.x, e.y - 18, 26, PAL.y, .1); D(g, SP['tree' + (e.on ? 1 : 0)], e.x, e.y + 1); if (e.on && w.t % 20 === 0) puff(e.x + Math.random() * 16 - 8, e.y - 10 - Math.random() * 20, 1, CONF, .4, 0); },
  exit: (g, e, w) => { const x = e.x | 0, y = e.y | 0; glow(g, x, y - 20, 30, '#ffe9a0', .1); g.fillStyle = '#2b2f7a'; disc(g, x, y - 24, 13); g.fillRect(x - 13, y - 24, 26, 24); for (let i = 0; i < 16; i++) { const a = i * .9 + w.t * .05, r = (i * 5 + w.t * .3) % 13; g.fillStyle = i % 3 ? '#9fd4ff' : '#fff'; g.fillRect(x + Math.cos(a) * r | 0, y - 22 + Math.sin(a) * r * 1.2 | 0, 2, 2); } g.save(); g.translate(x, 0); g.scale(1, 1); g.drawImage(decorSp.cane, -31, y - 39); g.scale(-1, 1); g.drawImage(decorSp.cane, -31, y - 39); g.restore(); g.drawImage(decorSp.wreath, x - 11, y - 56); text(g, 'ВЫХОД', x, y - 66 + Math.sin(w.t * .08) * 2, PAL.y, { a: 'c', ol: PAL.K }); },
  sign: (g, e) => D(g, SP.sign, e.x, e.y), spring: (g, e) => D(g, e.t > 4 ? SP.spring1 : SP.spring0, e.x, e.y), bauble: (g, e, w) => { const y = e.y + (e.t > 0 ? Math.sin(e.t) * 3 : Math.sin(w.t * .05 + e.ox) * 1); g.fillStyle = PAL.y; for (let i = 2; i < 26; i += 3) g.fillRect(e.x, y - 14 - i | 0, 1, 2); D(g, (e.ox >> 4) % 2 ? SP.bauble : SP.bauble2, e.x, y); },
  plat: (g, e, w) => { const x = Math.round(e.x - e.w / 2), y = Math.round(e.y), k = PAL.K; g.fillStyle = k; g.fillRect(x, y, e.w, 9); g.fillStyle = '#e24a50'; g.fillRect(x + 1, y + 1, e.w - 2, 7); g.fillStyle = '#fff'; g.fillRect(x + 1, y + 1, e.w - 2, 2); g.fillStyle = PAL.R; g.fillRect(x + 1, y + 6, e.w - 2, 2); for (let i = 4; i < e.w - 4; i += 8) { g.fillStyle = [PAL.y, PAL.c, '#fff'][(i / 8 + (w.t >> 4)) % 3 | 0]; g.fillRect(x + i, y + 4, 2, 2); } g.fillStyle = k; g.fillRect(x + 3, y + 9, 3, 3); g.fillRect(x + e.w - 6, y + 9, 3, 3); },
  torch: (g, e, w) => { const x = e.x | 0, y = e.y | 0, f = w.t + e.t; glow(g, x, y - 12, 24 + Math.sin(f * .2) * 2, '#ff9a3a', .1); g.fillStyle = PAL.K; g.fillRect(x - 3, y - 8, 6, 9); g.fillStyle = PAL.o; g.fillRect(x - 2, y - 7, 4, 7); for (const [c, r, h] of [[PAL.e, 4, 12], [PAL.y, 2, 8], ['#fff', 1, 4]]) for (let i = 0; i < h; i++) { const q = Math.round(r * (1 - i / h) + .3), o = Math.round(Math.sin(f * .25 + i * .6) * i * .12); g.fillStyle = c; g.fillRect(x - q + o, y - 9 - i, q * 2 + 1, 1); } },
  joy: (g, e) => { D(g, SP[e.s], e.x, e.y); D(g, SP[e.gift], e.x, e.y - 19); }, wave: (g, e, w) => { const x = e.x | 0, y = e.y | 0; for (const [o, h] of [[-5, 7], [0, 12 + (w.t >> 1 & 1) * 2], [5, 6]]) { g.fillStyle = PAL.K; g.fillRect(x + o - 3, y - h - 1, 6, h + 1); g.fillStyle = '#fff'; g.fillRect(x + o - 2, y - h, 4, h); g.fillStyle = PAL.B; g.fillRect(x + o, y - h + 2, 2, h - 2); } },
  boss: (g, e, w) => drawBoss(g, e, w), santa: (g, e, w) => { }
};
function drawBoss(g, b, w) {
  if (b.st === 'dead' && b.tm > 112) return; const x = Math.round(b.x + (b.st === 'stun' || b.st === 'dead' ? (w.t >> 1 & 1) * 2 - 1 : 0)), sq = b.sq ? 4 : 0, y = Math.round(b.y) + 0, d = b.dir, fl = b.inv && (w.t >> 2 & 1), run = b.st === 'charge' && b.tm > 34, k = PAL.K;
  const R = (c, a, bb, ww, h) => { g.fillStyle = fl && c !== k ? '#ffffff' : c; g.fillRect(d > 0 ? x + a : x - a - ww, y + bb, ww, h); };
  const st = run ? Math.sin(w.t * .6) * 4 | 0 : 0;
  for (const [ox, o] of [[-15, st], [3, -st]]) { R(k, ox - 1, -13 - Math.max(0, o), 14, 13); R('#3a3450', ox, -12 - Math.max(0, o), 12, 11); R('#5a5276', ox, -12 - Math.max(0, o), 12, 2); R(k, ox + 9, -5 - Math.max(0, o), 7, 5); R('#3a3450', ox + 9, -4 - Math.max(0, o), 6, 3); R('#fff', ox + 1, -16, 10, 4); }
  const Y = -16 + sq; // туловище
  R(k, -19, Y - 20, 38, 21); R('#d8343f', -18, Y - 19, 36, 19); R('#f0606a', -18, Y - 19, 36, 2); R('#a31a3e', -18, Y - 4, 36, 4); R('#a31a3e', -18, Y - 19, 5, 19); R(PAL.y, -3, Y - 17, 2, 13); R(PAL.y, 5, Y - 17, 2, 13); for (let i = 0; i < 3; i++) R(PAL.y, -2, Y - 16 + i * 5, 8, 1); R(k, -18, Y - 5, 36, 1); R(PAL.y, -2, Y - 4, 8, 3);
  const aw = b.st === 'volley' || b.st === 'rain' ? -6 : run ? 3 : 0; R(k, -24, Y - 18 + aw, 9, 17); R('#d8343f', -23, Y - 17 + aw, 7, 12); R(PAL.y, -25, Y - 20 + aw, 11, 4); R(k, -25, Y - 6 + aw, 10, 8); R('#fff', -24, Y - 5 + aw, 8, 6); R(k, 15, Y - 18 - aw, 9, 17); R('#d8343f', 16, Y - 17 - aw, 7, 12); R(PAL.y, 14, Y - 20 - aw, 11, 4); R(k, 15, Y - 6 - aw, 10, 8); R('#fff', 16, Y - 5 - aw, 8, 6);
  const H = Y - 20, m = Math.round(b.mouth); // голова
  R(k, -16, H - 21, 33, 22); R('#f2b98a', -15, H - 20, 31, 20); R('#d9946a', -15, H - 20, 5, 20); R('#ff8f86', 9, H - 10, 5, 3); R('#ff8f86', -8, H - 10, 5, 3);
  R(k, -6, H - 17, 7, 7); R('#fff', -5, H - 16, 5, 5); R(k, 6, H - 17, 7, 7); R('#fff', 7, H - 16, 5, 5); const ex = b.st === 'stun' ? (w.t >> 2 & 1) : 2; R(k, -4 + ex, H - 15, 2, 3); R(k, 8 + ex, H - 15, 2, 3); R(k, -7, H - 19, 8, 2); R(k, 6, H - 19, 8, 2);
  R(k, -9, H - 8, 24, 8 + m); if (m) { R('#3a0f1c', -8, H - 5, 22, m + 1); R(PAL.e, -5, H - 4 + (m >> 1), 16, Math.max(1, m >> 1)); R(PAL.y, 0, H - 3 + (m >> 1), 6, Math.max(1, m >> 2)); } for (let i = 0; i < 5; i++) R('#fff', -8 + i * 4 + (i > 2 ? 1 : 0), H - 7, 3, 3); R('#fff', -8, H - 3 + m, 22, 3); R('#d9946a', -8, H + m, 22, 1); R('#fff', -14, H - 9, 8, 3); R('#fff', 12, H - 9, 6, 3); for (let i = 0; i < 6; i++) R('#e9f0ff', -5 + i * 3, H + m, 2, 3 + i % 3);
  const kb = b.st === 'idle' ? (w.t >> 4 & 1) : 0; const s = b.st === 'stun' || b.inv ? SP.boss_kid_cry : SP.boss_kid; g.drawImage(fl ? (d < 0 ? s.fl : s.f) : d < 0 ? s.l : s.r, x - 8, y + H - 40 + kb);
  R(k, -14, H - 26, 29, 7); R('#2c2745', -13, H - 25, 27, 5); R(PAL.y, -13, H - 22, 27, 2); R(PAL.r, 0, H - 26, 4, 5);
  if (b.st === 'stun') for (let i = 0; i < 3; i++) { const a = w.t * .12 + i * 2.1; g.drawImage(SP.star.r, x + Math.cos(a) * 22 - 7 | 0, y + H - 44 + Math.sin(a) * 5 | 0); }
}
function playerSprite(p) { if (p.climb) return 'climb' + (Math.floor(p.anim) & 1); if (p.th > 4) return 'throw'; if (!p.ground) return p.wall && p.vy > 0 ? 'slide' : p.vy < .6 ? 'jump' : 'fall'; if (Math.abs(p.vx) > .3) return 'run' + [0, 1, 2, 1][Math.floor(p.anim * 1.6) & 3]; return 'idle'; }
function drawPlayer(g, p, w) { if (p.inv && (w.t >> 2 & 1) && w.state === 'play') return; const n = playerSprite(p), s = SP['elf_' + n]; if (p.star) glow(g, p.x, p.y - 11, 20, CONF[(w.t >> 2) % 5], .13); const flip = p.wall && p.vy > 0 ? p.wall < 0 : p.dir < 0; if (p.sq) { const k = p.sq / 6 * .12, wd = Math.round(s.w * (1 + k)), h = Math.round(s.h * (1 - k)); g.drawImage(flip ? s.l : s.r, Math.round(p.x) - (wd >> 1), Math.round(p.y) - h, wd, h); } else D(g, s, p.x, p.y, flip, p.star && p.star < 90 && w.t >> 2 & 1); if (p.mitt) { g.drawImage(SP.ball.r, Math.round(p.x + Math.cos(w.t * .1) * 14) - 3, Math.round(p.y - 12 + Math.sin(w.t * .1) * 5) - 3); } }

function drawWorld(g) {
  const w = W, lv = w.lv, { VW, VH } = G, sx = w.shake ? Math.round((Math.random() - .5) * Math.min(6, w.shake)) : 0, sy = w.shake ? Math.round((Math.random() - .5) * Math.min(6, w.shake)) : 0; const cx = Math.round(w.cam.x) + sx, cy = Math.round(w.cam.y) + sy, th = THEMES[lv.theme];
  drawBackdrop(g, w.bd, VW, VH, cx, Math.max(0, lv.h * T - VH - cy), w.t);
  g.save(); g.translate(-cx, -cy); const vis = (c) => g.drawImage(c, cx, cy, VW, VH, cx, cy, VW, VH);
  vis(lv.back); lights(g, lv, w, cx, cy, 1); vis(lv.tiles);
  const x0 = Math.max(0, cx >> 4), x1 = Math.min(lv.w - 1, cx + VW >> 4), y0 = Math.max(0, cy >> 4), y1 = Math.min(lv.h - 1, cy + VH >> 4);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const c = lv.grid[y][x], X = x * T, Y = y * T; if (c === ' ' || c === '#') continue;
    if (c === 'G' || c === 'g') { const b = w.bumps.find(b => b.x === x && b.y === y), o = b ? -Math.round(Math.sin(b.t / 10 * Math.PI) * 6) : 0; g.drawImage(c === 'g' ? SP.used.r : SP[['gift', 'gift2', 'gift4'][(x + y) % 3]].r, X, Y + o); if (c === 'G' && (w.t + x * 9) % 120 < 8) { g.fillStyle = '#fff'; g.fillRect(X + 3 + (w.t + x * 9) % 120, Y + 2, 2, 11); } }
    else if (c === 'b') g.drawImage(SP.brick.r, X, Y);
    else if (c === 'c') { const n = w.crumble[x + ',' + y] || 0, o = n ? (n >> 1 & 1) : 0; g.fillStyle = PAL.K; g.fillRect(X, Y + o, 16, 9); g.fillStyle = '#d9f6ff'; g.fillRect(X + 1, Y + 1 + o, 14, 7); g.fillStyle = '#fff'; g.fillRect(X + 1, Y + 1 + o, 14, 2); g.fillStyle = '#7cc6ee'; g.fillRect(X + 4, Y + 3 + o, 1, 4); g.fillRect(X + 5, Y + 5 + o, 4, 1); g.fillRect(X + 10, Y + 2 + o, 1, 4); g.fillRect(X + 11, Y + 6 + o, 2, 1); }
    else if (c === '<' || c === '>') { const o = (c === '>' ? w.t >> 1 : -(w.t >> 1)); g.fillStyle = PAL.K; g.fillRect(X, Y, 16, 16); g.fillStyle = '#3f3a58'; g.fillRect(X, Y + 1, 16, 4); for (let i = 0; i < 16; i++) if ((((X + i - o) % 8) + 8) % 8 < 3) { g.fillStyle = '#ffd93f'; g.fillRect(X + i, Y + 1, 1, 4); } g.fillStyle = '#6a7090'; g.fillRect(X, Y + 6, 16, 9); g.fillStyle = '#c6cde0'; disc(g, X + 8, Y + 10, 3); g.fillStyle = PAL.K; const a = o * .2; g.fillRect(X + 7 + Math.round(Math.cos(a) * 2), Y + 9 + Math.round(Math.sin(a) * 2), 2, 2); }
  }
  lights(g, lv, w, cx, cy, 0); w.bubble = null;
  const Z = { plat: 0, torch: 0, tree: 0, exit: 0, sign: 0, cage: 0 }; for (const e of w.ents) if (e.type in Z && near(e, 60)) DRAW[e.type](g, e, w);
  if (w.santaDraw) w.santaDraw(g);
  for (const e of w.ents) if (!(e.type in Z) && near(e, 60)) DRAW[e.type](g, e, w);
  if (!w.hideP) { if (w.state === 'dead') D(g, SP.elf_fall, w.p.x, w.p.y, w.t >> 3 & 1); else drawPlayer(g, w.p, w); }
  for (const q of w.parts) { if (q.spr) { g.drawImage(SP[q.spr].r, q.x - 6 | 0, q.y - 6 | 0); continue; } g.fillStyle = q.c; g.fillRect(q.x | 0, q.y | 0, q.s, q.s); }
  if (cy + VH > lv.h * T) { g.fillStyle = '#17102e'; g.fillRect(cx, lv.h * T, VW, 80); g.fillStyle = '#2a2154'; for (let x = cx - cx % 8; x < cx + VW; x += 8) g.fillRect(x, lv.h * T + ((x >> 3) % 2 ? 6 : 14), 2, 2); }
  if (w.flood && w.flood.y < cy + VH + 10) { const y = Math.round(w.flood.y); for (let x = cx; x < cx + VW; x += 2) { const o = Math.round(Math.sin(x * .06 + w.t * .06) * 2 + Math.sin(x * .13 - w.t * .04)); g.fillStyle = '#fff3df'; g.fillRect(x, y + o - 2, 2, 4); g.fillStyle = '#c98652'; g.fillRect(x, y + o + 2, 2, 3); g.fillStyle = '#7a4229'; g.fillRect(x, y + o + 5, 2, cy + VH - y + 10); } for (let i = 0; i < 9; i++) { const x = (i * 57 + w.t * .2) % (lv.w * T); g.fillStyle = PAL.K; g.fillRect(x - 1, y - 5 + Math.sin(w.t * .05 + i) * 2 | 0, 12, 9); g.fillStyle = '#fff'; g.fillRect(x, y - 4 + Math.sin(w.t * .05 + i) * 2 | 0, 10, 7); g.fillStyle = '#ffd9e4'; g.fillRect(x, y + Math.sin(w.t * .05 + i) * 2 | 0, 10, 3); } }
  for (const f of w.floats) text(g, f.s, clamp(f.x, cx + textW(f.s) / 2 + 3, cx + VW - textW(f.s) / 2 - 3), f.y - f.t * .5, f.c, { a: 'c', ol: PAL.K });
  const hb = w.hint || w.bubble; if (hb) { const L = wrap(hb.s, 22), tw = Math.max(...L.map(textW)) + 14, hh = L.length * 10 + 10, x = clamp(hb.x - tw / 2, cx + 3, cx + VW - tw - 3), y = Math.max(cy + 20, hb.y - hh); panel(g, x, y, tw, hh, '#fffdf4', '#fffdf4'); g.fillStyle = PAL.K; g.fillRect(hb.x - 3 | 0, y + hh | 0, 6, 2); g.fillStyle = '#fffdf4'; g.fillRect(hb.x - 2 | 0, y + hh - 2 | 0, 4, 3); L.forEach((s, i) => text(g, s, x + tw / 2, y + 6 + i * 10, '#33205a', { a: 'c' })); }
  g.restore();
  snowfall(g, w.t, cx, cy, th.snow ? (lv.theme === 'boss' || lv.theme === 'fort' ? 1.6 : 1) : 0, th.dust);
  if (lv.theme === 'cave' || lv.theme === 'fort') { g.fillStyle = 'rgba(8,4,30,.16)'; g.fillRect(0, 0, VW, 10); g.fillRect(0, VH - 14, VW, 14); }
}
function lights(g, lv, w, cx, cy, back) { for (const l of lv.lights) { if (!!l[3] !== !!back || l[0] < cx - 6 || l[0] > cx + G.VW + 6 || l[1] < cy - 6 || l[1] > cy + G.VH + 6) continue; const on = ((w.t >> 5) + l[2]) % 3 > 0, c = LIGHT_C[l[2]]; if (on) { g.globalAlpha = .22; g.fillStyle = c; g.fillRect(l[0] - 2, l[1] - 1, 7, 6); g.fillRect(l[0] - 1, l[1] - 2, 5, 8); g.globalAlpha = 1; } g.fillStyle = on ? c : '#55507a'; g.fillRect(l[0], l[1], 3, 4); if (on) { g.fillStyle = '#fff'; g.fillRect(l[0], l[1], 1, 2); } } }
function snowfall(g, t, cx, cy, k, dust) { const { VW, VH } = G; if (dust) { g.fillStyle = dust; for (let i = 0; i < 22; i++) { const x = ((hash(i, 40) * 900 - cx * .7 + Math.sin(t * .01 + i) * 18) % VW + VW) % VW, y = ((hash(i, 41) * 900 - cy * .7 - t * .15) % VH + VH) % VH; g.globalAlpha = .25 + .25 * Math.sin(t * .05 + i); g.fillRect(x | 0, y | 0, 1, 1); } g.globalAlpha = 1; } if (!k) return; g.fillStyle = '#fff'; for (let i = 0; i < 80; i++) { const z = .5 + hash(i, 30) * .9, x = ((hash(i, 31) * 1600 - cx * z + Math.sin(t * .02 + i) * 12 - t * .35 * k * z) % VW + VW) % VW, y = ((hash(i, 32) * 1600 - cy * z + t * .75 * z * k) % VH + VH) % VH; const s = z > 1.15 ? 2 : 1; g.globalAlpha = z > .8 ? .95 : .6; g.fillRect(x | 0, y | 0, s, s); } g.globalAlpha = 1; }
