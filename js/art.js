'use strict';
// ===== Темы, фоны с параллаксом, отрисовка тайлов =====
const SOLID = new Set(['#', '%', 'I', 'G', 'g', 'b', '<', '>']);
const STATIC_SOLID = new Set(['#', '%', 'I']);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);

const THEMES = {
  village: { sky: ['#bfeaff', '#7fcbf7', '#3f9fee', '#2a7ee0'], clouds: '#ffffff', cloudSh: '#cfe6fb', snow: 1 },
  tree: { sky: ['#6a4fb0', '#46348f', '#2b2270', '#181650'], stars: 1, moon: 1, clouds: '#5a4aa6', cloudSh: '#46398c', snow: 1 },
  cave: { sky: ['#123a6b', '#102f5e', '#0e2650', '#0c1d42'], snow: 0, dust: '#8fe6ff' },
  factory: { sky: ['#5c2136', '#4d1c33', '#3f182f', '#33142a'], snow: 0, dust: '#ffcf7a' },
  fort: { sky: ['#ff8a4a', '#e2505a', '#8f2f6b', '#3a1c58'], stars: 1, clouds: '#a83a62', cloudSh: '#7c2a58', snow: 1 },
  boss: { sky: ['#3d3a94', '#292a78', '#1a1c5c', '#101040'], stars: 1, moon: 1, aurora: 1, snow: 1 }
};

function skyCanvas(cols, w, h) {
  const c = mk(w, h), im = c.g.createImageData(w, h), d = im.data, P = cols.map(rgb), n = P.length - 1;
  for (let y = 0; y < h; y++) { const t = (1 - y / h) * n * .999, i = Math.floor(t), f = t - i; for (let x = 0; x < w; x++) { const st = Math.floor(f * 5) / 5, fr = f * 5 - Math.floor(f * 5), q = st + (fr > BAYER[(y & 3) * 4 + (x & 3)] ? .2 : 0), k = (y * w + x) * 4; for (let j = 0; j < 3; j++) d[k + j] = lerp(P[i][j], P[i + 1][j], q); d[k + 3] = 255; } }
  c.g.putImageData(im, 0, 0); return c;
}
function pine(g, x, base, h, c1, c2, sn, sn2) {
  const n = Math.max(3, Math.round(h / 15)), sh = h / n, mw = h * .3;
  if (c2) { g.fillStyle = mix(c2, '#2a1030', .5); g.fillRect(x - 1, base - 3, 3, 4); }
  for (let y = 0; y < h - 2; y++) {
    const s = Math.floor(y / sh), f = (y - s * sh) / sh, half = Math.round(mw * ((s + .35) / n * .75 + f * (.32 + .1 * s / n)));
    for (let dx = -half; dx <= half; dx++) { const zig = Math.abs(((x + dx) % 6 + 6) % 6 - 3), snow = sn && (y - s * sh) < sh * .32 + zig * 1.2; g.fillStyle = snow ? (dx > half * .3 ? sn2 : sn) : (dx > half * .15 ? c2 : c1); g.fillRect(x + dx, Math.round(base - h + y), 1, 1); }
  }
}
function cloud(col, sh, seed) {
  const r = rng(seed), w = 44 + r() * 40 | 0, h = 24, c = mk(w, h), g = c.g;
  const L = []; for (let i = 0; i < 5; i++) L.push([10 + (w - 20) * i / 4, h - 7 - (i % 4 ? r() * 6 : 0), 6 + (i % 4 ? 3 + r() * 3 : 0)]);
  g.fillStyle = sh; L.forEach(a => disc(g, a[0], a[1], a[2])); g.fillStyle = col; L.forEach(a => disc(g, a[0] - 1, a[1] - 2, a[2] - 1)); g.clearRect(0, h - 3, w, 3); return c;
}
function hills(g, w, h, base, amp, seed, col, top, tw = 3) {
  const r = rng(seed), a = [1, 2, 3, 5].map(k => [k, r() * 6.28, r()]);
  for (let x = 0; x < w; x++) { let v = 0; a.forEach(([k, p, m]) => v += Math.sin(x / w * 6.2832 * k + p) * m / k); const y = Math.round(base - amp * (.5 + v * .4)); g.fillStyle = col; g.fillRect(x, y, 1, h - y); if (top) { g.fillStyle = top; g.fillRect(x, y, 1, tw); } }
}
function peaks(g, w, h, base, seed, c1, c2, sn, sn2) {
  const r = rng(seed); for (let i = 0; i < 7; i++) { const cx = Math.round(w / 7 * i + r() * 30), ph = 60 + r() * 60 | 0; for (let y = 0; y < ph; y++) { const half = Math.round(y * .72 + hash(y >> 2, i) * 3); for (const o of [-w, 0, w]) { const cap = y < ph * .38 + 0; g.fillStyle = cap ? sn : c1; g.fillRect(cx - half + o, base - ph + y, half, 1); g.fillStyle = cap ? sn2 : c2; g.fillRect(cx + o, base - ph + y, half, 1); if (cap && y > ph * .26) { g.fillStyle = c1; for (let k = -half; k < half; k += 7) if (hash(k, i) > .45) g.fillRect(cx + k + o, base - ph + y, 3, 1); } } } g.fillStyle = c1; }
  g.fillRect(0, base, w, h - base);
}
function house(g, x, base, w, h, wall, roof, night) {
  const r = (c, a, b, d, e) => { g.fillStyle = c; g.fillRect(a, b, d, e); };
  r(mix(wall, '#1b1433', .55), x - 1, base - h - 1, w + 2, h + 1); r(wall, x, base - h, w, h); r(mix(wall, '#1b1433', .2), x + w - 4, base - h, 4, h);
  const rh = Math.round(w * .42); for (let i = 0; i < rh; i++) { const half = Math.round((w / 2 + 5) * (i + 2) / rh); r(i < rh * .55 ? '#ffffff' : roof, x + w / 2 - half | 0, base - h - rh + i, half * 2, 1); if (i < rh * .55) r('#cfe3ff', x + w / 2 + (half >> 1) | 0, base - h - rh + i, half - (half >> 1), 1); }
  r('#ffffff', x - 5, base - h - 1, w + 10, 2);
  r(mix(roof, '#1b1433', .3), x + w - 11, base - h - rh + 1, 6, rh * .6); r('#fff', x + w - 12, base - h - rh - 1, 8, 3);
  const lit = night ? '#ffd86a' : '#ffe9a0'; for (let i = 0; i < Math.floor(w / 14); i++) { const wx = x + 5 + i * 13; r('#5b2b20', wx - 1, base - h + 5, 8, 9); r(lit, wx, base - h + 6, 6, 7); r('#5b2b20', wx + 3, base - h + 6, 1, 7); r('#fff', wx - 1, base - h + 14, 8, 1); }
  const cs = [PAL.r, PAL.y, PAL.g, PAL.c]; for (let i = 0; i < w + 8; i += 4) r(cs[(i >> 2) % 4], x - 4 + i, base - h + 1 + (i % 8 ? 1 : 0), 2, 2);
}

