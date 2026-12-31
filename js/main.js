'use strict';
// ===== Сцены, ввод, интерфейс, главный цикл =====
const cv = document.getElementById('game'), ctx = cv.getContext('2d', { alpha: false });
const YEAR = (() => { const d = new Date(); return d.getFullYear() + (d.getMonth() > 2 ? 1 : 0); })();
let SAVE = { un: 0, res: {}, candy: 0, time: 0, deaths: 0, done: false, muted: false };
try { const s = JSON.parse(localStorage.getItem('ugolny-bunt') || 'null'); if (s) SAVE = { ...SAVE, ...s }; } catch (e) { }
const save = () => { try { localStorage.setItem('ugolny-bunt', JSON.stringify(SAVE)); } catch (e) { } };
const freed = () => Object.values(SAVE.res).reduce((a, r) => a + r.length, 0);
AU.setMuted(SAVE.muted);

// ---------- Экран ----------
let CW = 384, CH = 240, PANEL = 0;
function resize() {
  const dpr = window.devicePixelRatio || 1, dw = Math.max(200, innerWidth * dpr), dh = Math.max(200, innerHeight * dpr), port = dh > dw * 1.1;
  let s = port ? Math.min(dw / 216, dh / 380) : Math.min(dw / 340, dh / 216); s = s >= 2 ? Math.floor(s) : Math.max(.8, s);
  CW = Math.min(480, Math.floor(dw / s)); CH = Math.min(port ? 520 : 300, Math.floor(dh / s)); cv.width = CW; cv.height = CH; ctx.imageSmoothingEnabled = false;
  cv.style.width = CW * s / dpr + 'px'; cv.style.height = CH * s / dpr + 'px'; PANEL = G.touch && port ? 118 : 0; G.panel = PANEL; G.VW = CW; G.VH = CH - PANEL; if (W) camera(true);
}
addEventListener('resize', resize);

