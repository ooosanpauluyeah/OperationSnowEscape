'use strict';
// ===== Чиптюн: мелодии из общественного достояния + эффекты =====
const AU = (() => {
  let ac, master, mus, sfxG, noise, timer, song = null, pos = 0, next = 0, muted = false, wanted = null;
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const hz = s => { let m = N[s[0]], i = 1; if (s[1] === '#') { m++; i++; } if (s[1] === 'b') { m--; i++; } return 440 * Math.pow(2, (m + (+s[i] + 1) * 12 - 69) / 12); };
  const P = s => s.trim().split(/\s+/).filter(x => x !== '|').map(t => { const [n, d] = t.split('/'); return [n === '-' ? 0 : hz(n), +(d || 1)]; });
  // длительности в четвертях; аккорды — по такту
  const SONGS = {
    jingle: { bpm: 176, beat: 4, lead: P(`G4 E5 D5 C5 | G4/3 G4/.5 G4/.5 | G4 E5 D5 C5 | A4/4 | A4 F5 E5 D5 | B4/4 | G5 G5 F5 D5 | E5/4 |
      G4 E5 D5 C5 | G4/4 | G4 E5 D5 C5 | A4/3 A4 | A4 F5 E5 D5 | G5 G5 G5 G5 | A5 G5 F5 D5 | C5/2 G5/2 |
      E5 E5 E5/2 | E5 E5 E5/2 | E5 G5 C5/1.5 D5/.5 | E5/4 | F5 F5 F5/1.5 F5/.5 | F5 E5 E5 E5/.5 E5/.5 | E5 D5 D5 E5 | D5/2 G5/2 |
      E5 E5 E5/2 | E5 E5 E5/2 | E5 G5 C5/1.5 D5/.5 | E5/4 | F5 F5 F5/1.5 F5/.5 | F5 E5 E5 E5/.5 E5/.5 | G5 G5 F5 D5 | C5/4`),
      ch: 'C C C F F G G C C C C F F G G C C C C C F C D G C C C C F C G C' },
    yolka: { bpm: 112, beat: 2, lead: P(`E5/.5 E5/.5 D5/.5 E5/.5 | C5/.5 G4/.5 G4/.5 G4/.5 | E5/.5 E5/.5 F5/.5 D5/.5 | G5/1.5 G4/.5 |
      A4/.5 A4/.5 F5/.5 F5/.5 | E5/.5 D5/.5 C5/.5 G4/.5 | E5/.5 E5/.5 D5/.5 D5/.5 | C5/1.5 G4/.5 |
      E5/.5 E5/.5 D5/.5 E5/.5 | C5/.5 G4/.5 G4/.5 G4/.5 | E5/.5 E5/.5 F5/.5 D5/.5 | G5/1.5 G4/.5 |
      A4/.5 A4/.5 F5/.5 F5/.5 | E5/.5 D5/.5 C5/.5 G4/.5 | E5/.5 E5/.5 D5/.5 D5/.5 | C5/2`),
      ch: 'C C G G F C G C C C G G F C G C' },
    bells: { bpm: 168, beat: 3, minor: 1, lead: P((`Bb4 A4/.5 Bb4/.5 G4 | `.repeat(8)) + (`D5 C5/.5 D5/.5 Bb4 | `.repeat(4)) + `G5/.5 G5/.5 G5/.5 F5/.5 Eb5/.5 D5/.5 | C5 C5/.5 D5/.5 Eb5 | D5 G4 G4/.5 A4/.5 | Bb4/.5 C5/.5 D5 G4 | D5 C5/.5 D5/.5 Bb4 | D5 C5/.5 D5/.5 Bb4 | ` + (`Bb4 A4/.5 Bb4/.5 G4 | `.repeat(4)) + `G5/3 | F5/3 | Eb5/3 | D5/3`),
      ch: 'g F Eb D g F Eb D g F Eb D Eb F g D g D g F Eb D g F Eb D' },
    halls: { bpm: 168, beat: 4, lead: P(`G5/1.5 F5/.5 E5 D5 | C5 D5 E5 C5 | D5/.5 E5/.5 F5/.5 D5/.5 E5/1.5 D5/.5 | C5 B4 C5/2 | G5/1.5 F5/.5 E5 D5 | C5 D5 E5 C5 | D5/.5 E5/.5 F5/.5 D5/.5 E5/1.5 D5/.5 | C5 B4 C5/2 |
      D5/1.5 E5/.5 F5 D5 | E5/1.5 F5/.5 G5 D5 | E5/.5 F#5/.5 G5 A5/.5 B5/.5 C6 | B5 A5 G5/2 | G5/1.5 F5/.5 E5 D5 | C5 D5 E5 C5 | A5/.5 A5/.5 A5/.5 A5/.5 G5/1.5 F5/.5 | E5 D5 C5/2`),
      ch: 'C C G C C C G C G C G G C C F C' },
    wish: { bpm: 150, beat: 3, lead: P(`C5 C5/.5 D5/.5 C5/.5 B4/.5 | A4 A4 A4 | D5 D5/.5 E5/.5 D5/.5 C5/.5 | B4 G4 G4 | E5 E5/.5 F5/.5 E5/.5 D5/.5 | C5 A4 G4/.5 G4/.5 | A4 D5 B4 | C5/2 G4 |
      C5 C5 C5 | B4/2 B4 | C5 B4 A4 | G4/2 D5 | E5 D5 C5 | G5 G4 G4/.5 G4/.5 | A4 D5 B4 | C5/3`), ch: 'C F D G E a F C C G F G C C F C' }
  };
  const CH = { C: ['C3', 'E4', 'G4'], F: ['F3', 'F4', 'A4'], G: ['G3', 'D4', 'G4'], D: ['D3', 'D4', 'F#4'], E: ['E3', 'E4', 'G#4'], a: ['A2', 'E4', 'A4'], g: ['G3', 'D4', 'G4'], Eb: ['Eb3', 'Eb4', 'G4'], A: ['A2', 'E4', 'A4'] };
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination); mus = ac.createGain(); mus.gain.value = .34; mus.connect(master); sfxG = ac.createGain(); sfxG.gain.value = .6; sfxG.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    timer = setInterval(tick, 60); if (wanted) play(wanted);
  }
  function tone(f, t, d, type, v, out, f2, a = .005) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .02); }
  function hiss(t, d, v, fr, out, type = 'highpass') { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = type; f.frequency.value = fr; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
  function play(n, fast) { wanted = n; if (!ac || (song && song.n === n && !fast)) return; if (!n) { song = null; return; } const S = SONGS[n]; song = { n, S, i: 0, li: 0, lt: 0, bt: 0, bar: 0, k: 60 / (S.bpm * (fast || 1)), ch: S.ch.split(' ') }; song.lt = song.bt = ac.currentTime + .08; song.b = 0; }
  function tick() {
    if (!song || ac.state !== 'running') return; const now = ac.currentTime, h = now + .25; if (song.lt < now - .5) { song.lt = song.bt = now + .05; song.li = 0; song.b = 0; }
    while (song.lt < h) { const [f, d] = song.S.lead[song.li], D = d * song.k; if (f) { tone(f, song.lt, D * .95, 'square', .16, mus); tone(f * 2, song.lt, Math.min(.25, D * .6), 'triangle', .14, mus); } song.lt += D; song.li = (song.li + 1) % song.S.lead.length; }
    while (song.bt < h) { const bt = song.S.beat, b = song.b % bt, c = CH[song.ch[Math.floor(song.b / bt) % song.ch.length]] || CH.C, k = song.k, t = song.bt; if (b === 0 || (bt === 4 && b === 2)) tone(hz(c[0]) * (b ? .75 : .5) * (song.n === 'bells' && b ? 1 : 1), t, k * .9, 'triangle', .5, mus); else { tone(hz(c[1]), t, k * .4, 'square', .05, mus); tone(hz(c[2]), t, k * .4, 'square', .05, mus); } for (let i = 0; i < 2; i++) hiss(t + i * k / 2, .05, i ? .05 : .09, 8000, mus); if (song.n === 'bells') for (let i = 0; i < 2; i++) tone(hz(c[1 + i]) * 2, t + i * k / 2, .12, 'sine', .07, mus); song.bt += k; song.b++; }
  }
  const FX = {
    jump: t => tone(260, t, .16, 'square', .16, sfxG, 620), wjump: t => tone(340, t, .16, 'square', .16, sfxG, 780), throw: t => { hiss(t, .1, .25, 1800, sfxG, 'bandpass'); tone(700, t, .08, 'triangle', .2, sfxG, 300); },
    splat: t => hiss(t, .12, .35, 900, sfxG, 'lowpass'), candy: t => { tone(1046, t, .07, 'square', .1, sfxG); tone(1568, t + .06, .14, 'square', .1, sfxG); }, heart: t => [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * .06, .14, 'square', .11, sfxG)),
    stomp: t => { tone(420, t, .14, 'square', .2, sfxG, 110); hiss(t, .08, .3, 700, sfxG, 'lowpass'); }, hurt: t => tone(500, t, .3, 'sawtooth', .22, sfxG, 90), die: t => [600, 500, 400, 260, 180].forEach((f, i) => tone(f, t + i * .11, .16, 'square', .16, sfxG, f * .8)),
    spring: t => tone(200, t, .3, 'square', .18, sfxG, 1100), block: t => { tone(180, t, .1, 'square', .2, sfxG, 90); }, brk: t => { hiss(t, .2, .4, 1400, sfxG); tone(160, t, .12, 'square', .15, sfxG, 60); }, check: t => [659, 880, 1108, 1318].forEach((f, i) => tone(f, t + i * .09, .25, 'triangle', .28, sfxG)),
    free: t => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, t + i * .08, .18, 'square', .13, sfxG)), clink: t => { tone(1900, t, .06, 'square', .1, sfxG); tone(2600, t + .02, .1, 'square', .06, sfxG); }, boss: t => { tone(120, t, .4, 'sawtooth', .3, sfxG, 50); hiss(t, .3, .4, 500, sfxG, 'lowpass'); },
    boom: t => { hiss(t, .5, .6, 400, sfxG, 'lowpass'); tone(90, t, .4, 'square', .3, sfxG, 30); }, cough: t => tone(220, t, .12, 'sawtooth', .16, sfxG, 140), win: t => [523, 523, 523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, t + i * .13, .22, 'square', .16, sfxG)), ui: t => tone(880, t, .06, 'square', .1, sfxG), crack: t => hiss(t, .1, .25, 3000, sfxG), type: t => tone(520, t, .02, 'square', .04, sfxG),
    fw: t => { tone(300, t, .35, 'sine', .1, sfxG, 1400); hiss(t + .35, .5, .3, 900, sfxG, 'lowpass'); }
  };
  return { init, play, stop: () => { song = null; wanted = null; }, fx: n => { if (ac && !muted && ac.state === 'running') FX[n](ac.currentTime); }, toggle: () => { muted = !muted; if (master) master.gain.value = muted ? 0 : .5; return muted; }, setMuted: m => { muted = m; if (master) master.gain.value = m ? 0 : .5; }, get muted() { return muted; } };
})();
