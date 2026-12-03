// ---------------------------------------------------------------- meshes: every shape in the game is built here from numbers
// lit format: position 3, normal 3, colour 4 (alpha = material: 0 matte .. .9 glossy, above 1 glows)
function MB() {
  const v = [], ix = [];
  const b = { v, ix, o: [0, 0, 0], ex: [1, 0, 0], ey: [0, 1, 0], ez: [0, 0, 1] };
  b.frame = (o, ex, ey, ez) => { b.o = o; b.ex = ex; b.ey = ey; b.ez = ez; return b; };
  b.reset = () => b.frame([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const W = p => [b.o[0] + b.ex[0] * p[0] + b.ey[0] * p[1] + b.ez[0] * p[2], b.o[1] + b.ex[1] * p[0] + b.ey[1] * p[1] + b.ez[1] * p[2], b.o[2] + b.ex[2] * p[0] + b.ey[2] * p[1] + b.ez[2] * p[2]];
  b.W = W;
  b.quad = (p0, p1, p2, p3, c) => {          // local points, counter-clockwise seen from outside
    const a = W(p0), q = W(p1), r = W(p2), s = W(p3), n = V3.norm(V3.cross(V3.sub(q, a), V3.sub(s, a))), i = v.length / 10;
    for (const p of [a, q, r, s]) v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], c[3] === undefined ? 0.1 : c[3]);
    ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  b.box = (cx, cy, cz, sx, sy, sz, c, ct) => {   // centre and full sizes; ct: colour of the top face
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c);
    b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c);
    b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct || c); b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c);
  };
  b.cyl = (cx, cy, cz, r0, r1, h, c, seg = 10, cap = true) => {   // upright, from cy to cy + h
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const base = v.length / 10;
      const P = [[cx + c0 * r0, cy, cz + s0 * r0], [cx + c1 * r0, cy, cz + s1 * r0], [cx + c1 * r1, cy + h, cz + s1 * r1], [cx + c0 * r1, cy + h, cz + s0 * r1]];
      const Nn = [[c0, 0, s0], [c1, 0, s1], [c1, 0, s1], [c0, 0, s0]];
      for (let k = 0; k < 4; k++) { const p = W(P[k]), nn = V3.norm(V3.sub(W(V3.add(P[k], Nn[k])), p)); v.push(p[0], p[1], p[2], nn[0], nn[1], nn[2], c[0], c[1], c[2], c[3] === undefined ? 0.1 : c[3]); }
      ix.push(base, base + 2, base + 1, base, base + 3, base + 2);
      if (cap) b.quad([cx, cy + h, cz], [cx + c1 * r1, cy + h, cz + s1 * r1], [cx + c0 * r1, cy + h, cz + s0 * r1], [cx, cy + h, cz], c);
    }
  };
  b.mesh = () => GL.mesh(v, [[0, 3], [1, 3], [2, 4]], ix);
  return b;
}