function buildBackdrop(name) {
  const th = THEMES[name], LW = 512, L = [], add = (h, px, py, f, off = 0) => { const c = mk(LW, h); f(c.g, LW, h); L.push({ c, px, py, off }); };
  if (name === 'village' || name === 'tree' || name === 'boss' || name === 'fort') {
    const P = { village: ['#7db6ea', '#5f9bdc', '#ffffff', '#d3e8fb', '#58a9c8', '#2f86a5', '#ffffff', '#cde7f7', '#e6f3ff'], tree: ['#4a3f9a', '#3a3186', '#8c80d8', '#6d61bd', '#2f3f86', '#243070', '#8c9be0', '#6877c4', '#5a62b8'], boss: ['#2c3488', '#232a74', '#7884d8', '#5b66bd', '#23306e', '#1a255a', '#7383cf', '#5161ae', '#46529f'], fort: ['#7a2a5e', '#642250', '#f08a78', '#c95f6c', '#4a1c4c', '#3a163f', '#b04a66', '#8a3658', '#5c2450'] }[name];
    add(170, .08, .06, (g, w, h) => peaks(g, w, h, 140, 7, P[0], P[1], P[2], P[3]));
    add(130, .18, .14, (g, w, h) => { const r = rng(3); hills(g, w, h, 70, 26, 5, mix(P[4], P[0], .35)); for (let i = 0; i < 26; i++) { const x = i * 20 + r() * 8 | 0; pine(g, x, 82 + r() * 14 | 0, 38 + r() * 22 | 0, mix(P[4], P[0], .4), mix(P[5], P[1], .4), mix(P[6], P[0], .35), mix(P[7], P[1], .35)); } g.fillStyle = mix(P[8], P[4], .4); g.fillRect(0, 96, w, h); });
    add(120, .34, .26, (g, w, h) => {
      const r = rng(11); for (let i = 0; i < 15; i++) pine(g, i * 35 + r() * 12 | 0, 88 + r() * 6 | 0, 56 + r() * 26 | 0, P[4], P[5], P[6], P[7]);
      hills(g, w, h, 96, 18, 9, P[8], P[6], 2);
      if (name === 'village') { house(g, 60, 98, 40, 24, '#e8b478', '#d8434d'); house(g, 210, 95, 34, 28, '#f0cf94', '#3f8f6a'); house(g, 372, 100, 46, 24, '#d98f66', '#4a63c0'); }
      if (name === 'tree') { house(g, 90, 98, 36, 22, '#6a4a86', '#8a3a78', 1); house(g, 300, 96, 42, 24, '#5a4a90', '#4a3a8a', 1); }
    });
  } else {
    const c = mk(256, 256), g = c.g;
    if (name === 'cave') {
      g.fillStyle = '#10305f'; g.fillRect(0, 0, 256, 256);
      const r = rng(21); for (let i = 0; i < 26; i++) { const x = r() * 256 | 0, y = r() * 256 | 0, h = 30 + r() * 60 | 0, w = 7 + r() * 12 | 0, up = r() > .5, cl = [['#16407a', '#1c508f', '#11366a'], ['#1a4a88', '#2466a6', '#143d74']][i % 2]; for (let k = 0; k < h; k++) { const ww = Math.max(1, Math.round(w * Math.min(1, k / 12))), yy = (up ? y + k : y + h - k); for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.fillStyle = cl[0]; g.fillRect(x - ww + ox, yy + oy, ww, 1); g.fillStyle = cl[1]; g.fillRect(x - ww + ox, yy + oy, 2, 1); g.fillStyle = cl[2]; g.fillRect(x + ox, yy + oy, ww, 1); } } }
      for (let i = 0; i < 40; i++) { g.fillStyle = i % 3 ? '#2f86c4' : '#7fe0ff'; const x = r() * 256 | 0, y = r() * 256 | 0; g.fillRect(x, y, 1, 3); g.fillRect(x - 1, y + 1, 3, 1); }
    } else { // фабрика: полки с игрушками
      g.fillStyle = '#4a1b34'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 8) for (let x = 0; x < 256; x += 16) { const o = (y >> 3) % 2 * 8; g.fillStyle = hash(x, y) > .7 ? '#55203a' : '#4f1d37'; g.fillRect(x + o, y, 15, 7); if (o) { g.fillRect(0, y, 7, 7); } }
      const r = rng(5), dk = (s, x, y) => { g.globalAlpha = .55; g.drawImage(s.r, x, y); g.globalAlpha = 1; };
      for (const [sx, sy, sw] of [[14, 60, 96], [140, 124, 100], [22, 190, 90], [150, 236, 88], [134, 34, 80]]) { g.fillStyle = '#2b1024'; g.fillRect(sx, sy, sw, 6); g.fillStyle = '#7a3a3e'; g.fillRect(sx, sy, sw, 3); let x = sx + 3; while (x < sx + sw - 18) { const s = [SP.gift, SP.gift2, SP.gift3, SP.bauble, SP.gift4, SP.snowman, SP.bauble2, SP.mitten][r() * 8 | 0]; dk(s, x, sy - s.h); x += s.w + 2 + r() * 6 | 0; } }
      const gear = (cx, cy, R, col) => { g.fillStyle = col; for (let a = 0; a < 12; a++) { const x = cx + Math.cos(a * Math.PI / 6) * R, y = cy + Math.sin(a * Math.PI / 6) * R; g.fillRect(x - 3 | 0, y - 3 | 0, 6, 6); } disc(g, cx, cy, R); g.fillStyle = '#4a1b34'; disc(g, cx, cy, R * .55); g.fillStyle = col; disc(g, cx, cy, R * .25); g.fillRect(cx - R * .6 | 0, cy - 1, R * 1.2 | 0, 3); g.fillRect(cx - 1, cy - R * .6 | 0, 3, R * 1.2 | 0); };
      gear(60, 110, 22, '#6b2c42'); gear(96, 134, 14, '#5f2840'); gear(196, 176, 20, '#6b2c42'); gear(220, 74, 14, '#5f2840');
    }
    return { sky: null, wall: c, layers: [], name };
  }
  return { layers: L, name, clouds: th.clouds ? [1, 2, 3, 4, 5].map(i => cloud(th.clouds, th.cloudSh, i * 7)) : [] };
}
function drawBackdrop(g, bd, W, H, camX, camUp, t) {
  const th = THEMES[bd.name];
  if (bd.wall) { const ox = -Math.round(camX * .45) % 256, oy = Math.round(camUp * .45) % 256; for (let y = oy - 256; y < H; y += 256) for (let x = ox - 256; x < W; x += 256) if (x + 256 > 0 && y + 256 > 0) g.drawImage(bd.wall, x, y); return; }
  if (!bd.sky || bd.sky.width !== W || bd.sky.height !== H) bd.sky = skyCanvas(th.sky, W, H);
  g.drawImage(bd.sky, 0, 0);
  if (th.stars) for (let i = 0; i < 60; i++) { const x = hash(i, 1) * W | 0, y = (hash(i, 2) * H * 1.1 + camUp * .02) % H | 0, tw = Math.sin(t * .03 + i * 1.7); g.fillStyle = tw > .3 ? '#ffffff' : '#a9a4ea'; if (y > H * .8) continue; g.fillRect(x, y, 1, 1); if (i % 9 === 0 && tw > 0) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } }
  if (th.moon) { const mx = W * .78 | 0, my = 52 + Math.min(20, camUp * .02) | 0; glow(g, mx, my, 40, '#cdd6ff', .07); g.fillStyle = '#e9ecff'; disc(g, mx, my, 17); g.fillStyle = '#fffdf0'; disc(g, mx - 1, my - 1, 15); g.fillStyle = '#d8dcf5'; disc(g, mx + 5, my + 3, 3); disc(g, mx - 6, my - 5, 2); disc(g, mx - 3, my + 7, 2); }
  if (th.aurora) for (let x = 0; x < W; x += 2) for (let k = 0; k < 2; k++) { const y = 40 + k * 26 + Math.sin(x * .018 + t * .008 + k * 2) * 16 + Math.sin(x * .05 - t * .012) * 6, h = 34 + Math.sin(x * .09 + t * .02 + k) * 14; g.globalAlpha = .13; g.fillStyle = k ? '#7a6bff' : '#4dffc3'; g.fillRect(x, y | 0, 2, h | 0); g.fillRect(x, y + h * .55 | 0, 2, h * .45 | 0); g.globalAlpha = 1; }
  if (bd.clouds.length) for (let i = 0; i < 9; i++) { const c = bd.clouds[i % 5], sp = .12 + (i % 3) * .08, ww = W + 160, hh = H + 120; const x = ((hash(i, 5) * ww * 3 + t * .06 * (1 + i % 3) - camX * sp) % ww + ww) % ww - 90, y = ((hash(i, 6) * hh * 2 + camUp * sp * 1.2) % hh + hh) % hh - 60; if (camUp < 120 && y > H * .55) continue; g.drawImage(c, x | 0, y | 0); }
  for (const l of bd.layers) { const w = l.c.width, y = Math.round(H - l.c.height + camUp * l.py) + l.off; if (y > H) continue; let x = -Math.round(camX * l.px) % w; for (; x < W; x += w) g.drawImage(l.c, x, y); }
}