// ---------- Ввод ----------
const K = {}, KEYMAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j', KeyZ: 'j', KeyC: 'j', KeyX: 'f', KeyF: 'f', KeyJ: 'f', KeyK: 'j', ShiftLeft: 'f', ShiftRight: 'f' };
const pressed = new Set(); let I = {}, PV = {}, clicks = [], ui = [], ptr = new Map(), tb = [];
addEventListener('keydown', e => { AU.init(); const k = KEYMAP[e.code]; if (k || ['Enter', 'Escape', 'KeyP', 'KeyM', 'KeyR'].includes(e.code)) { if (!e.ctrlKey && !e.metaKey) e.preventDefault(); } if (k) K[k] = true; if (!e.repeat) pressed.add(e.code); });
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) K[k] = false; });
addEventListener('blur', () => { for (const k in K) K[k] = false; ptr.clear(); if (scene === 'play' && !paused && W && W.state === 'play' && !G.test) paused = true; });
const toC = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * CW, (e.clientY - r.top) / r.height * CH]; };
cv.addEventListener('pointerdown', e => { AU.init(); e.preventDefault(); if (e.pointerType === 'touch' && !G.touch) { G.touch = true; resize(); } const p = toC(e); ptr.set(e.pointerId, p); clicks.push(p); });
addEventListener('pointermove', e => { if (ptr.has(e.pointerId)) ptr.set(e.pointerId, toC(e)); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => ptr.delete(e.pointerId));
cv.addEventListener('contextmenu', e => e.preventDefault());
if (matchMedia('(pointer: coarse)').matches) G.touch = true;

function readInput() {
  const i = { l: K.l, r: K.r, u: K.u, d: K.d, j: K.j, f: K.f };
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; let st = false;
  if (gp) { const b = n => gp.buttons[n] && gp.buttons[n].pressed; i.l ||= gp.axes[0] < -.4 || b(14); i.r ||= gp.axes[0] > .4 || b(15); i.u ||= gp.axes[1] < -.6 || b(12); i.d ||= gp.axes[1] > .6 || b(13); i.j ||= b(0) || b(1); i.f ||= b(2) || b(3) || b(7); st = b(9); }
  if (G.touch && scene === 'play' && !paused) for (const [x, y] of ptr.values()) for (const t of tb) { if (Math.hypot(x - t.x, y - t.y) < t.r + 7) { if (t.k === 'pad') { const dx = x - t.x, dy = y - t.y; if (dx < -7) i.l = true; if (dx > 7) i.r = true; if (dy < -13 && Math.abs(dy) > Math.abs(dx) * .7) i.u = true; if (dy > 13 && Math.abs(dy) > Math.abs(dx) * .7) i.d = true; } else i[t.k] = true; } }
  i.start = st; const e = {}; for (const k in i) e[k] = i[k] && !PV[k]; PV = { ...i }; I = i; return e;
}
const was = c => pressed.has(c);

// ---------- Сцены ----------
let scene = 'title', sc = { t: 0 }, paused = false, sel = 0, fade = 0, fadeCb = null, lvIdx = 0, bdTitle = null;
function go(cb) { if (fadeCb) return; fadeCb = cb; fade = 1; }
function setScene(s, o = {}) { scene = s; sc = { t: 0, ...o }; paused = false; if (s === 'title') { bdTitle = buildBackdrop('tree'); AU.play('yolka'); } if (s === 'map') { sel = clamp(sel, 0, Math.min(SAVE.un, 5)); bdTitle = buildBackdrop('tree'); AU.play('yolka'); } if (s === 'end') AU.play('wish'); if (s === 'intro') AU.play('bells'); }
function startLevel(n) {
  lvIdx = n; const L = LEVELS[n]; scene = 'play'; sc = { t: 0 }; paused = false; startWorld(L.make()); W.name = L.name; G.friends = freed(); const had = SAVE.res[n] || [];
  W.ents.forEach(e => { if (e.type === 'cage' && had.includes(e.id)) { e.open = true; W.free.push(e.id); } });
  if (L.boss) setupBoss(); AU.play(null); AU.play(L.song, L.fast || 1.0001);
  W.onWin = () => { SAVE.res[n] = [...new Set([...had, ...W.free])]; SAVE.candy += W.candy; SAVE.time += Math.round(W.time / 60); SAVE.deaths += W.deaths; SAVE.un = Math.max(SAVE.un, Math.min(5, n + 1)); if (L.boss) SAVE.done = true; save(); };
  W.onFree = () => { SAVE.res[n] = [...new Set([...(SAVE.res[n] || []), ...W.free])]; save(); };
}
function setupBoss() {
  startBoss(); const w = W; w.freeze = false; let cy = 94, open = 0;
  w.santaDraw = g => {
    const cx = w.lv.w * T / 2 + (w.state === 'win' ? 0 : Math.sin(w.t * .02) * 4), fl = (w.lv.h - 2) * T; if (w.state === 'win' && w.st > 130) { cy = Math.min(fl, cy + 1.3); if (cy >= fl && !open) { open = w.st; AU.fx('free'); puff(cx, fl - 20, 40, CONF, 3); } }
    if (!open) { g.fillStyle = PAL.K; g.fillRect(cx - 1 | 0, -200, 3, cy + 158 | 0); g.fillStyle = PAL.l; for (let y = -200; y < cy - 44; y += 5) g.fillRect(cx | 0, y | 0, 1, 3); }
    const x = cx | 0, y = cy | 0, jump = open ? Math.abs(Math.sin((w.st - open) * .12)) * 6 : 0; g.fillStyle = PAL.K; g.fillRect(x - 21, y - 5, 42, 6); g.fillStyle = PAL.x; g.fillRect(x - 20, y - 4, 40, 4); D(g, SP.santa, x, y - 4 - jump, w.p.x < cx);
    if (!open) { g.fillStyle = PAL.K; g.fillRect(x - 21, y - 44, 42, 7); g.fillStyle = PAL.x; g.fillRect(x - 20, y - 43, 40, 5); g.fillStyle = PAL.l; g.fillRect(x - 20, y - 43, 40, 1); for (let i = 0; i < 6; i++) { g.fillStyle = PAL.K; g.fillRect(x - 21 + i * 8, y - 38, 3, 34); g.fillStyle = PAL.l; g.fillRect(x - 20 + i * 8, y - 38, 1, 34); } if (w.state === 'play' && w.t % 420 < 130) w.bubble = { x, y: y + 34, s: ['ДЕРЖИСЬ, МАЛЫШ!', 'БЕЙ ПО ШАПКЕ ИЛИ КИДАЙ В РОТ!', 'ОН РАЗГОНИТСЯ И ЗАСТРЯНЕТ!'][Math.floor(w.t / 420) % 3] }; }
    if (open && w.st - open > 170 && !w.fin) { w.fin = 1; go(() => setScene('end')); }
  };
}

const INTRO = [
  { bg: 'village', s: 'КАЖДЫЙ НОВЫЙ ГОД ПОСЛУШНЫМ ДЕТЯМ — ПОДАРКИ, А ВРЕДНЫМ — МЕШОЧЕК УГЛЯ. И ТАК ГОД ЗА ГОДОМ.', d(g, x, y, t) { for (let i = -14; i <= 14; i++) { const X = x + i * 12, Y = y - 104 + Math.abs(((i + 14) % 7) - 3.5) * -3; g.fillStyle = '#1f7d49'; g.fillRect(X, Y | 0, 12, 3); g.fillStyle = LIGHT_C[(i + 14 + (t >> 4)) % 5]; g.fillRect(X + 4, Y + 3 | 0, 3, 4); }
    for (const o of [-112, 88]) { g.fillStyle = PAL.K; g.fillRect(x + o - 1, y - 81, 28, 36); g.fillStyle = '#fff'; g.fillRect(x + o, y - 80, 26, 34); g.fillStyle = '#2b2f7a'; g.fillRect(x + o + 2, y - 78, 22, 28); g.fillStyle = '#fff'; g.fillRect(x + o + 12, y - 78, 2, 28); g.fillRect(x + o + 2, y - 65, 22, 2); for (let i = 0; i < 9; i++) g.fillRect(x + o + 3 + (i * 7) % 20, y - 77 + (i * 11 + t * .4) % 26 | 0, 1, 1); }
    g.drawImage(decorSp.pine, x - 142, y - 57); g.drawImage(SP.star.r, x - 129, y - 67); g.drawImage(decorSp.gifts, x + 112, y - 25); g.drawImage(decorSp.fireplace, x - 24, y - 43); for (const [o, s] of [[-66, 'kid0'], [-44, 'thr0'], [48, 'kid0'], [70, 'thr0']]) { D(g, SP[s], x + o, y, o > 0); D(g, SP.lump, x + o + (o > 0 ? -9 : 9), y); } }, room: 1 },
  { bg: 'fort', s: '«ХВАТИТ С НАС УГЛЯ!» — РЕШИЛИ ВРЕДНЫЕ ДЕТИ. ОНИ СОБРАЛИ БАНДУ И ПОХИТИЛИ САНТУ, НАШЕГО ДЕДА МОРОЗА!', d(g, x, y, t) { const o = (t * .5) % 40 - 20, X = x + o; D(g, SP.santa, X, y - 8); g.fillStyle = PAL.K; g.fillRect(X - 13 | 0, y - 24, 26, 2); g.fillRect(X - 13 | 0, y - 17, 26, 2); g.fillStyle = PAL.Y; g.fillRect(X - 12 | 0, y - 23, 24, 1); D(g, SP.sled, X - 10, y); D(g, SP.sled, X + 10, y); g.fillStyle = PAL.o; g.fillRect(X + 20 | 0, y - 8, 26, 1); D(g, SP['kid' + (t >> 3 & 1)], X + 48, y); D(g, SP['kid' + (t + 6 >> 3 & 1)], X + 66, y); D(g, SP.thr2, X - 34, y); D(g, SP.bkid, X - 60, y - 14 + Math.sin(t * .06) * 4); D(g, SP.balloon, X - 60, y - 38 + Math.sin(t * .06) * 4); } },
  { bg: 'boss', s: 'ЭЛЬФОВ И СНЕГОВИКОВ РАССАДИЛИ ПО КЛЕТКАМ, А НА ГОРЕ ВЫРОСЛА УГОЛЬНАЯ КРЕПОСТЬ.', d(g, x, y, t) { for (const [o, s] of [[-60, 'elf_blue'], [-20, 'snowman'], [20, 'elf_pink'], [60, 'snowman']]) { D(g, SP[s], x + o + ((t >> 4) % 4 === 0 ? 1 : 0), y - 4); D(g, SP.cage, x + o, y); } D(g, SP.coal0, x - 86, y - (t % 40 < 20 ? 4 : 0)); D(g, SP.coal0, x + 88, y - (t % 40 > 20 ? 4 : 0), 1); } },
  { bg: 'tree', s: 'НА СВОБОДЕ ОСТАЛСЯ ТОЛЬКО ТЫ — САМЫЙ МЛАДШИЙ ПОМОЩНИК. ОСВОБОДИ ДРУЗЕЙ, ЗАБЕРИСЬ НАВЕРХ И ВЕРНИ ПРАЗДНИК!', d(g, x, y, t) { glow(g, x, y - 12, 34, '#ffd93f', .12); D(g, SP[t % 70 < 40 ? 'elf_idle' : 'elf_jump'], x, y - (t % 70 < 40 ? 0 : Math.sin((t % 70 - 40) / 30 * Math.PI) * 18)); g.drawImage(decorSp.pine, x - 80, y - 57); g.drawImage(decorSp.pine, x + 44, y - 57); } }
];
const ENDING = [
  { bg: 'boss', s: 'ЩЕЛКУН-3000 РАЗВАЛИЛСЯ НА ВИНТИКИ, А ГЛАВАРЬ ВДРУГ РАСПЛАКАЛСЯ: «МЫ ПРОСТО УСТАЛИ ПОЛУЧАТЬ УГОЛЬ…»', d(g, x, y, t) { D(g, SP.boss_kid_cry, x + 4, y); D(g, SP.santa, x + 50, y, 1); D(g, SP.elf_idle, x - 44, y); D(g, SP.kid0, x + 90, y, 1); D(g, SP.thr0, x - 74, y); if (t % 12 === 0) sc.tears = (sc.tears || 0) + 1; for (let i = 0; i < 4; i++) { const k = (t + i * 12) % 48; g.fillStyle = PAL.c; g.fillRect(x + 4 + (i % 2 ? 1 : -1) * (6 + k * .2) | 0, y - 12 + k * k * .006 | 0, 2, 2); } } },
  { bg: 'village', s: 'ДЕД МОРОЗ УЛЫБНУЛСЯ: «ЗНАЧИТ, НАЧНЁМ СНАЧАЛА. СТАТЬ ДОБРЕЕ МОЖНО В ЛЮБОЙ ДЕНЬ. ДАЖЕ СЕГОДНЯ».', d(g, x, y, t) { D(g, SP.santa, x, y); for (const [o, s, q] of [[-34, 'kid_happy', 'gift'], [34, 'kid_happy2', 'gift2'], [-60, 'kid_happy2', 'gift4'], [60, 'kid_happy', 'gift3']]) { const h = Math.abs(Math.sin(t * .1 + o)) * 6; D(g, SP[s], x + o, y - h, o > 0); D(g, SP[q], x + o, y - h - 19); } } },
  { bg: 'tree', s: 'В ЭТУ НОЧЬ ПОДАРКИ ПОЛУЧИЛИ ВСЕ. А УГОЛЬ ПРИГОДИЛСЯ СНЕГОВИКАМ — НА ПУГОВИЦЫ.', d(g, x, y, t) { g.drawImage(decorSp.pine, x - 20, y - 57); D(g, SP.star, x, y - 54); for (const [o, s] of [[-32, 'snowman_up'], [34, 'elf_idle'], [-54, 'kid_happy'], [56, 'santa'], [-78, 'elf_pink_up'], [84, 'kid_happy2'], [-100, 'elf_blue_up'], [106, 'snowman']]) D(g, SP[s], x + o, y - Math.abs(Math.sin(t * .1 + o * 3)) * 5, o > 0 && !s.startsWith('snow')); } },
  { final: 1, bg: 'boss' }
];
function drawPanelScene(list, next) {
  const P = list[sc.i || 0], n = sc.i || 0; if (!sc.bd || sc.bdn !== n) { sc.bd = buildBackdrop(P.bg); sc.bdn = n; sc.k = 0; sc.st = 0; } sc.st++; const g = ctx, H = CH, W2 = CW, fy = Math.round(Math.min(H - 84, H * .62));
  drawBackdrop(g, sc.bd, W2, P.final ? H : fy + 10, sc.t * .2, 0, sc.t); if (P.final) return drawFinal(g, next);
  if (P.room) { room(g, [0, 0, Math.ceil(CW / 16), Math.ceil(CH / 16)], Math.ceil(CH / 16), 'village'); g.drawImage(decorSp.wreath, (CW >> 1) - 11, fy - 70); }
  g.fillStyle = P.room ? '#5b2b20' : '#fff'; g.fillRect(0, fy, W2, H); g.fillStyle = PAL.K; g.fillRect(0, fy - 1, W2, 1); g.fillStyle = P.room ? '#7a3f2a' : '#cfe3ff'; g.fillRect(0, fy + 4, W2, 2); P.d(g, W2 >> 1, fy, sc.st); if (!P.room) snowfall(g, sc.t, 0, 0, 1);
  const w = Math.min(W2 - 12, 330), L = wrap(P.s, Math.floor((w - 20) / 6)), bh = Math.max(56, L.length * 11 + 22), x = (W2 - w) >> 1, y = Math.max(fy + 12, H - bh - 8); panel(g, x, y, w, bh); const full = L.join('').length; if (sc.k < full) { sc.k += .7; if (sc.st % 5 === 0) AU.fx('type'); }
  let left = Math.floor(sc.k); L.forEach((s, i) => { if (left > 0) text(g, s.slice(0, left), x + 10, y + 9 + i * 11, '#fff'); left -= s.length; }); if (sc.k >= full && sc.t % 40 < 26) text(g, '→', x + w - 14, y + bh - 14, PAL.y); text(g, G.touch ? 'ПРОПУСТИТЬ' : 'ESC — ПРОПУСТИТЬ', W2 - 6, 6, '#ffffff', { a: 'r', ol: PAL.K }); ui.push({ x: W2 - 110, y: 0, w: 110, h: 18, f: next });
  if (sc.press) { if (sc.k < full) sc.k = full; else { AU.fx('ui'); if (n + 1 >= list.length) next(); else { sc.i = n + 1; } } } if (was('Escape')) next();
}
function drawFinal(g, next) {
  const t = sc.st, cx = CW >> 1; if (t % 38 === 1) { sc.fw = sc.fw || []; AU.fx('fw'); const x = 30 + Math.random() * (CW - 60), y = 24 + Math.random() * CH * .4, c = CONF[Math.random() * 5 | 0]; for (let i = 0; i < 36; i++) { const a = i / 36 * 6.28, v = 1 + (i % 3) * .5; sc.fw.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 46, c: i % 4 ? c : '#fff' }); } }
  for (const q of sc.fw || []) { q.x += q.vx; q.y += q.vy; q.vy += .025; q.vx *= .98; q.l--; g.fillStyle = q.c; g.fillRect(q.x | 0, q.y | 0, q.l > 16 ? 2 : 1, q.l > 16 ? 2 : 1); } sc.fw = (sc.fw || []).filter(q => q.l > 0);
  const big = CW > 300 ? 2 : 1; text(g, 'С НОВЫМ', cx, 26, '#fff', { a: 'c', ol: PAL.R, s: big + 1 }); text(g, YEAR + ' ГОДОМ!', cx, 26 + (big + 1) * 10, PAL.y, { a: 'c', ol: PAL.R, s: big + 1 });
  const fy = CH - 34; g.fillStyle = '#fff'; g.fillRect(0, fy, CW, 40); g.fillStyle = '#cfe3ff'; g.fillRect(0, fy + 5, CW, 2); for (const [o, s] of [[0, 'santa'], [-26, 'elf_idle'], [28, 'boss_kid'], [-50, 'snowman_up'], [52, 'elf_pink_up'], [-74, 'kid_happy'], [76, 'snowman'], [-98, 'elf_blue_up'], [100, 'kid_happy2']]) D(g, SP[s], cx + o, fy + 2 - Math.abs(Math.sin(t * .09 + o)) * 5, o > 0);
  const f = freed(), yy = Math.max(34 + (big + 1) * 20, CH * .42 | 0), L = [`СПАСЕНО ДРУЗЕЙ: ${f}/15`, `КОНФЕТ СОБРАНО: ${SAVE.candy}`, `ВРЕМЯ: ${Math.floor(SAVE.time / 60)}:${String(SAVE.time % 60).padStart(2, '0')}   ПАДЕНИЙ: ${SAVE.deaths}`, f >= 15 ? 'ВСЕ ДОМА! ТЫ — ГЕРОЙ НОВОГО ГОДА!' : 'КТО-ТО ЕЩЁ СИДИТ В КЛЕТКЕ. ВЕРНЁШЬСЯ?']; L.forEach((s, i) => text(g, s, cx, yy + i * 12, i === 3 ? PAL.y : '#fff', { a: 'c', ol: PAL.K })); snowfall(g, sc.t, 0, 0, 1); if (t > 60) button(g, 'К ЁЛКЕ', cx, yy + 54, true, next); if (t > 60 && sc.press) next(); }

