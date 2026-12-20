// ---------------------------------------------------------------- cars: the player's physics, the rivals' driving, contact
// A car is at (s along the road, d to the right of the centre line), with its nose turned psi from the road's direction
// (positive = to the right). vx, vy are its speed along and across its own body.
const CAR = { len: 4.9, wid: 1.96, A: 12.2, top: 88, cd: 12.2 / (88 * 88), boostA: 4.6, brake: 23, g: 9.81 };
// selectable hypercars (body / accent / pin) — rosso, argent+rosso, papaya, venom yellow, nocturne
const ROSTER = [
  { id: 'rosso',    paint: [[0.78, 0.04, 0.06], [0.08, 0.08, 0.09], [0.95, 0.85, 0.2]], style: 0, kind: 0, num: 0 }, // #7
  { id: 'argento',  paint: [[0.72, 0.74, 0.76], [0.85, 0.06, 0.08], [0.05, 0.05, 0.05]], style: 1, kind: 1, num: 1 }, // #24
  { id: 'papaya',   paint: [[0.95, 0.38, 0.05], [0.06, 0.06, 0.07], [0.98, 0.95, 0.9]], style: 2, kind: 1, num: 2 }, // #51
  { id: 'venom',    paint: [[0.95, 0.82, 0.05], [0.05, 0.05, 0.05], [0.08, 0.08, 0.08]], style: 2, kind: 1, num: 3 }, // #11
  { id: 'nocturne', paint: [[0.06, 0.07, 0.09], [0.85, 0.08, 0.1], [0.7, 0.72, 0.75]], style: 1, kind: 0, num: 4 }, // #9
];
const LIVERY = ROSTER.map(r => r.paint); // kept for any paint-chip fallbacks
const RIVAL_PAINT = [
  [[0.12, 0.14, 0.18], [0.15, 0.45, 0.95], [0.4, 0.75, 1.0]], [[0.55, 0.08, 0.7], [0.05, 0.7, 0.55], [0.4, 0.95, 0.85]], [[0.05, 0.45, 0.5], [0.9, 0.85, 0.15], [0.95, 0.95, 0.4]],
  [[0.85, 0.85, 0.88], [0.08, 0.08, 0.1], [0.95, 0.15, 0.1]], [[0.08, 0.55, 0.22], [0.05, 0.05, 0.05], [0.95, 0.9, 0.25]], [[0.92, 0.35, 0.05], [0.08, 0.08, 0.1], [0.98, 0.95, 0.9]],
  [[0.1, 0.15, 0.7], [0.9, 0.2, 0.45], [0.98, 0.55, 0.75]], [[0.55, 0.32, 0.08], [0.08, 0.08, 0.08], [0.95, 0.8, 0.4]], [[0.85, 0.08, 0.35], [0.9, 0.9, 0.92], [0.98, 0.98, 0.95]],
  [[0.12, 0.12, 0.14], [0.7, 0.7, 0.72], [0.98, 0.55, 0.08]], [[0.15, 0.55, 0.85], [0.95, 0.95, 0.96], [0.95, 0.25, 0.12]],
];
const NUMS = ['7', '24', '51', '11', '9', '20', '33', '48', '66', '88', '93', '5'];

