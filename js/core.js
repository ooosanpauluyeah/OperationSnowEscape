'use strict';
// ===== Утилиты, палитра, шрифт, спрайты =====
const T = 16;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sign = v => v < 0 ? -1 : v > 0 ? 1 : 0;
const hash = (x, y = 0) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; c.g = g; return c; };
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join(''); };

const PAL = {
  K: '#1b1433', w: '#ffffff', W: '#cfe3ff', B: '#8db4ee', r: '#ec3846', R: '#a31a3e', p: '#f58d86',
  s: '#ffd2a3', S: '#e79c6c', g: '#3fbf55', G: '#1f7d49', y: '#ffd93f', Y: '#f29b26', o: '#96532d', O: '#5b2b20',
  c: '#6be0f5', C: '#2f74dc', N: '#1f4597', v: '#9457e0', V: '#56309c', k: '#37324a', x: '#8a90aa', X: '#565c78',
  l: '#c6cde0', e: '#ff7327', m: '#ff7fb8', M: '#c23f86', t: '#2bb3a3', q: '#120c24', z: '#4a4462'
};

// Спрайт из строк: r — вправо, l — зеркально, f/fl — белая вспышка
function spr(rows, swap) {
  if (typeof rows === 'string') rows = rows.split('\n').filter(s => s.length);
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const a = mk(w, h);
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) { let c = row[x]; if (c === '.' || c === ' ') continue; if (swap && swap[c]) c = swap[c]; a.g.fillStyle = PAL[c] || '#f0f'; a.g.fillRect(x, y, 1, 1); } });
  return fromCanvas(a);
}
function fromCanvas(a) {
  const { width: w, height: h } = a;
  const flip = s => { const b = mk(w, h); b.g.translate(w, 0); b.g.scale(-1, 1); b.g.drawImage(s, 0, 0); return b; };
  const f = mk(w, h); f.g.drawImage(a, 0, 0); f.g.globalCompositeOperation = 'source-in'; f.g.fillStyle = '#fff'; f.g.fillRect(0, 0, w, h);
  return { w, h, r: a, l: flip(a), f, fl: flip(f) };
}
const SP = {};

// ---------- Эльф (собирается из головы, тела и ног) ----------
const ELF_HEAD = [
  '....KKKKK.......',
  '..KKgggggKK.....',
  '.KgggggggggK....',
  'KyyKGgggggggK...',
  'KyYKGGggggggK...',
  '.KKKwwwwwwwwwK..',
  '..KWwwwwwwwwwwK.',
  '..KKWWWWWWWWWK..',
  '..KooKKKKKKKK...',
  'KKKoosssKssKK...',
  'KsSKsssswKwKsK..',
  '.KSSssssKKsKKK..',
  '..KKSpppsssspK..',
  '....KSSsssssK...'];
const ELF_HEAD_UP = [
  '...KK...........',
  '..KyyKKKKK......',
  '..KyYKggggKK....',
  '...KKgggggggK...',
  '...KGGggggggK...',
  '..KKwwwwwwwwwK..',
  '..KWwwwwwwwwwwK.',
  '..KKWWWWWWWWWK..',
  '..KooKKKKKKKK...',
  'KKKoosssKssKK...',
  'KsSKsssswKwKsK..',
  '.KSSssssKKsKKK..',
  '..KKSpppsRRspK..',
  '....KSSsssssK...'];
const ELF_BACK = [
  '......KKKKK.....',
  '....KKgggggKK...',
  '...KgggggggggK..',
  '..KGggggggggggK.',
  '..KGGggggggggyyK',
  '.KwwwwwwwwwwKyYK',
  '.KWwwwwwwwwwwKK.',
  '..KWWWWWWWWWWK..',
  '..KKKKKKKKKKKK..',
  '.KKooooooooooKK.',
  'KsKooooooooooKsK',
  '.KKoOooooooOoKK.',
  '...KOOooooOOK...',
  '....KKKKKKKK....'];