function button(g, s, x, y, on, f) { const w = textW(s) + 24, h = 19; x = Math.round(x - w / 2); y |= 0; g.fillStyle = PAL.K; g.fillRect(x + 1, y, w - 2, h + 2); g.fillRect(x, y + 1, w, h); g.fillStyle = on ? PAL.r : '#3a2f6e'; g.fillRect(x + 1, y + 1, w - 2, h - 1); g.fillStyle = on ? PAL.R : '#2a2154'; g.fillRect(x + 1, y + h - 3, w - 2, 3); g.fillStyle = '#fff'; g.fillRect(x + 2, y, w - 4, 3); for (let i = 4; i < w - 6; i += 9) g.fillRect(x + i, y + 3, 4, 1); text(g, s, x + w / 2, y + 7, '#fff', { a: 'c', sh: on ? PAL.R : PAL.K }); if (on && sc.t % 40 < 28) g.drawImage(SP.candy0.r, x - 16, y + 4); ui.push({ x, y, w, h: h + 2, f }); }
function logo(g, cx, y) {
  const L = ['УГОЛЬНЫЙ', 'БУНТ'], big = CW > 300 ? 5 : 4; L.forEach((s, li) => { const k = li ? big + 1 : big, w = (s.length * 6 - 1) * k, x0 = Math.round(cx - w / 2), y0 = y + li * (big * 9); for (const pass of [0, 1, 2]) for (let i = 0; i < s.length; i++) { const d = GL[s[i]], bob = Math.round(Math.sin(sc.t * .04 + i * .6 + li) * 1.4); for (let r = 0; r < 7; r++) { const v = parseInt(d[r], 32); for (let c = 0; c < 5; c++) if (v >> (4 - c) & 1) { const X = x0 + (i * 6 + c) * k, Y = y0 + r * k + bob; if (pass === 0) { g.fillStyle = PAL.K; g.fillRect(X - 3, Y - 4, k + 6, k + 9); } else if (pass === 1) { g.fillStyle = li ? PAL.R : '#14102a'; g.fillRect(X, Y + 2, k, k); g.fillStyle = li ? (r < 3 ? '#ff6a5e' : PAL.r) : (r < 3 ? '#6a6488' : '#47405f'); g.fillRect(X, Y, k, k); } else { const up = r && (parseInt(d[r - 1], 32) >> (4 - c) & 1); if (!up) { g.fillStyle = '#fff'; g.fillRect(X, Y - 2, k, 4); g.fillRect(X + (hash(i * 7 + c, r) * (k - 2) | 0), Y + 2, 2, 1 + (hash(c, i + r) * 3 | 0)); g.fillStyle = '#cfe3ff'; g.fillRect(X, Y + 1, k, 1); } else if (li === 0 && hash(i * 5 + c, r * 3) > .82) { g.fillStyle = sc.t + i * 13 >> 4 & 1 ? PAL.e : PAL.y; g.fillRect(X + 1, Y + 1, 2, 2); } } } } } }); }
