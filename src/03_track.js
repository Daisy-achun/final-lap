// ---------------------------------------------------------------- track: a closed loop from a few control points
// Cars live in track coordinates: s metres along the centre line, d metres to the right of it. Everything else
// (the ribbon mesh, the racing line the rivals follow, how fast each corner can be taken, the minimap) is worked out from the samples.
const TRACKS = [
  // Redrock Town — original desert-town road course in the spirit of classic Cars-movie venues (not a franchise copy)
  { id: 'canyon', hw: 7.6, shoulder: 5.2, bankGain: 8, bankMax: 0.12, wall: 1.0, fence: 0, startAt: 0.04,
    pts: [[0, -280, 3], [0, -80, 3], [20, 140, 5], [80, 310, 10], [220, 420, 16], [390, 360, 20], [430, 200, 16], [340, 90, 11], [350, -50, 8], [480, -160, 12],
      [470, -320, 18], [340, -420, 22], [190, -360, 16], [100, -440, 9], [10, -410, 5]],
    env: { sun: [-0.55, 0.18, 0.82], sunCol: [4.0, 2.05, 0.95], skyZ: [0.08, 0.14, 0.38], skyH: [1.15, 0.48, 0.18], bounce: [0.32, 0.16, 0.08], fog: [0.95, 0.55, 0.28, 0.00055],
      night: 0, cloud: 0.4, exposure: 0.72, look: 0, t0: [0.68, 0.4, 0.22], t1: [0.55, 0.2, 0.1], t2: [0.82, 0.42, 0.2], shoulderCol: [0.55, 0.34, 0.18], grass: 0,
      wallCol: [0.15, 0.28, 0.55], accent: [0.95, 0.12, 0.08], sea: -1000, lamps: 0, town: 1 } },
  { id: 'speedway', hw: 11, shoulder: 5, bankGain: 60, bankMax: 0.36, wall: 1.3, fence: 4.2, startAt: 0.06, oval: { straight: 430, radius: 150 },
    env: { sun: [0.34, 0.80, 0.5], sunCol: [1.75, 1.8, 2.0], skyZ: [0.004, 0.007, 0.02], skyH: [0.035, 0.04, 0.075], bounce: [0.085, 0.09, 0.105], fog: [0.03, 0.04, 0.07, 0.0006],
      night: 1, cloud: 0.35, exposure: 0.95, look: 1, t0: [0.055, 0.15, 0.04], t1: [0.2, 0.2, 0.2], t2: [0.08, 0.08, 0.09], shoulderCol: [0.055, 0.15, 0.04], grass: 1,
      wallCol: [0.75, 0.6, 0.05], accent: [0.05, 0.25, 0.75], sea: -1000, lamps: 1 } },
  { id: 'coast', hw: 7.2, shoulder: 4.8, bankGain: 8, bankMax: 0.12, wall: 0.85, fence: 0, startAt: 0.03,
    pts: [[0, -350, 16], [0, -150, 18], [0, 60, 22], [30, 280, 30], [100, 440, 42], [210, 520, 52], [330, 450, 48], [300, 310, 38], [195, 210, 32], [210, 90, 28],
      [320, 10, 36], [350, -140, 44], [255, -235, 38], [160, -310, 30], [225, -415, 26], [135, -510, 20], [20, -470, 16]],
    env: { sun: [0.72, 0.28, -0.62], sunCol: [4.2, 2.4, 1.15], skyZ: [0.06, 0.22, 0.72], skyH: [1.25, 0.48, 0.22], bounce: [0.32, 0.18, 0.1], fog: [0.92, 0.72, 0.48, 0.00032],
      night: 0, cloud: 0.28, exposure: 0.78, look: 2, t0: [0.1, 0.48, 0.14], t1: [0.78, 0.72, 0.62], t2: [0.95, 0.82, 0.48], shoulderCol: [0.16, 0.46, 0.14], grass: 1,
      wallCol: [0.95, 0.92, 0.88], accent: [1.0, 0.4, 0.12], sea: 0, lamps: 0 } },
  { id: 'city', hw: 8, shoulder: 2.4, bankGain: 3, bankMax: 0.05, wall: 1.0, fence: 0, startAt: 0.05,
    pts: [[0, -300, 0], [0, -60, 0], [0, 250, 1], [55, 335, 2], [235, 350, 3], [318, 292, 3], [330, 125, 2], [398, 62, 1], [520, 50, 1], [578, -22, 2], [570, -200, 3],
      [502, -268, 3], [335, -280, 2], [272, -338, 1], [200, -420, 0], [62, -412, 0]],
    env: { sun: [0.3, 0.86, 0.36], sunCol: [0.85, 0.8, 1.05], skyZ: [0.006, 0.005, 0.02], skyH: [0.2, 0.06, 0.16], bounce: [0.07, 0.05, 0.095], fog: [0.13, 0.05, 0.14, 0.0011],
      night: 1, cloud: 0.4, exposure: 1.05, look: 3, t0: [0.035, 0.035, 0.04], t1: [0.06, 0.06, 0.07], t2: [0.05, 0.05, 0.06], shoulderCol: [0.16, 0.16, 0.17], grass: 0,
      wallCol: [0.05, 0.6, 0.7], accent: [0.85, 0.05, 0.5], sea: -1000, lamps: 0, city: 1, wet: 1 } },
];
const Track = (() => {
  const K = { n: 0, ds: 2, len: 0, def: null };
  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  K.build = function (def) {
    K.def = def;
    let pts = def.pts;
    if (def.oval) {                         // an oval is made from its numbers, not drawn by hand
      const { straight: L, radius: R } = def.oval; pts = []; const m = 14;
      for (let i = 0; i < 4; i++) pts.push([R, -L / 2 + L * i / 4, 0]);
      for (let i = 0; i < m; i++) { const a = PI * i / m; pts.push([R * Math.cos(a), L / 2 + R * Math.sin(a), 0]); }
      for (let i = 0; i < 4; i++) pts.push([-R, L / 2 - L * i / 4, 0]);
      for (let i = 0; i < m; i++) { const a = PI + PI * i / m; pts.push([R * Math.cos(a), -L / 2 + R * Math.sin(a), 0]); }
      pts = pts.map(p => [-p[0], p[1], p[2]]);            // run it anticlockwise: all left turns
    }
    // dense curve, then resampled to equal steps
    const M = pts.length, dense = [];
    for (let i = 0; i < M; i++) {
      const a = pts[(i + M - 1) % M], b = pts[i], c = pts[(i + 1) % M], d = pts[(i + 2) % M];
      for (let j = 0; j < 40; j++) { const t = j / 40; dense.push([cr(a[0], b[0], c[0], d[0], t), cr(a[2], b[2], c[2], d[2], t), cr(a[1], b[1], c[1], d[1], t)]); }
    }
    const D = dense.length, cum = [0];
    for (let i = 0; i < D; i++) cum.push(cum[i] + V3.len(V3.sub(dense[(i + 1) % D], dense[i])));
    const total = cum[D], n = Math.round(total / 2), ds = total / n;
    const off = total * (def.startAt || 0);
    const P = [];
    let j = 0;
    for (let i = 0; i < n; i++) {
      let s = (i * ds + off) % total; if (s < cum[j]) j = 0;
      while (cum[j + 1] < s) j++;
      const t = (s - cum[j]) / (cum[j + 1] - cum[j]);
      P.push(V3.lerp(dense[j], dense[(j + 1) % D], t));
    }
    K.n = n; K.ds = ds; K.len = total;
    const Tn = [], R = [], kap = new Float32Array(n), head = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = V3.norm(V3.sub(P[(i + 1) % n], P[(i + n - 1) % n])); Tn.push(t);
      R.push(V3.norm(V3.cross(t, [0, 1, 0]))); head[i] = Math.atan2(t[0], t[2]);
    }
    for (let i = 0; i < n; i++) kap[i] = wrapAngle(head[(i + 1) % n] - head[(i + n - 1) % n]) / (2 * ds);
    const smoothArr = (a, w, it) => { for (let k = 0; k < it; k++) { const b = Float32Array.from(a); for (let i = 0; i < n; i++) { let s = 0; for (let q = -w; q <= w; q++) s += b[(i + q + n) % n]; a[i] = s / (2 * w + 1); } } };
    smoothArr(kap, 3, 2);
    // banking follows the corner, eased in and out
    const bank = new Float32Array(n);
    for (let i = 0; i < n; i++) bank[i] = clamp(kap[i] * def.bankGain, -def.bankMax, def.bankMax);
    if (def.oval) for (let i = 0; i < n; i++) bank[i] = Math.max(bank[i], 0.07);
    smoothArr(bank, 12, 3);
    const Rb = [], N = [];
    for (let i = 0; i < n; i++) {
      const c = Math.cos(bank[i]), s = Math.sin(bank[i]);
      const rb = V3.norm([R[i][0] * c, s, R[i][2] * c]); Rb.push(rb); N.push(V3.norm(V3.cross(rb, Tn[i])));
    }
    Object.assign(K, { P, T: Tn, R, Rb, N, kap, bank, head });
    K.wallD = def.hw + def.shoulder;
    // spatial hash of the samples, for "how far is this point from the road"
    K.cell = 48; K.hash = new Map();
    for (let i = 0; i < n; i++) { const key = Math.floor(P[i][0] / K.cell) + ',' + Math.floor(P[i][2] / K.cell); (K.hash.get(key) || K.hash.set(key, []).get(key)).push(i); }
    racingLine(); speedProfile();
    return K;
  };
  // the line a good driver takes: every point pulled toward the middle of its neighbours until the path is as straight as the road allows
  function racingLine() {
    const n = K.n, lim = K.def.hw - 2.0, d = new Float32Array(n), step = Math.max(4, Math.round(14 / K.ds));
    const at = (i) => { i = (i + n) % n; return [K.P[i][0] + K.R[i][0] * d[i], K.P[i][2] + K.R[i][2] * d[i]]; };
    for (let it = 0; it < 260; it++) {
      for (let i = 0; i < n; i++) {
        const a = at(i - step), b = at(i + step), mx = (a[0] + b[0]) / 2 - K.P[i][0], mz = (a[1] + b[1]) / 2 - K.P[i][2];
        const want = mx * K.R[i][0] + mz * K.R[i][2];
        d[i] = clamp(lerp(d[i], want, 0.5), -lim, lim);
      }
    }
    for (let k = 0; k < 3; k++) { const b = Float32Array.from(d); for (let i = 0; i < n; i++) d[i] = (b[(i + n - 1) % n] + b[i] * 2 + b[(i + 1) % n]) / 4; }
    K.line = d;
    // curvature of that line
    const lk = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = at(i - 3), b = at(i), c = at(i + 3);
      const h1 = Math.atan2(b[0] - a[0], b[1] - a[1]), h2 = Math.atan2(c[0] - b[0], c[1] - b[1]);
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]) / 2;
      lk[i] = wrapAngle(h2 - h1) / (l || 1);
    }
    K.lineK = lk;
  }
  // how fast each metre of the line can be taken: grip in the corner, then what braking and the engine allow either side of it
  function speedProfile() {
    const n = K.n, v = new Float32Array(n), g = 9.81, top = 92;
    for (let i = 0; i < n; i++) {
      const mu = 1.75 + Math.abs(Math.sin(K.bank[i])) * 5.5;       // banking holds the car in
      v[i] = Math.min(top, Math.sqrt(mu * g / Math.max(Math.abs(K.lineK[i]), 1e-4)));
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = n - 1; i >= 0; i--) { const nx = v[(i + 1) % n]; v[i] = Math.min(v[i], Math.sqrt(nx * nx + 2 * 17 * K.ds)); }      // braking
      for (let i = 0; i < n; i++) { const pv = v[(i + n - 1) % n]; v[i] = Math.min(v[i], Math.sqrt(pv * pv + 2 * 9 * K.ds)); }        // drive
    }
    K.vmax = v;
  }
  const mod = (s) => { s %= K.len; return s < 0 ? s + K.len : s; };
  K.mod = mod;
  K.delta = (a, b) => { let x = (a - b) % K.len; if (x > K.len / 2) x -= K.len; if (x < -K.len / 2) x += K.len; return x; };      // a - b, the short way round
  const F = { p: [0, 0, 0], t: [0, 0, 1], r: [1, 0, 0], n: [0, 1, 0], k: 0, bank: 0, line: 0, vmax: 0 };
  // the road's frame at s. The returned object is reused: copy what you keep
  K.frame = function (s, out = F) {
    const x = mod(s) / K.ds, i = Math.floor(x) % K.n, j = (i + 1) % K.n, f = x - Math.floor(x);
    out.p = V3.lerp(K.P[i], K.P[j], f); out.t = V3.norm(V3.lerp(K.T[i], K.T[j], f)); out.r = V3.norm(V3.lerp(K.Rb[i], K.Rb[j], f));
    out.n = V3.norm(V3.lerp(K.N[i], K.N[j], f)); out.k = lerp(K.kap[i], K.kap[j], f); out.bank = lerp(K.bank[i], K.bank[j], f);
    out.line = lerp(K.line[i], K.line[j], f); out.vmax = lerp(K.vmax[i], K.vmax[j], f);
    return out;
  };
  K.at = function (s, d, h = 0) { const f = K.frame(s); return [f.p[0] + f.r[0] * d + f.n[0] * h, f.p[1] + f.r[1] * d + f.n[1] * h, f.p[2] + f.r[2] * d + f.n[2] * h]; };
  // nearest sample to a point on the ground: distance and the road's height there (for the terrain and for placing things)
  K.near = function (x, z) {
    const cx = Math.floor(x / K.cell), cz = Math.floor(z / K.cell); let best = 1e9, bi = -1;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const l = K.hash.get((cx + a) + ',' + (cz + b)); if (!l) continue;
      for (const i of l) { const dx = K.P[i][0] - x, dz = K.P[i][2] - z, q = dx * dx + dz * dz; if (q < best) { best = q; bi = i; } }
    }
    if (bi < 0) return null;
    const p = K.P[bi], side = (x - p[0]) * K.R[bi][0] + (z - p[2]) * K.R[bi][2];
    return { dist: Math.sqrt(best), i: bi, y: p[1] + side * Math.sin(K.bank[bi]), side };
  };
  return K;
})();