const BODY = {
  a: ['....KrrrrrrK....', '...KrRgggggK....', '...KsGgggyggK...', '...KKGgggssgK...', '....KOOyyOOK....'],
  b: ['....KrrrrrrK....', '..KrrRgggggKK...', '..KRKGgggygssK..', '...KKGgggggKK...', '....KOOyyOOK....'],
  up: ['.KsKKrrrrrrKKsK.', '.KgKRRgggggKgK..', '..KgGGgggygggK..', '...KKGggggggK...', '....KOOyyOOK....'],
  th: ['....KrrrrrrKKK..', '..KrrRgggggggsK.', '..KRKGgggyggKK..', '...KKGgggggK....', '....KOOyyOOK....'],
  c1: ['.KKKrrrrrrrrK...', 'KsgGggggggggGK..', '.KKGgggggggggsK.', '...KGgggggggKK..', '....KOOOOOOK....'],
  c2: ['...KrrrrrrrrKKK.', '..KGgggggggGgsK.', '.KsggggggggGKK..', '..KKggggggGK....', '....KOOOOOOK....']
};
const LEGS = {
  s: ['....KrwKKrwK....', '....KRRKKRRRK...', '....KKKKKKKKK...'],
  r1: ['...KwrKKKwrKK...', '..KRRK..KRRRRK..', '..KKK....KKKK...'],
  r2: ['....KwrwrK......', '....KRRRRRK.....', '.....KKKKK......'],
  r3: ['...KrwKKKrwK....', '.KRRRK...KRRRK..', '.KKKK.....KKK...'],
  j: ['..KrwKKKrwrK....', '.KRRK..KRRRRK...', '..KK....KKKK....'],
  f: ['...KrwK.KrwK....', '...KRRK.KRRRK...', '....KK...KKK....'],
  c1: ['....KrwKKrwK....', '....KRRKKKKK....', '....KKKK........'],
  c2: ['....KrwKKrwK....', '....KKKKKRRK....', '........KKKK....']
};
const elf = (h, b, l) => [...h, ...BODY[b], ...LEGS[l]];
const ELF = {
  idle: elf(ELF_HEAD, 'a', 's'), run0: elf(ELF_HEAD, 'b', 'r1'), run1: elf(ELF_HEAD, 'a', 'r2'),
  run2: elf(ELF_HEAD, 'b', 'r3'), jump: elf(ELF_HEAD, 'up', 'j'), fall: elf(ELF_HEAD_UP, 'up', 'f'),
  throw: elf(ELF_HEAD, 'th', 's'), climb0: elf(ELF_BACK, 'c1', 'c1'), climb1: elf(ELF_BACK, 'c2', 'c2'),
  slide: elf(ELF_HEAD_UP, 'th', 'j')
};
for (const k in ELF) SP['elf_' + k] = spr(ELF[k]);
const ELF_SW = { blue: { g: 'C', G: 'N', o: 'Y', O: 'o' }, pink: { g: 'm', G: 'M', o: 'O', r: 'c', R: 'C' }, gold: { g: 'v', G: 'V', o: 'e', r: 'y', R: 'Y' } };
for (const k in ELF_SW) { SP['elf_' + k] = spr(ELF.idle, ELF_SW[k]); SP['elf_' + k + '_up'] = spr(ELF.fall, ELF_SW[k]); }

// ---------- Хулиганы ----------
const KID_TOP = [
  '.....KKKK.......',
  '....KwwwWK......',
  '...KKwwWWKKK....',
  '..KvvvvvvvvvK...',
  '.KVvvVvvVvvVvK..',
  '.KyyyyyyyyyyyK..',
  '.KYyYyYyYyYyYK..',
  '.KoKKssssssKKK..',
  '.KosKKKssKKKsK..',
  '.KSsswKsswKssK..',
  '.KSsswKsswKssK..',
  '.KSpssssssspsK..',
  '..KSKwKwKwKsK...',
  '...KKKKKKKKK....'];