function titleScene() {
  const g = ctx, cx = CW >> 1, f = CH - 30; drawBackdrop(g, bdTitle, CW, CH, sc.t * .25, 0, sc.t); const sx = CW + 60 - (sc.t * .8) % (CW + 500), sy = 38 + Math.sin(sc.t * .03) * 6;
  D(g, SP.sled, sx, sy + 4, 1); D(g, SP.thr2, sx - 2, sy - 1, 1); D(g, SP.gift, sx + 10, sy - 2); g.fillStyle = '#fff'; g.fillRect(0, f, CW, 40); g.fillStyle = PAL.K; g.fillRect(0, f - 1, CW, 1); g.fillStyle = '#cfe3ff'; g.fillRect(0, f + 5, CW, 2);
  const wide = CW > 300; g.drawImage(decorSp.pine, 8, f - 56); g.drawImage(decorSp.pine, CW - 48, f - 56); if (wide) { g.drawImage(decorSp.lamp, 58, f - 43); g.drawImage(decorSp.gifts, CW - 88, f - 25); D(g, SP.snowman, 88, f + 2); } D(g, SP.tree1, cx + (wide ? 92 : 62), f + 1); D(g, SP['elf_' + (sc.t % 140 > 110 ? 'jump' : 'idle')], cx - (wide ? 96 : 62), f + 1 - (sc.t % 140 > 110 ? Math.sin((sc.t % 140 - 110) / 30 * Math.PI) * 14 : 0));
  logo(g, cx, CH > 300 ? 60 : 24); const y = Math.max((CH > 300 ? 60 : 24) + (wide ? 104 : 86), CH * .52 | 0); text(g, 'НОВОГОДНИЙ ПЛАТФОРМЕР', cx, y - 9, PAL.y, { a: 'c', ol: PAL.K }); snowfall(g, sc.t, sc.t * .2, 0, 1);
  const cont = SAVE.un > 0 || freed() > 0 || SAVE.done, items = cont ? [['ПРОДОЛЖИТЬ', () => go(() => setScene('map'))], ['НОВАЯ ИГРА', () => { if (sc.sure) { SAVE = { ...SAVE, un: 0, res: {}, candy: 0, time: 0, deaths: 0, done: false }; save(); sel = 0; go(() => setScene('intro')); } else sc.sure = 1; }]] : [['ИГРАТЬ', () => go(() => setScene('intro'))]]; items.push([AU.muted ? 'ЗВУК: ВЫКЛ' : 'ЗВУК: ВКЛ', toggleMute]);
  sc.m = ((sc.m || 0) + (sc.dn ? 1 : 0) - (sc.up ? 1 : 0) + items.length) % items.length; if (sc.dn || sc.up) { AU.fx('ui'); sc.sure = 0; } items.forEach(([s, fn], i) => button(g, sc.sure && i === 1 ? 'СТЕРЕТЬ ПРОГРЕСС?' : s, cx, y + 4 + i * 24, sc.m === i, () => { sc.m = i; AU.fx('ui'); fn(); }));
  if (sc.go) { AU.fx('ui'); items[sc.m][1](); } text(g, G.touch ? 'КАСАЙСЯ КНОПОК' : '← → ↑ ↓ ИДТИ   ПРОБЕЛ ПРЫЖОК   X СНЕЖОК', cx, CH - 14, '#3a2f6e', { a: 'c' }); }