const Meshes = (() => {
  const M = {};
  // ---- the track ribbon
  M.track = function () {
    const K = Track, def = K.def, n = K.n, hw = def.hw, wd = K.wallD, wh = def.wall, fh = def.fence;
    // cross-section, left to right: [d, h, kind, normal (0 up, 1 faces right, -1 faces left), uvx]
    const strips = [];
    const S = (d0, h0, d1, h1, kind, nr, u0, u1) => strips.push({ d0, h0, d1, h1, kind, nr, u0, u1 });
    S(-wd - 18, -3.2, -wd - 0.4, wh * 0.2, 2, 0, -wd - 18, -wd);                       // verge behind the left wall
    if (fh) S(-wd, wh + fh, -wd, wh, 4, 1, 1, 0);
    S(-wd - 0.4, wh, -wd, wh, 3, 0, 0.99, 0.99); S(-wd, wh, -wd, 0, 3, 1, 1, 0);
    S(-wd, 0.0, -hw - 1.3, 0.03, 2, 0, -wd, -hw - 1.3); S(-hw - 1.3, 0.03, -hw, 0, 1, 0, -hw - 1.3, -hw);
    S(-hw, 0, 0, 0, 0, 0, -hw, 0); S(0, 0, hw, 0, 0, 0, 0, hw);
    S(hw, 0, hw + 1.3, 0.03, 1, 0, hw, hw + 1.3); S(hw + 1.3, 0.03, wd, 0, 2, 0, hw + 1.3, wd);
    S(wd, 0, wd, wh, 3, -1, 0, 1); S(wd, wh, wd + 0.4, wh, 3, 0, 0.99, 0.99);
    if (fh) S(wd, wh, wd, wh + fh, 4, -1, 0, 1);
    S(wd + 0.4, wh * 0.2, wd + 18, -3.2, 2, 0, wd, wd + 18);
    const v = [], ix = [];
    for (const st of strips) {
      const base = v.length / 12;
      for (let i = 0; i <= n; i++) {
        const j = i % n, p = K.P[j], r = K.Rb[j], nn = K.N[j], s = i * K.ds;
        const kerb = def.oval ? 0 : smooth(0.004, 0.011, Math.abs(K.kap[j]));
        for (const [d, h, u] of [[st.d0, st.h0, st.u0], [st.d1, st.h1, st.u1]]) {
          const nr = st.nr === 0 ? nn : V3.mul(K.R[j], st.nr);
          v.push(p[0] + r[0] * d + nn[0] * h, p[1] + r[1] * d + nn[1] * h + (st.kind === 0 ? 0 : -0.002), p[2] + r[2] * d + nn[2] * h, nr[0], nr[1], nr[2], st.kind, kerb, K.line[j], hw, u, s);
        }
        if (i < n) { const a = base + i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      }
    }
    return GL.mesh(v, [[0, 3], [1, 3], [2, 4], [3, 2]], ix);
  };

  // ---- the land around it
  M.terrainHeight = function (x, z) {
    const def = Track.def, look = def.env.look, nr = Track.near(x, z), dist = nr ? nr.dist : 1e4;
    let h;
    if (look === 0) {
      const mesa = smooth(0.50, 0.62, Noise.ridge(x * 0.0021 + 3.1, z * 0.0021 + 7.7, 4)) * smooth(70, 260, dist);
      const terr = Math.floor(mesa * 4 + Noise.fbm(x * 0.01, z * 0.01, 3) * 0.6) / 4;
      h = 3 + Noise.fbm(x * 0.004, z * 0.004, 5) * 16 + lerp(mesa, terr, 0.7) * 95 + Noise.fbm(x * 0.03, z * 0.03, 3) * 2.5 * mesa;
      const far = Math.hypot(x - 220, z) ; h += smooth(700, 1300, far) * 120 * (0.5 + Noise.ridge(x * 0.0012, z * 0.0012, 4));
    } else if (look === 3) {
      h = -1.0;
    } else if (look === 1) {
      h = -1.2 + Noise.fbm(x * 0.006, z * 0.006, 3) * 1.5 + smooth(500, 1200, Math.hypot(x, z)) * 30 * (0.6 + Noise.fbm(x * 0.002, z * 0.002, 4));
    } else {
      // emerald bay: turquoise shore → flower meadows → towering alpine cliffs
      const coast = x + Noise.fbm(x * 0.0038 + 2, z * 0.0038, 5) * 34 - 22;
      const land = smooth(-55, 40, coast);
      const ridge = Noise.ridge(x * 0.0011 + 1.2, z * 0.0011, 6);
      const spire = Math.pow(smooth(0.55, 0.82, ridge), 1.6);
      const hills = 22 + Noise.fbm(x * 0.0028, z * 0.0028, 6) * 36
        + smooth(60, 1100, x) * 160 * (0.35 + ridge)
        + smooth(350, 1600, Math.hypot(x - 220, z + 60)) * 120 * spire
        + smooth(0.7, 0.92, ridge) * smooth(200, 900, x) * 80;
      h = lerp(-12 + Noise.fbm(x * 0.018, z * 0.018, 2) * 2.5, hills, land * land * (3 - 2 * land));
    }
    if (nr) { const base = nr.y - 3.4, w = h < base ? smooth(Track.wallD + 14, Track.wallD + 42, dist) : smooth(Track.wallD + 15, Track.wallD + 80, dist); h = lerp(base, h, w); }
    return h;
  };
  M.terrain = function () {
    const P = Track.P; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    const pad = 1500; x0 -= pad; x1 += pad; z0 -= pad; z1 += pad;
    // finer cells near the middle, coarser far out: a warped grid
    const G = 300, v = new Float32Array((G + 1) * (G + 1) * 10), ix = [];
    const warp = t => { const u = t * 2 - 1; return (u * 0.38 + u * u * u * 0.62) * 0.5 + 0.5; };
    const H = new Float32Array((G + 1) * (G + 1)), X = new Float32Array(G + 1), Z = new Float32Array(G + 1);
    for (let i = 0; i <= G; i++) { X[i] = lerp(x0, x1, warp(i / G)); Z[i] = lerp(z0, z1, warp(i / G)); }
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) H[j * (G + 1) + i] = M.terrainHeight(X[i], Z[j]);
    const look = Track.def.env.look;
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
      const k = j * (G + 1) + i, o = k * 10;
      const il = Math.max(i - 1, 0), ir = Math.min(i + 1, G), jd = Math.max(j - 1, 0), ju = Math.min(j + 1, G);
      const dx = (H[j * (G + 1) + ir] - H[j * (G + 1) + il]) / (X[ir] - X[il]), dz = (H[ju * (G + 1) + i] - H[jd * (G + 1) + i]) / (Z[ju] - Z[jd]);
      const nn = V3.norm([-dx, 1, -dz]);
      v[o] = X[i]; v[o + 1] = H[k]; v[o + 2] = Z[j]; v[o + 3] = nn[0]; v[o + 4] = nn[1]; v[o + 5] = nn[2];
      const nr = Track.near(X[i], Z[j]); const dist = nr ? nr.dist : 1e4;
      v[o + 6] = look === 1 ? smooth(150, 230, dist) * smooth(0.45, 0.6, Noise.fbm(X[i] * 0.004, Z[j] * 0.004, 3) + 0.5) : 0; v[o + 9] = 0;
      if (i < G && j < G) ix.push(k, k + G + 1, k + 1, k + 1, k + G + 1, k + G + 2);
    }
    return GL.mesh(v, [[0, 3], [1, 3], [2, 4]], ix);
  };
  M.sea = function () {
    const s = 6000, y = 0; return GL.mesh([-s, y, -s, 0, 1, 0, 0, 0, 0, 0, s, y, -s, 0, 1, 0, 0, 0, 0, 0, s, y, s, 0, 1, 0, 0, 0, 0, 0, -s, y, s, 0, 1, 0, 0, 0, 0, 0], [[0, 3], [1, 3], [2, 4]], [0, 2, 1, 0, 3, 2]);
  };

  // ---- everything standing beside the road: stands, gantry, lamp towers, cacti, palms, hoardings. Returns { mesh, crowd, lamps }
  M.scenery = function () {
    const K = Track, def = K.def, env = def.env, b = MB(), rnd = RNG(4242 + def.id.length * 77), crowd = [], lamps = [];
    const at = (s, d, lift = 0) => {       // put the builder's frame on the road at s, d: x across (to the right), y up, z along
      const f = K.frame(s); const o = V3.madd(V3.madd(f.p, f.r, d), [0, 1, 0], lift + f.r[1] * 0);
      const fz = V3.norm([f.t[0], 0, f.t[2]]), fx = V3.norm(V3.cross(fz, [0, 1, 0]));
      b.frame(o, fx, [0, 1, 0], fz); return o;
    };
    const wd = K.wallD;
    const shirt = () => { const h = rnd(); return h < 0.3 ? [0.8, 0.1, 0.08] : h < 0.45 ? [0.9, 0.85, 0.8] : h < 0.6 ? [0.1, 0.25, 0.7] : h < 0.72 ? [0.95, 0.7, 0.1] : h < 0.85 ? [0.15, 0.15, 0.18] : [0.2, 0.6, 0.3]; };
    // grandstands: tiers of seats full of people. side 1 = right of the road
    const stand = (s0, s1, side, rows, canopy) => {
      const seg = 22;
      for (let s = s0; s < s1 - 1; s += seg) {
        const mid = s + seg / 2; if (Math.abs(K.frame(mid).k) > 0.012) continue;
        at(mid, side * (wd + 7), -0.6);
        const col = [0.5, 0.5, 0.52, 0.1], dark = [0.16, 0.17, 0.2, 0.1];
        for (let r = 0; r < rows; r++) {
          const x = side * (r * 0.95 + 0.5), y = 1.2 + r * 0.6;
          b.box(x, y / 2, 0, 0.95, y, seg - 0.6, r % 2 ? col : [0.44, 0.44, 0.47, 0.1], [0.3, 0.3, 0.33, 0.1]);
          for (let q = -seg / 2 + 0.7; q < seg / 2 - 0.7; q += 0.62) {
            if (rnd() < 0.14) continue;
            const w = b.W([x, y, q + (rnd() - 0.5) * 0.15]); const c = shirt(); crowd.push(w[0], w[1], w[2], rnd(), c[0], c[1], c[2], 1);
          }
        }
        const back = side * (rows * 0.95 + 0.6), top = 1.2 + rows * 0.6;
        b.box(back, (top + 2.4) / 2, 0, 0.5, top + 2.4, seg - 0.3, dark);
        b.box(side * 0.02, 0.9, 0, 0.12, 1.8, seg - 0.6, [0.75, 0.75, 0.78, 0.3]);                     // front rail wall
        if (canopy) {
          const cw = rows * 0.95 + 3;
          b.box(back - side * cw / 2, top + 4.6, 0, cw, 0.3, seg + 0.2, [0.82, 0.82, 0.85, 0.4], [0.7, 0.7, 0.72, 0.3]);
          b.box(back, top + 3, seg / 2 - 0.4, 0.4, 3.4, 0.4, dark); b.box(back, top + 3, -seg / 2 + 0.4, 0.4, 3.4, 0.4, dark);
          if (env.lamps) for (let q = -8; q <= 8; q += 8) { b.box(back - side * (cw - 0.6), top + 4.3, q, 1.6, 0.25, 3, [1, 0.97, 0.9, 2.6]); }
          // a line of flags on the roof
          for (let q = -seg / 2 + 2; q < seg / 2; q += 5.5) { b.box(back, top + 6.4, q, 0.08, 3.4, 0.08, [0.8, 0.8, 0.8, 0.3]); const fc = shirt(); b.box(back, top + 7.6, q + 0.75, 0.04, 0.9, 1.5, [fc[0], fc[1], fc[2], 0.2]); }
        }
      }
    };
    const L = K.len;
    if (def.oval) { stand(-250, 330, 1, 22, true); stand(L / 2 - 240, L / 2 + 240, 1, 16, true); stand(-150, 180, -1, 0, false); }
    else if (env.town) { /* main-street town: no grandstands — cafés & mesas carry the vibe */ }
    else if (env.look === 2) { stand(-55, 70, 1, 4, false); } // coastal scenic: tiny overlook only
    else { stand(-170, 200, 1, 14, true); stand(-120, 110, -1, 8, false); }
    // start gantry: two legs and a beam with the lights on it (the lights themselves are drawn by the game so they can switch)
    {
      at(3, 0, 0); const g = [0.12, 0.13, 0.16, 0.5];
      b.box(-(wd + 0.9), 4.6, 0, 0.7, 9.2, 0.7, g); b.box(wd + 0.9, 4.6, 0, 0.7, 9.2, 0.7, g);
      b.box(0, 8.6, 0, wd * 2 + 2.6, 1.5, 0.9, g); b.box(0, 7.55, 0, wd * 2 + 2.6, 0.18, 1.0, [env.accent[0], env.accent[1], env.accent[2], 0.4]);
      // chequered board on the beam
      for (let i = -12; i < 12; i++) for (let j = 0; j < 2; j++) if ((i + j) & 1) { b.box(i * 0.55 + 0.27, 8.35 + j * 0.55, -0.47, 0.55, 0.55, 0.04, [0.9, 0.9, 0.9, 0.3]); b.box(i * 0.55 + 0.27, 8.35 + j * 0.55, 0.47, 0.55, 0.55, 0.04, [0.9, 0.9, 0.9, 0.3]); }
      M.gantry = { o: b.o.slice(), ex: b.ex.slice(), ez: b.ez.slice() };
    }
    // lamp towers round the oval, lamp posts along the other tracks' main straight
    if (env.lamps) {
      for (let s = 30; s < L; s += 95) {
        for (const side of [1, -1]) {
          if (side < 0 && Math.abs(K.frame(s).k) < 0.002) continue;
          const o = at(s, side * (wd + (side > 0 ? 36 : 22)), 0); const hgt = side > 0 ? 46 : 30;
          b.cyl(0, -2, 0, 0.7, 0.4, hgt, [0.3, 0.3, 0.33, 0.3], 6);
          b.box(-side * 0.6, hgt, 0, 0.5, 5, 11, [0.15, 0.15, 0.17, 0.2]);
          for (let r = 0; r < 3; r++) for (let q = -4; q <= 4; q += 2) b.box(-side * 0.9, hgt - 1.6 + r * 1.6, q, 0.2, 1.1, 1.4, [1, 0.98, 0.92, 3.2]);
          lamps.push([o[0], o[1] + hgt, o[2]]);
        }
      }
      // scoring pylon in the infield
      at(60, -(wd + 70), 0); b.box(0, 20, 0, 3.4, 40, 3.4, [0.08, 0.08, 0.1, 0.4]);
      for (let i = 0; i < 9; i++) { const c = i === 0 ? [1, 0.15, 0.1, 2.2] : [1, 0.85, 0.3, 1.9]; b.box(0, 36 - i * 3.6, 1.75, 2.6, 2.6, 0.1, c); b.box(0, 36 - i * 3.6, -1.75, 2.6, 2.6, 0.1, c); b.box(1.75, 36 - i * 3.6, 0, 0.1, 2.6, 2.6, c); b.box(-1.75, 36 - i * 3.6, 0, 0.1, 2.6, 2.6, c); }
      // pit buildings
      at(0, -(wd + 34), 0); b.box(0, 3, 0, 14, 6, 180, [0.55, 0.55, 0.58, 0.2], [0.3, 0.3, 0.32, 0.1]);
      for (let q = -84; q <= 84; q += 12) { b.box(7.05, 2.2, q, 0.1, 3.4, 8, [0.06, 0.06, 0.07, 0.6]); b.box(7.1, 5.2, q, 0.1, 0.5, 9, [1, 0.95, 0.8, 1.7]); }
    }
    // hoardings on the outside of corners
    for (let s = 60; s < L; s += 46) {
      const f = K.frame(s); if (Math.abs(f.k) < 0.0045) continue;
      const side = f.k > 0 ? 1 : -1;      // outside of the bend
      at(s, side * (wd + 5), 0);
      const c1 = shirt(), c2 = [0.92, 0.92, 0.9];
      b.box(0, 2.4, -6, 0.3, 6.8, 0.3, [0.2, 0.2, 0.22, 0.2]); b.box(0, 2.4, 6, 0.3, 6.8, 0.3, [0.2, 0.2, 0.22, 0.2]);
      b.box(0, 4.3, 0, 0.3, 3.4, 14, [c1[0], c1[1], c1[2], 0.35]);
      b.box(-side * 0.17, 4.3, 0, 0.04, 1.2, 11, [c2[0], c2[1], c2[2], 0.35]);
      if (env.night) b.box(-side * 0.9, 6.3, 0, 0.2, 0.15, 13, [1, 0.96, 0.85, 1.8]);
    }
    // plants and rocks
    const scatter = (count, fn) => { let made = 0, tries = 0; while (made < count && tries++ < count * 30) { const s = rnd() * L, side = rnd() < 0.5 ? -1 : 1, d = side * (wd + 22 + rnd() * rnd() * 190); const f = K.frame(s); const p = V3.madd(f.p, K.R[Math.floor(K.mod(s) / K.ds) % K.n], d); const nr = K.near(p[0], p[2]); if (!nr || nr.dist < wd + 19) continue; const y = M.terrainHeight(p[0], p[2]); if (fn(p[0], y, p[2])) made++; } };
    if (env.look === 0) {
      scatter(200, (x, y, z) => {          // saguaro
        b.frame([x, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]); const h = 3 + rnd() * 4, g = [0.13, 0.27, 0.11, 0.15];
        b.cyl(0, -0.3, 0, 0.36, 0.3, h, g, 7);
        for (let k = 0; k < 2; k++) if (rnd() < 0.75) { const a = rnd() * TAU, ax = Math.cos(a), az = Math.sin(a), ah = h * (0.35 + rnd() * 0.25); b.box(ax * 0.55, ah, az * 0.55, 0.3 + Math.abs(ax) * 0.8, 0.3, 0.3 + Math.abs(az) * 0.8, g); b.cyl(ax * 0.95, ah, az * 0.95, 0.2, 0.17, 1.2 + rnd() * 1.6, g, 6); }
        return true;
      });
      scatter(180, (x, y, z) => {          // boulders
        b.frame([x, y, z], V3.norm([1, 0, rnd() - 0.5]), [0, 1, 0], [0, 0, 1]); const s = 0.8 + rnd() * rnd() * 5; const c = [0.5 + rnd() * 0.12, 0.24 + rnd() * 0.06, 0.14, 0.05];
        b.cyl(0, -s * 0.3, 0, s * 1.0, s * 0.55, s * (0.7 + rnd() * 0.5), c, 6); return true;
      });
      // desert main-street town: cafés, motels, gas pumps — original Route-66 vibe
      if (env.town) {
        const NEON = [[1, 0.2, 0.15], [1, 0.75, 0.15], [0.2, 0.7, 1], [0.95, 0.95, 0.9], [0.3, 0.9, 0.4]];
        for (let s = 40; s < L; s += 38) {
          const f = K.frame(s); if (Math.abs(f.k) > 0.008) continue;
          for (const side of [1, -1]) {
            if (rnd() < 0.28) continue;
            const dep = 10 + rnd() * 8, w = 12 + rnd() * 10, hgt = 5 + rnd() * 6, d = side * (wd + 8 + dep / 2);
            at(s, d, -0.4);
            const wall = [0.78 + rnd() * 0.12, 0.55 + rnd() * 0.15, 0.35 + rnd() * 0.1, 0.15];
            const roof = [0.55 + rnd() * 0.2, 0.18, 0.12, 0.2];
            b.box(0, hgt / 2, 0, dep, hgt, w, wall, roof);
            // porch / awning
            b.box(-side * (dep / 2 + 0.8), hgt * 0.55, 0, 1.6, 0.25, w * 0.9, [0.9, 0.85, 0.7, 0.25]);
            // neon sign
            const nc = NEON[(rnd() * NEON.length) | 0];
            b.box(-side * (dep / 2 + 0.2), hgt + 1.2, (rnd() - 0.5) * (w * 0.3), 0.25, 1.4 + rnd(), 4 + rnd() * 3, [nc[0], nc[1], nc[2], 1.9]);
            // windows
            for (let q = -w / 2 + 2; q < w / 2 - 2; q += 3.2) b.box(-side * (dep / 2 + 0.05), 2.2, q, 0.08, 1.6, 1.8, [0.2, 0.35, 0.45, 0.5]);
          }
        }
        // water tower landmark
        { const s = L * 0.22; at(s, -(wd + 55), 0);
          b.cyl(0, 0, 0, 0.45, 0.45, 18, [0.45, 0.45, 0.48, 0.3], 6);
          b.cyl(0, 16, 0, 5.5, 5.5, 6, [0.75, 0.12, 0.1, 0.35], 12);
          b.cyl(0, 21.5, 0, 5.8, 0.2, 1.2, [0.2, 0.2, 0.22, 0.3], 10);
        }
        // twin gas pumps near start
        at(25, wd + 12, 0);
        for (const q of [-3, 3]) { b.box(q, 1.1, 0, 1.2, 2.2, 1.0, [0.85, 0.85, 0.88, 0.3]); b.box(q, 2.4, 0, 1.4, 0.35, 1.2, [0.9, 0.15, 0.1, 0.4]); }
        b.box(0, 3.6, 0, 10, 0.2, 5, [0.9, 0.85, 0.7, 0.25]);
        // courthouse / town-hall landmark on the main drag (original Route-66 silhouette)
        { const s = L * 0.08; at(s, -(wd + 28), 0);
          b.box(0, 4.5, 0, 14, 9, 22, [0.82, 0.72, 0.55, 0.2]);
          b.box(0, 10.2, 0, 15, 1.2, 24, [0.55, 0.18, 0.12, 0.25]);
          b.box(0, 12.5, 0, 6, 4.5, 6, [0.78, 0.68, 0.52, 0.2]);
          b.cyl(0, 14.5, 0, 0.35, 0.35, 4.5, [0.35, 0.35, 0.38, 0.3], 6);
          b.box(0, 19.2, 0, 2.2, 0.35, 3.6, [0.9, 0.15, 0.1, 0.5]);
          for (const q of [-7, -3.5, 0, 3.5, 7]) b.box(-7.1, 3.2, q, 0.4, 5.5, 1.4, [0.92, 0.88, 0.75, 0.25]);
        }
        // soft red-rock mesas framing the valley
        for (let m = 0; m < 6; m++) {
          const ang = m / 6 * TAU + 0.3, rad = 220 + (m % 3) * 70;
          const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad * 0.85;
          const y = Math.max(M.terrainHeight(x, z), 2);
          b.frame([x, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
          const rock = [0.72 + rnd() * 0.12, 0.32 + rnd() * 0.08, 0.16, 0.08], H = 28 + rnd() * 36, R = 18 + rnd() * 14;
          b.cyl(0, -4, 0, R, R * 0.75, H * 0.45, rock, 8, false);
          b.cyl(0, H * 0.35, 0, R * 0.7, R * 0.45, H * 0.4, rock, 8, false);
          b.cyl(0, H * 0.7, 0, R * 0.4, R * 0.2, H * 0.25, rock, 7, false);
        }
      }
    } else if (env.look === 2) {
      scatter(220, (x, y, z) => {          // palms near the water
        if (y < 3 || y > 28) return false; const h = 7 + rnd() * 5, lean = (rnd() - 0.5) * 0.5, la = rnd() * TAU, tr = [0.36, 0.27, 0.18, 0.05];
        b.frame([x, y, z], [1, 0, 0], V3.norm([Math.cos(la) * lean, 1, Math.sin(la) * lean]), [0, 0, 1]);
        b.cyl(0, -0.5, 0, 0.3, 0.2, h + 0.5, tr, 6, false);
        for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + rnd(), l = 3.2 + rnd() * 1.5, cx = Math.cos(a), cz = Math.sin(a), g = [0.12 + rnd() * 0.06, 0.38 + rnd() * 0.12, 0.1, 0.25];
          const w = 0.55, px = -cz * w, pz = cx * w;
          b.quad([px, h, pz], [-px, h, -pz], [cx * l * 0.6 - px, h + 0.7, cz * l * 0.6 - pz], [cx * l * 0.6 + px, h + 0.7, cz * l * 0.6 + pz], g);
          b.quad([cx * l * 0.6 + px, h + 0.7, cz * l * 0.6 + pz], [cx * l * 0.6 - px, h + 0.7, cz * l * 0.6 - pz], [cx * l, h - 0.9, cz * l], [cx * l, h - 0.9, cz * l], g); }
        return true;
      });
      scatter(180, (x, y, z) => {          // inland cypress / pine silhouettes
        if (y < 18) return false; const h = 7 + rnd() * 10, g = [0.07 + rnd() * 0.05, 0.24 + rnd() * 0.12, 0.08, 0.2];
        b.frame([x, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
        b.cyl(0, -0.4, 0, 0.22, 0.14, h * 0.45, [0.28, 0.18, 0.1, 0.05], 5, false);
        for (let k = 0; k < 4; k++) b.cyl(0, h * (0.25 + k * 0.18), 0, 1.7 - k * 0.34, 0.2, h * 0.22, g, 6, false);
        return true;
      });
      // sea arches / stack rocks out in the bay
      for (let n = 0; n < 7; n++) {
        const ang = n / 7 * TAU + 0.4, rad = 380 + (n % 3) * 90, x = -120 + Math.cos(ang) * rad, z = Math.sin(ang) * rad * 0.7;
        const y = Math.max(M.terrainHeight(x, z), -2); if (y > 8) continue;
        b.frame([x, Math.max(y, 0.2), z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
        const rock = [0.72 + rnd() * 0.1, 0.62 + rnd() * 0.08, 0.48, 0.08], H = 14 + rnd() * 18, R = 5 + rnd() * 4;
        b.cyl(0, -2, 0, R, R * 0.7, H * 0.45, rock, 8, false);
        b.cyl(0, H * 0.35, 0, R * 0.85, R * 0.55, H * 0.25, rock, 8, false);
        if (rnd() < 0.55) { // arch opening
          b.box(0, H * 0.55, 0, R * 1.6, H * 0.35, R * 0.55, rock);
          b.cyl(-R * 0.7, H * 0.35, 0, R * 0.35, R * 0.3, H * 0.5, rock, 6, false);
          b.cyl(R * 0.7, H * 0.35, 0, R * 0.35, R * 0.3, H * 0.5, rock, 6, false);
        } else b.cyl(0, H * 0.55, 0, R * 0.5, R * 0.2, H * 0.45, rock, 7, false);
      }
      // waterfall ribbons on steep inland cliffs
      for (let n = 0; n < 5; n++) {
        const x = 420 + n * 70 + rnd() * 40, z = -180 + n * 110, y = M.terrainHeight(x, z);
        if (y < 40) continue;
        b.frame([x, y - 8, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
        b.box(0, -18, 0, 1.2 + rnd(), 42, 0.5, [0.55, 0.85, 1.0, 1.8]);
        b.box(0.6, -36, 0, 3.5, 0.4, 3.5, [0.7, 0.9, 1.0, 1.4]);
      }
      // lighthouse on the point
      { let best = null; for (let i = 0; i < K.n; i += 10) { const p = K.P[i]; if (!best || p[0] < best[0]) best = p; }
        const x = best[0] - 52, z = best[2] + 48, y = Math.max(M.terrainHeight(x, z), 1); b.frame([x, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
        for (let k = 0; k < 6; k++) b.cyl(0, k * 5.2 - 1, 0, 3.4 - k * 0.32, 3.0 - k * 0.32, 5.2, k % 2 ? [0.9, 0.16, 0.1, 0.3] : [0.96, 0.94, 0.9, 0.3], 12, false);
        b.cyl(0, 30, 0, 2.3, 2.3, 0.45, [0.15, 0.15, 0.17, 0.3], 12); b.cyl(0, 30.45, 0, 1.25, 1.25, 2.4, [1, 0.95, 0.7, 2.6], 8); b.cyl(0, 32.8, 0, 2.0, 0.1, 1.7, [0.15, 0.15, 0.17, 0.3], 12); }
    }
    if (env.city) {
      const NEON = [[1, 0.1, 0.6], [0.1, 0.9, 1], [1, 0.75, 0.1], [0.5, 0.2, 1], [0.2, 1, 0.4], [1, 0.25, 0.15]];
      // tower blocks down both sides, two rows deep; a sign on most of the fronts
      for (const row of [0, 1]) for (let s = 0; s < L; s += row ? 46 : 27) for (const side of [-1, 1]) {
        const f = K.frame(s); if (Math.abs(f.k) > 0.007 && side * f.k > 0) continue;        // not on the inside of a tight corner: they would cross
        const w = 17 + rnd() * 8, dep = 16 + rnd() * 12, hgt = (row ? 55 : 16) + rnd() * rnd() * (row ? 110 : 60), d = side * (wd + (row ? 44 : 9) + dep / 2 + rnd() * 5);
        const o = at(s, d, -1); const nr = K.near(o[0], o[2]); if (nr && nr.dist < wd + (row ? 30 : 7) + dep / 2 - 3) continue;
        const tone = 0.03 + rnd() * 0.05; b.box(0, hgt / 2, 0, dep, hgt, w, [tone + rnd() * 0.02, tone + rnd() * 0.02, tone * 1.3, -1]);
        if (!row && rnd() < 0.8) { const c = NEON[(rnd() * NEON.length) | 0], sh2 = 3 + rnd() * 6, sw = 1.2 + rnd() * 2.2, vert = rnd() < 0.45;
          b.box(-side * (dep / 2 + 0.25), 5 + rnd() * Math.max(1, hgt - 12), (rnd() - 0.5) * (w - 8), 0.3, vert ? sh2 * 1.6 : sw, vert ? sw : sh2 * 1.5, [c[0], c[1], c[2], 1.75]); }
        if (row && rnd() < 0.5) b.box(0, hgt + 1.5, 0, 1, 3, 1, [1, 0.1, 0.1, 1.8]);
      }
      // street lamps: sodium orange, now and then a cold one
      for (let s = 12; s < L; s += 38) { const side = (Math.round(s / 38) % 2) ? 1 : -1; at(s, side * (wd + 1.2), 0);
        b.cyl(0, 0, 0, 0.14, 0.1, 8.5, [0.12, 0.12, 0.14, 0.3], 6); b.box(-side * 1.4, 8.5, 0, 3, 0.14, 0.14, [0.12, 0.12, 0.14, 0.3]);
        const cold = rnd() < 0.25; b.box(-side * 2.7, 8.36, 0, 1.1, 0.14, 0.4, cold ? [0.6, 0.9, 1, 2.3] : [1, 0.62, 0.22, 2.3]); }
    }
    const mesh = b.mesh();
    return { mesh, crowd: new Float32Array(crowd), lamps };
  };

  // ---- Mid-engine hypercar loft (inspired by modern supercar refs). x left, y up, z forward (nose +).
  // kind 0 = street aero / integrated lip; kind 1 = fixed swan-neck wing + taller endplates.
  M.car = function (kind) {
    const v = [], ix = [], wing = kind === 1, Lh = 2.42;
    const c4 = (p0, p1, p2, p3, t) => { const t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); };
    const prof = pts => z => { if (z <= pts[0][0]) return pts[0][1]; const n = pts.length; if (z >= pts[n - 1][0]) return pts[n - 1][1];
      let i = 0; while (pts[i + 1][0] < z) i++; const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, n - 1)]; return c4(a[1], b[1], c[1], d[1], (z - b[0]) / (c[0] - b[0])); };
    // low wedge: smooth McLaren-like nose (flat hood, mild fenders), cab-forward canopy, long rear
    const deck = prof([[-2.45, 0.68], [-2.05, 0.78], [-1.35, 0.84], [-0.55, 0.74], [0.15, 0.68], [0.85, 0.64], [1.4, 0.6], [1.9, 0.56], [2.25, 0.52], [2.48, 0.44]]);
    const roofP = [[-1.15, 0.86], [-0.55, 1.04], [0.05, 1.1], [0.55, 1.06], [0.95, 0.9], [1.25, 0.68]];
    const roofF = prof(roofP), roof = z => (z < roofP[0][0] || z > roofP[roofP.length - 1][0]) ? 0 : roofF(z);
    // rear haunches stay muscular; front fender hump stays subtle so the hood doesn’t cave in
    const hump = z => 0.05 * Math.exp(-Math.pow((z - 1.45) / 0.55, 2)) + 0.2 * Math.exp(-Math.pow((z + 1.45) / 0.45, 2));
    const width = z => 1.05 * (1 - 0.1 * Math.pow(smooth(2.0, 2.48, z), 1.15) - 0.05 * smooth(-2.05, -2.45, z))
      + 0.13 * Math.exp(-Math.pow((z + 1.35) / 0.55, 2)) + 0.05 * Math.exp(-Math.pow((z - 1.45) / 0.55, 2));
    const NZ = 148, sect = [];
    for (let i = 0; i <= NZ; i++) {
      const u = i / NZ * 2 - 1, z = Lh * (u * 1.12 - u * u * u * 0.12);
      // pinch nose + soft-tail the rear so neither end is a flat cut slab
      const tip = smooth(2.05, 2.48, z), tail = smooth(-2.05, -2.45, z);
      const w = width(z) * (1 - 0.62 * tip) * (1 - 0.28 * tail), dk = deck(z) * (1 - 0.12 * tip) * (1 - 0.08 * tail);
      const flatN = smooth(1.1, 2.35, z), cr = dk + hump(z) * (1 - 0.85 * flatN), rf = Math.max(roof(z), dk), cab = rf - dk;
      const k = Math.min(1, cab / 0.06), wt = w * 0.48, b0 = (0.07 + smooth(1.95, 2.48, z) * 0.03 + smooth(-2.1, -2.45, z) * 0.06) * (1 - 0.35 * tip);
      // continuous glass bubble for the whole cabin — no black “cap” between windows
      const inCabin = cab > 0.05 && z > -1.18 && z < 1.28;
      const aPillar = inCabin && (Math.abs(z - 1.05) < 0.1 || Math.abs(z + 0.95) < 0.1);
      const gl = inCabin ? 1 : 0;
      const P = [[0, b0], [w * 0.72, b0], [w - 0.04, b0 + 0.04], [w, b0 + 0.14], [w, lerp(b0, cr, 0.42)], [w - 0.03, cr - 0.02], [w - 0.08, cr],
        [lerp(w * 0.55, wt + 0.1, k), dk + 0.02 * k], [lerp(w * 0.18, wt - 0.04, k), lerp(dk, rf - 0.02, k)], [0, lerp(dk, rf, k)]];
      // beltline can be a thin A-pillar; roof centre is always glass inside the cabin
      const part = [0, 0, 0, 0, 0, 0, 0, aPillar ? 0.55 : gl, gl];
      const half = [];
      for (let s = 0; s < P.length - 1; s++) half.push([P[s][0], P[s][1], part[s]], [P[s + 1][0], P[s + 1][1], part[s]]);
      const ring = half.map(h => [Math.max(h[0], 0), h[1], z, h[2]]);
      for (let q = half.length - 1; q >= 0; q--) ring.push([-Math.max(half[q][0], 0), half[q][1], z, half[q][2]]);
      sect.push(ring);
    }
    const NR = sect[0].length, P = (i, q) => sect[clamp(i, 0, NZ)][(q + NR) % NR];
    for (let i = 0; i <= NZ; i++) for (let q = 0; q <= NR; q++) {
      const p = P(i, q), a = P(i + 1, q), b2 = P(i - 1, q), c = P(i, q + 1), d = P(i, q - 1);
      let n = V3.cross(V3.sub(c, d), V3.sub(a, b2)); if (V3.len(n) < 1e-7) n = [0, 1, 0]; n = V3.norm(n);
      if (i === 0) n = V3.norm(V3.add(n, [0, 0, -0.55])); if (i === NZ) n = V3.norm(V3.add(n, [0, 0, 0.65]));
      n = V3.norm(V3.madd(n, [0, 0.04, 0], 1));
      v.push(p[0], p[1], p[2], n[0], n[1], n[2], p[3], lerp(0.5, 1, smooth(0.12, 0.55, p[1])), 0, 0, i / NZ, q / NR);
    }
    for (let i = 0; i < NZ; i++) for (let q = 0; q < NR; q++) { const a = i * (NR + 1) + q, b2 = a + NR + 1; ix.push(a, a + 1, b2, a + 1, b2 + 1, b2); }
    // close the tail only — a flat nose end-cap reads as an ugly vertical slab
    {
      const i = 0, base = v.length / 12, zz = sect[i][0][2], nz = -1; let cy = 0; for (const p of sect[i]) cy += p[1]; cy /= NR;
      v.push(0, cy, zz, 0, 0, nz, 0, 0.88, 0, 0, 0, 0);
      for (let q = 0; q <= NR; q++) { const p = sect[i][q % NR]; v.push(p[0], p[1], zz, 0, 0, nz, 0, 0.88, 0, 0, 0, 0); }
      for (let q = 0; q < NR; q++) ix.push(base, base + 1 + q, base + 1 + q + 1);
    }
    const box = (cx, cy, cz, sx, sy, sz, part, ao = 1) => {
      const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
      const F = [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]],
        [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]],
        [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]]];
      for (const f of F) { const base = v.length / 12; for (let k = 0; k < 4; k++) v.push(f[k][0], f[k][1], f[k][2], f[4][0], f[4][1], f[4][2], part, ao, 0, 0, 0, 0); ix.push(base, base + 1, base + 2, base, base + 2, base + 3); }
    };
    // ---- FRONT: layered splitter only — headlights / sockets are painted in the shader (no black brick boxes)
    box(0, 0.035, 2.48, 1.7, 0.03, 0.32, 2, 0.92);           // lower splitter blade
    box(0, 0.075, 2.36, 1.25, 0.025, 0.2, 2, 0.94);          // upper splitter tier
    box(0, 0.11, 2.3, 0.36, 0.04, 0.12, 2, 0.9);             // small central intake
    for (const sd of [1, -1]) box(sd * 0.9, 0.5, 1.55, 0.2, 0.016, 0.32, 2, 0.92); // flush fender louvers
    // side skirts
    box(0, 0.07, 0.05, 1.92, 0.05, 2.5, 2, 0.78);
    // ---- REAR: low diffuser only (lights live on the body shader)
    box(0, 0.06, -2.42, 1.4, 0.07, 0.22, 2, 0.82);
    for (const sd of [-0.38, -0.13, 0.13, 0.38]) box(sd, 0.055, -2.52, 0.04, 0.09, 0.16, 2, 0.75);
    box(0, 0.22, -2.5, 0.34, 0.1, 0.1, 2, 0.6);
    for (const dx of [-0.09, 0.09]) for (const dy of [-0.04, 0.04]) box(dx, 0.22 + dy, -2.56, 0.07, 0.07, 0.05, 6);
    if (wing) {
      box(0, 0.98, -2.05, 1.95, 0.032, 0.3, 2);
      box(0, 1.02, -1.94, 1.75, 0.015, 0.08, 2);
      for (const sd of [1, -1]) {
        box(sd * 0.18, 0.74, -1.92, 0.045, 0.4, 0.2, 2);
        box(sd * 0.94, 0.92, -2.05, 0.035, 0.22, 0.28, 2);
      }
    } else {
      box(0, 0.74, -2.28, 1.4, 0.025, 0.16, 2);
      box(0, 0.78, -2.18, 1.2, 0.014, 0.06, 2);
    }
    // mirrors
    for (const sd of [1, -1]) {
      box(sd * 0.98, 0.64, 0.68, 0.11, 0.045, 0.08, 7);
      box(sd * 0.86, 0.58, 0.72, 0.05, 0.02, 0.12, 2);
    }
    return GL.mesh(v, [[0, 3], [1, 3], [2, 4], [3, 2]], ix);
  };
  // a wheel: axis along x, the outside face at +x. The rim's spokes are painted in the shader
  M.wheel = function () {
    const v = [], ix = [], R = 0.345, r = 0.262, w = 0.28, seg = 28;
    const ring = (x, rad, nx, part, ao) => { const base = v.length / 12; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; v.push(x, Math.cos(a) * rad, Math.sin(a) * rad, nx[0], nx[1] * Math.cos(a), nx[1] * Math.sin(a), part, ao, 0, 0, 0, 0); } return base; };
    const band = (a, b2) => { for (let i = 0; i < seg; i++) ix.push(a + i, b2 + i, a + i + 1, a + i + 1, b2 + i, b2 + i + 1); };
    band(ring(-w / 2, R - 0.012, [-0.4, 0.9], 2, 0.7), ring(-w / 2 + 0.03, R, [0, 1], 2, 0.9)); band(ring(-w / 2 + 0.03, R, [0, 1], 2, 0.9), ring(w / 2 - 0.03, R, [0, 1], 2, 1));
    band(ring(w / 2 - 0.03, R, [0.5, 0.86], 2, 1), ring(w / 2, R - 0.03, [0.9, 0.4], 2, 1)); band(ring(w / 2, R - 0.03, [1, 0], 2, 1), ring(w / 2 - 0.004, r, [1, 0], 2, 1));
    band(ring(w / 2 - 0.004, r, [0.3, -0.95], 3, 0.9), ring(w / 2 - 0.05, r - 0.012, [0.3, -0.95], 3, 0.6));
    band(ring(w / 2 - 0.05, r - 0.012, [1, 0], 3, 1), ring(w / 2 - 0.035, 0.001, [1, 0], 3, 1));
    band(ring(-w / 2, R - 0.012, [-1, 0], 2, 0.5), ring(-w / 2, 0.001, [-1, 0], 2, 0.5));
    return GL.mesh(v, [[0, 3], [1, 3], [2, 4], [3, 2]], ix);
  };
  // numbers for the doors and roofs: drawn on a canvas, 4 x 4 cells
  M.atlas = function (nums) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
    c.clearRect(0, 0, 512, 512); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
    nums.forEach((t, i) => { const x = (i % 4) * 128 + 64, y = Math.floor(i / 4) * 128 + 68; c.save(); c.translate(x, y); c.font = 'italic 900 ' + (String(t).length > 1 ? 88 : 108) + 'px "Arial Black", Impact, "Helvetica Neue", Arial, sans-serif'; c.fillText(t, 0, 0); c.restore(); });
    return GL.canvasTex(cv);
  };
  M.quad = () => GL.mesh([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], [[0, 3]], [0, 1, 2, 0, 2, 3]);
  M.blob = () => GL.mesh([-1.25, 0, -2.75, 1.25, 0, -2.75, 1.25, 0, 2.75, -1.25, 0, 2.75], [[0, 3]], [0, 2, 1, 0, 3, 2]);
  return M;
})();