const KID_LEG = {
  a: ['..KNCCCCCCCCK...', '.KsKNCCyCCCKsK..', '..KKNCCCCCCKK...', '....KXXKXXK.....', '....KOOKOOOK....', '....KKKKKKKK....'],
  b: ['..KNCCCCCCCCK...', '.KsKNCCyCCCKsK..', '..KKNCCCCCCKK...', '...KXXKKKXXK....', '..KOOK..KOOOK...', '..KKK....KKKK...'],
  t: ['..KNCCCCCCCKsK..', '.KNKNCCyCCCNCK..', 'KsK.NCCCCCCKK...', '.K..KXXKXXK.....', '....KOOKOOOK....', '....KKKKKKKK....'],
  t2: ['KKKNCCCCCCCCK...', 'KsNNNCCyCCCKsK..', '.KKKNCCCCCCKK...', '....KXXKXXK.....', '....KOOKOOOK....', '....KKKKKKKK....']
};
const kid = l => [...KID_TOP, ...KID_LEG[l]];
SP.kid0 = spr(kid('a')); SP.kid1 = spr(kid('b'));
const SW_THR = { v: 'e', V: 'r', y: 'k', Y: 'X', C: 'g', N: 'G' };
SP.thr0 = spr(kid('a'), SW_THR); SP.thr1 = spr(kid('t2'), SW_THR); SP.thr2 = spr(kid('t'), SW_THR);
const SW_BAL = { v: 't', V: 'G', y: 'w', Y: 'W', C: 'm', N: 'M' };
SP.bkid = spr(kid('t2'), SW_BAL);
const SW_SLD = { v: 'r', V: 'R', y: 'w', Y: 'W', C: 'Y', N: 'o' };
SP.skid = spr([...KID_TOP, ...KID_LEG.t.slice(0, 3)], SW_SLD);
SP.boss_kid = spr(KID_TOP.concat(['..KNkkkkkkkkK...', '.KsKkkykykkKsK..', '..KKkkkkkkkKK...']), { v: 'k', V: 'q', y: 'r', Y: 'R' });
SP.boss_kid_cry = spr([...KID_TOP.slice(0, 7),
  '.KossssssssssK..', '.KosKKKssKKKsK..', '.KSsscsssscssK..', '.KSscssRRsscsK..', '.KScsKRRRRKscK..', '..KSsKRRRRKsK...', '...KKKKKKKKK....',
  '..KNkkkkkkkkK...', '.KsKkkykykkKsK..', '..KKkkkkkkkKK...'], { v: 'k', V: 'q', y: 'r', Y: 'R' });
SP.kid_happy = spr([...KID_TOP.slice(0, 7),
  '.KossssssssssK..', '.KossKssssKssK..', '.KSsKsKssKsKsK..', '.KSpssssssspsK..', '.KSssKKKKKsssK..', '..KSssrrrsssK...', '...KKKKKKKKK....', ...KID_LEG.a]);
SP.kid_happy2 = spr([...KID_TOP.slice(0, 7),
  '.KossssssssssK..', '.KossKssssKssK..', '.KSsKsKssKsKsK..', '.KSpssssssspsK..', '.KSssKKKKKsssK..', '..KSssrrrsssK...', '...KKKKKKKKK....', ...KID_LEG.a], SW_THR);

SP.sled = spr([
  '.KKKKKKKKKKKKKKKKKKKKKK..',
  'KrrrrrrrrrrrrrrrrrrrrrrK.',
  'KRRRRRRRRRRRRRRRRRRRRRRRK',
  '.KKKyKKKKKKKKKKKKKyKKKyyK',
  '...KyK...........KyK.KyK.',
  '.KKKKKKKKKKKKKKKKKKKKyK..',
  '.KyyyyyyyyyyyyyyyyyyyK...',
  '..KKKKKKKKKKKKKKKKKKK....']);
SP.balloon = spr([
  '....KKKKKK....', '..KKrrrrrrKK..', '.KrrwwrrrrrrK.', '.KrwwrrrrrrrK.', 'KrrwrrrrrrrrRK', 'KrrrrrrrrrrrRK', 'KrrrrrrrrrrRRK',
  'KrrrrrrrrrrRRK', '.KrrrrrrrrRRK.', '.KRrrrrrrRRRK.', '..KRRrrrRRRK..', '...KKRRRRKK...', '.....KRRK.....', '......KK......']);
SP.coal0 = spr([
  '....KKKKKK....', '..KKkkzzkkKK..', '.KkzzkkkkzkkK.', '.KkkkkkkkkkkK.', 'KzkeyKkkKyekkK', 'KkkeeKkkKeekkK', 'KkkkkkkkkkkzkK',
  'KkzkKeKeKekkkK', 'KkkkkeyeyekkkK', '.KkkzkkkkkkkK.', '..KKkkkzkkKK..', '....KKKKKK....']);
