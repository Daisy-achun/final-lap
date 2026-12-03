// ---------------------------------------------------------------- race: the grid, the lights, laps, places, the flag
const Race = (() => {
  const R = { state: 'idle', t: 0, laps: 3, count: 0, lights: 0, order: [], trial: false, diff: 1, best: 0, msg: null, track: 0, fin: 0 };
  const DIFF = [ { skill: [0.84, 0.905], band: 0.055, power: 0.93 }, { skill: [0.895, 0.955], band: 0.04, power: 0.99 }, { skill: [0.945, 0.995], band: 0.028, power: 1.04 } ];
  R.setup = function (o) {
    Object.assign(R, { track: o.track, laps: o.laps, trial: !!o.trial, diff: o.diff, state: 'grid', t: 0, count: 4.6, lights: 0, fin: 0, msg: null });
    const n = R.trial ? 1 : 8, D = DIFF[o.diff], rnd = RNG(1000 + o.track * 31 + o.diff * 7 + ((Math.random() * 1e6) | 0));
    Cars.list = []; Cars.events.length = 0;
    const names = T('rivals').slice(), paints = RIVAL_PAINT.map((p, i) => i); for (let i = paints.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [paints[i], paints[j]] = [paints[j], paints[i]]; }
    const hw = Track.def.hw;
    for (let i = 0; i < n; i++) {
      const isP = i === n - 1, c = makeCar(i, isP);       // the veteran starts at the back of the grid
      const row = i;
      c.s = Track.mod(-5 - row * 4); c.prog = -5 - row * 4; c.d = (i % 2 ? 1 : -1) * hw * 0.42 * (R.trial ? 0 : 1);
      if (isP) {
        const R0 = ROSTER[clamp(o.car | 0, 0, ROSTER.length - 1)];
        c.paint = R0.paint; c.num = R0.num; c.name = T('car' + clamp(o.car | 0, 0, ROSTER.length - 1)); c.kind = R0.kind; c.style = R0.style; Cars.player = c;
      }
      else {
        const pi = paints[i % paints.length]; c.paint = RIVAL_PAINT[pi]; c.num = 1 + pi; c.name = names[pi % names.length]; c.kind = i % 4 === 3 ? 0 : 1; c.style = c.kind === 0 ? 2 : 1;
        const q = 1 - i / Math.max(1, n - 2);            // quicker cars toward the front
        c.ai = { skill: lerp(D.skill[0], D.skill[1], q) + (rnd() - 0.5) * 0.012, band: D.band, power: D.power, off: (rnd() - 0.5) * 1.6, wobble: 0.15 + rnd() * 0.5, pref: rnd() < 0.5 ? -1 : 1, passSide: 0, passT: 0 };
      }
      c.lapStart = 0; Cars.pose(c, 0.016);
      Cars.list.push(c);
    }
    try { R.best = +localStorage.getItem('fl.best.' + Track.def.id) || 0; } catch (e) { R.best = 0; }
    R.order = Cars.list.slice(); R.place();
  };
  R.place = function () {
    R.order.sort((a, b) => (a.finished && b.finished) ? a.finishT - b.finishT : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog);
    R.order.forEach((c, i) => c.place = i + 1);
  };
  R.step = function (dt, inp) {
    R.t += dt; const P = Cars.player, L = Track.len;
    let held = false;
    if (R.state === 'grid') {
      R.count -= dt; held = true; const was = R.lights;
      R.lights = R.count > 3.6 ? 0 : R.count > 0 ? Math.min(5, Math.floor((3.6 - R.count) / 0.72) + 1) : 6;
      if (R.lights !== was) Cars.events.push({ t: R.lights === 6 ? 'go' : 'beep' });
      if (R.count <= 0) { R.state = 'run'; R.t = 0; held = false; for (const c of Cars.list) c.lapStart = 0; }
    }
    for (const c of Cars.list) {
      const before = c.prog;
      if (c.isPlayer && !c.finished) Cars.stepPlayer(c, inp, dt, held); else if (c.isPlayer) coast(c, dt); else Cars.stepAI(c, dt, held, R);
      if (!held) {
        const lap = Math.floor(c.prog / L);
        if (before >= 0 && lap > Math.floor(before / L) && lap > c.lap) {          // over the line
          const lt = R.t - c.lapStart; c.lapT.push(lt); c.lapStart = R.t; c.lap = lap;
          if (c.isPlayer) { const nb = !R.best || lt < R.best; if (nb) { R.best = lt; try { localStorage.setItem('fl.best.' + Track.def.id, String(lt)); } catch (e) { } }
            Cars.events.push({ t: 'lap', lap, time: lt, best: nb, final: lap === R.laps - 1 }); }
          if (lap >= R.laps && !c.finished) { c.finished = true; c.finishT = R.t; R.fin++; if (c.isPlayer) { R.place(); Cars.events.push({ t: 'finish', place: c.place }); R.state = 'done'; R.doneT = 0; } }
        } else if (before < 0 && c.prog >= 0) c.lapStart = R.t;
      }
    }
    if (!held) Cars.contact(dt);
    for (const c of Cars.list) Cars.pose(c, dt);
    R.place();
    if (R.state === 'done') R.doneT += dt;
  };
  // after the flag the player's car is driven for them: it eases off along the racing line
  function coast(c, dt) {
    if (!c.ai) c.ai = { skill: 0.55, band: 0, power: 0.6, off: 0, wobble: 0, pref: 1, passSide: 0, passT: 0 };
    c.vy = damp(c.vy, 0, 4, dt); c.r = 0; Cars.stepAI(c, dt, false, R);
  }
  R.gapTo = function (c, lead) { return c.finished && lead.finished ? c.finishT - lead.finishT : (lead.prog - c.prog) / Math.max(20, lead.vT || 60); };
  return R;
})();