// ---------- Заливка твёрдых тайлов попиксельно ----------
const u32 = {}; const col32 = h => u32[h] ?? (u32[h] = (() => { const [r, g, b] = rgb(h); return (255 << 24 | b << 16 | g << 8 | r) >>> 0; })());
const mod = (a, n) => ((a % n) + n) % n;
function bricks(x, y, bw, bh, c, hi, lo, m) { const r = Math.floor(y / bh), xx = x + (r % 2) * (bw >> 1), lx = mod(xx, bw), ly = mod(y, bh); if (ly === bh - 1 || lx === bw - 1) return m; if (ly === 0) return hi; if (ly === bh - 2 || lx === bw - 2) return lo; return hash(Math.floor(xx / bw), r) > .72 ? lo : c; }
const TEX = {
  village(x, y, ch) {
    if (ch === '%') return bricks(x, y, 16, 8, '#d9564e', '#ef8268', '#c04145', '#7b2238');
    const px = Math.floor(x / 26), py = Math.floor(y / 22), cx = px * 26 + 5 + hash(px, py) * 16, cy = py * 22 + 5 + hash(py, px) * 12, R = 2 + hash(px + 9, py) * 2, d = Math.hypot(x - cx, (y - cy) * 1.2);
    if (hash(px, py + 50) > .45) { if (d < R) return y < cy ? '#f3e3b8' : '#cdb487'; if (d < R + 1.1) return '#6d3226'; }
    const v = mod(y + Math.round(2.4 * Math.sin(x * .2)), 16); return v === 0 || v === 8 ? '#86402d' : v < 8 ? '#a35635' : '#c27743';
  },
  tree(x, y, ch) {
    const s = x + Math.sin(y * .13) * 2, a = hash(Math.floor(s / 3), Math.floor((y + hash(Math.floor(s / 3)) * 20) / 13));
    const kx = Math.floor(x / 40), ky = Math.floor(y / 56), d = Math.hypot(x - kx * 40 - 20, (y - ky * 56 - 28) * .7); if (hash(kx, ky) > .5 && d < 6) return d < 2 ? '#3a1a1e' : d < 3.4 ? '#8f5434' : d < 4.6 ? '#4c2422' : '#a5653c';
    return a > .75 ? '#5b2d26' : a > .45 ? '#7a4230' : a > .15 ? '#8f5236' : '#a8683f';
  },
  cave(x, y, ch) {
    const lx = mod(x, 16), ly = mod(y, 16);
    if (ch === 'I') { if (mod(x + y, 23) < 3 || mod(x + y, 23) === 5) return '#ffffff'; return ly > 12 ? '#6fd3f5' : '#9be9ff'; }
    if (lx === 15 || ly === 15) return '#1c4a94'; if (lx === 0 || ly === 0) return '#7fd0f5'; if (lx + ly < 10) return '#58b0ea'; if (hash(x >> 4, y >> 4) > .6 && Math.abs(lx - ly) < 1) return '#8fe0ff'; return lx + ly > 21 ? '#2c74c4' : '#3f94dc';
  },
  factory(x, y, ch) {
    if (ch === '%') { const lx = mod(x, 16), ly = mod(y, 16); if (lx === 15 || ly === 15) return '#3c3a5c'; if (lx === 0 || ly === 0) return '#b7bfda'; if ((lx === 3 || lx === 12) && (ly === 3 || ly === 12)) return '#e8ecff'; return lx + ly > 20 ? '#747a9c' : '#8a91b2'; }
    return bricks(x, y, 16, 8, '#b5404f', '#d9626a', '#9a3148', '#541a34');
  },
  fort(x, y, ch) {
    if (ch === '%') { const lx = mod(x, 16), ly = mod(y, 16), e = hash(x >> 4, y >> 4); if (lx === 15 || ly === 15) return '#120c20'; if (e > .55 && Math.abs(lx - 5 - Math.floor(ly / 3) - (ly % 5 > 2 ? 1 : 0)) < 1) return ly % 4 ? '#ff7327' : '#ffd93f'; if (lx < 2 || ly < 2) return '#5a5470'; return hash(x >> 1, y >> 1) > .7 ? '#4a4460' : '#373148'; }
    return bricks(x, y, 32, 16, '#5b5288', '#7e74b0', '#473f70', '#241d42');
  }
};
TEX.boss = TEX.fort;

