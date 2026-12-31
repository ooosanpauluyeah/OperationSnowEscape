// Поиск в ширину настоящей физикой игрока: достижимы ли клетки, ёлочки и выход.
window.checkLevel = (n, budget = 400000) => {
  const lv = LEVELS[n].make(); lv.bounce = lv.ents.filter(e => DEF[e.type].pw).map(e => ({ ...e, w: 16, pw: DEF[e.type].pw, top: e.y - DEF[e.type].h })); lv.plats = [];
  for (const q of lv.ents.filter(e => e.type === 'plat')) { const w = q.w / 16, x0 = Math.round((q.x - q.w / 2) / 16), y0 = q.y / 16; for (let k = 0; k <= q.range / 16; k += q.ax === 'x' ? 1 : 1) for (let i = 0; i < w; i++) { const x = q.ax === 'x' ? x0 + k + i : x0 + i, y = q.ax === 'x' ? y0 : y0 - k; if (lv.grid[y][x] === ' ') lv.grid[y][x] = '='; } }
  for (const r of lv.grid) r.forEach((c, i) => { if (c === 'b') r[i] = ' '; });
  const goals = lv.ents.filter(e => ['cage', 'tree', 'exit', 'candy', 'heart', 'cocoa'].includes(e.type)).map(e => ({ type: e.type, x: e.x, y: e.y, w: DEF[e.type].w, h: DEF[e.type].h, id: e.id, tx: (e.x - 8) / 16, ty: lv.h - e.y / 16 }));
  const hazard = p => { for (const y of [p.y - 1, p.y - 14]) { const tx = Math.floor(p.x / 16), ty = Math.floor(y / 16); if (tileAt(lv, tx, ty) === '^' && p.y > ty * 16 + 6) return true; } return p.y > lv.h * 16; };
  const start = newPlayer(lv.spawn[0] * 16 + 8, (lv.h - lv.spawn[1]) * 16); const seen = new Set(), key = p => [p.x >> 3, p.y >> 3, Math.round(p.vx / 1.2), Math.round(p.vy / 1.6), p.ground ? 1 : 0, p.climb ? 1 : 0, p.lastWall, p.jWas ? 1 : 0].join();
  const acts = []; for (const l of [0, 1, 2]) for (const j of [0, 1]) acts.push({ l: l === 1, r: l === 2, j: !!j }); acts.push({ u: true }, { d: true });
  let q = [start], cnt = 0, best = 1e9; seen.add(key(start)); const t0 = performance.now();
  while (q.length && cnt < budget && goals.some(g => !g.ok)) { const nq = []; for (const s of q) for (const a of acts) { const p = { ...s }; let dead = false; for (let k = 0; k < 6; k++) { stepPlayer(p, a, lv); if (hazard(p)) { dead = true; break; } for (const g of goals) if (!g.ok && overlap(p, g, 2)) g.ok = true; } if (dead) continue; if (p.y < best) best = p.y; const kk = key(p); if (!seen.has(kk)) { seen.add(kk); nq.push(p); cnt++; } } q = nq; }
  return { level: LEVELS[n].name, states: cnt, ms: Math.round(performance.now() - t0), highest: +(lv.h - best / 16).toFixed(1), missing: goals.filter(g => !g.ok).map(g => `${g.type}${g.id ?? ''}@${g.tx},${g.ty}`) };
};