SP.coal1 = spr([
  '..............', '..............', '...KKKKKKKK...', '.KKkzzkkkkkKK.', 'KkkkkkkkkkzkkK', 'KzkeyKkkKyekkK', 'KkkeeKkkKeekkK',
  'KkzkKeKeKekkkK', 'KkkkkeyeyekkkK', 'KkkzkkkkkkkkkK', '.KkkkkzkkkkkK.', '..KKKKKKKKKK..']);
SP.lump = spr(['..KKKK..', '.KkzkkK.', 'KkzzkkkK', 'KkkkkzkK', 'KkekkkkK', '.KkkkzK.', '..KKKK..']);
SP.ball = spr(['..KKK..', '.KwwwK.', 'KwwwwWK', 'KwwwWWK', 'KwWWWBK', '.KWBBK.', '..KKK..']);

// ---------- Пленники ----------
const SNOWMAN = [
  '.....KKKKKK.....', '.....KkkkkK.....', '.....KkkkkK.....', '.....KrrrrK.....', '...KKKKKKKKKK...', '....KwwwwwwK....', '...KwwwwwwwwK...',
  '...KwwKwwKwWK...', '...KwwKwwKwWK...', '...KwpweeewWK...', '....KwwwwwWK....', '...KrrrrrrrRK...', '..KwKrrKKKKwwK..', 'oKwwwrRKwwwwwWKo',
  '.owwwKKwKwwwwWo.', '.KwwwwwwwwwwWWK.', '.KwwwwwwKwwwWWK.', '.KWwwwwwwwwWWBK.', '..KWWwwwwWWBBK..', '...KKKKKKKKKK...'];
SP.snowman = spr(SNOWMAN);
SP.snowman_up = spr(SNOWMAN.map((r, i) => i === 13 ? '.KwwwrRKwwwwwWK.' : i === 14 ? '.KwwwKKwKwwwwWK.' : i === 9 ? 'o..KwpweeewWK..o' : i === 10 ? '.o..KwwwwwWK..o.' : i === 11 ? '..oKrrrrrrrRKo..' : r));
SP.santa = spr([
  '........KKKKKKK.........', '.....KKKrrrrrrrKK.......', '....KrrrrrrrrrrrrK......', '...KrrRrrrrrrrrrrrK.....', '..KrrRKrrrrrrrrrrrrK....', '.KwwKKKwwwwwwwwwwwwwK...',
  'KwwwwKwwwwwwwwwwwwwwwK..', 'KwwWWKWWWWWWWWWWWWWWWK..', '.KKKK.KKsssssssssssKK...', '......KwswwssswwssKK....', '......KwssKwssKwssKK....', '......KwssKKssKKspwK....',
  '.....KwwpsssSSsssswwK...', '.....KwwwwwwSSwwwwwwK...', '.....KwwwwwwwwwwwwwwK...', '....KKwwwwwRRRwwwwwwKK..', '...KrrKwwwwwwwwwwwwKrrK.', '..KrrrKWwwwwwwwwwwWKrrrK',
  '.KrrrrrKWwwwwwwwwWKrrrrK', '.KrrrrrrKWWwwwwWWKrrrrrK', '.KwwwRrrrKKWWWWKKrrRwwwK', '.KwWWKRrrrrKKKKrrrrKwWWK', '..KgGKRrrrrwwwwrrrRKgGK.', '...KKKkkkkkyyyykkkkKKK..',
  '.....KkkkkkyKKykkkkK....', '.....KRrrrrwwwwrrrRK....', '.....KwwwwwwwwwwwwwK....', '.....KWWWWWKKWWWWWWK....', '......KkkkkKKkkkkkK.....', '.....KkkkkkKKkkkkkkK....', '.....KKKKKKKKKKKKKKK....']);