const decorSp = {};
{ // декорации
  const D = (n, w, h, f) => { const c = mk(w, h); f(c.g, (c1, x, y, a, b) => { c.g.fillStyle = c1; c.g.fillRect(x, y, a, b); }); decorSp[n] = c; };
  D('bush', 24, 9, (g, r) => { for (let i = 0; i < 3; i++) { const x = 4 + i * 8, R = i === 1 ? 5 : 4; g.fillStyle = PAL.K; disc(g, x, 7, R + 1); g.fillStyle = '#1f7d5a'; disc(g, x, 7, R); g.fillStyle = '#3fbf75'; disc(g, x - 1, 5, R - 3); r('#fff', x - 2, 7 - R, 4, 2); } });
  D('lamp', 14, 44, (g, r) => { r(PAL.K, 5, 12, 4, 32); r(PAL.X, 6, 12, 2, 32); r(PAL.K, 2, 0, 10, 13); r('#fff', 2, 0, 10, 2); r('#ffe680', 4, 3, 6, 8); r('#fff', 5, 4, 2, 5); r(PAL.K, 3, 40, 8, 4); r(PAL.r, 4, 16, 6, 2); r(PAL.r, 3, 18, 2, 3); r(PAL.r, 9, 18, 2, 3); });
  D('cane', 18, 40, (g, r) => { const st = i => (i >> 2) % 2 ? '#fff' : PAL.r; r(PAL.K, 9, 6, 7, 34); for (let y = 6; y < 40; y++) for (let x = 0; x < 5; x++) r(st(y + x), 10 + x, y, 1, 1); for (let a = 0; a < 40; a++) { const t = Math.PI * a / 39; r(PAL.K, 6 - Math.cos(t) * -6 | 0, 7 - Math.sin(t) * 6 | 0, 7, 7); } for (let a = 0; a < 60; a++) { const t = Math.PI * a / 59, x = 7 + Math.cos(t) * 5.5, y = 8 - Math.sin(t) * 5.5; r(st(a / 2), x | 0, y | 0, 5, 5); } r('#fff', 7, 37, 11, 3); });
  D('gifts', 34, 26, g => { g.drawImage(SP.gift3.r, 0, 10); g.drawImage(SP.gift.r, 16, 10); g.drawImage(SP.gift2.r, 9, -5); });
  D('gifts2', 18, 16, g => g.drawImage(SP.gift4.r, 1, 0));
  D('drift', 30, 7, g => { g.fillStyle = '#b9d3f5'; disc(g, 9, 9, 8); disc(g, 20, 10, 8); g.fillStyle = '#fff'; disc(g, 8, 10, 8); disc(g, 19, 11, 8); });
  D('crystal', 20, 26, (g, r) => { for (const [x, h, w] of [[5, 16, 4], [14, 13, 4], [9, 25, 5]]) for (let y = 0; y < h; y++) { const q = Math.min(w, 1 + (y >> 1)); r(PAL.K, x - q - 0, 26 - h + y, q * 2 + 1, 1); if (q > 1) { r('#a5f2ff', x - q + 1, 26 - h + y, q - 1, 1); r('#4aa4e8', x, 26 - h + y, q, 1); r('#fff', x - q + 1, 26 - h + y, 1, 1); } } });
  D('pine', 40, 58, g => pine(g, 20, 57, 56, '#2f9a5c', '#1c6e50', '#ffffff', '#cfe3ff'));
  D('coalpile', 32, 14, g => { [[0, 6], [8, 7], [16, 6], [23, 7], [5, 1], [13, 0], [19, 2]].forEach(([x, y]) => g.drawImage(SP.lump.r, x, y)); });
  D('wreath', 22, 24, (g, r) => { g.fillStyle = PAL.K; disc(g, 11, 11, 11); g.fillStyle = PAL.g; disc(g, 11, 11, 10); g.fillStyle = PAL.G; disc(g, 12, 12, 8); g.globalCompositeOperation = 'destination-out'; disc(g, 11, 11, 4); g.globalCompositeOperation = 'source-over'; [[4, 6], [9, 2], [16, 5], [18, 11], [3, 12]].forEach(([x, y], i) => r([PAL.r, PAL.y][i % 2], x, y, 2, 2)); r(PAL.K, 5, 16, 12, 6); r(PAL.r, 6, 17, 4, 4); r(PAL.r, 12, 17, 4, 4); r(PAL.R, 10, 18, 2, 2); });
  D('sock', 12, 18, (g, r) => { r(PAL.K, 1, 0, 9, 13); r(PAL.K, 1, 9, 11, 8); r(PAL.r, 2, 4, 7, 9); r(PAL.r, 2, 11, 9, 5); r('#fff', 2, 1, 7, 4); r(PAL.k, 3, 0, 4, 2); });
  D('banner', 20, 34, (g, r) => { r(PAL.K, 0, 0, 20, 30); r('#a31a3e', 1, 1, 18, 28); r('#c92c48', 1, 1, 9, 28); g.clearRect(8, 26, 4, 4); g.clearRect(6, 28, 8, 2); r(PAL.y, 1, 2, 18, 1); g.drawImage(SP.coal0.r, 3, 8); });
  D('toysoldier', 14, 30, (g, r) => { r(PAL.K, 3, 0, 8, 9); r('#2a2440', 4, 1, 6, 8); r(PAL.y, 6, 3, 2, 3); r(PAL.K, 2, 8, 10, 8); r(PAL.s, 3, 9, 8, 6); r(PAL.K, 5, 10, 1, 2); r(PAL.K, 8, 10, 1, 2); r(PAL.K, 1, 15, 12, 8); r(PAL.r, 2, 16, 10, 6); r(PAL.y, 6, 16, 2, 6); r(PAL.K, 3, 22, 8, 8); r(PAL.C, 4, 23, 2, 5); r(PAL.C, 8, 23, 2, 5); });
  D('fireplace', 48, 44, (g, r) => { r(PAL.K, 2, 6, 44, 38); for (let y = 7; y < 43; y++) for (let x = 3; x < 45; x++) r(bricks(x, y, 10, 6, '#c24a4a', '#e07a66', '#a53a44', '#6d2036'), x, y, 1, 1); r(PAL.K, 11, 18, 26, 26); r('#2b0f1e', 12, 19, 24, 25); r(PAL.K, 0, 2, 48, 6); r('#8a4a28', 1, 3, 46, 4); r('#fff', 1, 1, 46, 3); r(PAL.e, 17, 31, 14, 12); r(PAL.y, 20, 35, 8, 8); r('#fff', 22, 39, 4, 4); r(PAL.e, 19, 27, 3, 5); r(PAL.e, 26, 25, 3, 7); g.drawImage(decorSp.sock, 5, 6); g.drawImage(decorSp.sock, 32, 6); });
}
const SCATTER = { village: ['bush', 'gifts2', 'drift', 'cane', 'pine', 'lamp', 'bush'], tree: ['gifts2', 'drift', 'cane'], cave: ['crystal', 'drift', 'crystal'], factory: ['gifts2', 'gifts', 'cane', 'toysoldier'], fort: ['coalpile', 'drift', 'coalpile'], boss: [] };