function toggleMute() { SAVE.muted = AU.toggle(); save(); }
const NODES = [[-34, .90], [30, .755], [-26, .61], [22, .47], [-15, .335], [0, .15]];
function mapScene() {
  const g = ctx, cx = CW >> 1; drawBackdrop(g, bdTitle, CW, CH, 60 + sc.t * .1, 20, sc.t); const base = CH - 48, top = 22, h = base - top; g.fillStyle = '#fff'; g.fillRect(0, base - 6, CW, 80); g.fillStyle = '#cfe3ff'; g.fillRect(0, base - 1, CW, 2); if (!sc.tree) { const c = mk(220, h + 20); pine(c.g, 110, h + 10, h, '#2a9058', '#17664b', '#ffffff', '#cfe3ff'); const o = mk(220, h + 20), s = mk(220, h + 20); s.g.drawImage(c, 0, 0); s.g.globalCompositeOperation = 'source-in'; s.g.fillStyle = PAL.K; s.g.fillRect(0, 0, 220, h + 20); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) o.g.drawImage(s, a, b); o.g.drawImage(c, 0, 0); sc.tree = o; }
  g.fillStyle = PAL.K; g.fillRect(cx - 8, base - 12, 16, 12); g.fillStyle = PAL.o; g.fillRect(cx - 7, base - 12, 14, 11); g.drawImage(sc.tree, cx - 110, top - 14 - 5); const P = NODES.map(([x, y]) => [cx + x * (h > 170 ? 1.2 : 1) | 0, top + h * y - 6 | 0]);
  for (let i = 0; i < 5; i++) for (let k = 1; k < 7; k++) { const x = lerp(P[i][0], P[i + 1][0], k / 7), y = lerp(P[i][1], P[i + 1][1], k / 7) + Math.sin(k / 7 * Math.PI) * 5; g.fillStyle = i < SAVE.un ? LIGHT_C[(k + (sc.t >> 4)) % 5] : '#5a5f7a'; g.fillRect(x | 0, y | 0, 3, 3); }
  P.forEach(([x, y], i) => { const open = i <= SAVE.un, on = i === sel; if (i === 5) { if (open) glow(g, x, y, 22 + Math.sin(sc.t * .08) * 2, PAL.y, .14); g.globalAlpha = 1; if (!open) g.filter = 'grayscale(1)'; g.drawImage(SP.star.r, x - 14, y - 14, 28, 28); g.filter = 'none'; } else { if (!open) g.filter = 'grayscale(1)'; D(g, i % 2 ? SP.bauble2 : SP.bauble, x, y + 9); g.filter = 'none'; if (open) text(g, i + 1, x, y - 2, '#fff', { a: 'c', ol: PAL.K }); } if (on) D(g, SP['elf_' + (sc.t >> 4 & 1 ? 'idle' : 'run1')], x, y - (i === 5 ? 12 : 5)); ui.push({ x: x - 16, y: y - 16, w: 32, h: 32, f: () => { if (!open) return; if (sel === i) { AU.fx('ui'); go(() => startLevel(i)); } else { sel = i; AU.fx('ui'); } } }); });
  snowfall(g, sc.t, 0, 0, 1); const res = SAVE.res[sel] || [], w = Math.min(CW - 8, 300); panel(g, cx - w / 2, CH - 42, w, 38); text(g, LEVELS[sel].name, cx - w / 2 + 10, CH - 34, PAL.y); if (sel < 5) for (let k = 0; k < 3; k++) { const on = k < res.length, s = SP.snowman; g.globalAlpha = on ? 1 : .3; g.drawImage(s.r, 0, 0, 16, 13, cx - w / 2 + 10 + k * 17 | 0, CH - 22, 16, 13); g.globalAlpha = 1; } else text(g, `С ТОБОЙ ДРУЗЕЙ: ${freed()}`, cx - w / 2 + 10, CH - 19, '#fff');
  button(g, 'ВПЕРЁД!', cx + w / 2 - 44, CH - 33, true, () => { AU.fx('ui'); go(() => startLevel(sel)); }); text(g, '← МЕНЮ', 6, 6, '#fff', { ol: PAL.K }); ui.push({ x: 0, y: 0, w: 60, h: 20, f: () => go(() => setScene('title')) }); text(g, `СПАСЕНО ${freed()}/15`, CW - 6, 6, '#fff', { a: 'r', ol: PAL.K });
  const mv = (sc.up || sc.rt ? 1 : 0) - (sc.dn || sc.lt ? 1 : 0); if (mv) { const n = clamp(sel + mv, 0, SAVE.un); if (n !== sel) { sel = n; AU.fx('ui'); } } if (sc.go) { AU.fx('ui'); go(() => startLevel(sel)); } if (was('Escape')) go(() => setScene('title')); }