// ---------- Предметы ----------
SP.heart = spr(['.KKK.KKK.', 'KrrrKrrrK', 'KrwwrrrrK', 'KrwrrrrRK', 'KrrrrrrRK', '.KrrrrRK.', '..KrrRK..', '...KRK...', '....K....']);
SP.heart0 = spr(['.KKK.KKK.', 'KzzzKzzzK', 'KzzzzzzzK', 'KzzzzzzzK', 'KzzzzzzzK', '.KzzzzzK.', '..KzzzK..', '...KzK...', '....K....']);
SP.candy0 = spr(['.KK......KK.', 'KyyK.KK.KyyK', 'KYyyKrrKyyYK', '.KYKrwwrKYK.', '..KrrwrrrK..', '..KwrrrrwK..', '..KRwrrwRK..', '.KYKRwwRKYK.', 'KYyyKRRKyyYK', 'KyyK.KK.KyyK', '.KK......KK.']);
SP.candy1 = spr(['..KK....KK..', '.KyyK..KyyK.', '.KYyKKKKyYK.', '..KYKrwKYK..', '...KrwwrK...', '...KrrrwK...', '...KwrrRK...', '..KYKwRKYK..', '.KYyKKKKyYK.', '.KyyK..KyyK.', '..KK....KK..']);
SP.star = spr(['......KK......', '.....KyyK.....', '.....KyyK.....', '....KywyyK....', 'KKKKKwyyyKKKKK', 'KyyywyyyyyyyYK', '.KyywyyyyyyYK.', '..KyyyyyyyYK..', '...KyyyyyyK...', '..KyyyyyyyYK..', '..KyyyYYyyYK..', '.KyyYKKKKYYYK.', '.KYKK....KKYK.', '..K........K..']);
SP.cane = spr(['..KKKKK..', '.KrwwrrK.', 'KrrKKKwwK', 'KwwK.KrrK', '.KK..KrwK', '.....KwwK', '.....KrrK', '.....KrwK', '.....KwwK', '.....KrrK', '......KK.']);
SP.mitten = spr(['...KKKKK....', '..KrrrrrKK..', '..KrwrrrrrK.', 'KKKrrwrrrrK.', 'KrrKrrwrrrK.', 'KrrrrrrrrRK.', '.KRrrrrrRK..', '..KKKKKKK...', '..KwwwwwWK..', '..KWWWWWBK..', '...KKKKKK...']);
SP.cocoa = spr(['..w..w......', '...w..w.....', '..w..w......', 'KKKKKKKKK...', 'KwOwwOwwKKK.', 'KrooooorK.K.', 'KrrrwrrrK.K.', 'KrrwwwrrKKK.', 'KrrrwrrRK...', '.KrrrrRK....', '..KKKKK.....']);

SP.sign = spr(['.KKKKKKKKKKKKKK.', 'KwwwwwwwwwwwwwwK', 'KWooooooooooooWK', 'KoOOoOOOoOOoOooK', 'KooooooooooooooK', 'KoOOOoOOoOOOoooK', 'KOooooooooooooOK', '.KKKKKKOOKKKKKK.', '......KooK......', '......KoOK......', '......KooK......', '......KoOK......', '.....KwooWK.....', '....KwwwwwWK....']);
SP.spring0 = spr(['KKKKKKKKKKKKKKKK', 'KyyyyyyKKyyyyyyK', 'KYYYYYYKKYYYYYYK', 'KKKKKKKKKKKKKKKK', '.KxKKlKKxKKlKK..', '.KgggggrrgggggK.', '.KgggggrrgggggK.', '.KgwggwrrwggwgK.', '.KggggGrrGggggK.', '.KGGGGGRRGGGGGK.', '.KKKKKKKKKKKKKK.']);
SP.spring1 = spr(['KKKKKKKKKKKKKKKK', 'KyyyyyyKKyyyyyyK', 'KYYYYYYKKYYYYYYK', 'KKKKKKKKKKKKKKKK', '..KllllllllllK..', '...KKKKKKKKKK...', '..KxxxxxxxxxxK..', '...KKKKKKKKKK...', '..KllllllllllK..', '...KKKKKKKKKK...', '.KKKKlKKxKKlKK..', '.KgggggrrgggggK.', '.KgggggrrgggggK.', '.KgwggwrrwggwgK.', '.KggggGrrGggggK.', '.KGGGGGRRGGGGGK.', '.KKKKKKKKKKKKKK.']);
SP.bauble = spr(['......KKKK......', '......KyYK......', '....KKKYYKKK....', '..KKrrrrrrrrKK..', '.KrrwwrrrrrrrrK.', '.KrwwrrrrrrrrrK.', 'KrrwrrrrrrrrrrRK', 'KyyyyyyyyyyyyyYK', 'KwrwrwrwrwrwrwrK', 'KyyyyyyyyyyyyyYK', 'KrrrrrrrrrrrrRRK', '.KrrrrrrrrrrRRK.', '.KRrrrrrrrrRRRK.', '..KKRRrrrRRRKK..', '....KKKKKKKK....']);
SP.bauble2 = spr(['......KKKK......', '......KyYK......', '....KKKYYKKK....', '..KKCCCCCCCCKK..', '.KCCwwCCCCCCCCK.', '.KCwwCCCCCCCCCK.', 'KCCwCCCCCCCCCCNK', 'KwwCCwwCCwwCCwwK', 'KCwwwwwwwwwwwwCK', 'KCCwwCCwwCCwwCCK', 'KCCCCCCCCCCCCNNK', '.KCCCCCCCCCCNNK.', '.KNCCCCCCCCNNNK.', '..KKNNCCCNNNKK..', '....KKKKKKKK....']);

