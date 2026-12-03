// ---------------------------------------------------------------- effects: smoke, dust, sparks, turbo flame, fireworks, skid marks
const FX = (() => {
  const N = 3000, F = { n: 0 };
  const P = new Float32Array(N * 12);   // x y z, vx vy vz, life, maxLife, size, grow, kind, seed
  const col = new Float32Array(N * 4), inst = new Float32Array(N * 12); let head = 0;
  const rnd = Math.random;
  F.emit = function (p, v, life, size, grow, kind, c) {
    const i = head; head = (head + 1) % N; const o = i * 12;
    P[o] = p[0]; P[o + 1] = p[1]; P[o + 2] = p[2]; P[o + 3] = v[0]; P[o + 4] = v[1]; P[o + 5] = v[2]; P[o + 6] = life; P[o + 7] = life; P[o + 8] = size; P[o + 9] = grow; P[o + 10] = kind; P[o + 11] = rnd() * 6.28;
    col[i * 4] = c[0]; col[i * 4 + 1] = c[1]; col[i * 4 + 2] = c[2]; col[i * 4 + 3] = c[3];
  };
  // kinds: 0 smoke/dust (blended), 1 spark (added, falls), 2 flame (added, no gravity), 3 firework ember
  F.update = function (dt) {
    let n = 0;
    for (let i = 0; i < N; i++) {
      const o = i * 12; if (P[o + 6] <= 0) continue;
      P[o + 6] -= dt; const k = P[o + 10];
      if (k === 1 || k === 3) { P[o + 4] -= (k === 1 ? 14 : 4) * dt; const dr = k === 3 ? 1 - 1.2 * dt : 1 - 0.4 * dt; P[o + 3] *= dr; P[o + 4] *= dr; P[o + 5] *= dr; }
      else if (k === 0) { const dr = 1 - 1.6 * dt; P[o + 3] *= dr; P[o + 5] *= dr; P[o + 4] = P[o + 4] * dr + 0.5 * dt; }
      P[o] += P[o + 3] * dt; P[o + 1] += P[o + 4] * dt; P[o + 2] += P[o + 5] * dt; P[o + 8] += P[o + 9] * dt;
      const t = Math.max(P[o + 6], 0) / P[o + 7], q = n * 12;
      inst[q] = P[o]; inst[q + 1] = P[o + 1]; inst[q + 2] = P[o + 2]; inst[q + 3] = P[o + 8];
      inst[q + 4] = col[i * 4]; inst[q + 5] = col[i * 4 + 1]; inst[q + 6] = col[i * 4 + 2];
      inst[q + 7] = col[i * 4 + 3] * (k === 0 ? Math.min(1, (1 - t) * 6) * t : t);
      inst[q + 8] = P[o + 11] + (1 - t) * (k === 0 ? 1.2 : 0); inst[q + 9] = k === 0 ? 0 : 1; inst[q + 10] = 0; inst[q + 11] = 0; n++;
    }
    F.n = n; return inst;
  };
  F.clear = () => { P.fill(0); head = 0; F.n = 0; Skid.clear(); };
  // what a car throws up this frame
  F.car = function (c, dt, env) {
    const sp = Math.abs(c.vx), rear = (side) => V3.madd(V3.madd(V3.madd(c.pos, c.fwd, -1.5), c.left, side * 0.86), c.up, 0.12);
    const smokeAmt = (c.slip > 0.12 ? Math.min(1, (c.slip - 0.1) * 6) : 0) + (c.isPlayer && c.thr > 0.5 && sp < 13 && sp > 0.3 && !c.off ? 0.7 : 0) + (c.brk > 0.5 && sp > 45 && c.isPlayer ? 0.25 : 0);
    if (smokeAmt > 0.05 && !c.off && sp > 2) for (const side of [-1, 1]) if (rnd() < smokeAmt * dt * 110) {
      const p = rear(side); F.emit(p, [c.fwd[0] * sp * 0.25 + (rnd() - 0.5) * 2, 0.6 + rnd(), c.fwd[2] * sp * 0.25 + (rnd() - 0.5) * 2], 0.9 + rnd() * 0.9, 0.6, 3.2, 0, [0.9, 0.9, 0.93, 0.3 + 0.3 * smokeAmt]);
    }
    if (c.off && sp > 6) for (const side of [-1, 1]) if (rnd() < dt * 55) {
      const p = rear(side), sc = env.shoulderCol, g = env.grass; F.emit(p, [c.fwd[0] * sp * 0.3 + (rnd() - 0.5) * 3, 1 + rnd() * 2, c.fwd[2] * sp * 0.3 + (rnd() - 0.5) * 3], 1.1 + rnd(), 0.7, 3.4, 0, g ? [0.35, 0.3, 0.2, 0.3] : [sc[0] * 1.3, sc[1] * 1.3, sc[2] * 1.3, 0.5]);
    }
    if (c.boosting) for (const side of [-1, 1]) for (let k = 0; k < 2; k++) {
      const p = V3.madd(V3.madd(V3.madd(c.pos, c.fwd, -2.5 - rnd() * 0.3), c.left, side * 0.36), c.up, 0.25);
      F.emit(p, [c.fwd[0] * (sp - 9) + (rnd() - 0.5), (rnd() - 0.3), c.fwd[2] * (sp - 9) + (rnd() - 0.5)], 0.12 + rnd() * 0.1, 0.34, -1.6, 2, rnd() < 0.5 ? [0.25, 0.5, 1.0, 0.9] : [1.0, 0.55, 0.15, 0.8]);
    }
    // skid marks from the rear tyres
    const mark = !c.off && sp > 6 && (c.slip > 0.16 || (c.isPlayer && c.brk > 0.5 && sp > 40)) ? Math.min(1, 0.45 + c.slip * 2) : 0;
    if (c.isPlayer || mark) Skid.feed(c, mark);
  };
  F.sparks = function (p, dir, n, power) {
    for (let i = 0; i < n; i++) F.emit(p, [dir[0] * power * (0.4 + rnd()) + (rnd() - 0.5) * 6, 1 + rnd() * 5, dir[2] * power * (0.4 + rnd()) + (rnd() - 0.5) * 6], 0.25 + rnd() * 0.5, 0.09 + rnd() * 0.08, 0, 1, [1, 0.6 + rnd() * 0.3, 0.2, 1]);
  };
  F.firework = function (p) {
    const hue = rnd(), c = [0.5 + 0.5 * Math.cos(hue * 6.28), 0.5 + 0.5 * Math.cos(hue * 6.28 + 2.1), 0.5 + 0.5 * Math.cos(hue * 6.28 + 4.2), 1];
    for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, b = Math.acos(rnd() * 2 - 1), s = 16 + rnd() * 10; F.emit(p, [Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s, Math.sin(b) * Math.sin(a) * s], 1.2 + rnd() * 0.9, 0.9, -0.3, 3, c); }
  };
  return F;
})();
// dark ribbons left on the road: a ring of quads, the oldest written over
const Skid = (() => {
  const MAXQ = 1400, S = { mesh: null, count: 0 }, data = new Float32Array(MAXQ * 6 * 10); let q = 0, used = 0; const last = new Map();
  S.init = function () { S.mesh = GL.mesh(data, [[0, 3], [1, 3], [2, 4]], null, { dynamic: true }); S.mesh.count = 0; };
  S.clear = function () { q = 0; used = 0; last.clear(); data.fill(0); S.dirty = true; if (S.mesh) S.mesh.count = 0; };
  S.feed = function (c, a) {
    for (const side of [-1, 1]) {
      const key = c.i * 2 + (side > 0 ? 1 : 0), ctr = V3.madd(V3.madd(V3.madd(c.pos, c.fwd, -1.45), c.left, side * 0.86), c.up, 0.035);
      const l = V3.madd(ctr, c.left, 0.15), r = V3.madd(ctr, c.left, -0.15), prev = last.get(key);
      if (prev && a > 0 && prev.a > 0 && V3.len(V3.sub(ctr, prev.c)) < 6) {
        if (V3.len(V3.sub(ctr, prev.c)) < 0.7) continue;
        const o = q * 60, put = (k, p, u, al) => { const b = o + k * 10; data[b] = p[0]; data[b + 1] = p[1]; data[b + 2] = p[2]; data[b + 6] = u; data[b + 9] = al; };
        put(0, prev.l, 0, prev.a); put(1, prev.r, 1, prev.a); put(2, r, 1, a); put(3, prev.l, 0, prev.a); put(4, r, 1, a); put(5, l, 0, a);
        q = (q + 1) % MAXQ; used = Math.min(MAXQ, used + 1); S.dirty = true;
      }
      last.set(key, { c: ctr, l, r, a });
    }
  };
  S.flush = function () { if (!S.dirty) return; const gl = GL.gl; gl.bindBuffer(gl.ARRAY_BUFFER, S.mesh.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, used * 60); S.mesh.count = used * 6; S.dirty = false; };
  return S;
})();