function hud(g) {
  const w = W, p = w.p, n = w.lv.w; g.fillStyle = '#17102e'; g.fillRect(0, 0, CW, 17); g.fillStyle = '#fff'; g.fillRect(0, 17, CW, 1); g.fillStyle = PAL.K; g.fillRect(0, 18, CW, 1); for (let i = 0; i < MAXHP; i++) g.drawImage((i < p.hp ? SP.heart : SP.heart0).r, 5 + i * 11, 4); g.drawImage(SP.candy0.r, 66, 3); text(g, String(w.candy).padStart(3, '0'), 81, 5, PAL.y);
  if (!w.boss) { w.cages.forEach((c, i) => { const s = c.who === 'snowman' ? SP.snowman : SP['elf_' + c.who]; g.globalAlpha = c.open ? 1 : .28; g.drawImage(s.r, 0, c.who === 'snowman' ? 1 : 1, 16, 13, 106 + i * 18, 2, 16, 13); g.globalAlpha = 1; }); if (CW > 330) text(g, w.name, CW - 44, 5, '#fff', { a: 'r' }); const f = clamp(1 - p.y / (w.lv.h * T), 0, 1), y0 = 26, h = G.VH - 60; g.fillStyle = PAL.K; g.fillRect(4, y0, 5, h); g.fillStyle = '#fff'; g.fillRect(5, y0 + 1, 3, h - 2); if (w.flood && w.flood.on) { const k = clamp(1 - w.flood.y / (w.lv.h * T), 0, 1) * h | 0; g.fillStyle = PAL.o; g.fillRect(5, y0 + h - 1 - k, 3, k); } g.fillStyle = PAL.r; g.fillRect(2, y0 + h - f * h - 3 | 0, 9, 5); g.fillStyle = PAL.y; g.fillRect(4, y0 - 3, 5, 4); }
  const pb = (x, d, f) => { g.fillStyle = '#3a2f6e'; g.fillRect(x, 1, 16, 15); d(x); ui.push({ x: x - 2, y: 0, w: 20, h: 22, f }); }; pb(CW - 18, x => { g.fillStyle = '#fff'; g.fillRect(x + 4, 4, 3, 9); g.fillRect(x + 9, 4, 3, 9); }, () => { paused = !paused; }); pb(CW - 37, x => { g.fillStyle = '#fff'; g.fillRect(x + 3, 6, 3, 5); g.fillRect(x + 6, 4, 2, 9); if (AU.muted) { g.fillStyle = PAL.r; for (let i = 0; i < 5; i++) { g.fillRect(x + 9 + i, 6 + i, 1, 1); g.fillRect(x + 13 - i, 6 + i, 1, 1); } } else { g.fillRect(x + 10, 6, 1, 5); g.fillRect(x + 12, 4, 1, 9); } }, toggleMute);
  if (w.boss && w.boss.hp > 0) { const b = w.boss, bw = Math.min(180, CW - 80), x = (CW - bw) >> 1, y = G.VH - 14; g.fillStyle = PAL.K; g.fillRect(x - 1, y, bw + 2, 9); g.fillStyle = '#4a2038'; g.fillRect(x, y + 1, bw, 7); g.fillStyle = PAL.r; g.fillRect(x, y + 1, bw * Math.max(0, b.hp) / 12, 7); g.fillStyle = '#ff8b86'; g.fillRect(x, y + 1, bw * Math.max(0, b.hp) / 12, 2); for (let i = 1; i < 3; i++) { g.fillStyle = PAL.K; g.fillRect(x + bw * i / 3, y, 1, 9); } text(g, 'ЩЕЛКУН-3000', CW >> 1, y - 10, '#fff', { a: 'c', ol: PAL.K }); }
  if (w.msg) text(g, w.msg.s, CW >> 1, 34, PAL.y, { a: 'c', ol: PAL.R });
}
function touchUI(g) {
  tb = []; if (!G.touch) return; const y0 = PANEL ? G.VH : 0; if (PANEL) { g.fillStyle = '#a31a3e'; g.fillRect(0, y0, CW, PANEL); for (let y = 0; y < PANEL; y += 4) for (let x = 0; x < CW; x += 4) { const v = (x >> 2) % 12, u = (y >> 2) % 14, d = Math.abs(v - 6) + Math.abs(u - 7); g.fillStyle = d === 5 || d === 2 ? '#fff' : d === 0 ? PAL.y : u === 0 ? PAL.g : (x + y >> 2) % 2 ? '#b3203f' : '#a31a3e'; g.fillRect(x + 1, y0 + y, 2, 3); g.fillRect(x, y0 + y + 1, 4, 1); } g.fillStyle = '#fff'; g.fillRect(0, y0, CW, 4); g.fillStyle = PAL.K; g.fillRect(0, y0 + 4, CW, 1); }
  const by = CH - (PANEL ? 52 : 44), S = (x, y, r, k, l, c) => { tb.push({ x, y, r, k }); g.globalAlpha = PANEL ? 1 : .55; g.fillStyle = PAL.K; disc(g, x, y, r + 1); g.fillStyle = I[k] ? '#fff' : c; disc(g, x, y, r); g.globalAlpha = PANEL ? 1 : .8; if (l) text(g, l, x + 1, y - 7, I[k] ? PAL.K : '#fff', { a: 'c', s: 2 }); g.globalAlpha = 1; };
  S(50, by, 36, 'pad', '', '#2a2154'); g.globalAlpha = PANEL ? 1 : .75; for (const [k, t, dx, dy] of [['l', '←', -23, 0], ['r', '→', 23, 0], ['u', '↑', 0, -23], ['d', '↓', 0, 23]]) { g.fillStyle = I[k] ? PAL.r : '#5a4aa6'; g.fillRect(50 + dx - 9, by + dy - 9, 18, 18); text(g, t, 51 + dx, by + dy - 3, '#fff', { a: 'c' }); } g.globalAlpha = 1; S(CW - 28, by + 8, 22, 'j', 'А', PAL.r); S(CW - 74, by + 18 - (PANEL ? 30 : 0), 18, 'f', 'Б', PAL.C); }