// ---------- Процедурные спрайты ----------
function gift(c1, c2, rib, w = 16, h = 16) {
  const a = mk(w, h), g = a.g, r = (c, x, y, W, H) => { g.fillStyle = c; g.fillRect(x, y, W, H); };
  r(PAL.K, 0, 0, w, h); r(c1, 1, 1, w - 2, h - 2); r(c2, w - 3, 2, 2, h - 3); r(c2, 1, h - 3, w - 2, 2); r(mix(c1, '#ffffff', .45), 1, 1, w - 2, 1);
  const m = w >> 1; r(rib, m - 2, 1, 4, h - 2); r(rib, 1, 6, w - 2, 3); r(mix(rib, '#000000', .25), m + 1, 1, 1, h - 2); r(mix(rib, '#000000', .25), 1, 8, w - 2, 1);
  r(PAL.K, m - 5, 2, 10, 4); r(rib, m - 4, 3, 3, 2); r(rib, m + 1, 3, 3, 2); r('#fff', m - 1, 3, 2, 3);
  return a;
}
SP.gift = fromCanvas(gift(PAL.r, PAL.R, PAL.y)); SP.gift2 = fromCanvas(gift(PAL.g, PAL.G, PAL.r)); SP.gift3 = fromCanvas(gift(PAL.C, PAL.N, PAL.w)); SP.gift4 = fromCanvas(gift(PAL.v, PAL.V, PAL.y));
{ const a = mk(16, 16), g = a.g; g.fillStyle = PAL.K; g.fillRect(0, 0, 16, 16); g.fillStyle = '#7d5a4e'; g.fillRect(1, 1, 14, 14); g.fillStyle = '#5d4040'; g.fillRect(1, 12, 14, 3); g.fillRect(13, 1, 2, 14); g.fillStyle = '#93705f'; g.fillRect(3, 3, 2, 2); g.fillRect(11, 3, 2, 2); g.fillRect(3, 10, 2, 2); g.fillRect(11, 10, 2, 2); SP.used = fromCanvas(a); }
{ // снежный кирпич — ломается
  const a = mk(16, 16), g = a.g; g.fillStyle = PAL.K; g.fillRect(0, 0, 16, 16);
  [[1, 1, 9, 4], [11, 1, 4, 4], [1, 6, 4, 4], [6, 6, 9, 4], [1, 11, 9, 4], [11, 11, 4, 4]].forEach(([x, y, w, h]) => { g.fillStyle = PAL.W; g.fillRect(x, y, w, h); g.fillStyle = '#fff'; g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h); g.fillStyle = PAL.B; g.fillRect(x, y + h - 1, w, 1); });
  SP.brick = fromCanvas(a);
}
{ // клетка
  const a = mk(28, 32), g = a.g, r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  r(PAL.K, 12, 0, 4, 3); r(PAL.K, 1, 2, 26, 5); r(PAL.x, 2, 3, 24, 3); r(PAL.l, 2, 3, 24, 1); r(PAL.K, 0, 27, 28, 5); r(PAL.x, 1, 28, 26, 3); r(PAL.l, 1, 28, 26, 1);
  for (let i = 0; i < 5; i++) { const x = 2 + i * 5 + (i > 2 ? 1 : 0) + (i > 3 ? 0 : 0); r(PAL.K, x + 2, 6, 1, 22); r(PAL.l, x + 1, 6, 1, 22); if (i === 0 || i === 4) r(PAL.K, x, 6, 1, 22); }
  r(PAL.K, 10, 21, 8, 8); r(PAL.y, 11, 22, 6, 6); r(PAL.Y, 11, 26, 6, 2); r(PAL.K, 13, 24, 2, 3);
  SP.cage = fromCanvas(a);
}
{ // ёлочка-чекпоинт
  for (const on of [0, 1]) {
    const a = mk(24, 34), g = a.g, r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    r(PAL.K, 9, 27, 6, 7); r(PAL.o, 10, 28, 4, 5);
    const tier = (y0, n, w0) => { for (let i = 0; i < n; i++) { const w = w0 + i; r(PAL.K, 12 - w - 1, y0 + i, w * 2 + 2, 1); } for (let i = 0; i < n; i++) { const w = w0 + i; r(i < 2 ? '#fff' : PAL.g, 12 - w, y0 + i, w * 2, 1); if (i >= 2) r(PAL.G, 12 + (w >> 2), y0 + i, w - (w >> 2), 1); } r(PAL.K, 12 - w0 - n, y0 + n, (w0 + n) * 2, 1); };
    tier(19, 8, 3); tier(12, 7, 2); tier(5, 7, 1);
    const L = on ? [PAL.r, PAL.y, PAL.c, PAL.m] : [PAL.X, PAL.X, PAL.X, PAL.X];
    [[10, 9], [14, 11], [8, 16], [13, 17], [16, 18], [6, 24], [10, 23], [15, 24], [18, 25]].forEach(([x, y], i) => r(L[i % 4], x, y, 2, 2));
    r(PAL.K, 9, 0, 6, 6); r(on ? PAL.y : PAL.x, 10, 1, 4, 4); r(on ? '#fff' : PAL.l, 11, 1, 1, 3);
    SP['tree' + on] = fromCanvas(a);
  }
}
{ // сосулька
  const a = mk(12, 20), g = a.g; for (let y = 0; y < 20; y++) { const w = Math.max(1, Math.round(5 * (1 - y / 20) + .4)); g.fillStyle = PAL.K; g.fillRect(6 - w - 1, y, w * 2 + 2, 1); g.fillStyle = PAL.c; g.fillRect(6 - w, y, w * 2, 1); g.fillStyle = '#fff'; g.fillRect(6 - w + (w > 2 ? 1 : 0), y, Math.max(1, w >> 1), 1); g.fillStyle = PAL.C; g.fillRect(6 + w - 1, y, 1, 1); }
  g.fillStyle = '#fff'; g.fillRect(0, 0, 12, 3); g.fillStyle = PAL.K; g.fillRect(0, 0, 12, 1); SP.icicle = fromCanvas(a);
}