// Готовит статические слои уровня: lv.back (декор) и lv.tiles
function buildLevelArt(lv) {
  const { w, h, grid, theme } = lv, PW = w * T, PH = h * T, at = (x, y) => x < 0 || x >= w ? '#' : y < 0 ? ' ' : y >= h ? '#' : grid[y][x];
  const S = (x, y) => STATIC_SOLID.has(at(x, y));
  const tiles = mk(PW, PH), back = mk(PW, PH); lv.tiles = tiles; lv.back = back; lv.lights = lv.lights || [];
  const im = tiles.g.createImageData(PW, PH), D = new Uint32Array(im.data.buffer), tex = TEX[theme], K = col32(PAL.K);
  const candy = theme === 'factory', thin = theme === 'fort' || theme === 'boss';
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    const ch = grid[ty][tx]; if (!STATIC_SOLID.has(ch)) continue;
    const U = !S(tx, ty - 1), B = !S(tx, ty + 1), L = !S(tx - 1, ty), R = !S(tx + 1, ty), UL = !S(tx - 1, ty - 1), UR = !S(tx + 1, ty - 1);
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const x = tx * T + px, y = ty * T + py, dT = U ? py : 99, dB = B ? 15 - py : 99, dL = L ? px : 99, dR = R ? 15 - px : 99; let c;
      if ((dT + dL < 2) || (dT + dR < 2)) continue;
      const dd = Math.min(dT, dB, dL, dR), cap = candy ? 5 : (thin ? 3 : 5) + Math.round(1.3 * Math.sin(x * .42) + Math.sin(x * .97 + 2));
      if (dT === 0 || dT + dL === 2 && dL < 2 || dT + dR === 2 && dR < 2) c = K;
      else if (dT < cap) { if (dL === 0 || dR === 0) c = K; else if (candy) c = col32(mod(x + y, 10) < 5 ? (dT > 3 ? '#a31a3e' : '#ec3846') : (dT > 3 ? '#cfd8f5' : '#ffffff')); else c = col32(ch === 'I' ? (dT < 2 ? '#ffffff' : '#c9f6ff') : dT >= cap - 1 ? '#a9c8f2' : dT >= cap - 2 ? '#dbeaff' : '#ffffff'); }
      else if (dT === cap) c = K; else if (dd === 0) c = K;
      else { let q = tex(x, y, ch); if (dT === cap + 1 || dT === cap + 2) q = mix(q, '#1b1433', .3); else if (dL === 1) q = mix(q, '#ffffff', .25); else if (dR <= 2 || dB <= 2) q = mix(q, '#1b1433', .28); c = col32(q); }
      if (UL && !L && !U && px === 0 && py === 0 || UR && !R && !U && px === 15 && py === 0) c = K;
      D[y * PW + x] = c;
    }
  }
  tiles.g.putImageData(im, 0, 0);
  // односторонние платформы, гирлянды, шипы
  const g = tiles.g;
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    const ch = grid[ty][tx], x = tx * T, y = ty * T;
    if (ch === '=') oneway(g, x, y, theme, at(tx - 1, ty) !== '=', at(tx + 1, ty) !== '=', lv);
    else if (ch === 'H') { for (let i = 0; i < 16; i++) { const o = Math.round(Math.sin((y + i) * .4) * 2); g.fillStyle = PAL.K; g.fillRect(x + 4 + o, y + i, 8, 1); g.fillStyle = (y + i) % 3 ? '#2f9a5c' : '#4fd07a'; g.fillRect(x + 5 + o, y + i, 6, 1); g.fillStyle = PAL.G; g.fillRect(x + 9 + o, y + i, 2, 1); } lv.lights.push([x + 4 + (ty % 2) * 5, y + 3, ty % 5], [x + 9 - (ty % 2) * 5, y + 11, (ty + 2) % 5]); if (at(tx, ty - 1) !== 'H') { g.fillStyle = PAL.K; g.fillRect(x + 1, y, 14, 4); g.fillStyle = PAL.y; g.fillRect(x + 2, y + 1, 12, 2); } }
    else if (ch === '^') { const iron = theme === 'fort' || theme === 'boss', A = iron ? ['#c6cde0', '#6a708c'] : ['#e9fcff', '#4fb4ea']; for (const [cx, hh] of [[3, 11], [8, 14], [13, 11]]) for (let i = 0; i < hh; i++) { const q = Math.round(i * 2.6 / hh); g.fillStyle = PAL.K; g.fillRect(x + cx - q - 1, y + 16 - hh + i, q * 2 + 2, 1); if (i > 1) { g.fillStyle = A[0]; g.fillRect(x + cx - q, y + 16 - hh + i, q, 1); g.fillStyle = A[1]; g.fillRect(x + cx, y + 16 - hh + i, q, 1); } } }
  }
  // задник
  const b = back.g;
  if (theme === 'village') for (let x = 0; x < w; x++) if (!S(x, h - 1)) for (let i = 0; i < 48; i++) for (let j = 0; j < 16; j++) { const f = i / 48 * 4, q = f % 1 > BAYER[(i & 3) * 4 + (j & 3)] ? 1 : 0; b.fillStyle = ['#7fb6ea', '#4f86cf', '#33599f', '#243b78', '#1b2654'][Math.min(4, (f | 0) + q)]; b.fillRect(x * T + j, PH - 48 + i, 1, 1); }
  if (lv.backdrop) lv.backdrop(b, lv, PW, PH);
  for (const r of lv.rooms) room(b, r, h, theme);
  // случайные украшения на поверхностях
  const sc = SCATTER[theme]; let last = -9, lr = -1;
  for (let ty = 2; ty < h; ty++) for (let tx = 1; tx < w - 1; tx++) if (sc.length && S(tx, ty) && at(tx, ty) !== 'I' && at(tx, ty - 1) === ' ' && at(tx, ty - 2) === ' ' && hash(tx * 3, ty * 7) < .2 && (lr !== ty || tx - last > 2)) {
    const d = decorSp[sc[hash(tx, ty + 3) * sc.length | 0]]; if (d.height > 30 && (at(tx, ty - 3) !== ' ' || at(tx - 1, ty - 1) !== ' ' || at(tx + 1, ty - 1) !== ' ')) continue; if (d.width > 20 && (!S(tx + 1, ty) || !S(tx - 1, ty))) continue; last = tx; lr = ty; b.drawImage(d, tx * T + 8 - (d.width >> 1), ty * T - d.height + 2);
  }
  for (const [n, x, y] of lv.decor) { const d = decorSp[n] || SP[n].r; b.drawImage(d, x * T + 8 - (d.width >> 1), (h - y) * T - d.height + 1); }
}
function room(b, r, h, theme) { // интерьер
  const [x, y, w, hh] = r, X = x * T, Y = (h - y - hh) * T, W = w * T, H = hh * T, warm = theme === 'village' || theme === 'factory' || theme === 'tree';
  b.fillStyle = warm ? '#7a3a34' : theme === 'cave' ? '#0c2450' : '#2a2148'; b.fillRect(X, Y, W, H); b.fillStyle = warm ? '#8a4a3a' : theme === 'cave' ? '#123266' : '#332a56';
  for (let i = 0; i < W; i += 12) b.fillRect(X + i, Y, 6, H); b.fillStyle = 'rgba(20,8,40,.35)'; b.fillRect(X, Y, W, 4); b.fillRect(X, Y, 3, H); b.fillRect(X + W - 3, Y, 3, H);
}
const LIGHT_C = [PAL.r, PAL.y, PAL.c, PAL.m, '#7dff8a'];
function oneway(g, x, y, theme, l, r, lv) {
  const R = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); }, a = l ? 1 : 0, w = 16 - a - (r ? 1 : 0);
  if (theme === 'tree') {
    for (let i = 0; i < 16; i++) { const wx = x + i, d = 9 + (wx * 7 % 5) - (l ? Math.max(0, 5 - i) : 0) - (r ? Math.max(0, i - 10) : 0); R(PAL.K, i, 0, 1, d + 1); R('#2a9058', i, 1, 1, d - 1); R('#1b6a4a', i, 6, 1, Math.max(0, d - 6)); if (wx % 4 === 0) R('#5fd488', i, 4, 1, 3); R('#fff', i, 1, 1, 3 + (wx % 6 < 3 ? 1 : 0)); R('#bcd6f7', i, 4 + (wx % 6 < 3 ? 1 : 0), 1, 1); }
    if (l) R(PAL.K, 0, 1, 1, 4); if (r) R(PAL.K, 15, 1, 1, 4); lv.lights.push([x + 6, y + 9 + (x / 16 % 2), (x / 16) % 5]);
  } else if (theme === 'cave') {
    R(PAL.K, 0, 0, 16, 9); R('#8fe4ff', a, 1, w, 7); R('#fff', a, 1, w, 2); R('#4fb0ea', a, 6, w, 2); for (let i = 2; i < 16; i += 5) { R(PAL.K, i - 1, 9, 4, 2 + (x + i) % 4); R('#a5f2ff', i, 8, 2, 2 + (x + i) % 4); }
  } else if (theme === 'factory') {
    R(PAL.K, 0, 0, 16, 9); for (let i = a; i < a + w; i++) for (let j = 1; j < 8; j++) R(mod(x + i + j, 10) < 5 ? (j > 5 ? PAL.R : PAL.r) : (j > 5 ? '#cfd8f5' : '#fff'), i, j, 1, 1); R('rgba(255,255,255,.5)', a, 2, w, 1);
  } else {
    const fort = theme !== 'village'; R(PAL.K, 0, 0, 16, 11); R(fort ? '#6b4a5e' : '#a8623a', a, 1, w, 9); R(fort ? '#8a6274' : '#c9834c', a, 5, w, 1); R(fort ? '#4a3148' : '#7a3f2a', a, 8, w, 2); R(PAL.K, 7, 6, 1, 4); R('#fff', a, 1, w, 3); R('#c4daf8', a, 4, w, 1); for (let i = 1; i < 15; i += 5) R('#fff', i, 4, 3, 1);
    if (l || r) { R(PAL.K, l ? 1 : 10, 10, 5, 2); }
  }
}