function playScene(edge) {
  const g = ctx, w = W; if (was('Escape') || was('KeyP') || edge.start) { if (w.state === 'play') { paused = !paused; AU.fx('ui'); } }
  if (!paused) { update({ ...I, f: I.f }); }
  g.save(); g.beginPath(); g.rect(0, 0, CW, G.VH); g.clip(); drawWorld(g); g.restore(); hud(g); touchUI(g); sc.lt0 = 0;
  if (sc.t < 110 && !paused) { const k = Math.min(1, sc.t / 14, (110 - sc.t) / 14), y = G.VH * .36 | 0; g.globalAlpha = k; g.fillStyle = '#17102e'; g.fillRect(0, y - 14, CW, 42); g.fillStyle = PAL.r; g.fillRect(0, y - 14, CW, 2); g.fillRect(0, y + 26, CW, 2); text(g, lvIdx < 5 ? 'УРОВЕНЬ ' + (lvIdx + 1) : 'ФИНАЛ', CW >> 1, y - 7, PAL.y, { a: 'c' }); text(g, w.name, CW >> 1, y + 6, '#fff', { a: 'c', s: textW(w.name) * 2 < CW - 10 ? 2 : 1 }); g.globalAlpha = 1; }
  if (paused) { g.fillStyle = 'rgba(15,8,40,.72)'; g.fillRect(0, 0, CW, CH); const cx = CW >> 1, y = CH * .28 | 0; text(g, 'ПАУЗА', cx, y - 8, '#fff', { a: 'c', s: 3, ol: PAL.R }); const it = [['ДАЛЬШЕ', () => paused = false], ['С ЁЛОЧКИ', () => { paused = false; w.p.hp = 0; w.state = 'dead'; w.st = 60; }], [AU.muted ? 'ЗВУК: ВЫКЛ' : 'ЗВУК: ВКЛ', toggleMute], ['НА КАРТУ', () => { sel = lvIdx; go(() => setScene('map')); }]]; sc.m = ((sc.m || 0) + (sc.dn ? 1 : 0) - (sc.up ? 1 : 0) + 4) % 4; it.forEach(([s, f], i) => button(g, s, cx, y + 26 + i * 24, sc.m === i, () => { AU.fx('ui'); f(); })); if (sc.go) { AU.fx('ui'); it[sc.m][1](); } }
  if (w.state === 'win' && !w.boss) { const cx = CW >> 1, t = w.st; w.hideP = t > 8; if (t > 50) { const y = G.VH * .3 | 0, ww = Math.min(CW - 16, 230); panel(g, cx - ww / 2, y, ww, 108); text(g, 'УРОВЕНЬ ПРОЙДЕН!', cx, y + 10, PAL.y, { a: 'c' }); w.cages.forEach((c, i) => { const on = t > 70 + i * 18, s = c.who === 'snowman' ? SP.snowman_up : SP['elf_' + c.who + '_up']; g.globalAlpha = c.open && on ? 1 : .22; g.drawImage(s.r, cx - 45 + i * 34, y + 24); g.globalAlpha = 1; if (t === 71 + i * 18 && c.open) AU.fx('check'); }); const n = w.cages.filter(c => c.open).length; text(g, n === 3 ? 'ВСЕ ДРУЗЬЯ СПАСЕНЫ!' : `СПАСЕНО ${n} ИЗ 3`, cx, y + 54, '#fff', { a: 'c' }); text(g, `КОНФЕТЫ ${w.candy}   ВРЕМЯ ${Math.floor(w.time / 3600)}:${String(Math.floor(w.time / 60) % 60).padStart(2, '0')}`, cx, y + 67, '#cfe3ff', { a: 'c' }); const next = () => { AU.fx('ui'); sel = Math.min(5, lvIdx + 1); go(() => setScene('map')); }; if (t > 110) { button(g, 'ДАЛЬШЕ', cx, y + 81, true, next); if (sc.go) next(); } } }
}