// ===== Пиксельный шрифт 5x7 (кириллица, латиница, цифры) =====
const GL = {
  'А': 'ehhvhhh', 'Б': 'vgguhhu', 'В': 'uhhuhhu', 'Г': 'vgggggg', 'Д': '6aaaavh', 'Е': 'vgguggv', 'Ё': 'a0vgugv', 'Ж': 'lle4ell', 'З': 'eh161he', 'И': 'hhjlphh', 'Й': 'a4hjlph',
  'К': 'hikokih', 'Л': '799999h', 'М': 'hrllhhh', 'Н': 'hhhvhhh', 'О': 'ehhhhhe', 'П': 'vhhhhhh', 'Р': 'uhhuggg', 'С': 'ehggghe', 'Т': 'v444444', 'У': 'hhhf1he', 'Ф': '4ellle4', 'Х': 'hha4ahh',
  'Ц': 'iiiiiv1', 'Ч': 'hhhf111', 'Ш': 'llllllv', 'Щ': 'lllllv1', 'Ъ': 'o88e99e', 'Ы': 'hhhpllp', 'Ь': 'ggguhhu', 'Э': 'eh171he', 'Ю': 'illtlli', 'Я': 'fhhf59h',
  '0': 'ehjlphe', '1': '4c4444e', '2': 'eh1248v', '3': 'v2421he', '4': '26aiv22', '5': 'vgu11he', '6': '68guhhe', '7': 'v124888', '8': 'ehhehhe', '9': 'ehhf12c',
  'A': 'ehhvhhh', 'B': 'uhhuhhu', 'C': 'ehggghe', 'D': 'uhhhhhu', 'E': 'vgguggv', 'F': 'vgguggg', 'G': 'ehgnhhf', 'H': 'hhhvhhh', 'I': 'e44444e', 'J': '72222ic', 'K': 'hikokih', 'L': 'ggggggv', 'M': 'hrllhhh', 'N': 'hhpljhh', 'O': 'ehhhhhe',
  'P': 'uhhuggg', 'Q': 'ehhhlid', 'R': 'uhhukih', 'S': 'fgge11u', 'T': 'v444444', 'U': 'hhhhhhe', 'V': 'hhhhha4', 'W': 'hhhllla', 'X': 'hha4ahh', 'Y': 'hhha444', 'Z': 'v1248gv',
  '.': '00000cc', ',': '0000c48', '!': '4444404', '?': 'eh12404', '-': '000e000', '—': '000v000', ':': '0cc0cc0', '/': '01248g0', '+': '044v440', '(': '2488842', ')': '8422248', '«': '05aka50', '»': '0ka5ak0', "'": '4480000', '×': '00a4a00',
  '→': '042v240', '←': '048v840', '↑': '04el444', '↓': '444le40', '%': 'op248j3'
};
const glyphCache = {};
function glyph(ch, col) {
  const k = ch + col; if (glyphCache[k]) return glyphCache[k];
  const c = mk(5, 7), d = GL[ch]; if (!d) return glyphCache[k] = c; c.g.fillStyle = col;
  for (let y = 0; y < 7; y++) { const v = parseInt(d[y], 32); for (let x = 0; x < 5; x++) if (v >> (4 - x) & 1) c.g.fillRect(x, y, 1, 1); }
  return glyphCache[k] = c;
}
const textW = s => s.length * 6 - 1;
// o: {a:'c'|'r', sh: цвет тени/обводки, ol: полная обводка, s: масштаб}
function text(g, s, x, y, col = '#ffffff', o = {}) {
  s = String(s).toUpperCase(); const k = o.s || 1, w = textW(s) * k;
  x = Math.round(o.a === 'c' ? x - w / 2 : o.a === 'r' ? x - w : x); y = Math.round(y);
  const put = (dx, dy, c) => { for (let i = 0; i < s.length; i++) if (s[i] !== ' ') g.drawImage(glyph(s[i], c), x + dx + i * 6 * k, y + dy, 5 * k, 7 * k); };
  if (o.ol) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, 1], [1, 1], [0, 2]]) put(a * k, b * k, o.ol);
  if (o.sh) put(k, k, o.sh);
  put(0, 0, col);
}
function wrap(s, n) { const out = []; for (const para of s.split('\n')) { let line = ''; for (const w of para.split(' ')) { if ((line + ' ' + w).trim().length > n) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } out.push(line); } return out; }

// Рамка окна
function panel(g, x, y, w, h, fill = '#241a45', edge = '#ffffff') {
  x |= 0; y |= 0; w |= 0; h |= 0; g.fillStyle = PAL.K; g.fillRect(x + 1, y, w - 2, h); g.fillRect(x, y + 1, w, h - 2);
  g.fillStyle = edge; g.fillRect(x + 2, y + 1, w - 4, h - 2); g.fillRect(x + 1, y + 2, w - 2, h - 4); g.fillStyle = fill; g.fillRect(x + 3, y + 3, w - 6, h - 6);
}
// «Пиксельное» свечение — ступенчатые круги
function glow(g, x, y, r, col, a = .12) { g.fillStyle = col; const ga = g.globalAlpha; g.globalAlpha = a; for (const k of [1, .68, .38]) disc(g, x, y, r * k); g.globalAlpha = ga; }
function disc(g, cx, cy, r) { cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r); for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g.fillRect(cx - w, cy + y, w * 2, 1); } }