function makeCar(i, isPlayer) {
  return { i, isPlayer, s: 0, d: 0, psi: 0, vx: 0, vy: 0, r: 0, prog: 0, steer: 0, thr: 0, brk: 0, boost: 0.35, boosting: false, draft: 0, drifting: false,
    slip: 0, wheel: 0, roll: 0, pitch: 0, bounce: 0, off: false, rpm: 900, gear: 1, shiftT: 0, hit: 0, scrape: 0, finished: false, finishT: 0, lapT: [], lapStart: 0, lap: 0,
    ai: null, kind: isPlayer ? 0 : 1, style: isPlayer ? 0 : 1, paint: null, num: i, name: '', M: M4.ident(), pos: [0, 0, 0], fwd: [0, 0, 1], up: [0, 1, 0], left: [1, 0, 0], ax: 0, place: 1, vT: 0 };
}
const Cars = (() => {
  const C = { list: [], player: null, events: [] };       // events: things the sound and the sparks want to know about this step
  const GEARS = [0, 15, 26, 38, 51, 65, 80, 1e9];          // speed at which each gear runs out (m/s)
  function engine(c, dt) {                  // revs and gear, for the sound and the dial
    const v = Math.abs(c.vx); let g = c.gear;
    if (c.shiftT > 0) c.shiftT -= dt;
    else { if (v > GEARS[g] * 0.985 && g < 6) { g++; c.shiftT = 0.14; } else if (g > 1 && v < GEARS[g - 1] * 0.82) { g--; c.shiftT = 0.1; } }
    c.gear = g;
    const lo = GEARS[g - 1] * 0.62, hi = GEARS[g] > 1e8 ? 96 : GEARS[g];
    let rpm = lerp(3600, 8800, clamp((v - lo) / (hi - lo), 0, 1.05));
    if (g === 1) rpm = Math.max(lerp(1000, 8800, clamp(v / hi, 0, 1)), 1000 + c.thr * (c.held ? 5200 + Math.sin(performance.now() * 0.03) * 500 : 2500));
    c.rpm = damp(c.rpm, rpm, 14, dt);
  }
  // Visible body past the centre: rear haunch ~1.18, nose/tail ~2.48. A point at the centre
  // (the old wallD-1.05 test) lets that body sit inside the barrier as soon as the car yaws.
  const HULL_W = 1.2, HULL_L = 2.46;
  function wallLim(psi) {
    return Math.max(1.2, Track.wallD - (HULL_W * Math.abs(Math.cos(psi)) + HULL_L * Math.abs(Math.sin(psi))) - 0.04);
  }
  function separateFromWall(c) {
    const lim = wallLim(c.psi);
    if (Math.abs(c.d) > lim) c.d = Math.sign(c.d) * lim;
  }
  // Keep the whole car on the playable side of the barrier. A hard hit still glances off;
  // a scrape must not wipe out the yaw rate, or the car stays pinned to the wall forever.
  function resolveWall(c, dt, vT, vR) {
    const lim = wallLim(c.psi);
    if (Math.abs(c.d) > lim) {
      const sg = Math.sign(c.d) || 1;
      c.d = sg * lim;
      const into = vR * sg;
      if (into > 0) {
        if (into > 4) { vT *= 1 - Math.min(0.42, (into - 4) * 0.028); vR = -0.2 * into; }
        else vR = 0;
        const yawInto = c.psi * sg;
        if (yawInto > 0 && into > 1.2) c.psi = wrapAngle(c.psi - sg * Math.min(yawInto, into > 4 ? 0.35 : into * dt * 1.4));
        if (c.r * sg > 0 && into > 2) c.r = damp(c.r, 0, 4, dt);
        const cp2 = Math.cos(c.psi), sp2 = Math.sin(c.psi);
        c.vx = vT * cp2 + vR * sp2; c.vy = -vT * sp2 + vR * cp2;
        if (into > 1.5) C.events.push({ t: 'wall', c, v: into, side: sg });
        c.scrape = 0.18; c.hit = Math.max(c.hit, Math.min(1, into / 12));
      }
    }
    const against = Math.abs(c.d) > wallLim(c.psi) - 0.15;
    const spd = Math.hypot(c.vx, c.vy);
    // stopped and nose-in (or sideways): steering has no authority at ~0 speed, so ease back onto the asphalt
    c.pinT = against && spd < 6 && Math.abs(c.psi) > 0.4 ? (c.pinT || 0) + dt : Math.max(0, (c.pinT || 0) - dt * 2);
    if (c.isPlayer && !c.recover && (c.pinT || 0) > 0.55) c.recover = 1.1;
    if (c.recover) {
      const sg = Math.sign(c.d) || 1, asphalt = Track.def.hw * 0.62;
      if (Math.abs(c.d) > asphalt) c.d -= sg * Math.min(Math.abs(c.d) - asphalt, 9 * dt);
      c.psi *= Math.max(0, 1 - 2.4 * dt); c.vy *= Math.max(0, 1 - 5 * dt); c.r *= Math.max(0, 1 - 4 * dt);
      c.recover -= dt;
      if (c.recover <= 0 || (Math.abs(c.d) <= asphalt + 0.08 && Math.abs(c.psi) < 0.35)) c.recover = 0;
    }
    separateFromWall(c);   // yaw just changed, so the hull has to be tested again
    c.vT = vT;
  }
  function toTrack(c, dt, f) {
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi);
    let vT = c.vx * cp - c.vy * sp, vR = c.vx * sp + c.vy * cp;
    const sd = vT / Math.max(0.4, 1 + f.k * c.d);
    c.s = Track.mod(c.s + sd * dt); c.prog += sd * dt; c.d += vR * dt;
    c.psi = wrapAngle(c.psi + (c.r + f.k * sd) * dt);
    resolveWall(c, dt, vT, vR);
  }
  // ---- the player: throttle, brake, steer, drift (handbrake) and the turbo
  C.stepPlayer = function (c, inp, dt, held) {
    const f = Track.frame(c.s), hw = Track.def.hw; c.held = held;
    c.thr = inp.thr; c.brk = inp.brk;
    c.off = Math.abs(c.d) > hw + 1.0;
    const mu = (2.0 + Math.abs(Math.sin(f.bank)) * 4.0) * (c.off ? 0.62 : 1);
    c.steer = damp(c.steer, inp.steer, Math.abs(inp.steer) > Math.abs(c.steer) ? 3.8 : 7.5, dt);
    if (held) { engine(c, dt); c.vx = c.vy = c.r = 0; return; }
    const v = c.vx;
    // along
    let a = 0; const cd = CAR.cd * (1 - 0.2 * c.draft);
    const launch = v < 14 ? 0.72 + 0.28 * v / 14 : 1;          // the tyres can only take so much off the line
    if (c.shiftT <= 0 || c.gear === 1) a += c.thr * CAR.A * launch * (v < -0.5 ? 1.6 : 1);
    c.boosting = inp.boost && c.boost > 0.02 && v > 8 && !c.finished;
    if (c.boosting) { a += CAR.boostA; c.boost = Math.max(0, c.boost - dt / 3.4); }
    a -= cd * v * Math.abs(v) + 0.25 * Math.sign(v);
    if (c.brk > 0) { if (v > 0.6) a -= c.brk * CAR.brake; else a -= c.brk * 6 * (v > -11 ? 1 : 0); }
    if (c.off) a -= v * 0.42;
    if (!c.thr && !c.brk && Math.abs(v) < 0.5) { c.vx = 0; a = 0; }
    // steering: what the geometry gives at low speed, what the tyres give at high speed
    // kept a notch softer than before — full stick was too twitchy on phone and pad
    c.drifting = inp.drift && v > 14;
    const rGeo = v * 0.125, rGrip = mu * CAR.g / Math.max(Math.abs(v), 7);
    const rT = c.steer * Math.min(Math.abs(rGeo), rGrip * (c.drifting ? 1.32 : 0.86)) * Math.sign(v || 1);
    c.r = damp(c.r, rT, c.drifting ? 4 : 6.2, dt);
    // across: the body turns, the tyres pull the slide back in, up to their limit
    const k = (c.drifting ? 2.0 : 8.5) * (c.off ? 0.6 : 1), cap = mu * CAR.g * (c.drifting ? 0.8 : 1);
    const aLat = clamp(-k * c.vy, -cap, cap);
    const dvy = (-c.r * c.vx + aLat - CAR.g * Math.sin(f.bank) * Math.cos(c.psi)) * dt, dvx = (a + c.r * c.vy * 0.7) * dt;
    c.vy += dvy; c.vx += dvx;
    c.ax = damp(c.ax, a, 8, dt); c.ay = damp(c.ay || 0, c.r * c.vx, 8, dt);
    c.slip = Math.atan2(Math.abs(c.vy), Math.max(Math.abs(c.vx), 4));
    // charge the turbo by drifting; drafting is added in C.contact
    if (c.slip > 0.11 && Math.abs(v) > 18 && !c.off) c.boost = Math.min(1, c.boost + dt * 0.11 * Math.min(1, c.slip / 0.3));
    toTrack(c, dt, f); engine(c, dt);
  };
  // ---- a rival: follows the racing line at the speed the corner allows, moves over to pass, uses its own turbo on the straights
  C.stepAI = function (c, dt, held, race) {
    const A = c.ai, f = Track.frame(c.s), hw = Track.def.hw; c.held = held;
    if (held) { c.thr = 0.3 + 0.5 * Math.max(0, Math.sin(race.t * 5 + c.i * 2)); engine(c, dt); return; }
    const v = c.vx;
    // who is just ahead, and are we closing on them
    let ahead = null, gap = 1e9;
    for (const o of C.list) { if (o === c) continue; const g = Track.delta(o.s, c.s); if (g > 0.5 && g < gap && Math.abs(o.d - c.d) < 2.5) { gap = g; ahead = o; } }
    const reach = 7 + v * 0.45;
    if (ahead && gap < reach && ahead.vT < v + 2) {
      if (!A.passSide) { const room = hw - 1.6; A.passSide = (ahead.d > 0.4 || (ahead.d > -0.4 && A.pref > 0)) ? -1 : 1; if (Math.abs(ahead.d + A.passSide * 2.7) > room) A.passSide = -A.passSide; }
      A.passT = 1.2;
    } else if ((A.passT -= dt) < 0) A.passSide = 0;
    const lineW = lerp(1, 0.75, A.wobble);
    let dT = f.line * lineW + A.off + Math.sin(race.t * 0.31 + c.i * 1.7) * 0.5 * A.wobble;
    if (A.passSide && ahead) dT = ahead.d + A.passSide * 2.75;
    dT = clamp(dT, -(hw - 1.3), hw - 1.3);
    const look = Track.frame(c.s + 6 + v * 0.28, FR2);
    let vt = Math.min(f.vmax, look.vmax) * A.skill * (1 - 0.012 * Math.abs(c.d - f.line) * smooth(0.002, 0.008, Math.abs(f.k)));
    // rubber band: a little quicker when the player is far ahead, a little slower when far behind
    const P = C.player; if (P && !race.trial) { const gp = P.prog - c.prog; vt *= 1 + clamp(gp / 400, -1, 1) * A.band; }
    if (ahead && gap < 6.5 && Math.abs(ahead.d - c.d) < 1.95) vt = Math.min(vt, ahead.vT - (gap < 5.4 ? 2 : 0));
    const straight = Math.abs(f.k) < 0.0022 && Math.abs(look.k) < 0.003;
    c.boosting = c.boost > 0.05 && straight && v > 30 && v < vt - 1 && (A.boostOn || c.boost > 0.7);
    A.boostOn = c.boosting; if (c.boosting) c.boost = Math.max(0, c.boost - dt / 3.4); else c.boost = Math.min(1, c.boost + dt * 0.012);
    const cd = CAR.cd * (1 - 0.2 * c.draft);
    const drive = CAR.A * A.power * (v < 14 ? 0.72 + 0.28 * v / 14 : 1) + (c.boosting ? CAR.boostA : 0) - cd * v * v;
    const dv = clamp((vt - v) * 3, -CAR.brake * 0.8, drive);
    c.thr = dv > 0 ? 1 : 0; c.brk = dv < -4 ? 1 : 0; c.ax = damp(c.ax, dv, 8, dt);
    c.vx = Math.max(0, v + dv * dt); c.vy = 0;
    const vd = clamp((dT - c.d) * 1.5, -(1.2 + v * 0.07), 1.2 + v * 0.07) + (A.push || 0); A.push = damp(A.push || 0, 0, 5, dt);
    const sd = c.vx / Math.max(0.4, 1 + f.k * c.d);
    c.s = Track.mod(c.s + sd * dt); c.prog += sd * dt; c.d = clamp(c.d + vd * dt, -wallLim(0), wallLim(0));
    c.psi = damp(c.psi, Math.atan2(vd, Math.max(v, 6)), 8, dt); c.vT = c.vx; c.steer = damp(c.steer, clamp(-f.k * 40 + vd * 0.12, -1, 1), 8, dt);
    c.ay = damp(c.ay || 0, -f.k * v * v, 6, dt); c.slip = 0; c.off = Math.abs(c.d) > hw + 1; c.drifting = false;
    engine(c, dt);
  };
  const FR2 = {};
  // ---- cars against cars; slipstream behind them
  C.contact = function (dt) {
    const L = C.list;
    for (const c of L) c.draftT = 0;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      let a = L[i], b = L[j]; let ds = Track.delta(a.s, b.s); if (Math.abs(ds) > 40) continue;
      if (ds < 0) { const t = a; a = b; b = t; ds = -ds; }            // a is in front
      const dd = a.d - b.d, ad = Math.abs(dd);
      // slipstream: the car behind (b) sits in the hole a punches in the air
      if (ds > 3 && ds < 32 && ad < 1.9 && a.vT > 25) b.draftT = Math.max(b.draftT, (1 - (ds - 3) / 29) * (1 - ad / 1.9 * 0.5));
      const pl = CAR.len - 0.15 - ds, pw = CAR.wid - 0.02 - ad; if (pl <= 0 || pw <= 0) continue;
      const hard = Math.abs(a.vT - b.vT) + Math.abs((a.isPlayer ? a.vx * Math.sin(a.psi) + a.vy : 0) - (b.isPlayer ? b.vx * Math.sin(b.psi) + b.vy : 0));
      if (pw < pl * 0.55) {                // side by side: push apart
        const sg = dd >= 0 ? 1 : -1, sh = pw / 2 + 0.01;
        for (const [c, q] of [[a, sg], [b, -sg]]) {
          c.d += q * sh;
          if (c.isPlayer) { const vR = c.vx * Math.sin(c.psi) + c.vy * Math.cos(c.psi); if (vR * q < 0) { c.vy -= vR * 0.8 * Math.cos(c.psi); c.psi *= 0.9; } c.vx *= 1 - 0.25 * dt; }
          else { c.ai.push = q * 2.2; c.vx *= 1 - 0.2 * dt; }
        }
        if (a.isPlayer || b.isPlayer) C.events.push({ t: 'rub', c: a.isPlayer ? a : b, v: hard, side: (a.isPlayer ? -sg : sg) });
      } else {                             // nose to tail: the one behind gives up its extra speed, the one in front gets a shove
        const va = a.vT, vb = b.vT;
        if (vb > va) { const m = (va + vb) / 2; setVT(b, Math.min(vb, m - 0.6)); setVT(a, Math.max(va, m + 0.4)); if (a.isPlayer || b.isPlayer) C.events.push({ t: 'bump', c: a.isPlayer ? a : b, v: vb - va, side: 0 }); }
        const push = pl / 2 + 0.02; a.s = Track.mod(a.s + push); a.prog += push; b.s = Track.mod(b.s - push); b.prog -= push;
      }
    }
    for (const c of L) {
      c.draft = damp(c.draft, c.draftT, c.draftT > c.draft ? 2.5 : 4, dt);
      if (c.draft > 0.25 && c.vT > 30) c.boost = Math.min(1, c.boost + dt * 0.13 * c.draft);
      separateFromWall(c);   // a side-by-side shove happens after the wall resolve
    }
  };
  function setVT(c, v) { if (c.isPlayer) { const k = v / (Math.abs(c.vT) > 1 ? c.vT : 1); c.vx *= k; } else c.vx = v; c.vT = v; }
  // ---- where the car is in the world, with its lean and squat
  C.pose = function (c, dt) {
    const f = Track.frame(c.s);
    c.roll = damp(c.roll, clamp((c.ay || 0) * 0.0022, -0.07, 0.07), 7, dt);
    c.pitch = damp(c.pitch, clamp(-c.ax * 0.0022, -0.045, 0.03), 7, dt);
    const rough = c.off ? 1 : Math.abs(Math.abs(c.d) - (Track.def.hw + 0.65)) < 0.75 && smooth(0.004, 0.011, Math.abs(f.k)) > 0.3 ? 0.5 : 0;
    c.bounce = rough * Math.min(1, Math.abs(c.vx) / 20) * (Math.sin(c.prog * 2.1) * 0.025 + Math.sin(c.prog * 5.3) * 0.02);
    c.rough = rough;
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi);
    let fwd = V3.norm([f.t[0] * cp + f.r[0] * sp, f.t[1] * cp + f.r[1] * sp, f.t[2] * cp + f.r[2] * sp]);
    let up = f.n, left = V3.norm(V3.cross(up, fwd));
    up = V3.norm(V3.madd(up, left, c.roll)); fwd = V3.norm(V3.madd(fwd, up, c.pitch)); left = V3.norm(V3.cross(up, fwd)); up = V3.cross(fwd, left);
    const h = 0.0 + c.bounce + (Math.abs(c.d) > Track.def.hw ? 0.03 * smooth(Track.def.hw, Track.def.hw + 1.3, Math.abs(c.d)) : 0);
    c.pos = [f.p[0] + f.r[0] * c.d + f.n[0] * h, f.p[1] + f.r[1] * c.d + f.n[1] * h, f.p[2] + f.r[2] * c.d + f.n[2] * h];
    c.fwd = fwd; c.up = up; c.left = left; c.M = M4.basis(c.pos, left, up, fwd);
    c.wheel += c.vx * dt / 0.36; c.hit = Math.max(0, c.hit - dt * 2.5); c.scrape = Math.max(0, c.scrape - dt);
  };
  return C;
})();