// ---------- Большие задники уровней ----------
function backTree(g, lv, W, H) {
  const top = 5 * T, tiers = 7, cx = W / 2, th = (H - top - 40) / tiers;
  const trunk = (y0, y1) => { for (let y = y0; y < y1; y++) for (let x = -34; x < 34; x++) { g.fillStyle = mix(TEX.tree(x + 200, y, '#'), '#1c1748', .55); g.fillRect(cx + x, y, 1, 1); } };
  trunk(H - 120 | 0, H);
  for (let t = tiers - 1; t >= 0; t--) {
    const y0 = top + t * th - 40, y1 = top + (t + 1) * th, w0 = 14 + t * 14, w1 = 90 + t * 24;
    for (let y = Math.max(0, y0 | 0); y < y1; y++) {
      const f = (y - y0) / (y1 - y0), half = Math.min(W / 2 + 10, w0 + (w1 - w0) * Math.pow(f, .85));
      for (let x = -half | 0; x < half; x++) {
        const e = y1 - y - Math.abs(Math.sin((x + t * 9) * .11)) * 14; if (e < 0) continue;
        const n = mod(x * (x < 0 ? -1 : 1) + y * 2 + (hash(x >> 3, y >> 3) * 6 | 0), 9), near = half - Math.abs(x) < 4; g.fillStyle = e < 5 ? '#8fb0de' : e < 8 ? '#5a7fb5' : near ? '#0e3a3c' : n < 2 ? '#1d6350' : n < 5 ? '#17504a' : '#123f42'; g.fillRect(cx + x | 0, y, 1, 1);
      }
    }
  }
  // мишура и лампочки
  for (let t = 0; t < tiers; t++) for (let k = 0; k < 2; k++) {
    const y0 = top + (t + .35 + k * .33) * th, half = Math.min(W / 2, 40 + t * 22 + k * 24);
    for (let x = -half; x < half; x++) { const y = y0 + (1 - (x / half) ** 2) * 26 + x * .08; g.fillStyle = (x + 900) % 4 < 2 ? '#c99a2e' : '#8f6a26'; g.fillRect(cx + x | 0, y | 0, 1, 3); if ((x + 900 | 0) % 26 === 0) lv.lights.push([cx + x | 0, (y | 0) + 4, (x + 900) / 26 % 5 | 0, 1]); }
    g.globalAlpha = .62; for (let i = -1; i <= 1; i++) { const s = (i + t + k) % 2 ? SP.bauble : SP.bauble2; g.drawImage(s.r, cx + i * half * .6 - 7 | 0, y0 + 40 + (i ? 0 : 8) | 0); } g.globalAlpha = 1;
  }
  // звезда на макушке
  const sy = 26; for (let y = -22; y < 22; y++) for (let x = -22; x < 22; x++) { const a = Math.atan2(y, x) + Math.PI / 2, r = Math.hypot(x, y), k = Math.abs(mod(a / 6.2832 * 5 + .5, 1) - .5) * 2, R = 21 - k * 12; if (r < R) { g.fillStyle = r > R - 2 ? '#c4771c' : x < 0 ? '#ffe768' : '#f7bd32'; g.fillRect(cx + x | 0, sy + y, 1, 1); } }
}
function backVillage(g, lv, W, H) { // деревянная башня справа
  const rope = (x0, y0, x1, y1, sag) => { const n = Math.abs(x1 - x0); for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(x0, x1, t) | 0, y = lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag | 0; g.fillStyle = '#2b3f7a'; g.fillRect(x, y, 1, 2); if (i % 14 === 7) lv.lights.push([x - 1, y + 2, (i / 14 | 0) % 5]); } }, Yb = y => (lv.h - y) * T;
  const post = (x, y) => { const X = x * T, Y = Yb(y); g.fillStyle = PAL.K; g.fillRect(X - 2, Y - 46, 5, 47); g.fillStyle = PAL.o; g.fillRect(X - 1, Y - 45, 3, 46); g.fillStyle = '#fff'; g.fillRect(X - 3, Y - 48, 7, 3); return [X, Y - 42]; };
  const A = [post(5.5, 33), post(20.6, 28), post(28.6, 25), post(44.6, 22)].concat([[53 * T, Yb(24)]]); for (let i = 0; i < 4; i++) rope(...A[i], ...A[i + 1], 26); const P2 = [post(1.2, 3), post(17.5, 3), post(33.5, 3)]; rope(...P2[0], ...P2[1], 22); rope(P2[2][0], P2[2][1], 43.5 * T, Yb(9), 14);
  const x0 = 52 * T, x1 = 67 * T, y0 = (lv.h - 24) * T, y1 = (lv.h - 3) * T;
  g.fillStyle = '#5a3a52'; for (let x = x0; x <= x1; x += 60) g.fillRect(x, y0, 8, y1 - y0);
  for (let y = y0; y < y1; y += 60) { g.fillStyle = '#5a3a52'; g.fillRect(x0, y, x1 - x0, 7); g.fillStyle = '#e9f3ff'; g.fillRect(x0, y - 2, x1 - x0, 3); g.fillStyle = '#4b2f49'; for (let i = 0; i < 60; i++) for (let x = x0; x < x1; x += 60) { if (y + i > y1) break; g.fillRect(x + i, y + i, 5, 1); g.fillRect(x + 59 - i, y + i, 5, 1); } }
}
function backFort(g, lv, W, H) {
  const x0 = 3 * T, x1 = W - 3 * T, y0 = 7 * T;
  for (let y = y0; y < H; y++) for (let x = x0; x < x1; x++) {
    const wx = mod(x - x0, 104), wy = mod(y, 150), ax = Math.abs(wx - 52), arch = ax < 15 && wy > 44 + Math.max(0, ax - 6) * 1.2 && wy < 92; if (y < y0 + 14 && mod(x, 26) < 12) continue;
    if (arch) { if (ax > 12 || wy > 89) g.fillStyle = '#1a1236'; else continue; } else g.fillStyle = bricks(x, y, 32, 16, '#2f2752', '#393062', '#292148', '#1f1838'); g.fillRect(x, y, 1, 1);
  }
  for (let y = 40; y < H - 60; y += 150) for (let k = 0; k < Math.floor((x1 - x0) / 104); k++) if (y > y0) g.drawImage(decorSp.banner, x0 + 104 * k + 94, y + 10);
}
function backBoss(g, lv, W, H) {
  for (let x = 0; x < W; x++) for (let y = H - 88; y < H; y++) { if (y < H - 74 && mod(x, 28) < 13) continue; g.fillStyle = bricks(x, y, 32, 16, '#332b5c', '#40376e', '#2b2450', '#1f1838'); g.fillRect(x, y, 1, 1); }
}