// ---------- Главный цикл ----------
function frame() {
  const e = readInput(); sc.t++; ui = []; sc.up = e.u; sc.dn = e.d; sc.lt = e.l; sc.rt = e.r; sc.go = was('Enter') || e.j || e.f || e.start && scene !== 'play'; if (was('KeyM')) toggleMute();
  const cl = clicks; clicks = []; if (fadeCb) { sc.go = sc.up = sc.dn = sc.lt = sc.rt = false; } sc.press = sc.go || (cl.length && !fadeCb && (scene === 'intro' || scene === 'end'));
  if (scene === 'title') titleScene(); else if (scene === 'map') mapScene(); else if (scene === 'intro') drawPanelScene(INTRO, () => go(() => { sel = 0; startLevel(0); })); else if (scene === 'end') drawPanelScene(ENDING, () => go(() => { sel = 5; setScene('map'); })); else playScene(e);
  if (!fadeCb) for (const [x, y] of cl) { const h = [...ui].reverse().find(u => x >= u.x && x <= u.x + u.w && y >= u.y && y <= u.y + u.h); if (h) h.f(); }
  if (fadeCb || fade < 0) { fade += fadeCb ? 1 : 1; const k = fadeCb ? fade / 22 : -fade / 22; const R = Math.hypot(CW, CH) / 2 * (1 - k); ctx.fillStyle = '#17102e'; for (let y = 0; y < CH; y++) { const d = y - CH / 2, q = R > Math.abs(d) ? Math.sqrt(R * R - d * d) : 0; ctx.fillRect(0, y, Math.max(0, CW / 2 - q) | 0, 1); ctx.fillRect(CW / 2 + q | 0, y, CW, 1); } if (fadeCb && fade >= 22) { const f = fadeCb; fadeCb = null; fade = -22; f(); } }
  pressed.clear();
}
let last = 0, acc = 0;
function loop(t) { requestAnimationFrame(loop); if (G.test) return; acc += Math.min(100, t - last); last = t; let n = 0; while (acc >= 16.6 && n < 4) { frame(); acc -= 16.667; n++; } if (n === 4) acc = 0; }
resize(); setScene('title');
{ const h = window.claude && window.claude.hot; if (h && h.snapshot) { h.snapshot(() => ({ save: SAVE, lv: scene === 'play' ? lvIdx : -1 })); const boot = d => { if (d && d.save) { SAVE = { ...SAVE, ...d.save }; if (d.lv >= 0) startLevel(d.lv); } }; if (h.ready) h.ready(boot); else boot(h.data); } }
requestAnimationFrame(loop);
