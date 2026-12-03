// ---------------------------------------------------------------- sound: every voice is synthesised (engines, tyres, wind, crowd, music)
const Sound = (() => {
  const A = { ctx: null, on: false, sfxVol: 0.8, musVol: 0.55, music: { on: false, level: 0 } };
  let master, sfx, mus, eng, rivals = [], squeal, wind, rumble, turbo, crowd, noiseBuf;
  try { const s = +localStorage.getItem('fl.sfx'), m = +localStorage.getItem('fl.mus'); if (localStorage.getItem('fl.sfx') !== null) A.sfxVol = s; if (localStorage.getItem('fl.mus') !== null) A.musVol = m; } catch (e) { }
  const mk = (type, o = {}) => { const n = A.ctx['create' + type](); for (const k in o) { if (n[k] && n[k].setValueAtTime) n[k].value = o[k]; else n[k] = o[k]; } return n; };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
  const set = (p, v, tc = 0.04) => p.setTargetAtTime(v, A.ctx.currentTime, tc);
  function shaper(k) { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * k); } return mk('WaveShaper', { curve: c, oversample: '2x' }); }
  function noiseSrc() { const s = mk('BufferSource', { buffer: noiseBuf, loop: true }); s.start(0, Math.random() * 2); return s; }
  // one engine: a rough V8 made of two saws an octave apart, a square for the bark, pushed through a shaper and a filter that opens with the throttle
  function engineVoice(full) {
    const out = mk('Gain', { gain: 0 }), lp = mk('BiquadFilter', { type: 'lowpass', frequency: 900, Q: 1.2 }), sh = shaper(full ? 2.6 : 1.8), pre = mk('Gain', { gain: 0.5 });
    const o1 = mk('Oscillator', { type: 'sawtooth' }), o2 = mk('Oscillator', { type: 'sawtooth' }), o3 = mk('Oscillator', { type: 'square' });
    const g1 = mk('Gain', { gain: 0.55 }), g2 = mk('Gain', { gain: 0.5 }), g3 = mk('Gain', { gain: 0.16 });
    o1.connect(g1).connect(pre); o2.connect(g2).connect(pre); o3.connect(g3).connect(pre);
    // the lope: the level wobbles at a quarter of the firing rate
    const lfo = mk('Oscillator', { type: 'sine' }), lg = mk('Gain', { gain: 0.22 }); lfo.connect(lg).connect(pre.gain);
    chain(pre, sh, lp, out); out.connect(sfx);
    [o1, o2, o3, lfo].forEach(o => o.start());
    const v = { out, lp, o1, o2, o3, lfo, lg };
    v.set = (rpm, thr, gain) => { const f = rpm / 60 * 2; set(o1.frequency, f, 0.03); set(o2.frequency, f * 0.5 * 1.006, 0.03); set(o3.frequency, f * 1.5, 0.03); set(lfo.frequency, f / 4, 0.05);
      set(lp.frequency, 260 + rpm * (0.16 + 0.42 * thr), 0.05); set(lg.gain, 0.3 - 0.2 * rpm / 9000, 0.1); set(out.gain, gain, 0.05); };
    return v;
  }
  A.start = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    A.ctx = new AC(); const ctx = A.ctx, sr = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, sr * 3, sr); { const d = noiseBuf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.6 + w * 0.4; d[i] = w * 0.6 + b * 0.4; } }
    master = mk('Gain', { gain: 0.9 }); const comp = mk('DynamicsCompressor', { threshold: -14, ratio: 5, attack: 0.004, release: 0.2 }); chain(master, comp, ctx.destination);
    sfx = mk('Gain', { gain: A.sfxVol }); mus = mk('Gain', { gain: A.musVol }); sfx.connect(master); mus.connect(master);
    eng = engineVoice(true); for (let i = 0; i < 3; i++) rivals.push(engineVoice(false));
    const voice = (type, f, q) => { const g = mk('Gain', { gain: 0 }), fl = mk('BiquadFilter', { type, frequency: f, Q: q }); chain(noiseSrc(), fl, g, sfx); return { g, f: fl }; };
    squeal = voice('bandpass', 1900, 7); squeal.b = voice('bandpass', 2700, 9); wind = voice('lowpass', 500, 0.4); rumble = voice('lowpass', 140, 1.5); crowd = voice('bandpass', 950, 0.5);
    turbo = voice('bandpass', 1200, 2.5); turbo.o = mk('Oscillator', { type: 'sawtooth', frequency: 900 }); turbo.og = mk('Gain', { gain: 0 }); chain(turbo.o, turbo.og, sfx); turbo.o.start();
    { const l = mk('Oscillator', { type: 'sine', frequency: 0.23 }), lg = mk('Gain', { gain: 250 }); l.connect(lg).connect(crowd.f.frequency); l.start(); }
    A.on = true; Music.init(ctx, mus);
  };
  A.vol = function () { if (!A.ctx) return; set(sfx.gain, A.sfxVol, 0.05); set(mus.gain, A.musVol, 0.05); try { localStorage.setItem('fl.sfx', A.sfxVol); localStorage.setItem('fl.mus', A.musVol); } catch (e) { } };
  // every frame: what the player's car and the three nearest rivals are doing
  A.update = function (p, list, camPos, o) {
    if (!A.on) return;
    if (!p || o.silent) { eng.set(900, 0, 0); rivals.forEach(r => r.set(900, 0, 0)); [squeal, squeal.b, wind, rumble, turbo].forEach(v => set(v.g.gain, 0)); set(turbo.og.gain, 0); set(crowd.g.gain, o.crowd * 0.1, 0.3); return; }
    const sp = Math.abs(p.vx);
    eng.set(p.rpm, p.thr, o.attract ? 0 : 0.2 + 0.13 * p.thr);
    const sq = o.attract ? 0 : clamp((p.slip - 0.1) * 3.5, 0, 1) * smooth(8, 22, sp) * (p.off ? 0 : 1);
    set(squeal.g.gain, sq * 0.2, 0.06); set(squeal.b.g.gain, sq * 0.09, 0.06); set(squeal.f.frequency, 1700 + p.slip * 900 + sp * 3, 0.1);
    set(wind.g.gain, o.attract ? 0.03 : Math.pow(sp / 90, 2) * 0.5, 0.1); set(wind.f.frequency, 300 + sp * 22, 0.1);
    set(rumble.g.gain, o.attract ? 0 : (p.rough || 0) * Math.min(1, sp / 25) * 0.85 + p.scrape * 2, 0.04); set(rumble.f.frequency, 110 + sp * 2 + (p.scrape > 0 ? 900 : 0), 0.04);
    const tb = p.boosting && !o.attract ? 1 : 0; set(turbo.g.gain, tb * 0.22, 0.1); set(turbo.f.frequency, 900 + sp * 14, 0.2); set(turbo.og.gain, tb * 0.03, 0.15); set(turbo.o.frequency, 700 + sp * 11, 0.2);
    set(crowd.g.gain, o.crowd * 0.16 + (o.cheer || 0) * 0.2, 0.3);
    const near = list.filter(c => c !== p || o.attract).map(c => ({ c, d: V3.len(V3.sub(c.pos, camPos)) })).sort((a, b) => a.d - b.d);
    for (let i = 0; i < 3; i++) { const n = near[i], v = rivals[i]; if (!n || n.d > 160) { v.set(2000, 0, 0); continue; }
      const rel = clamp((p.vT - n.c.vT) * (Track.delta(n.c.s, p.s) > 0 ? 1 : -1) / 340, -0.12, 0.12);
      v.set(n.c.rpm * (1 + (o.attract ? 0 : rel)), n.c.thr, Math.min(0.2, 2.6 / (n.d + 6)) * (o.attract ? 1.5 : 1)); }
  };
  A.beep = function (f, dur, vol = 0.25, type = 'square') { if (!A.on) return; const t = A.ctx.currentTime, o = mk('Oscillator', { type, frequency: f }), g = mk('Gain', { gain: 0 }); chain(o, g, sfx);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.setValueAtTime(vol, t + dur - 0.04); g.gain.linearRampToValueAtTime(0, t + dur); o.start(t); o.stop(t + dur + 0.02); };
  A.thump = function (power) { if (!A.on) return; const t = A.ctx.currentTime, p = clamp(power, 0.1, 1);
    const o = mk('Oscillator', { type: 'sine', frequency: 140 }), g = mk('Gain', { gain: 0 }); chain(o, g, sfx); o.frequency.exponentialRampToValueAtTime(40, t + 0.18); g.gain.setValueAtTime(0.5 * p, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.start(t); o.stop(t + 0.3);
    const n = noiseSrc(), f = mk('BiquadFilter', { type: 'bandpass', frequency: 1800, Q: 0.7 }), ng = mk('Gain', { gain: 0 }); chain(n, f, ng, sfx); ng.gain.setValueAtTime(0.45 * p, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.2); n.stop(t + 0.25); };
  A.whoosh = function () { if (!A.on) return; const t = A.ctx.currentTime, n = noiseSrc(), f = mk('BiquadFilter', { type: 'bandpass', frequency: 400, Q: 1.2 }), g = mk('Gain', { gain: 0 }); chain(n, f, g, sfx);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.35); g.gain.linearRampToValueAtTime(0.3, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); n.stop(t + 0.55); };
  A.boom = function () { if (!A.on) return; const t = A.ctx.currentTime, n = noiseSrc(), f = mk('BiquadFilter', { type: 'lowpass', frequency: 500 }), g = mk('Gain', { gain: 0 }); chain(n, f, g, sfx); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9); n.stop(t + 1); };
  return A;
})();
// ---- music: a driving loop in E minor, played by a step sequencer (drums, bass, stabs, and a lead that joins on the final lap)
const Music = (() => {
  const M = { ctx: null, out: null, playing: false, level: 1, lead: false, bpm: 132 }; let step = 0, next = 0, timer = 0, nb;
  const N = n => 440 * Math.pow(2, (n - 69) / 12);
  const BASS = [40, 40, 0, 40, 40, 0, 40, 43, 40, 40, 0, 40, 47, 0, 45, 43], ROOTS = [40, 40, 36, 38, 40, 40, 43, 45];
  const LEAD = [76, 0, 79, 0, 83, 0, 81, 79, 0, 76, 0, 74, 76, 0, 0, 0, 76, 0, 79, 0, 86, 0, 83, 81, 0, 79, 0, 78, 79, 0, 0, 0];
  M.init = function (ctx, out) { M.ctx = ctx; M.out = out; nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; };
  const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function osc(type, f, t, dur, v, cut, det = 0) { const c = M.ctx, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter(); o.type = type; o.frequency.value = f; o.detune.value = det; fl.type = 'lowpass'; fl.frequency.setValueAtTime(cut, t); fl.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.25), t + dur); fl.Q.value = 4; o.connect(fl).connect(g).connect(M.out); env(g, t, 0.005, dur, v); o.start(t); o.stop(t + dur + 0.05); }
  function noise(t, dur, v, type, f) { const c = M.ctx, s = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter(); s.buffer = nb; fl.type = type; fl.frequency.value = f; s.connect(fl).connect(g).connect(M.out); env(g, t, 0.001, dur, v); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); }
  function kick(t) { const c = M.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); o.connect(g).connect(M.out); env(g, t, 0.002, 0.22, 0.9); o.start(t); o.stop(t + 0.3); }
  function tick() {
    if (!M.playing) return; const c = M.ctx, sl = 60 / M.bpm / 4;
    while (next < c.currentTime + 0.12) {
      const t = next, s = step % 16, bar = Math.floor(step / 16) % 8, root = ROOTS[bar], full = M.level > 0.5;
      if (full) { if (s % 4 === 0) kick(t); if (s === 4 || s === 12) { noise(t, 0.16, 0.42, 'bandpass', 1900); osc('triangle', 190, t, 0.1, 0.25, 900); } if (s === 14 && bar % 4 === 3) noise(t, 0.1, 0.3, 'bandpass', 2400); }
      else if (s === 0 || s === 10) kick(t);
      if (s % 2 === 0 || full) noise(t, s % 4 === 2 ? 0.09 : 0.035, (s % 4 === 2 ? 0.13 : 0.07) * (full ? 1 : 0.6), 'highpass', 7500);
      const b = BASS[s]; if (b) osc('sawtooth', N(b - 40 + root - 12), t, sl * 1.6, full ? 0.34 : 0.22, full ? 900 : 500);
      if (s === 0 || s === 6 || (full && s === 11)) for (const iv of [0, 7, 12, 15]) { osc('sawtooth', N(root + 12 + iv), t, full ? 0.42 : 0.9, 0.055, full ? 2600 : 1200, 7); osc('sawtooth', N(root + 12 + iv), t, full ? 0.42 : 0.9, 0.055, full ? 2600 : 1200, -7); }
      if (M.lead && full) { const n = LEAD[step % 32]; if (n) { osc('square', N(n + (bar >= 6 ? 3 : 0)), t, sl * 1.8, 0.075, 3200); osc('sawtooth', N(n + (bar >= 6 ? 3 : 0)), t + sl * 1.5, sl, 0.02, 2000); } }
      next += sl; step++;
    }
  }
  M.play = function (level, lead) { M.level = level; M.lead = !!lead; if (!M.ctx || M.playing) return; M.playing = true; step = 0; next = M.ctx.currentTime + 0.08; timer = setInterval(tick, 40); };
  M.stop = function () { M.playing = false; clearInterval(timer); };
  return M;
})();
